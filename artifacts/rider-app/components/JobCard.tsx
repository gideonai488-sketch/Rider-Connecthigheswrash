import React from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { Order } from '@/types';
import { StatusBadge } from './StatusBadge';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

export function JobCard({ order }: { order: Order }) {
  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/job/${order.id}`);
  };

  return (
    <Pressable onPress={handlePress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.header}>
        <StatusBadge status={order.status} />
        <Text style={styles.price}>{order.currency} {order.rider_payout}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.label}>Pickup</Text>
        <Text style={styles.address} numberOfLines={1}>{order.pickup_address}</Text>
        <View style={styles.spacing} />
        <Text style={styles.label}>Drop-off</Text>
        <Text style={styles.address} numberOfLines={1}>{order.merchant_address}</Text>
      </View>
      <View style={styles.footer}>
        <Text style={styles.footerText}>{order.distance_km} km</Text>
        <Text style={styles.footerText}>•</Text>
        <Text style={styles.footerText}>~{order.eta_minutes} min</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#141525',
    borderWidth: 1,
    borderColor: '#1E2040',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  pressed: {
    opacity: 0.8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  price: {
    color: '#22C55E',
    fontWeight: 'bold',
    fontSize: 16,
  },
  body: {
    marginBottom: 12,
  },
  label: {
    color: '#7B7E99',
    fontSize: 12,
    marginBottom: 4,
  },
  address: {
    color: '#F0F0FA',
    fontSize: 14,
    fontWeight: '500',
  },
  spacing: {
    height: 8,
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#1E2040',
    paddingTop: 12,
  },
  footerText: {
    color: '#7B7E99',
    fontSize: 12,
  },
});