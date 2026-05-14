import React, { useState } from 'react';
import { StyleSheet, Text, View, Switch } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function NotificationsSettingsScreen() {
  const insets = useSafeAreaInsets();
  const [push, setPush] = useState(true);
  const [email, setEmail] = useState(false);
  const [sms, setSms] = useState(false);
  const [ringtone, setRingtone] = useState(true);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Push Notifications</Text>
            <Switch value={push} onValueChange={setPush} trackColor={{ true: '#6C6FF5', false: '#1A1C35' }} />
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.label}>Email Notifications</Text>
            <Switch value={email} onValueChange={setEmail} trackColor={{ true: '#6C6FF5', false: '#1A1C35' }} />
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.label}>SMS Notifications</Text>
            <Switch value={sms} onValueChange={setSms} trackColor={{ true: '#6C6FF5', false: '#1A1C35' }} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>App Sounds</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Order Ringtone</Text>
            <Switch value={ringtone} onValueChange={setRingtone} trackColor={{ true: '#6C6FF5', false: '#1A1C35' }} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  content: { padding: 24 },
  sectionTitle: { color: '#7B7E99', fontSize: 14, fontWeight: 'bold', marginBottom: 8, marginTop: 24, textTransform: 'uppercase' },
  card: { backgroundColor: '#141525', borderRadius: 16, borderWidth: 1, borderColor: '#1E2040' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  divider: { height: 1, backgroundColor: '#1E2040', marginHorizontal: 16 },
  label: { color: '#F0F0FA', fontSize: 16 },
});