import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, Platform } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useRider } from '@/context/RiderContext';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Order } from '@/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function MapScreen() {
  const { currentLocation, isOnline } = useRider();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [activeJob, setActiveJob] = useState<Order | null>(null);

  useEffect(() => {
    if (!user) return;
    const fetchJob = async () => {
      const { data } = await supabase
        .from('hw_orders')
        .select('*')
        .eq('rider_id', user.id)
        .neq('status', 'delivered')
        .neq('status', 'cancelled')
        .limit(1)
        .single();
      setActiveJob(data || null);
    };
    
    fetchJob();
    const sub = supabase.channel('hw_orders_map')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hw_orders', filter: `rider_id=eq.${user.id}` }, () => fetchJob())
      .subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [user]);

  const mapRegion = currentLocation ? {
    latitude: currentLocation.coords.latitude,
    longitude: currentLocation.coords.longitude,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  } : undefined;

  const showJobElements = activeJob && activeJob.pickup_lat && activeJob.pickup_lng && activeJob.merchant_lat && activeJob.merchant_lng;

  // Do not crash on Web
  if (Platform.OS === 'web') {
    return <View style={styles.container}><Text style={{color: '#fff', textAlign: 'center', marginTop: 100}}>Map not supported on Web</Text></View>;
  }

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        region={mapRegion}
        showsUserLocation
        showsMyLocationButton
        mapType="standard"
        userInterfaceStyle="dark"
      >
        {showJobElements && (
          <>
            <Marker coordinate={{ latitude: activeJob.pickup_lat!, longitude: activeJob.pickup_lng! }} pinColor="green" title="Pickup" />
            <Marker coordinate={{ latitude: activeJob.merchant_lat!, longitude: activeJob.merchant_lng! }} pinColor="orange" title="Merchant" />
            {currentLocation && (
              <Polyline 
                coordinates={[
                  { latitude: currentLocation.coords.latitude, longitude: currentLocation.coords.longitude },
                  { latitude: activeJob.pickup_lat!, longitude: activeJob.pickup_lng! },
                  { latitude: activeJob.merchant_lat!, longitude: activeJob.merchant_lng! }
                ]}
                strokeColor="#00BFFF"
                strokeWidth={4}
              />
            )}
          </>
        )}
      </MapView>

      {!activeJob && (
        <View style={[styles.overlay, { top: insets.top + 20 }]}>
          <Text style={styles.overlayText}>{isOnline ? 'Waiting for jobs...' : 'You are offline'}</Text>
        </View>
      )}

      {activeJob && (
        <View style={[styles.jobCard, { bottom: insets.bottom + 90 }]}>
          <Text style={styles.jobTitle}>{activeJob.status === 'assigned' ? 'Head to Customer' : 'Head to Merchant'}</Text>
          <Text style={styles.jobText}>Distance: {activeJob.distance_km} km</Text>
          <Text style={styles.jobText}>ETA: ~{activeJob.eta_minutes} min</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020D1C' },
  overlay: { position: 'absolute', alignSelf: 'center', backgroundColor: '#051828', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#0D3362' },
  overlayText: { color: '#EEF5FF', fontWeight: 'bold' },
  jobCard: { position: 'absolute', left: 24, right: 24, backgroundColor: '#051828', padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#0D3362' },
  jobTitle: { color: '#00BFFF', fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  jobText: { color: '#EEF5FF', fontSize: 14, marginBottom: 4 },
});