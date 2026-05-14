import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useRider } from '@/context/RiderContext';
import { supabase } from '@/lib/supabase';
import { OnlineToggle } from '@/components/OnlineToggle';
import { JobCard } from '@/components/JobCard';
import { Order } from '@/types';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientButton } from '@/components/GradientButton';
import { router } from 'expo-router';

export default function HomeScreen() {
  const { user, profile, rider } = useAuth();
  const { isOnline, toggleOnline } = useRider();
  const insets = useSafeAreaInsets();
  
  const [activeJob, setActiveJob] = useState<Order | null>(null);
  const [todayEarnings, setTodayEarnings] = useState(0);
  const [totalDeliveries, setTotalDeliveries] = useState(0);
  
  useEffect(() => {
    if (!user) return;
    
    const fetchData = async () => {
      const { data: job } = await supabase
        .from('hw_orders')
        .select('*')
        .eq('rider_id', user.id)
        .neq('status', 'delivered')
        .neq('status', 'cancelled')
        .limit(1)
        .single();
        
      if (job) setActiveJob(job);
      else setActiveJob(null);

      const todayStr = new Date().toISOString().split('T')[0];
      const { data: deliveries } = await supabase
        .from('hw_orders')
        .select('rider_payout')
        .eq('rider_id', user.id)
        .eq('status', 'delivered')
        .gte('delivered_at', todayStr);
        
      if (deliveries) {
        setTotalDeliveries(deliveries.length);
        const earnings = deliveries.reduce((sum, d) => sum + (d.rider_payout || 0), 0);
        setTodayEarnings(earnings);
      }
    };
    
    fetchData();
    
    const sub = supabase.channel('hw_orders_home')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hw_orders', filter: `rider_id=eq.${user.id}` }, () => {
        fetchData();
      }).subscribe();
      
    return () => { supabase.removeChannel(sub); };
  }, [user]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 }]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Good morning,</Text>
          <Text style={styles.name}>{profile?.full_name || 'Rider'}</Text>
        </View>
        <OnlineToggle isOnline={isOnline} onToggle={toggleOnline} />
      </View>
      
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Today's Earnings</Text>
          <Text style={styles.statValue}>${todayEarnings.toFixed(2)}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Deliveries Today</Text>
          <Text style={styles.statValue}>{totalDeliveries}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Rating</Text>
          <View style={styles.ratingRow}>
            <Feather name="star" size={16} color="#F59E0B" />
            <Text style={styles.statValue}>{rider?.rating?.toFixed(1) || '5.0'}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Active Job</Text>
      
      {activeJob ? (
        <JobCard order={activeJob} />
      ) : (
        <View style={styles.emptyState}>
          <Feather name="map" size={48} color="#1E2040" style={styles.emptyIcon} />
          <Text style={styles.emptyTitle}>No active job</Text>
          <Text style={styles.emptyText}>
            {isOnline ? 'Waiting for incoming requests...' : 'Toggle online to receive jobs'}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  content: { padding: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 },
  greeting: { color: '#7B7E99', fontSize: 16 },
  name: { color: '#F0F0FA', fontSize: 24, fontWeight: 'bold' },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 32 },
  statCard: { flex: 1, backgroundColor: '#141525', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#1E2040' },
  statLabel: { color: '#7B7E99', fontSize: 12, marginBottom: 8 },
  statValue: { color: '#F0F0FA', fontSize: 18, fontWeight: 'bold' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sectionTitle: { color: '#F0F0FA', fontSize: 20, fontWeight: 'bold', marginBottom: 16 },
  emptyState: { alignItems: 'center', justifyContent: 'center', padding: 40, backgroundColor: '#141525', borderRadius: 16, borderWidth: 1, borderColor: '#1E2040', borderStyle: 'dashed' },
  emptyIcon: { marginBottom: 16 },
  emptyTitle: { color: '#F0F0FA', fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  emptyText: { color: '#7B7E99', textAlign: 'center' },
});