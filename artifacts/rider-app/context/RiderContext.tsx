import * as Location from 'expo-location';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Order } from '@/types';
import { useAuth } from './AuthContext';

interface RiderContextType {
  isOnline: boolean;
  toggleOnline: () => Promise<void>;
  currentLocation: Location.LocationObject | null;
  activeOrderId: string | null;
  setActiveOrderId: (id: string | null) => void;
  incomingJob: Order | null;
  acceptJob: (orderId: string) => Promise<void>;
  rejectJob: (orderId: string) => Promise<void>;
}

const RiderContext = createContext<RiderContextType | undefined>(undefined);

export function RiderProvider({ children }: { children: React.ReactNode }) {
  const { user, rider, canGoOnline, refreshRider } = useAuth();
  const [isOnline, setIsOnline] = useState(rider?.is_online ?? false);
  const [currentLocation, setCurrentLocation] = useState<Location.LocationObject | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [locationSubscription, setLocationSubscription] = useState<Location.LocationSubscription | null>(null);
  const [incomingJob, setIncomingJob] = useState<Order | null>(null);

  // Sync online status from rider record
  useEffect(() => {
    if (rider) setIsOnline(rider.is_online);
  }, [rider]);

  // Location tracking when online
  useEffect(() => {
    if (isOnline && user) {
      startLocationTracking();
    } else {
      stopLocationTracking();
    }
    return () => { stopLocationTracking(); };
  }, [isOnline, user]);

  // Subscribe to broadcast jobs directed at this rider
  useEffect(() => {
    if (!user || !isOnline) {
      setIncomingJob(null);
      return;
    }

    // Check for any existing broadcast orders assigned to this rider
    const checkExisting = async () => {
      const { data } = await supabase
        .from('hw_orders')
        .select('*')
        .eq('rider_id', user.id)
        .eq('status', 'broadcast')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      if (data) setIncomingJob(data);
    };
    checkExisting();

    // Real-time subscription for new broadcast orders
    const sub = supabase
      .channel(`broadcast_jobs_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'hw_orders',
          filter: `rider_id=eq.${user.id}`,
        },
        (payload) => {
          const order = payload.new as Order;
          if (order.status === 'broadcast') {
            setIncomingJob(order);
          } else {
            // If the same incoming job changed status (accepted by someone else / cancelled), dismiss
            setIncomingJob(prev => (prev?.id === order.id ? null : prev));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(sub);
      setIncomingJob(null);
    };
  }, [user, isOnline]);

  const startLocationTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;

    const sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 15000, distanceInterval: 10 },
      async (location) => {
        setCurrentLocation(location);
        if (user) {
          await supabase.from('riders').update({
            lat: location.coords.latitude,
            lng: location.coords.longitude,
          }).eq('id', user.id);
        }
      }
    );
    setLocationSubscription(sub);
  };

  const stopLocationTracking = () => {
    if (locationSubscription) {
      locationSubscription.remove();
      setLocationSubscription(null);
    }
  };

  const toggleOnline = async () => {
    if (!user) return;
    if (!isOnline && !canGoOnline) {
      const { Alert } = await import('react-native');
      Alert.alert(
        'Profile Incomplete',
        'You need approved documents and a linked payout account before going online. Complete your KYC from Profile → Documents.',
        [{ text: 'OK' }]
      );
      return;
    }
    const newStatus = !isOnline;
    // Optimistic update
    setIsOnline(newStatus);
    const { error } = await supabase.from('riders').update({ is_online: newStatus }).eq('id', user.id);
    if (error) {
      // Rollback if the update failed
      setIsOnline(!newStatus);
      const { Alert } = await import('react-native');
      Alert.alert('Error', 'Could not update your status. Please try again.');
      return;
    }
    await refreshRider();
  };

  // Rider accepts the incoming broadcast job
  const acceptJob = async (orderId: string) => {
    if (!user) return;
    // Guard: only accept if the order is still in broadcast status
    const { data: current } = await supabase
      .from('hw_orders')
      .select('status')
      .eq('id', orderId)
      .single();
    if (current?.status !== 'broadcast') {
      setIncomingJob(null);
      const { Alert } = await import('react-native');
      Alert.alert('Job Unavailable', 'This job has already been taken. Stay online for the next one.');
      return;
    }
    const { error } = await supabase
      .from('hw_orders')
      .update({ status: 'assigned', rider_id: user.id })
      .eq('id', orderId)
      .eq('status', 'broadcast'); // double-guard at DB level
    if (error) {
      setIncomingJob(null);
      const { Alert } = await import('react-native');
      Alert.alert('Job Unavailable', 'This job could not be accepted. It may have been assigned to another rider.');
      return;
    }
    setIncomingJob(null);
    setActiveOrderId(orderId);
  };

  // Rider rejects — clear rider_id so dispatcher can reassign
  const rejectJob = async (orderId: string) => {
    if (!user) return;
    await supabase
      .from('hw_orders')
      .update({ status: 'broadcast', rider_id: null })
      .eq('id', orderId);
    setIncomingJob(null);
  };

  return (
    <RiderContext.Provider
      value={{
        isOnline, toggleOnline,
        currentLocation,
        activeOrderId, setActiveOrderId,
        incomingJob, acceptJob, rejectJob,
      }}
    >
      {children}
    </RiderContext.Provider>
  );
}

export function useRider() {
  const context = useContext(RiderContext);
  if (context === undefined) throw new Error('useRider must be used within a RiderProvider');
  return context;
}
