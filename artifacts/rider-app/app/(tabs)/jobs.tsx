import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, Pressable, RefreshControl } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { JobCard } from '@/components/JobCard';
import { Order } from '@/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

export default function JobsScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<'active' | 'completed'>('active');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = async () => {
    if (!user) return;
    setLoading(true);
    let query = supabase.from('hw_orders').select('*').eq('rider_id', user.id).order('created_at', { ascending: false });
    
    if (filter === 'active') {
      query = query.neq('status', 'delivered').neq('status', 'cancelled');
    } else {
      query = query.eq('status', 'delivered');
    }
    
    const { data } = await query;
    if (data) setOrders(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();
    if (user) {
      const sub = supabase.channel('hw_orders_jobs')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'hw_orders', filter: `rider_id=eq.${user.id}` }, () => {
          fetchOrders();
        }).subscribe();
      return () => { supabase.removeChannel(sub); };
    }
  }, [user, filter]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Jobs</Text>
      </View>
      
      <View style={styles.tabsRow}>
        <Pressable style={[styles.tab, filter === 'active' && styles.activeTab]} onPress={() => setFilter('active')}>
          <Text style={[styles.tabText, filter === 'active' && styles.activeTabText]}>Active</Text>
        </Pressable>
        <Pressable style={[styles.tab, filter === 'completed' && styles.activeTab]} onPress={() => setFilter('completed')}>
          <Text style={[styles.tabText, filter === 'completed' && styles.activeTabText]}>Completed</Text>
        </Pressable>
      </View>

      <FlatList
        data={orders}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <JobCard order={item} />}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C6FF5" />}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyState}>
              <Feather name={filter === 'active' ? 'briefcase' : 'check-circle'} size={48} color="#1E2040" style={styles.emptyIcon} />
              <Text style={styles.emptyTitle}>No {filter} jobs</Text>
              <Text style={styles.emptyText}>
                {filter === 'active' ? "You don't have any active jobs right now." : "You haven't completed any jobs yet."}
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  header: { padding: 24, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#F0F0FA' },
  tabsRow: { flexDirection: 'row', paddingHorizontal: 24, marginBottom: 16, gap: 12 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', backgroundColor: '#141525', borderRadius: 24, borderWidth: 1, borderColor: '#1E2040' },
  activeTab: { backgroundColor: '#6C6FF5', borderColor: '#6C6FF5' },
  tabText: { color: '#7B7E99', fontWeight: 'bold' },
  activeTabText: { color: '#FFFFFF' },
  list: { padding: 24, paddingTop: 8 },
  emptyState: { alignItems: 'center', justifyContent: 'center', padding: 40, marginTop: 40 },
  emptyIcon: { marginBottom: 16 },
  emptyTitle: { color: '#F0F0FA', fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  emptyText: { color: '#7B7E99', textAlign: 'center' },
});