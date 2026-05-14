import React from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, Alert } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function ProfileScreen() {
  const { profile, rider, riderDocuments, payoutAccounts, signOut } = useAuth();
  const insets = useSafeAreaInsets();

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut }
    ]);
  };

  const getDocStatus = (kind: string) => {
    const doc = riderDocuments.find(d => d.kind === kind);
    return doc ? doc.status : 'missing';
  };

  const StatusPill = ({ status }: { status: string }) => {
    const color = status === 'approved' ? '#22C55E' : status === 'pending' ? '#F59E0B' : '#EF4444';
    return (
      <View style={[styles.pill, { backgroundColor: `${color}33` }]}>
        <Text style={[styles.pillText, { color }]}>{status.toUpperCase()}</Text>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom + 100 }]}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile?.full_name?.charAt(0) || 'R'}</Text>
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.name}>{profile?.full_name}</Text>
          <Text style={styles.email}>{profile?.email}</Text>
          <View style={styles.ratingRow}>
            <Feather name="star" size={14} color="#F59E0B" />
            <Text style={styles.ratingText}>{rider?.rating?.toFixed(1) || '5.0'} Rating</Text>
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Vehicle Info</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Type</Text>
          <Text style={styles.value}>{rider?.vehicle_type || 'Not set'}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.label}>Plate Number</Text>
          <Text style={styles.value}>{rider?.plate_number || 'Not set'}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>KYC Documents</Text>
      <View style={styles.card}>
        {['license', 'id', 'vehicle', 'insurance'].map((kind, idx) => (
          <React.Fragment key={kind}>
            <View style={styles.row}>
              <Text style={styles.docLabel}>{kind.charAt(0).toUpperCase() + kind.slice(1)}</Text>
              <StatusPill status={getDocStatus(kind)} />
            </View>
            {idx < 3 && <View style={styles.divider} />}
          </React.Fragment>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Settings</Text>
      <View style={styles.card}>
        <Pressable style={styles.settingRow} onPress={() => router.push('/settings/notifications')}>
          <View style={styles.settingLeft}>
            <Feather name="bell" size={20} color="#7B7E99" />
            <Text style={styles.settingText}>Notifications</Text>
          </View>
          <Feather name="chevron-right" size={20} color="#7B7E99" />
        </Pressable>
        <View style={styles.divider} />
        <Pressable style={styles.settingRow} onPress={() => router.push('/settings/payouts')}>
          <View style={styles.settingLeft}>
            <Feather name="credit-card" size={20} color="#7B7E99" />
            <Text style={styles.settingText}>Payout Accounts ({payoutAccounts.length})</Text>
          </View>
          <Feather name="chevron-right" size={20} color="#7B7E99" />
        </Pressable>
        <View style={styles.divider} />
        <Pressable style={styles.settingRow} onPress={() => router.push('/settings/account')}>
          <View style={styles.settingLeft}>
            <Feather name="user" size={20} color="#7B7E99" />
            <Text style={styles.settingText}>Account</Text>
          </View>
          <Feather name="chevron-right" size={20} color="#7B7E99" />
        </Pressable>
      </View>

      <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
        <Feather name="log-out" size={20} color="#EF4444" />
        <Text style={styles.signOutText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  content: { padding: 24 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 32 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#6C6FF5', alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  avatarText: { color: '#FFF', fontSize: 24, fontWeight: 'bold' },
  headerInfo: { flex: 1 },
  name: { color: '#F0F0FA', fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  email: { color: '#7B7E99', fontSize: 14, marginBottom: 8 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { color: '#F59E0B', fontSize: 14, fontWeight: 'bold' },
  sectionTitle: { color: '#F0F0FA', fontSize: 18, fontWeight: 'bold', marginBottom: 12, marginTop: 8 },
  card: { backgroundColor: '#141525', borderRadius: 16, borderWidth: 1, borderColor: '#1E2040', marginBottom: 24 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  divider: { height: 1, backgroundColor: '#1E2040', marginHorizontal: 16 },
  label: { color: '#7B7E99', fontSize: 14 },
  value: { color: '#F0F0FA', fontSize: 14, fontWeight: '500' },
  docLabel: { color: '#F0F0FA', fontSize: 14, textTransform: 'capitalize' },
  pill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  pillText: { fontSize: 10, fontWeight: 'bold' },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingText: { color: '#F0F0FA', fontSize: 16 },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16, padding: 16, backgroundColor: '#1A1C35', borderRadius: 16, borderWidth: 1, borderColor: '#1E2040' },
  signOutText: { color: '#EF4444', fontSize: 16, fontWeight: 'bold' },
});