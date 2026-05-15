import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Order } from '@/types';

interface Props {
  job: Order;
  onAccept: () => Promise<void>;
  onReject: () => Promise<void>;
  timeoutSeconds?: number;
}

function currencySymbol(c?: string | null) {
  const map: Record<string, string> = { NGN: '₦', GHS: '₵', USD: '$', GBP: '£' };
  return c ? (map[c.toUpperCase()] ?? c + ' ') : '₦';
}

export function IncomingJobSheet({ job, onAccept, onReject, timeoutSeconds = 30 }: Props) {
  const insets = useSafeAreaInsets();
  const [secondsLeft, setSecondsLeft] = useState(timeoutSeconds);
  const [accepting, setAccepting] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  const slideY = useRef(new Animated.Value(400)).current;
  const timerAnim = useRef(new Animated.Value(1)).current;

  // Slide up on mount
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Animated.spring(slideY, {
      toValue: 0, useNativeDriver: true,
      tension: 60, friction: 10,
    }).start();

    // Countdown bar
    Animated.timing(timerAnim, {
      toValue: 0, duration: timeoutSeconds * 1000,
      useNativeDriver: false,
    }).start();
  }, []);

  // Countdown number
  useEffect(() => {
    if (secondsLeft <= 0) { onReject(); return; }
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  const handleAccept = async () => {
    if (accepting || rejecting) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setAccepting(true);
    await onAccept();
    router.push(`/job/${job.id}`);
  };

  const handleReject = async () => {
    if (accepting || rejecting) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRejecting(true);
    await onReject();
  };

  const sym = currencySymbol(job.currency);

  return (
    <View style={styles.overlay}>
      <Animated.View
        style={[
          styles.sheet,
          { paddingBottom: insets.bottom + 16 },
          { transform: [{ translateY: slideY }] },
        ]}
      >
        {/* Timer bar */}
        <Animated.View
          style={[
            styles.timerBar,
            {
              width: timerAnim.interpolate({
                inputRange: [0, 1], outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.incomingBadge}>
            <View style={styles.incomingDot} />
            <Text style={styles.incomingText}>Incoming Job</Text>
          </View>
          <Text style={styles.countdown}>{secondsLeft}s</Text>
        </View>

        {/* Payout hero */}
        <View style={styles.payoutRow}>
          <Text style={styles.payoutAmt}>{sym}{job.rider_payout?.toFixed(2) ?? '—'}</Text>
          <View style={styles.metaChips}>
            <View style={styles.chip}>
              <Feather name="map-pin" size={12} color="#005CE6" />
              <Text style={styles.chipText}>{job.distance_km ?? '—'} km</Text>
            </View>
            <View style={styles.chip}>
              <Feather name="clock" size={12} color="#005CE6" />
              <Text style={styles.chipText}>{job.eta_minutes ?? '—'} min</Text>
            </View>
          </View>
        </View>

        {/* Route */}
        <View style={styles.routeCard}>
          <View style={styles.routeRow}>
            <View style={[styles.routeDot, { backgroundColor: '#00875A' }]} />
            <View style={styles.routeInfo}>
              <Text style={styles.routeRole}>PICKUP — Customer</Text>
              <Text style={styles.routeAddr} numberOfLines={2}>{job.pickup_address ?? 'Customer location'}</Text>
            </View>
          </View>
          <View style={styles.routeConnector}>
            <View style={styles.routeLine} />
          </View>
          <View style={styles.routeRow}>
            <View style={[styles.routeDot, { backgroundColor: '#F59E0B' }]} />
            <View style={styles.routeInfo}>
              <Text style={styles.routeRole}>DROP-OFF — Merchant</Text>
              <Text style={styles.routeAddr} numberOfLines={2}>{job.merchant_address ?? 'Merchant location'}</Text>
            </View>
          </View>
        </View>

        {/* Buttons */}
        <View style={styles.actions}>
          <Pressable style={styles.rejectBtn} onPress={handleReject} disabled={accepting || rejecting}>
            <Feather name="x" size={22} color="#EF4444" />
            <Text style={styles.rejectText}>{rejecting ? 'Rejecting…' : 'Reject'}</Text>
          </Pressable>

          <Pressable style={styles.acceptBtn} onPress={handleAccept} disabled={accepting || rejecting}>
            <Feather name="check" size={22} color="#FFFFFF" />
            <Text style={styles.acceptText}>{accepting ? 'Accepting…' : 'Accept Job'}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute', left: 0, right: 0, bottom: 0, top: 0,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
    zIndex: 999,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 20, paddingTop: 0,
    overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.18, shadowRadius: 20, elevation: 20,
  },

  // Timer bar at top
  timerBar: {
    height: 4, backgroundColor: '#005CE6',
    borderRadius: 2, marginBottom: 20,
    alignSelf: 'flex-start',
  },

  // Header
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 16,
  },
  incomingBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FFF3E0', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20,
  },
  incomingDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#F59E0B',
  },
  incomingText: { color: '#F59E0B', fontWeight: '800', fontSize: 13 },
  countdown: { color: '#EF4444', fontWeight: '800', fontSize: 18 },

  // Payout
  payoutRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 20,
  },
  payoutAmt: { color: '#071929', fontSize: 38, fontWeight: '900' },
  metaChips: { gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#EDF3FF', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 12,
  },
  chipText: { color: '#005CE6', fontWeight: '700', fontSize: 13 },

  // Route card
  routeCard: {
    backgroundColor: '#F4F9FF', borderRadius: 18,
    borderWidth: 1, borderColor: '#C5D9F5',
    padding: 16, marginBottom: 20,
  },
  routeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  routeDot: { width: 14, height: 14, borderRadius: 7, marginTop: 3, flexShrink: 0 },
  routeInfo: { flex: 1 },
  routeRole: { color: '#4A6B8A', fontSize: 10, fontWeight: '700', letterSpacing: 0.5, marginBottom: 2 },
  routeAddr: { color: '#071929', fontSize: 13, lineHeight: 18 },
  routeConnector: { paddingLeft: 6, paddingVertical: 4 },
  routeLine: { width: 2, height: 16, backgroundColor: '#C5D9F5' },

  // Action buttons
  actions: { flexDirection: 'row', gap: 12 },
  rejectBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 17, borderRadius: 18,
    backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FECACA',
  },
  rejectText: { color: '#EF4444', fontWeight: '800', fontSize: 15 },
  acceptBtn: {
    flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 17, borderRadius: 18,
    backgroundColor: '#00875A',
  },
  acceptText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
});
