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
    backgroundColor: '#F4F9FF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#C5D9F5',
    overflow: 'hidden',
    flex: 1,
  },
  gradientLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#005CE6', // fallback
  },
  label: {
    color: '#4A6B8A',
    fontSize: 12,
    marginBottom: 8,
  },
  amount: {
    color: '#071929',
    fontSize: 20,
    fontWeight: 'bold',
  },
});