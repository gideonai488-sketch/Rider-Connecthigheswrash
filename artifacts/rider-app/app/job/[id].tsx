import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MapboxMap from '@/components/MapboxMap';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useRider } from '@/context/RiderContext';
import { supabase } from '@/lib/supabase';
import { Order, OrderItem } from '@/types';

// ── helpers ──────────────────────────────────────────────────────────────────

function openMapsTo(lat: number, lng: number, label: string) {
  const encoded = encodeURIComponent(label);
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&destination_place_id=${encoded}&travelmode=driving`;
  Linking.openURL(url);
}

function currencySymbol(c?: string | null) {
  const map: Record<string, string> = { NGN: '₦', GHS: '₵', USD: '$', GBP: '£' };
  return c ? (map[c.toUpperCase()] ?? c + ' ') : '₦';
}

const STATUS_CONFIG: Record<string, { label: string; color: string; nextLabel: string }> = {
  assigned:        { label: 'Go to Customer — Pickup',     color: '#005CE6', nextLabel: 'Confirm Pickup from Customer' },
  ready_for_rider: { label: 'Go to Kandy Shop — Pickup',  color: '#F59E0B', nextLabel: 'Confirm Pickup from Kandy Shop' },
  picked_up:       { label: 'Head to Merchant — Drop-off', color: '#00875A', nextLabel: 'Mark as Delivered' },
  at_merchant:     { label: 'At Merchant — Awaiting',     color: '#7C3AED', nextLabel: 'Mark as Delivered' },
  broadcast:       { label: 'Waiting for Confirmation',   color: '#6B7280', nextLabel: '' },
};

// ── screen ───────────────────────────────────────────────────────────────────

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { currentLocation } = useRider();
  const insets = useSafeAreaInsets();

  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [customerPhone, setCustomerPhone] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchJob = async () => {
    if (!id) return;
    const [{ data: orderData }, { data: itemsData }] = await Promise.all([
      supabase.from('hw_orders').select('*').eq('id', id).single(),
      supabase.from('hw_order_items').select('*').eq('order_id', id),
    ]);
    if (orderData) {
      setOrder(orderData);
      if (orderData.customer_id) {
        const { data: p } = await supabase
          .from('profiles')
          .select('phone, full_name')
          .eq('id', orderData.customer_id)
          .single();
        setCustomerPhone(p?.phone ?? null);
        setCustomerName(p?.full_name ?? null);
      }
    }
    if (itemsData) setItems(itemsData);
    setLoading(false);
  };

  useEffect(() => {
    fetchJob();
    const sub = supabase
      .channel(`order_detail_${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'hw_orders', filter: `id=eq.${id}` }, fetchJob)
      .subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [id]);

  const updateStatus = async (newStatus: string, stageName: string, note: string) => {
    if (!order || !user) return;
    setActionLoading(true);
    try {
      await supabase.from('hw_orders').update(
        newStatus === 'delivered'
          ? { status: newStatus, delivered_at: new Date().toISOString() }
          : { status: newStatus }
      ).eq('id', order.id);
      await supabase.from('order_tracking').insert({
        order_id: order.id, stage: stageName,
        lat: currentLocation?.coords.latitude ?? order.pickup_lat,
        lng: currentLocation?.coords.longitude ?? order.pickup_lng,
        note,
      });
      await fetchJob();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAction = async () => {
    if (!order) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    switch (order.status) {
      case 'assigned':
        await updateStatus('picked_up', 'picked_up', 'Picked up from customer');
        break;
      case 'ready_for_rider':
        await updateStatus('picked_up', 'picked_up', 'Picked up from Kandy shop');
        break;
      case 'picked_up':
        await uploadProofAndDeliver();
        break;
    }
  };

  const uploadProofAndDeliver = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]) {
      // User cancelled — do NOT deliver without proof
      return;
    }
    if (!user || !order) return;
    setActionLoading(true);
    try {
      const uri = result.assets[0].uri;
      const filename = `${Date.now()}.jpg`;
      const fileExt = uri.split('.').pop()?.toLowerCase() ?? 'jpeg';
      const fileData = { uri, type: `image/${fileExt}`, name: filename } as any;
      await supabase.storage.from('order-proof').upload(`${order.id}/delivered/${filename}`, fileData, { upsert: true });
      await updateStatus('delivered', 'delivered', 'Order delivered');
    } catch (e: any) {
      Alert.alert('Upload Failed', e.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading || !order) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: '#4A6B8A' }}>Loading job details…</Text>
      </View>
    );
  }

  const riderLocation = currentLocation
    ? { lat: currentLocation.coords.latitude, lng: currentLocation.coords.longitude }
    : null;
  const pickupLocation = order.pickup_lat && order.pickup_lng
    ? { lat: order.pickup_lat, lng: order.pickup_lng } : null;
  const merchantLocation = order.merchant_lat && order.merchant_lng
    ? { lat: order.merchant_lat, lng: order.merchant_lng } : null;

  const cfg = STATUS_CONFIG[order.status];
  const sym = currencySymbol(order.currency);
  const isActive = order.status !== 'delivered' && order.status !== 'cancelled';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* ── Back + Chat header ── */}
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={20} color="#071929" />
        </Pressable>
        <Text style={styles.topTitle}>Job Details</Text>
        <Pressable style={styles.chatBtn} onPress={() => router.push(`/chat/${order.id}`)}>
          <Feather name="message-circle" size={18} color="#005CE6" />
          <Text style={styles.chatText}>Chat</Text>
        </Pressable>
      </View>

      {/* ── Live map — rider + pickup (customer) + drop-off (merchant) ── */}
      <View style={styles.mapWrap}>
        <MapboxMap
          riderLocation={riderLocation}
          pickupLocation={pickupLocation}
          merchantLocation={merchantLocation}
        />
        {/* Status banner over map */}
        {cfg && (
          <View style={[styles.statusBanner, { backgroundColor: cfg.color }]}>
            <View style={styles.statusDot} />
            <Text style={styles.statusBannerText}>{cfg.label}</Text>
          </View>
        )}
        {/* Map legend */}
        <View style={styles.mapLegend}>
          <LegendItem color="#005CE6" label="You" />
          <LegendItem color="#00875A" label="Pickup" />
          <LegendItem color="#F59E0B" label="Drop-off" />
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 120 }]}>

        {/* ── Hero stats ── */}
        <View style={styles.heroRow}>
          <View style={[styles.heroCard, { borderColor: '#00875A' }]}>
            <Feather name="dollar-sign" size={16} color="#00875A" style={{ marginBottom: 4 }} />
            <Text style={styles.heroLabel}>Your Payout</Text>
            <Text style={[styles.heroAmt, { color: '#00875A' }]}>
              {sym}{order.rider_payout?.toFixed(2) ?? '—'}
            </Text>
          </View>
          <View style={styles.heroCard}>
            <Feather name="map-pin" size={16} color="#005CE6" style={{ marginBottom: 4 }} />
            <Text style={styles.heroLabel}>Distance</Text>
            <Text style={styles.heroAmt}>{order.distance_km ?? '—'} km</Text>
          </View>
          <View style={styles.heroCard}>
            <Feather name="clock" size={16} color="#005CE6" style={{ marginBottom: 4 }} />
            <Text style={styles.heroLabel}>Est. Time</Text>
            <Text style={styles.heroAmt}>{order.eta_minutes ?? '—'} min</Text>
          </View>
        </View>

        {/* ── Journey: Pickup → Drop-off ── */}
        <Text style={styles.sectionTitle}>Journey</Text>
        <View style={styles.card}>
          {/* Pickup — Customer */}
          <View style={styles.stopCard}>
            <View style={[styles.stopBadge, { backgroundColor: '#E8F5E9' }]}>
              <Feather name="user" size={14} color="#00875A" />
            </View>
            <View style={styles.stopInfo}>
              <Text style={styles.stopRole}>PICKUP — Customer</Text>
              {customerName && <Text style={styles.stopName}>{customerName}</Text>}
              <Text style={styles.stopAddr} numberOfLines={2}>{order.pickup_address ?? 'Location not set'}</Text>
            </View>
            <View style={styles.stopActions}>
              {customerPhone && (
                <Pressable style={styles.iconBtn} onPress={() => Linking.openURL(`tel:${customerPhone}`)}>
                  <Feather name="phone" size={16} color="#005CE6" />
                </Pressable>
              )}
              {pickupLocation && (
                <Pressable
                  style={[styles.iconBtn, styles.iconBtnGreen]}
                  onPress={() => openMapsTo(pickupLocation.lat, pickupLocation.lng, order.pickup_address ?? 'Pickup')}
                >
                  <Feather name="navigation" size={16} color="#00875A" />
                </Pressable>
              )}
            </View>
          </View>

          {/* Route line */}
          <View style={styles.routeLine}>
            <View style={styles.routeDot} />
            <View style={styles.routeTrack} />
            <View style={styles.routeDot} />
          </View>

          {/* Drop-off — Merchant */}
          <View style={styles.stopCard}>
            <View style={[styles.stopBadge, { backgroundColor: '#FFF8E1' }]}>
              <Feather name="shopping-bag" size={14} color="#F59E0B" />
            </View>
            <View style={styles.stopInfo}>
              <Text style={styles.stopRole}>DROP-OFF — Merchant</Text>
              <Text style={styles.stopAddr} numberOfLines={2}>{order.merchant_address ?? 'Location not set'}</Text>
            </View>
            {merchantLocation && (
              <View style={styles.stopActions}>
                <Pressable
                  style={[styles.iconBtn, { backgroundColor: '#FFF8E1' }]}
                  onPress={() => openMapsTo(merchantLocation.lat, merchantLocation.lng, order.merchant_address ?? 'Drop-off')}
                >
                  <Feather name="navigation" size={16} color="#F59E0B" />
                </Pressable>
              </View>
            )}
          </View>
        </View>

        {/* ── Fare breakdown ── */}
        <Text style={styles.sectionTitle}>Fare Breakdown</Text>
        <View style={styles.card}>
          <FareRow label="Delivery Fee" value={`${sym}${order.delivery_fee?.toFixed(2) ?? '—'}`} />
          <View style={styles.divider} />
          <FareRow label="Distance" value={`${order.distance_km ?? '—'} km`} />
          <FareRow label="Est. Time" value={`${order.eta_minutes ?? '—'} min`} />
          <View style={styles.divider} />
          <View style={styles.fareRowTotal}>
            <Text style={styles.fareTotalLabel}>Your Payout (80%)</Text>
            <Text style={styles.fareTotalAmt}>{sym}{order.rider_payout?.toFixed(2) ?? '—'}</Text>
          </View>
        </View>

        {/* ── Order items ── */}
        {items.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Order Items ({items.length})</Text>
            <View style={styles.card}>
              {items.map((item, i) => (
                <View key={item.id}>
                  <View style={styles.itemRow}>
                    <View style={styles.itemQtyBadge}>
                      <Text style={styles.itemQtyText}>{item.quantity}</Text>
                    </View>
                    <Text style={styles.itemName}>{item.service_name}</Text>
                  </View>
                  {i < items.length - 1 && <View style={styles.divider} />}
                </View>
              ))}
            </View>
          </>
        )}

        {/* ── Status badge ── */}
        <View style={{ marginTop: 4, marginBottom: 8 }}>
          <StatusBadge status={order.status} />
        </View>
      </ScrollView>

      {/* ── Action button ── */}
      {isActive && cfg && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: cfg.color }, actionLoading && styles.actionBtnLoading]}
            onPress={handleAction}
            disabled={actionLoading}
          >
            <Text style={styles.actionBtnText}>
              {actionLoading ? 'Updating…' : cfg.nextLabel}
            </Text>
            {!actionLoading && <Feather name="check-circle" size={20} color="#FFFFFF" />}
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ── small helpers ─────────────────────────────────────────────────────────────

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendRow}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

function FareRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fareRow}>
      <Text style={styles.fareLabel}>{label}</Text>
      <Text style={styles.fareValue}>{value}</Text>
    </View>
  );
}

// ── styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },

  // top bar
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#EDF3FF',
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#F4F9FF', alignItems: 'center', justifyContent: 'center',
  },
  topTitle: { fontSize: 17, fontWeight: '700', color: '#071929' },
  chatBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#EDF3FF', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  chatText: { color: '#005CE6', fontWeight: '700', fontSize: 13 },

  // map
  mapWrap: { height: 260, backgroundColor: '#EDF3FF' },
  statusBanner: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 10, paddingHorizontal: 16,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.8)' },
  statusBannerText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  mapLegend: {
    position: 'absolute', top: 10, right: 10,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, gap: 5,
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { color: '#071929', fontSize: 11, fontWeight: '600' },

  // scroll
  scroll: { paddingHorizontal: 16, paddingTop: 16 },
  sectionTitle: {
    color: '#4A6B8A', fontSize: 11, fontWeight: '700',
    letterSpacing: 1, textTransform: 'uppercase',
    marginBottom: 10, marginTop: 4,
  },
  card: {
    backgroundColor: '#F4F9FF', borderRadius: 18,
    borderWidth: 1, borderColor: '#C5D9F5',
    marginBottom: 20, overflow: 'hidden',
  },

  // hero stats
  heroRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  heroCard: {
    flex: 1, backgroundColor: '#F4F9FF', borderRadius: 16,
    padding: 14, alignItems: 'center',
    borderWidth: 1.5, borderColor: '#C5D9F5',
  },
  heroLabel: { color: '#4A6B8A', fontSize: 11, fontWeight: '600', marginBottom: 4 },
  heroAmt: { color: '#071929', fontSize: 18, fontWeight: '800' },

  // journey stops
  stopCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 16,
  },
  stopBadge: {
    width: 36, height: 36, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  stopInfo: { flex: 1 },
  stopRole: { color: '#4A6B8A', fontSize: 10, fontWeight: '700', letterSpacing: 0.6, marginBottom: 2 },
  stopName: { color: '#071929', fontSize: 14, fontWeight: '700', marginBottom: 2 },
  stopAddr: { color: '#071929', fontSize: 13, lineHeight: 18 },
  stopActions: { flexDirection: 'row', gap: 8, flexShrink: 0 },
  iconBtn: {
    width: 36, height: 36, borderRadius: 12,
    backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center',
  },
  iconBtnGreen: { backgroundColor: '#E8F5E9' },

  // route line between stops
  routeLine: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 28, marginVertical: 0,
  },
  routeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#C5D9F5' },
  routeTrack: { flex: 1, height: 1.5, backgroundColor: '#C5D9F5' },

  // fare
  fareRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 16 },
  fareLabel: { color: '#4A6B8A', fontSize: 14 },
  fareValue: { color: '#071929', fontSize: 14, fontWeight: '600' },
  fareRowTotal: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16 },
  fareTotalLabel: { color: '#071929', fontSize: 15, fontWeight: '700' },
  fareTotalAmt: { color: '#00875A', fontSize: 20, fontWeight: '800' },
  divider: { height: 1, backgroundColor: '#EDF3FF', marginHorizontal: 16 },

  // items
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  itemQtyBadge: {
    width: 28, height: 28, borderRadius: 8,
    backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center',
  },
  itemQtyText: { color: '#005CE6', fontWeight: '800', fontSize: 13 },
  itemName: { color: '#071929', fontSize: 14, flex: 1 },

  // footer action
  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: 16, backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: '#EDF3FF',
  },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingVertical: 18, borderRadius: 18,
  },
  actionBtnLoading: { opacity: 0.6 },
  actionBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
