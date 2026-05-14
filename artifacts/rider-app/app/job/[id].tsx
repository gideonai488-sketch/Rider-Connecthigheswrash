import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Order, OrderItem } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useRider } from '@/context/RiderContext';
import { GradientButton } from '@/components/GradientButton';
import { StatusBadge } from '@/components/StatusBadge';
import MapboxMap from '@/components/MapboxMap';
import { Feather } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as ImagePicker from 'expo-image-picker';

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { currentLocation } = useRider();
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [customerPhone, setCustomerPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchJob = async () => {
    if (!id) return;
    const [{ data: orderData }, { data: itemsData }] = await Promise.all([
      supabase.from('hw_orders').select('*').eq('id', id).single(),
      supabase.from('hw_order_items').select('*').eq('order_id', id)
    ]);
    if (orderData) {
      setOrder(orderData);
      if (orderData.customer_id) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('phone')
          .eq('id', orderData.customer_id)
          .single();
        setCustomerPhone(profileData?.phone ?? null);
      }
    }
    if (itemsData) setItems(itemsData);
    setLoading(false);
  };

  useEffect(() => {
    fetchJob();
    const sub = supabase.channel(`order_${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'hw_orders', filter: `id=eq.${id}` }, () => {
        fetchJob();
      }).subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [id]);

  const updateStatus = async (newStatus: string, stageName: string, note: string) => {
    if (!order || !user) return;
    setActionLoading(true);
    try {
      if (newStatus) {
        await supabase.from('hw_orders').update(
          newStatus === 'delivered' ? { status: newStatus, delivered_at: new Date().toISOString() } : { status: newStatus }
        ).eq('id', order.id);
      }
      
      await supabase.from('order_tracking').insert({
        order_id: order.id,
        stage: stageName,
        lat: currentLocation?.coords.latitude || order.pickup_lat,
        lng: currentLocation?.coords.longitude || order.pickup_lng,
        note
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
    switch (order.status) {
      case 'assigned':
        await updateStatus('picked_up', 'picked_up', 'Picked up from customer');
        break;
      case 'ready_for_rider':
        await updateStatus('picked_up', 'picked_up', 'Picked up from merchant');
        break;
      case 'picked_up':
        // Second leg check - simplistic check based on context. 
        // If ready_for_rider happened before, we are in second leg. 
        // Real logic might need better state, but we'll allow Mark Delivered here.
        await uploadProofAndDeliver();
        break;
      default:
        break;
    }
  };

  const uploadProofAndDeliver = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    if (!result.canceled && result.assets && user && order) {
      setActionLoading(true);
      try {
        const uri = result.assets[0].uri;
        const filename = `${Date.now()}.jpg`;
        const path = `${order.id}/delivered/${filename}`;
        const fileExt = uri.split('.').pop()?.toLowerCase() || 'jpeg';
        const fileData = { uri, type: `image/${fileExt}`, name: filename } as any;
        
        await supabase.storage.from('order-proof').upload(path, fileData, { upsert: true });
        await updateStatus('delivered', 'delivered', 'Order delivered');
      } catch (e: any) {
        Alert.alert('Upload Failed', e.message);
      } finally {
        setActionLoading(false);
      }
    } else {
      // Allow without proof for this demo
      await updateStatus('delivered', 'delivered', 'Order delivered (No proof)');
    }
  };

  if (loading || !order) return <View style={styles.container}><Text style={{color:'#fff', padding:24}}>Loading...</Text></View>;

  const canAction = order.status === 'assigned' || order.status === 'ready_for_rider' || (order.status === 'picked_up');
  const actionTitle = order.status === 'assigned' ? 'Confirm Pickup (Customer)' : 
                      order.status === 'ready_for_rider' ? 'Confirm Pickup (Merchant)' : 
                      order.status === 'picked_up' ? 'Mark Delivered (Upload Proof)' : '';

  const riderLocation = currentLocation
    ? { lat: currentLocation.coords.latitude, lng: currentLocation.coords.longitude }
    : null;
  const pickupLocation = order.pickup_lat && order.pickup_lng
    ? { lat: order.pickup_lat, lng: order.pickup_lng } : null;
  const merchantLocation = order.merchant_lat && order.merchant_lng
    ? { lat: order.merchant_lat, lng: order.merchant_lng } : null;

  return (
    <View style={styles.container}>
      {/* Mini route map */}
      <View style={styles.miniMap}>
        <MapboxMap
          riderLocation={riderLocation}
          pickupLocation={pickupLocation}
          merchantLocation={merchantLocation}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <StatusBadge status={order.status} />
          <Pressable style={styles.chatBtn} onPress={() => router.push(`/chat/${order.id}`)}>
            <Feather name="message-circle" size={20} color="#071929" />
            <Text style={styles.chatText}>Chat</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Locations</Text>
        <View style={styles.card}>
          <View style={styles.locationRow}>
            <View style={styles.dot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.locLabel}>Pickup (Customer)</Text>
              <Text style={styles.locAddress}>{order.pickup_address}</Text>
            </View>
            <Pressable
              style={[styles.callBtn, !customerPhone && styles.callBtnDisabled]}
              onPress={() => customerPhone ? Linking.openURL(`tel:${customerPhone}`) : Alert.alert('No number', 'Customer phone number is not available.')}
            >
              <Feather name="phone" size={16} color={customerPhone ? '#005CE6' : '#C5D9F5'} />
            </Pressable>
          </View>
          <View style={styles.line} />
          <View style={styles.locationRow}>
            <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.locLabel}>Drop-off (Merchant)</Text>
              <Text style={styles.locAddress}>{order.merchant_address}</Text>
            </View>
            <Pressable
              style={[styles.callBtn, styles.callBtnDisabled]}
              onPress={() => Alert.alert('No number', 'Merchant phone number is not available.')}
            >
              <Feather name="phone" size={16} color="#C5D9F5" />
            </Pressable>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Fare Breakdown</Text>
        <View style={styles.card}>
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Distance</Text>
            <Text style={styles.fareValue}>{order.distance_km} km</Text>
          </View>
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Est. Time</Text>
            <Text style={styles.fareValue}>{order.eta_minutes} min</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.fareRow}>
            <Text style={styles.fareLabelTotal}>Your Payout</Text>
            <Text style={styles.fareValueTotal}>{order.currency} {order.rider_payout?.toFixed(2)}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Items ({items.length})</Text>
        <View style={styles.card}>
          {items.map((item, i) => (
            <View key={item.id}>
              <View style={styles.itemRow}>
                <Text style={styles.itemQty}>{item.quantity}x</Text>
                <Text style={styles.itemName}>{item.service_name}</Text>
              </View>
              {i < items.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
          {items.length === 0 && <Text style={{color: '#4A6B8A'}}>No items listed.</Text>}
        </View>

      </ScrollView>

      {order.status !== 'delivered' && order.status !== 'cancelled' && (
        <View style={styles.footer}>
          {canAction ? (
             <GradientButton title={actionTitle} onPress={handleAction} loading={actionLoading} />
          ) : (
            <View style={styles.disabledBtn}>
              <Text style={styles.disabledText}>Waiting for next stage...</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  miniMap: { height: 200, backgroundColor: '#EDF3FF' },
  scroll: { padding: 24, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  chatBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EDF3FF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 6 },
  chatText: { color: '#071929', fontWeight: 'bold' },
  sectionTitle: { color: '#071929', fontSize: 18, fontWeight: 'bold', marginBottom: 12, marginTop: 8 },
  card: { backgroundColor: '#F4F9FF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#C5D9F5', marginBottom: 24 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#00875A' },
  line: { width: 2, height: 24, backgroundColor: '#C5D9F5', marginLeft: 5, marginVertical: 4 },
  locLabel: { color: '#4A6B8A', fontSize: 12, marginBottom: 2 },
  locAddress: { color: '#071929', fontSize: 14, fontWeight: '500' },
  callBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,92,230,0.1)', alignItems: 'center', justifyContent: 'center' },
  callBtnDisabled: { backgroundColor: '#EDF3FF' },
  fareRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  fareLabel: { color: '#4A6B8A', fontSize: 14 },
  fareValue: { color: '#071929', fontSize: 14 },
  divider: { height: 1, backgroundColor: '#C5D9F5', marginVertical: 8 },
  fareLabelTotal: { color: '#071929', fontSize: 16, fontWeight: 'bold' },
  fareValueTotal: { color: '#00875A', fontSize: 18, fontWeight: 'bold' },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 12 },
  itemQty: { color: '#005CE6', fontSize: 14, fontWeight: 'bold', width: 24 },
  itemName: { color: '#071929', fontSize: 14, flex: 1 },
  footer: { padding: 24, borderTopWidth: 1, borderTopColor: '#C5D9F5', backgroundColor: '#F4F9FF' },
  disabledBtn: { backgroundColor: '#EDF3FF', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  disabledText: { color: '#4A6B8A', fontWeight: 'bold', fontSize: 16 },
});