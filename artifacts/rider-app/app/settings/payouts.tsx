import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet, Text, View, TextInput, Alert, ScrollView,
  Pressable, FlatList, ActivityIndicator, Modal,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { GradientButton } from '@/components/GradientButton';
import { Feather } from '@expo/vector-icons';

const EDGE_BASE = process.env.EXPO_PUBLIC_EDGE_FUNCTIONS_BASE_URL!;

interface PaystackBank { id: number; name: string; code: string; slug: string; }

type AddStep = 'idle' | 'pick_bank' | 'enter_number' | 'verifying' | 'confirm' | 'saving';

const COUNTRY_MAP: Record<string, string> = {
  NG: 'nigeria', GH: 'ghana', ZA: 'south africa', KE: 'kenya', EG: 'egypt',
};
const SUPPORTED_COUNTRIES = [
  { code: 'NG', label: '🇳🇬 Nigeria' },
  { code: 'GH', label: '🇬🇭 Ghana' },
];
const ACCT_FORMAT: Record<string, { minLen: number; maxLen: number; autoOnFull: boolean; hint: string }> = {
  NG: { minLen: 10, maxLen: 10, autoOnFull: true,  hint: '10-digit NUBAN account number' },
  GH: { minLen: 10, maxLen: 16, autoOnFull: false, hint: '10–16 digit account number' },
};

