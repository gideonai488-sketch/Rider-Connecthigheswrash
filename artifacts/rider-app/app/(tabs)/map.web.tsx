import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { paddingTop: insets.top + 67 }]}>
      <Feather name="map" size={48} color="#4A6B8A" />
      <Text style={styles.title}>Map View</Text>
      <Text style={styles.subtitle}>Available on iOS and Android</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 34,
  },
  title: { color: '#071929', fontSize: 20, fontWeight: '600' },
  subtitle: { color: '#4A6B8A', fontSize: 14 },
});
