import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';

const STORAGE_KEY = '@notif_prefs_v1';

interface NotifPrefs {
  push: boolean;
  email: boolean;
  sms: boolean;
  ringtone: boolean;
}

const DEFAULTS: NotifPrefs = { push: true, email: false, sms: false, ringtone: true };

export default function NotificationsSettingsScreen() {
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (raw) {
        try { setPrefs(JSON.parse(raw)); } catch { setPrefs(DEFAULTS); }
      } else {
        setPrefs(DEFAULTS);
      }
    });
  }, []);

  const updatePref = async (key: keyof NotifPrefs, value: boolean) => {
    const next = { ...(prefs ?? DEFAULTS), [key]: value };
    setPrefs(next);
    setSaving(true);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSaving(false);
  };

  if (!prefs) {
    return (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color="#005CE6" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {saving && (
        <View style={styles.savingBanner}>
          <ActivityIndicator color="#005CE6" size="small" />
          <Text style={styles.savingText}>Saving…</Text>
        </View>
      )}
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Alerts</Text>
        <View style={styles.card}>
          <Row label="Push Notifications" value={prefs.push} onToggle={v => updatePref('push', v)} />
          <Divider />
          <Row label="Email Notifications" value={prefs.email} onToggle={v => updatePref('email', v)} />
          <Divider />
          <Row label="SMS Notifications" value={prefs.sms} onToggle={v => updatePref('sms', v)} />
        </View>

        <Text style={styles.sectionTitle}>App Sounds</Text>
        <View style={styles.card}>
          <Row label="Order Ringtone" value={prefs.ringtone} onToggle={v => updatePref('ringtone', v)} />
        </View>

        <Text style={styles.hint}>
          Preferences are saved on this device. Push notification delivery depends on your
          device's system notification permission.
        </Text>
      </View>
    </View>
  );
}

function Row({ label, value, onToggle }: { label: string; value: boolean; onToggle: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ true: '#005CE6', false: '#EDF3FF' }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  savingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,92,230,0.06)',
    borderBottomWidth: 1,
    borderBottomColor: '#C5D9F5',
  },
  savingText: { color: '#005CE6', fontSize: 13 },
  content: { padding: 24 },
  sectionTitle: {
    color: '#4A6B8A',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 20,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: { backgroundColor: '#F4F9FF', borderRadius: 16, borderWidth: 1, borderColor: '#C5D9F5' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  divider: { height: 1, backgroundColor: '#C5D9F5', marginHorizontal: 16 },
  label: { color: '#071929', fontSize: 16 },
  hint: { color: '#4A6B8A', fontSize: 12, lineHeight: 18, marginTop: 24, textAlign: 'center' },
});
