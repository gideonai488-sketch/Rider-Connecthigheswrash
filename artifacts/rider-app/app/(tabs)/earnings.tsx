import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, RefreshControl, Modal, TextInput, Alert, Pressable } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Payout } from '@/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GradientButton } from '@/components/GradientButton';
import { EarningsCard } from '@/components/EarningsCard';

export default function EarningsScreen() {
  const { user, profile } = useAuth();
  const insets = useSafeAreaInsets();
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [totalEarned, setTotalEarned] = useState(0);
  const [monthEarned, setMonthEarned] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [requesting, setRequesting] = useState(false);

  const fetchData = async () => {
    if (!user) return;
    
    // Fetch payouts
    const { data: payoutsData } = await supabase.from('payouts').select('*').eq('rider_id', user.id).order('created_at', { ascending: false });
    if (payoutsData) setPayouts(payoutsData);

    // Fetch stats
    const { data: orders } = await supabase.from('hw_orders').select('rider_payout, delivered_at').eq('rider_id', user.id).eq('status', 'delivered');
    if (orders) {
      const total = orders.reduce((sum, o) => sum + (o.rider_payout || 0), 0);
      setTotalEarned(total);
      
      const thisMonth = new Date().getMonth();
      const monthTotal = orders.filter(o => o.delivered_at && new Date(o.delivered_at).getMonth() === thisMonth).reduce((sum, o) => sum + (o.rider_payout || 0), 0);
      setMonthEarned(monthTotal);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleRequestPayout = async () => {
    if (!payoutAmount || isNaN(Number(payoutAmount))) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    setRequesting(true);
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    const baseUrl = process.env.EXPO_PUBLIC_EDGE_FUNCTIONS_BASE_URL;

    if (baseUrl && token) {
      try {
        const res = await fetch(`${baseUrl}/request-payout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ amount: Number(payoutAmount), currency: profile?.currency ?? 'USD' })
        });
        if (res.ok) {
          Alert.alert('Success', 'Payout requested successfully');
          setShowPayoutModal(false);
          setPayoutAmount('');
          fetchData();
        } else {
          const err = await res.json();
          throw new Error(err.error || 'Request failed');
        }
      } catch (e: any) {
        Alert.alert('Error', e.message);
      }
    } else {
      Alert.alert('Error', 'Configuration error');
    }
    setRequesting(false);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Earnings</Text>
      </View>

      <FlatList
        data={payouts}
        keyExtractor={item => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#005CE6" />}
        ListHeaderComponent={
          <>
            <View style={styles.statsRow}>
              <EarningsCard label="Total Earned" amount={totalEarned} currency="$" />
              <EarningsCard label="This Month" amount={monthEarned} currency="$" />
            </View>
            <View style={{ marginBottom: 32 }}>
              <GradientButton title="Request Payout" onPress={() => setShowPayoutModal(true)} />
            </View>
            <Text style={styles.sectionTitle}>Payout History</Text>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.payoutCard}>
            <View>
              <Text style={styles.payoutAmount}>{item.currency} {item.amount.toFixed(2)}</Text>
              <Text style={styles.payoutDate}>{new Date(item.created_at).toLocaleDateString()}</Text>
            </View>
            <View style={[styles.badge, item.status === 'completed' ? styles.badgeSuccess : styles.badgePending]}>
              <Text style={[styles.badgeText, item.status === 'completed' ? styles.badgeTextSuccess : styles.badgeTextPending]}>
                {item.status.toUpperCase()}
              </Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No payouts requested yet.</Text>
        }
      />

      <Modal visible={showPayoutModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Request Payout</Text>
            <TextInput
              style={styles.input}
              placeholder="Amount (e.g. 50)"
              placeholderTextColor="#4A6B8A"
              keyboardType="numeric"
              value={payoutAmount}
              onChangeText={setPayoutAmount}
            />
            <View style={{ marginTop: 24, gap: 12 }}>
              <GradientButton title="Submit Request" onPress={handleRequestPayout} loading={requesting} />
              <Pressable style={styles.cancelBtn} onPress={() => setShowPayoutModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { padding: 24, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#071929' },
  list: { padding: 24 },
  statsRow: { flexDirection: 'row', gap: 16, marginBottom: 24 },
  sectionTitle: { color: '#071929', fontSize: 20, fontWeight: 'bold', marginBottom: 16 },
  payoutCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F4F9FF', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#C5D9F5', marginBottom: 12 },
  payoutAmount: { color: '#071929', fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  payoutDate: { color: '#4A6B8A', fontSize: 12 },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  badgeSuccess: { backgroundColor: 'rgba(34, 197, 94, 0.2)' },
  badgePending: { backgroundColor: 'rgba(245, 158, 11, 0.2)' },
  badgeText: { fontSize: 10, fontWeight: 'bold' },
  badgeTextSuccess: { color: '#00875A' },
  badgeTextPending: { color: '#F59E0B' },
  emptyText: { color: '#4A6B8A', textAlign: 'center', marginTop: 32 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#F4F9FF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  modalTitle: { color: '#071929', fontSize: 20, fontWeight: 'bold', marginBottom: 16 },
  input: { backgroundColor: '#EDF3FF', borderWidth: 1, borderColor: '#C5D9F5', borderRadius: 12, padding: 16, color: '#071929', fontSize: 16 },
  cancelBtn: { alignItems: 'center', paddingVertical: 16 },
  cancelText: { color: '#EF4444', fontWeight: 'bold', fontSize: 16 },
});