import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MapboxMap from '@/components/MapboxMap';
import { useAuth } from '@/context/AuthContext';
import { useRider } from '@/context/RiderContext';
import { supabase } from '@/lib/supabase';
import { Order } from '@/types';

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
        .not('status', 'in', '("delivered","cancelled")')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      setActiveJob(data ?? null);
    };

    fetchJob();
    const sub = supabase
      .channel('hw_orders_map')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'hw_orders',
        filter: `rider_id=eq.${user.id}`,
      }, fetchJob)
      .subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [user]);

  const riderLocation = currentLocation
    ? { lat: currentLocation.coords.latitude, lng: currentLocation.coords.longitude }
    : null;

  const pickupLocation =
    activeJob?.pickup_lat && activeJob?.pickup_lng
      ? { lat: activeJob.pickup_lat, lng: activeJob.pickup_lng }
      : null;

  const merchantLocation =
    activeJob?.merchant_lat && activeJob?.merchant_lng
      ? { lat: activeJob.merchant_lat, lng: activeJob.merchant_lng }
      : null;

  const statusLabel =
    activeJob?.status === 'assigned'       ? 'Head to customer for pickup' :
    activeJob?.status === 'ready_for_rider'? 'Head to Kandy shop for pickup' :
    activeJob?.status === 'picked_up'      ? 'Head to merchant for drop-off' :
    isOnline ? 'Waiting for a job…' : 'You\'re offline';

  return (
    <View style={styles.container}>
      <MapboxMap
        riderLocation={riderLocation}
        pickupLocation={pickupLocation}
        merchantLocation={merchantLocation}
        style={StyleSheet.absoluteFill}
      />

      {/* Status pill */}
      <View style={[styles.pill, { top: insets.top + 12 }]}>
        <View style={[styles.pillDot, { backgroundColor: isOnline ? '#00875A' : '#9CA3AF' }]} />
        <Text style={styles.pillText}>{statusLabel}</Text>
      </View>

      {/* Legend */}
      <View style={[styles.legend, { top: insets.top + 60 }]}>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: '#005CE6' }]} />
          <Text style={styles.legendLabel}>You</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: '#00875A' }]} />
          <Text style={styles.legendLabel}>Customer</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: '#F59E0B' }]} />
          <Text style={styles.legendLabel}>Kandy Shop</Text>
        </View>
      </View>

      {/* Active job card */}
      {activeJob && (
        <Pressable
          style={[styles.jobCard, { bottom: insets.bottom + 90 }]}
          onPress={() => router.push(`/job/${activeJob.id}`)}
        >
          <View style={styles.jobCardHeader}>
            <Text style={styles.jobCardTitle}>
              {activeJob.status === 'picked_up' ? 'Delivering order' : 'Active pickup'}
            </Text>
            <View style={styles.jobCardChevron}>
              <Feather name="chevron-right" size={16} color="#005CE6" />
            </View>
          </View>

          <View style={styles.jobCardRow}>
            <View style={styles.jobCardStat}>
              <Text style={styles.jobCardStatLabel}>Distance</Text>
              <Text style={styles.jobCardStatValue}>{activeJob.distance_km ?? '–'} km</Text>
            </View>
            <View style={styles.jobCardDivider} />
            <View style={styles.jobCardStat}>
              <Text style={styles.jobCardStatLabel}>ETA</Text>
              <Text style={styles.jobCardStatValue}>{activeJob.eta_minutes ?? '–'} min</Text>
            </View>
            <View style={styles.jobCardDivider} />
            <View style={styles.jobCardStat}>
              <Text style={styles.jobCardStatLabel}>Payout</Text>
              <Text style={[styles.jobCardStatValue, { color: '#00875A' }]}>
                {activeJob.currency} {activeJob.rider_payout?.toFixed(2) ?? '–'}
              </Text>
            </View>
          </View>

          {/* Stop sequence */}
          <View style={styles.stops}>
            <View style={styles.stopRow}>
              <View style={[styles.stopDot, { backgroundColor: '#00875A' }]} />
              <Text style={styles.stopText} numberOfLines={1}>{activeJob.pickup_address ?? 'Customer location'}</Text>
            </View>
            <View style={styles.stopLine} />
            <View style={styles.stopRow}>
              <View style={[styles.stopDot, { backgroundColor: '#F59E0B' }]} />
              <Text style={styles.stopText} numberOfLines={1}>{activeJob.merchant_address ?? 'Kandy Shop'}</Text>
            </View>
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EDF3FF' },

  pill: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  pillDot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { color: '#071929', fontWeight: '600', fontSize: 13 },

  legend: {
    position: 'absolute',
    right: 12,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { color: '#071929', fontSize: 12, fontWeight: '500' },

  jobCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    gap: 14,
  },
  jobCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  jobCardTitle: { color: '#071929', fontSize: 16, fontWeight: '700' },
  jobCardChevron: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#EDF3FF',
    alignItems: 'center', justifyContent: 'center',
  },

  jobCardRow: { flexDirection: 'row', alignItems: 'center' },
  jobCardStat: { flex: 1, alignItems: 'center', gap: 2 },
  jobCardStatLabel: { color: '#4A6B8A', fontSize: 11 },
  jobCardStatValue: { color: '#071929', fontSize: 15, fontWeight: '700' },
  jobCardDivider: { width: 1, height: 32, backgroundColor: '#EDF3FF' },

  stops: { gap: 0 },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stopDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  stopText: { color: '#071929', fontSize: 13, flex: 1 },
  stopLine: { width: 1, height: 14, backgroundColor: '#C5D9F5', marginLeft: 4, marginVertical: 2 },
});