export default function PayoutsSettingsScreen() {
  const { user, profile, payoutAccounts, refreshRider } = useAuth();

  const riderCountryCode =
    (profile?.country_code && COUNTRY_MAP[profile.country_code]) ? profile.country_code : 'NG';

  const [banksByCountry, setBanksByCountry] = useState<Record<string, PaystackBank[]>>({});
  const [banksLoading, setBanksLoading] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(riderCountryCode);

  const [addStep, setAddStep] = useState<AddStep>('idle');
  const [selectedBank, setSelectedBank] = useState<PaystackBank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [verifiedName, setVerifiedName] = useState('');
  const [verifiedRecipientCode, setVerifiedRecipientCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const acctFmt = ACCT_FORMAT[selectedCountry] ?? ACCT_FORMAT.NG;
  const canVerify = !!selectedBank && accountNumber.length >= acctFmt.minLen;

  // ── Fetch bank list from Paystack ────────────────────────────────────────
  const fetchBanks = useCallback(async (countryCode: string) => {
    if (banksByCountry[countryCode]?.length > 0) return;
    setBanksLoading(true);
    try {
      const paystackCountry = COUNTRY_MAP[countryCode] ?? 'nigeria';
      const res = await fetch(
        `https://api.paystack.co/bank?country=${encodeURIComponent(paystackCountry)}&perPage=200&use_cursor=false`,
        { headers: { Authorization: `Bearer ${process.env.EXPO_PUBLIC_PAYSTACK_PUBLIC_KEY}` } }
      );
      const json = await res.json();
      if (json.status && json.data) {
        setBanksByCountry(prev => ({
          ...prev,
          [countryCode]: json.data.map((b: any) => ({ id: b.id, name: b.name, code: b.code, slug: b.slug })),
        }));
      } else {
        Alert.alert('Could not load banks', json.message ?? 'Try again.');
      }
    } catch (e: any) {
      Alert.alert('Network error', e.message);
    } finally {
      setBanksLoading(false);
    }
  }, [banksByCountry]);

  const switchCountry = (code: string) => { setSelectedCountry(code); setBankSearch(''); fetchBanks(code); };

  const resetFlow = () => {
    setAddStep('idle');
    setSelectedBank(null);
    setAccountNumber('');
    setVerifiedName('');
    setVerifiedRecipientCode(null);
    setBankSearch('');
  };

  const pickBank = (bank: PaystackBank) => {
    setSelectedBank(bank);
    setBankSearch('');
    setAccountNumber('');
    setVerifiedName('');
    setVerifiedRecipientCode(null);
    setAddStep('enter_number');
  };

  // ── Auto-trigger for Nigeria when all 10 digits entered ──────────────────
  useEffect(() => {
    if (acctFmt.autoOnFull && accountNumber.length === acctFmt.maxLen && selectedBank && addStep === 'enter_number') {
      verifyAccount();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountNumber]);

  // ── Verify via edge function → Paystack ─────────────────────────────────
  const verifyAccount = async () => {
    if (!selectedBank || accountNumber.length < acctFmt.minLen) return;
    setAddStep('verifying');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${EDGE_BASE}/verify-bank-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ account_number: accountNumber, bank_code: selectedBank.code, country: selectedCountry }),
      });
      const json = await res.json();
      if (json.account_name) {
        setVerifiedName(json.account_name);
        setVerifiedRecipientCode(json.recipient_code ?? null);
        setAddStep('confirm');
      } else {
        setAddStep('enter_number');
        Alert.alert('Verification Failed', json.error ?? 'Could not verify this account. Check the account number and bank, then try again.');
      }
    } catch (e: any) {
      setAddStep('enter_number');
      Alert.alert('Network Error', 'Could not reach the verification service. Check your connection and try again.');
    }
  };

  // ── Save verified account ────────────────────────────────────────────────
  const linkAccount = async () => {
    if (!user || !selectedBank || !accountNumber || !verifiedName) return;
    setSaving(true);
    setAddStep('saving');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${EDGE_BASE}/link-bank-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({
          account_number: accountNumber,
          bank_code: selectedBank.code,
          bank_name: selectedBank.name,
          account_name: verifiedName,
          set_default: payoutAccounts.length === 0,
          country: selectedCountry,
          recipient_code: verifiedRecipientCode ?? undefined,
        }),
      });
      const json = await res.json();
      if (json.account) {
        await refreshRider();
        resetFlow();
        Alert.alert('✅ Bank Linked!', `${selectedBank.name} ••••${accountNumber.slice(-4)} is now connected.`);
      } else {
        setAddStep('confirm');
        Alert.alert('Link Failed', json.error ?? 'Could not link account. Try again.');
      }
    } catch (e: any) {
      setAddStep('confirm');
      Alert.alert('Network Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const setDefault = async (id: string) => {
    if (!user) return;
    await supabase.from('rider_payout_accounts').update({ is_default: false }).eq('rider_id', user.id);
    await supabase.from('rider_payout_accounts').update({ is_default: true }).eq('id', id);
    await refreshRider();
  };

  const removeAccount = (id: string) => {
    Alert.alert('Remove Account', 'Remove this payout account?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        await supabase.from('rider_payout_accounts').delete().eq('id', id);
        await refreshRider();
      }},
    ]);
  };

  const currentBanks = banksByCountry[selectedCountry] ?? [];
  const filteredBanks = currentBanks.filter(b => b.name.toLowerCase().includes(bankSearch.toLowerCase()));

  return (
    <View style={styles.container}>

      {/* ── Bank picker modal ── */}
      <Modal visible={addStep === 'pick_bank'} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Bank</Text>
            <Pressable onPress={resetFlow} hitSlop={12}><Feather name="x" size={22} color="#071929" /></Pressable>
          </View>

          <View style={styles.countryRow}>
            {SUPPORTED_COUNTRIES.map(c => (
              <Pressable
                key={c.code}
                style={[styles.countryTab, selectedCountry === c.code && styles.countryTabActive]}
                onPress={() => switchCountry(c.code)}
              >
                <Text style={[styles.countryTabText, selectedCountry === c.code && styles.countryTabTextActive]}>
                  {c.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.searchRow}>
            <Feather name="search" size={16} color="#4A6B8A" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput} placeholder="Search banks…"
              placeholderTextColor="#4A6B8A" value={bankSearch}
              onChangeText={setBankSearch} autoFocus
            />
          </View>

          {banksLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color="#005CE6" size="large" />
          ) : (
            <FlatList
              data={filteredBanks}
              keyExtractor={b => String(b.id)}
              renderItem={({ item }) => (
                <Pressable style={styles.bankRow} onPress={() => pickBank(item)}>
                  <Text style={styles.bankRowText}>{item.name}</Text>
                  <Feather name="chevron-right" size={16} color="#C5D9F5" />
                </Pressable>
              )}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              ListEmptyComponent={<Text style={styles.emptyBanks}>No banks found</Text>}
            />
          )}
        </View>
      </Modal>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        {/* Existing accounts */}
        {payoutAccounts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Your Accounts</Text>
            {payoutAccounts.map(acc => (
              <View key={acc.id} style={[styles.card, acc.is_default && styles.cardDefault]}>
                <View style={styles.accHeader}>
                  <View style={styles.bankIconWrap}><Feather name="credit-card" size={20} color="#005CE6" /></View>
                  {acc.is_default && <View style={styles.defaultBadge}><Text style={styles.defaultText}>Default</Text></View>}
                </View>
                <Text style={styles.bankName}>{acc.bank_name}</Text>
                <Text style={styles.accNum}>•••• •••• {acc.account_number.slice(-4)}</Text>
                <Text style={styles.accName}>{acc.account_name}</Text>
                <View style={styles.accActions}>
                  {!acc.is_default && (
                    <Pressable style={styles.accBtn} onPress={() => setDefault(acc.id)}>
                      <Text style={styles.accBtnText}>Set Default</Text>
                    </Pressable>
                  )}
                  <Pressable style={[styles.accBtn, styles.accBtnDanger]} onPress={() => removeAccount(acc.id)}>
                    <Text style={[styles.accBtnText, { color: '#D32F2F' }]}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </>
        )}

        {/* ── Add account ── */}
        {addStep === 'idle' && (
          <>
            <Text style={styles.sectionTitle}>
              {payoutAccounts.length === 0 ? 'Link Your Bank Account' : 'Add Another Account'}
            </Text>
            {payoutAccounts.length === 0 && (
              <View style={styles.infoBox}>
                <Feather name="info" size={16} color="#005CE6" />
                <Text style={styles.infoText}>
                  Link a bank account to receive your 80% earnings. Your account name is verified automatically via Paystack.
                </Text>
              </View>
            )}
            <GradientButton title="+ Add Bank Account" onPress={() => { setAddStep('pick_bank'); fetchBanks(selectedCountry); }} />
          </>
        )}

        {/* ── Enter number ── */}
        {(addStep === 'enter_number' || addStep === 'verifying' || addStep === 'confirm' || addStep === 'saving') && selectedBank && (
          <>
            <Text style={styles.sectionTitle}>Add Account</Text>
            <View style={styles.stepCard}>

              {/* Selected bank */}
              <Pressable
                style={styles.selectedBankRow}
                onPress={() => setAddStep('pick_bank')}
                disabled={addStep === 'verifying' || addStep === 'saving'}
              >
                <View>
                  <Text style={styles.stepLabel}>Bank</Text>
                  <Text style={styles.selectedBankName}>{selectedBank.name}</Text>
                </View>
                <View style={styles.changeChip}><Text style={styles.changeText}>Change</Text></View>
              </Pressable>

              <View style={styles.divider} />

              {/* Account number input */}
              <Text style={styles.stepLabel}>Account Number</Text>
              <TextInput
                style={[
                  styles.acctInput,
                  (addStep === 'verifying' || addStep === 'confirm' || addStep === 'saving') && styles.acctInputLocked,
                ]}
                placeholder={'0'.repeat(acctFmt.minLen)}
                placeholderTextColor="#4A6B8A"
                value={accountNumber}
                onChangeText={v => {
                  const clean = v.replace(/\D/g, '').slice(0, acctFmt.maxLen);
                  setAccountNumber(clean);
                  if (clean !== accountNumber) {
                    setVerifiedName('');
                    setVerifiedRecipientCode(null);
                    if (addStep !== 'enter_number') setAddStep('enter_number');
                  }
                }}
                keyboardType="numeric"
                maxLength={acctFmt.maxLen}
                editable={addStep === 'enter_number'}
              />
              <Text style={styles.acctHint}>{acctFmt.hint} · {accountNumber.length}/{acctFmt.maxLen}</Text>

              {/* Verifying spinner */}
              {addStep === 'verifying' && (
                <View style={styles.verifyingRow}>
                  <ActivityIndicator color="#005CE6" size="small" />
                  <Text style={styles.verifyingText}>Verifying with Paystack…</Text>
                </View>
              )}

              {/* Ghana: Verify button */}
              {addStep === 'enter_number' && selectedCountry === 'GH' && (
                <Pressable
                  style={[styles.verifyBtn, !canVerify && styles.verifyBtnDisabled]}
                  onPress={verifyAccount}
                  disabled={!canVerify}
                >
                  <Text style={[styles.verifyBtnText, !canVerify && styles.verifyBtnTextDisabled]}>
                    Verify Account
                  </Text>
                </Pressable>
              )}

              {/* Confirmed name */}
              {(addStep === 'confirm' || addStep === 'saving') && verifiedName ? (
                <>
                  <View style={styles.divider} />
                  <Text style={styles.stepLabel}>Account Name</Text>
                  <View style={styles.verifiedRow}>
                    <Feather name="check-circle" size={18} color="#00875A" />
                    <Text style={styles.verifiedName}>{verifiedName}</Text>
                  </View>
                  <Text style={styles.confirmHint}>Verified by Paystack. Make sure this is your account.</Text>
                  <View style={styles.confirmActions}>
                    <GradientButton
                      title={saving ? 'Linking…' : 'Confirm & Link Account'}
                      onPress={linkAccount}
                      loading={saving}
                    />
                    <Pressable style={styles.cancelBtn} onPress={resetFlow}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {/* Cancel during entry */}
              {addStep === 'enter_number' && (
                <Pressable style={styles.cancelBtn} onPress={resetFlow}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { padding: 24, paddingBottom: 48 },
  sectionTitle: { color: '#4A6B8A', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 14, marginTop: 8, textTransform: 'uppercase' },

  card: { backgroundColor: '#F4F9FF', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#C5D9F5', marginBottom: 14 },
  cardDefault: { borderColor: '#005CE6' },
  accHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  bankIconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center' },
  defaultBadge: { backgroundColor: 'rgba(0,92,230,0.12)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  defaultText: { color: '#005CE6', fontSize: 11, fontWeight: '700' },
  bankName: { color: '#071929', fontSize: 17, fontWeight: '700', marginBottom: 4 },
  accNum: { color: '#3A7FBD', fontSize: 15, letterSpacing: 2, marginBottom: 6 },
  accName: { color: '#4A6B8A', fontSize: 14, marginBottom: 14 },
  accActions: { flexDirection: 'row', gap: 10 },
  accBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#EDF3FF', borderWidth: 1, borderColor: '#C5D9F5' },
  accBtnDanger: { backgroundColor: '#FFF5F5', borderColor: '#FFCDD2' },
  accBtnText: { color: '#005CE6', fontSize: 13, fontWeight: '600' },

  infoBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#F0F6FF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#C5D9F5', marginBottom: 20 },
  infoText: { flex: 1, color: '#005CE6', fontSize: 13, lineHeight: 19 },

  modal: { flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 28, borderBottomWidth: 1, borderBottomColor: '#C5D9F5' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#071929' },
  countryRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EDF3FF' },
  countryTab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 24, backgroundColor: '#F4F9FF', borderWidth: 1, borderColor: '#C5D9F5' },
  countryTabActive: { backgroundColor: '#005CE6', borderColor: '#005CE6' },
  countryTabText: { color: '#4A6B8A', fontWeight: '700', fontSize: 14 },
  countryTabTextActive: { color: '#FFFFFF' },
  searchRow: { flexDirection: 'row', alignItems: 'center', margin: 16, backgroundColor: '#EDF3FF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: '#C5D9F5' },
  searchInput: { flex: 1, color: '#071929', fontSize: 15 },
  bankRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 20 },
  bankRowText: { color: '#071929', fontSize: 15, fontWeight: '500' },
  separator: { height: 1, backgroundColor: '#F4F9FF', marginHorizontal: 20 },
  emptyBanks: { color: '#4A6B8A', textAlign: 'center', marginTop: 40, fontSize: 15 },

  stepCard: { backgroundColor: '#F4F9FF', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#C5D9F5' },
  selectedBankRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  selectedBankName: { color: '#071929', fontSize: 16, fontWeight: '700', marginTop: 2 },
  changeChip: { backgroundColor: '#EDF3FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  changeText: { color: '#005CE6', fontSize: 13, fontWeight: '600' },
  stepLabel: { color: '#4A6B8A', fontSize: 12, fontWeight: '600', letterSpacing: 0.5, marginBottom: 6 },
  acctInput: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#C5D9F5', borderRadius: 12, padding: 16, color: '#071929', fontSize: 20, fontWeight: '700', letterSpacing: 3 },
  acctInputLocked: { backgroundColor: '#F0F4FA', color: '#4A6B8A' },
  acctHint: { color: '#4A6B8A', fontSize: 12, marginTop: 6, marginBottom: 4 },
  divider: { height: 1, backgroundColor: '#C5D9F5', marginVertical: 16 },

  verifyingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, padding: 12, backgroundColor: '#EDF3FF', borderRadius: 12 },
  verifyingText: { color: '#005CE6', fontSize: 13, fontWeight: '600' },

  verifyBtn: { marginTop: 14, backgroundColor: '#005CE6', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  verifyBtnDisabled: { backgroundColor: '#EDF3FF' },
  verifyBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  verifyBtnTextDisabled: { color: '#4A6B8A' },

  verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#E8F5E9', borderRadius: 12, padding: 14, marginBottom: 10 },
  verifiedName: { color: '#00875A', fontSize: 16, fontWeight: '700', flex: 1 },
  confirmHint: { color: '#4A6B8A', fontSize: 12, lineHeight: 18, marginBottom: 4 },

  confirmActions: { marginTop: 16, gap: 10 },
  cancelBtn: { alignItems: 'center', paddingVertical: 12 },
  cancelText: { color: '#4A6B8A', fontSize: 14, fontWeight: '600' },
});
