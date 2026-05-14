import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GradientButton } from '@/components/GradientButton';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

const VEHICLE_TYPES = [
  { label: 'Motorcycle', icon: 'zap' },
  { label: 'Bicycle', icon: 'activity' },
  { label: 'Car', icon: 'navigation' },
  { label: 'Van', icon: 'truck' },
];

export default function VehicleScreen() {
  const { user, rider, refreshRider } = useAuth();
  const [vehicleType, setVehicleType] = useState(rider?.vehicle_type ?? '');
  const [plateNumber, setPlateNumber] = useState(rider?.plate_number ?? '');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!user) return;
    if (!vehicleType) {
      Alert.alert('Required', 'Please select a vehicle type.');
      return;
    }
    setLoading(true);
    const { error } = await supabase
      .from('riders')
      .update({ vehicle_type: vehicleType, plate_number: plateNumber })
      .eq('id', user.id);
    setLoading(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      await refreshRider();
      Alert.alert('Saved', 'Vehicle info updated.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Vehicle Type */}
      <Text style={styles.sectionLabel}>Vehicle Type</Text>
      <View style={styles.typesGrid}>
        {VEHICLE_TYPES.map(v => {
          const selected = vehicleType === v.label;
          return (
            <Pressable
              key={v.label}
              style={[styles.typeCard, selected && styles.typeCardSelected]}
              onPress={() => { Haptics.selectionAsync(); setVehicleType(v.label); }}
            >
              <Feather
                name={v.icon as any}
                size={28}
                color={selected ? '#005CE6' : '#4A6B8A'}
              />
              <Text style={[styles.typeLabel, selected && styles.typeLabelSelected]}>
                {v.label}
              </Text>
              {selected && (
                <View style={styles.checkBadge}>
                  <Feather name="check" size={10} color="#FFFFFF" />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Plate Number */}
      <Text style={styles.sectionLabel}>Plate Number</Text>
      <View style={styles.inputWrap}>
        <Feather name="credit-card" size={18} color="#4A6B8A" style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="e.g. LND 123 AA"
          placeholderTextColor="#4A6B8A"
          value={plateNumber}
          onChangeText={setPlateNumber}
          autoCapitalize="characters"
        />
      </View>

      {/* Current values reminder */}
      {(rider?.vehicle_type || rider?.plate_number) && (
        <View style={styles.currentCard}>
          <Feather name="info" size={14} color="#4A6B8A" />
          <Text style={styles.currentText}>
            Current: {rider?.vehicle_type ?? '—'} · {rider?.plate_number ?? '—'}
          </Text>
        </View>
      )}

      <View style={{ marginTop: 32 }}>
        <GradientButton title="Save Vehicle Info" onPress={handleSave} loading={loading} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 20, paddingBottom: 60 },

  sectionLabel: {
    color: '#4A6B8A',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
    marginTop: 8,
  },

  typesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 28,
  },
  typeCard: {
    flex: 1,
    minWidth: '44%',
    backgroundColor: '#F4F9FF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#C5D9F5',
    padding: 20,
    alignItems: 'center',
    gap: 10,
    position: 'relative',
  },
  typeCardSelected: {
    borderColor: '#005CE6',
    backgroundColor: 'rgba(0,92,230,0.08)',
  },
  typeLabel: {
    color: '#4A6B8A',
    fontSize: 14,
    fontWeight: '600',
  },
  typeLabelSelected: {
    color: '#071929',
  },
  checkBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#005CE6',
    alignItems: 'center',
    justifyContent: 'center',
  },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F9FF',
    borderWidth: 1.5,
    borderColor: '#C5D9F5',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
    gap: 12,
  },
  inputIcon: { flexShrink: 0 },
  input: { flex: 1, color: '#071929', fontSize: 16 },

  currentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,92,230,0.06)',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,92,230,0.15)',
    marginTop: 4,
  },
  currentText: { color: '#4A6B8A', fontSize: 13 },
});
