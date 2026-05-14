import React, { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet, Text, View, FlatList, RefreshControl, Pressable,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

interface OrderRow {
  id: string;
  rider_payout: number | null;
  delivered_at: string | null;
  currency: string | null;
  pickup_address: string | null;
  delivery_fee: number | null;
}

type Period = 'today' | 'week' | 'month';

function startOf(period: Period): Date {
  const now = new Date();
  if (period === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (period === 'week') {
    const day = now.getDay(); // 0 = Sunday
    const diff = now.getDate() - day;
    return new Date(now.getFullYear(), now.getMonth(), diff);
  }
  // month
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function sum(orders: OrderRow[], from: Date): number {
  return orders
    .filter(o => o.delivered_at && new Date(o.delivered_at) >= from)
    .reduce((s, o) => s + (o.rider_payout ?? 0), 0);
}

function fmt(n: number, currency?: string | null): string {
  const sym = currencySymbol(currency);
  return `${sym}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function currencySymbol(c?: string | null): string {
  if (!c) return '₦';
  const map: Record<string, string> = { NGN: '₦', GHS: '₵', USD: '$', GBP: '£' };
  return map[c.toUpperCase()] ?? c + ' ';
}

function relativeDay(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function EarningsScreen() {
  const { user, profile } = useAuth();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activePeriod, setActivePeriod] = useState<Period>('today');

  const fetchData = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('hw_orders')
      .select('id, rider_payout, delivered_at, currency, pickup_address, delivery_fee')
      .eq('rider_id', user.id)
      .eq('status', 'delivered')
      .order('delivered_at', { ascending: false });
    if (data) setOrders(data);
  }, [user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const onRefresh = async () => { setRefreshing(true); await fetchData(); setRefreshing(false); };

  const currency = profile?.currency ?? orders[0]?.currency ?? 'NGN';

  const todayAmt  = sum(orders, startOf('today'));
  const weekAmt   = sum(orders, startOf('week'));
  const monthAmt  = sum(orders, startOf('month'));
  const allAmt    = orders.reduce((s, o) => s + (o.rider_payout ?? 0), 0);

  const periodFrom = startOf(activePeriod);
  const visibleOrders = orders.filter(o => o.delivered_at && new Date(o.delivered_at) >= periodFrom);

  const PERIODS: { key: Period; label: string; value: number }[] = [
    { key: 'today', label: 'Today',      value: todayAmt  },
    { key: 'week',  label: 'This Week',  value: weekAmt   },
    { key: 'month', label: 'This Month', value: monthAmt  },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Earnings</Text>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>All-time</Text>
          <Text style={styles.totalAmt}>{fmt(allAmt, currency)}</Text>
        </View>
      </View>

      <FlatList
        data={visibleOrders}
        keyExtractor={item => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#005CE6" />}
        ListHeaderComponent={
          <>
            {/* Period tabs */}
            <View style={styles.tabRow}>
              {PERIODS.map(p => (
                <Pressable
                  key={p.key}
                  style={[styles.tab, activePeriod === p.key && styles.tabActive]}
                  onPress={() => setActivePeriod(p.key)}
                >
                  <Text style={[styles.tabLabel, activePeriod === p.key && styles.tabLabelActive]}>
                    {p.label}
                  </Text>
                  <Text style={[styles.tabAmt, activePeriod === p.key && styles.tabAmtActive]}>
                    {fmt(p.value, currency)}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Period summary card */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryBlue} />
              <View style={styles.summaryBody}>
                <Text style={styles.summaryLabel}>
                  {activePeriod === 'today' ? "Today's Earnings" : activePeriod === 'week' ? "This Week's Earnings" : "This Month's Earnings"}
                </Text>
                <Text style={styles.summaryAmt}>{fmt(PERIODS.find(p => p.key === activePeriod)!.value, currency)}</Text>
                <Text style={styles.summaryCount}>
                  {visibleOrders.length} deliver{visibleOrders.length === 1 ? 'y' : 'ies'}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Deliveries</Text>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.orderCard}>
            <View style={styles.orderIcon}>
              <Feather name="package" size={18} color="#005CE6" />
            </View>
            <View style={styles.orderInfo}>
              <Text style={styles.orderAddr} numberOfLines={1}>
                {item.pickup_address ?? 'Delivery'}
              </Text>
              <Text style={styles.orderDate}>
                {item.delivered_at ? relativeDay(item.delivered_at) : '—'}
                {item.delivered_at ? '  ·  ' + new Date(item.delivered_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : ''}
              </Text>
            </View>
            <Text style={styles.orderAmt}>{fmt(item.rider_payout ?? 0, item.currency)}</Text>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="inbox" size={40} color="#C5D9F5" />
            <Text style={styles.emptyText}>No deliveries in this period</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },

  header: { paddingHorizontal: 24, paddingBottom: 16, paddingTop: 12 },
  title: { fontSize: 28, fontWeight: '800', color: '#071929', marginBottom: 4 },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  totalLabel: { color: '#4A6B8A', fontSize: 13 },
  totalAmt: { color: '#005CE6', fontSize: 16, fontWeight: '700' },

  list: { paddingHorizontal: 20, paddingTop: 8 },

  // Period tabs
  tabRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  tab: {
    flex: 1, borderRadius: 16, padding: 14,
    backgroundColor: '#F4F9FF', borderWidth: 1, borderColor: '#C5D9F5',
    alignItems: 'center',
  },
  tabActive: { backgroundColor: '#005CE6', borderColor: '#005CE6' },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#4A6B8A', marginBottom: 4, textTransform: 'uppercase' },
  tabLabelActive: { color: 'rgba(255,255,255,0.8)' },
  tabAmt: { fontSize: 15, fontWeight: '800', color: '#071929' },
  tabAmtActive: { color: '#FFFFFF' },

  // Summary card
  summaryCard: {
    flexDirection: 'row', backgroundColor: '#F4F9FF',
    borderRadius: 20, overflow: 'hidden',
    borderWidth: 1, borderColor: '#C5D9F5', marginBottom: 28,
  },
  summaryBlue: { width: 5, backgroundColor: '#005CE6' },
  summaryBody: { flex: 1, padding: 20 },
  summaryLabel: { color: '#4A6B8A', fontSize: 13, fontWeight: '600', marginBottom: 6 },
  summaryAmt: { color: '#071929', fontSize: 34, fontWeight: '800', marginBottom: 4 },
  summaryCount: { color: '#4A6B8A', fontSize: 13 },

  sectionTitle: { color: '#4A6B8A', fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12 },

  // Order rows
  orderCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: '#F4F9FF', borderRadius: 14,
    padding: 16, marginBottom: 10,
    borderWidth: 1, borderColor: '#EDF3FF',
  },
  orderIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center',
  },
  orderInfo: { flex: 1 },
  orderAddr: { color: '#071929', fontSize: 14, fontWeight: '600', marginBottom: 3 },
  orderDate: { color: '#4A6B8A', fontSize: 12 },
  orderAmt: { color: '#005CE6', fontSize: 16, fontWeight: '800' },

  empty: { alignItems: 'center', marginTop: 48, gap: 12 },
  emptyText: { color: '#4A6B8A', fontSize: 15 },
});
