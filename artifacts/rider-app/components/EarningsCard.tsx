import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export function EarningsCard({ label, amount, currency }: { label: string; amount: number; currency: string }) {
  return (
    <View style={styles.card}>
      <View style={styles.gradientLine} />
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.amount}>{currency} {amount.toFixed(2)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#141525',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E2040',
    overflow: 'hidden',
    flex: 1,
  },
  gradientLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#6C6FF5', // fallback
  },
  label: {
    color: '#7B7E99',
    fontSize: 12,
    marginBottom: 8,
  },
  amount: {
    color: '#F0F0FA',
    fontSize: 20,
    fontWeight: 'bold',
  },
});