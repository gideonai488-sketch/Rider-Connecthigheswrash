import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const STATUS_COLORS: Record<string, string> = {
  assigned: '#6C6FF5',
  picked_up: '#3B82F6',
  washing: '#F59E0B',
  ready_for_rider: '#22C55E',
  delivered: '#10B981',
  broadcast: '#9CA3AF',
  cancelled: '#EF4444',
};

export function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLORS[status] || '#9CA3AF';
  const label = status.replace(/_/g, ' ').toUpperCase();

  return (
    <View style={[styles.badge, { backgroundColor: color }]}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  text: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
});