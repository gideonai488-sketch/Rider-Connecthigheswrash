import React, { createContext, useContext, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { supabase } from '@/lib/supabase';
import { useAuth } from './AuthContext';

interface RiderContextType {
  isOnline: boolean;
  toggleOnline: () => Promise<void>;
  currentLocation: Location.LocationObject | null;
  activeOrderId: string | null;
  setActiveOrderId: (id: string | null) => void;
}

const RiderContext = createContext<RiderContextType | undefined>(undefined);

export function RiderProvider({ children }: { children: React.ReactNode }) {
  const { user, rider, refreshRider } = useAuth();
  const [isOnline, setIsOnline] = useState(rider?.is_online ?? false);
  const [currentLocation, setCurrentLocation] = useState<Location.LocationObject | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [locationSubscription, setLocationSubscription] = useState<Location.LocationSubscription | null>(null);

  useEffect(() => {
    if (rider) {
      setIsOnline(rider.is_online);
    }
  }, [rider]);

  useEffect(() => {
    if (isOnline && user) {
      startLocationTracking();
    } else {
      stopLocationTracking();
    }

    return () => {
      stopLocationTracking();
    };
  }, [isOnline, user]);

  const startLocationTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      console.warn('Location permission denied');
      return;
    }

    const sub = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: 15000,
        distanceInterval: 10,
      },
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
    const newStatus = !isOnline;
    setIsOnline(newStatus);
    await supabase.from('riders').update({ is_online: newStatus }).eq('id', user.id);
    await refreshRider();
  };

  return (
    <RiderContext.Provider value={{ isOnline, toggleOnline, currentLocation, activeOrderId, setActiveOrderId }}>
      {children}
    </RiderContext.Provider>
  );
}

export function useRider() {
  const context = useContext(RiderContext);
  if (context === undefined) {
    throw new Error('useRider must be used within a RiderProvider');
  }
  return context;
}
