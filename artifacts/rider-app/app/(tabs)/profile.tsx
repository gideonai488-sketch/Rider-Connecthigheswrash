import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

type StatusKind = 'approved' | 'pending' | 'rejected' | 'missing';

const STATUS_COLOR: Record<StatusKind, string> = {
  approved: '#00E5A0',
  pending: '#F59E0B',
  rejected: '#EF4444',
  missing: '#4A8AAA',
};

function StatusPill({ status }: { status: StatusKind }) {
  const color = STATUS_COLOR[status];
  return (
    <View style={[pill.wrap, { backgroundColor: `${color}22` }]}>
      <Text style={[pill.text, { color }]}>{status.toUpperCase()}</Text>
    </View>
  );
}

const pill = StyleSheet.create({
  wrap: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  text: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
});

function SettingRow({ icon, label, onPress, danger }: { icon: string; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable
      style={styles.settingRow}
      onPress={() => { Haptics.selectionAsync(); onPress(); }}
    >
      <View style={styles.settingLeft}>
        <Feather name={icon as any} size={20} color={danger ? '#EF4444' : '#4A8AAA'} />
        <Text style={[styles.settingText, danger && { color: '#EF4444' }]}>{label}</Text>
      </View>
      <Feather name="chevron-right" size={20} color={danger ? '#EF4444' : '#163C60'} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { profile, rider, riderDocuments, payoutAccounts, signOut, user } = useAuth();
  const insets = useSafeAreaInsets();

  const getDocStatus = (kind: string): StatusKind => {
    const doc = riderDocuments.find(d => d.kind === kind);
    if (!doc) return 'missing';
    return doc.status as StatusKind;
  };

  const handleSignOut = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/welcome');
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all associated data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete My Account',
          style: 'destructive',
          onPress: async () => {
            try {
              const { data: { session } } = await supabase.auth.getSession();
              if (session?.access_token) {
                await fetch(
                  `${process.env.EXPO_PUBLIC_EDGE_FUNCTIONS_BASE_URL}/delete-account`,
                  {
                    method: 'POST',
                    headers: {
                      Authorization: `Bearer ${session.access_token}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({}),
                  }
                );
              }
              await signOut();
              router.replace('/welcome');
            } catch {
              await signOut();
              router.replace('/welcome');
            }
          },
        },
      ]
    );
  };

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'R';

  const docLabels: Record<string, string> = {
    license: "Driver's License",
    id: 'National ID',
    vehicle: 'Vehicle Registration',
    insurance: 'Insurance',
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 100 }}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          {rider?.is_online && <View style={styles.onlineDot} />}
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.name}>{profile?.full_name ?? 'Rider'}</Text>
          <Text style={styles.email}>{profile?.email}</Text>
          <View style={styles.ratingRow}>
            <Feather name="star" size={13} color="#F59E0B" />
            <Text style={styles.ratingText}>{rider?.rating?.toFixed(1) ?? '5.0'}</Text>
            <Text style={styles.ratingLabel}>Rating</Text>
          </View>
        </View>
      </View>

      {/* Vehicle Info */}
      <Text style={styles.sectionTitle}>Vehicle</Text>
      <View style={styles.card}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Type</Text>
          <Text style={styles.infoValue}>{rider?.vehicle_type ?? 'Not set'}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Plate Number</Text>
          <Text style={styles.infoValue}>{rider?.plate_number ?? 'Not set'}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>City</Text>
          <Text style={styles.infoValue}>{profile?.city ?? 'Not set'}</Text>
        </View>
      </View>

      {/* KYC Documents */}
      <Text style={styles.sectionTitle}>KYC Documents</Text>
      <View style={styles.card}>
        {(['license', 'id', 'vehicle', 'insurance'] as const).map((kind, idx, arr) => (
          <React.Fragment key={kind}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>{docLabels[kind]}</Text>
              <StatusPill status={getDocStatus(kind)} />
            </View>
            {idx < arr.length - 1 && <View style={styles.divider} />}
          </React.Fragment>
        ))}
      </View>

      {/* Payout Accounts */}
      <Text style={styles.sectionTitle}>Payout Accounts</Text>
      <View style={styles.card}>
        {payoutAccounts.length === 0 ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>No accounts linked</Text>
            <Pressable onPress={() => router.push('/settings/payouts')}>
              <Text style={{ color: '#00BFFF', fontSize: 14, fontWeight: '600' }}>Add</Text>
            </Pressable>
          </View>
        ) : (
          payoutAccounts.map((acc, idx) => (
            <React.Fragment key={acc.id}>
              <View style={styles.infoRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoValue}>{acc.bank_name}</Text>
                  <Text style={styles.infoLabel}>****{acc.account_number.slice(-4)}</Text>
                </View>
                {acc.is_default && (
                  <View style={styles.defaultBadge}>
                    <Text style={styles.defaultText}>Default</Text>
                  </View>
                )}
              </View>
              {idx < payoutAccounts.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          ))
        )}
      </View>

      {/* Settings */}
      <Text style={styles.sectionTitle}>Settings</Text>
      <View style={styles.card}>
        <SettingRow icon="zap" label="Vehicle Info" onPress={() => router.push('/settings/vehicle')} />
        <View style={styles.divider} />
        <SettingRow icon="file-text" label="KYC Documents" onPress={() => router.push('/settings/kyc')} />
        <View style={styles.divider} />
        <SettingRow icon="credit-card" label={`Payout Accounts (${payoutAccounts.length})`} onPress={() => router.push('/settings/payouts')} />
        <View style={styles.divider} />
        <SettingRow icon="bell" label="Notifications" onPress={() => router.push('/settings/notifications')} />
        <View style={styles.divider} />
        <SettingRow icon="user" label="Edit Account" onPress={() => router.push('/settings/account')} />
      </View>

      {/* Sign Out */}
      <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
        <Feather name="log-out" size={18} color="#EF4444" />
        <Text style={styles.signOutText}>Sign Out</Text>
      </Pressable>

      {/* Delete Account */}
      <Pressable style={styles.deleteBtn} onPress={handleDeleteAccount}>
        <Feather name="trash-2" size={18} color="#EF4444" />
        <Text style={styles.deleteText}>Delete Account</Text>
      </Pressable>

      <Text style={styles.versionText}>Highest Wash Rider v1.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020D1C' },

  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, marginBottom: 28 },
  avatarWrap: { position: 'relative', marginRight: 16 },
  avatar: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#00BFFF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFF', fontSize: 26, fontWeight: '700' },
  onlineDot: { position: 'absolute', bottom: 2, right: 2, width: 14, height: 14, borderRadius: 7, backgroundColor: '#00E5A0', borderWidth: 2, borderColor: '#020D1C' },
  headerInfo: { flex: 1 },
  name: { color: '#EEF5FF', fontSize: 20, fontWeight: '700', marginBottom: 2 },
  email: { color: '#4A8AAA', fontSize: 13, marginBottom: 8 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { color: '#F59E0B', fontSize: 14, fontWeight: '700' },
  ratingLabel: { color: '#4A8AAA', fontSize: 13 },

  sectionTitle: { color: '#4A8AAA', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10, marginTop: 4, paddingHorizontal: 24 },
  card: { backgroundColor: '#051828', borderRadius: 16, borderWidth: 1, borderColor: '#0D3362', marginHorizontal: 16, marginBottom: 20 },
  divider: { height: 1, backgroundColor: '#071E3A', marginHorizontal: 16 },

  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  infoLabel: { color: '#4A8AAA', fontSize: 14 },
  infoValue: { color: '#EEF5FF', fontSize: 14, fontWeight: '500' },

  defaultBadge: { backgroundColor: 'rgba(0,191,255,0.2)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  defaultText: { color: '#00BFFF', fontSize: 11, fontWeight: '700' },

  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16 },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  settingText: { color: '#EEF5FF', fontSize: 15 },

  signOutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    marginHorizontal: 16, marginBottom: 12, paddingVertical: 15,
    backgroundColor: 'rgba(239,68,68,0.08)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(239,68,68,0.25)',
  },
  signOutText: { color: '#EF4444', fontSize: 15, fontWeight: '700' },

  deleteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    marginHorizontal: 16, marginBottom: 20, paddingVertical: 15,
    borderRadius: 16, borderWidth: 1, borderColor: 'rgba(239,68,68,0.15)',
  },
  deleteText: { color: 'rgba(239,68,68,0.7)', fontSize: 15, fontWeight: '600' },

  versionText: { textAlign: 'center', color: '#163C60', fontSize: 12, marginBottom: 8 },
});
