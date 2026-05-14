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

interface PaystackBank {
  id: number;
  name: string;
  code: string;
  slug: string;
}

type AddStep = 'idle' | 'pick_bank' | 'enter_number' | 'confirm' | 'saving';

/** Maps ISO-2 country code → Paystack country slug */
const COUNTRY_MAP: Record<string, string> = {
  NG: 'nigeria',
  GH: 'ghana',
  ZA: 'south africa',
  KE: 'kenya',
  EG: 'egypt',
};

const SUPPORTED_COUNTRIES = [
  { code: 'NG', label: '🇳🇬 Nigeria' },
  { code: 'GH', label: '🇬🇭 Ghana' },
];

/** Account number format per country */
const ACCT_FORMAT: Record<string, { minLen: number; maxLen: number; autoVerify: boolean; manualName: boolean; hint: string }> = {
  // Nigeria — NUBAN: exactly 10 digits, Paystack resolves name automatically
  NG: { minLen: 10, maxLen: 10, autoVerify: true,  manualName: false, hint: '10-digit NUBAN number' },
  // Ghana — Paystack bank/resolve not supported; rider enters their name manually
  GH: { minLen: 10, maxLen: 16, autoVerify: false, manualName: true,  hint: '10–16 digit account number' },
};

export default function PayoutsSettingsScreen() {
  const { user, profile, payoutAccounts, refreshRider } = useAuth();

  // Derive the rider's country; default to NG if not in our map
  const riderCountryCode =
    (profile?.country_code && COUNTRY_MAP[profile.country_code])
      ? profile.country_code
      : 'NG';

  // Banks list — keyed by country code so we cache each separately
  const [banksByCountry, setBanksByCountry] = useState<Record<string, PaystackBank[]>>({});
  const [banksLoading, setBanksLoading] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(riderCountryCode);

  // Add-account flow state
  const [addStep, setAddStep] = useState<AddStep>('idle');
  const [selectedBank, setSelectedBank] = useState<PaystackBank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [verifiedName, setVerifiedName] = useState('');
  const [manualAccountName, setManualAccountName] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchBanks = useCallback(async (countryCode: string) => {
    if (banksByCountry[countryCode]?.length > 0) return; // already cached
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
        Alert.alert('Error', json.message ?? 'Could not load banks');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setBanksLoading(false);
    }
  }, [banksByCountry]);

  const switchCountry = (code: string) => {
    setSelectedCountry(code);
    setBankSearch('');
    fetchBanks(code);
  };

  const startAddFlow = () => {
    setAddStep('pick_bank');
    setSelectedBank(null);
    setAccountNumber('');
    setVerifiedName('');
    fetchBanks(selectedCountry);
  };

  const cancelFlow = () => {
    setAddStep('idle');
    setSelectedBank(null);
    setAccountNumber('');
    setVerifiedName('');
    setManualAccountName('');
    setBankSearch('');
  };

  const pickBank = (bank: PaystackBank) => {
    setSelectedBank(bank);
    setBankSearch('');
    setAccountNumber('');
    setVerifiedName('');
    setManualAccountName('');
    setAddStep('enter_number');
  };

  const acctFmt = ACCT_FORMAT[selectedCountry] ?? ACCT_FORMAT.NG;

  // Auto-verify for Nigeria (exactly 10 digits)
  useEffect(() => {
    if (
      acctFmt.autoVerify &&
      accountNumber.length === acctFmt.maxLen &&
      selectedBank &&
      addStep === 'enter_number'
    ) {
      verifyAccount();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountNumber]);

  const verifyAccount = async () => {
    if (!selectedBank || accountNumber.length < acctFmt.minLen) return;

    // Countries that don't support Paystack resolve: skip to manual name entry
    if (acctFmt.manualName) {
      setAddStep('confirm');
      return;
    }

    setVerifying(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${EDGE_BASE}/verify-bank-account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ account_number: accountNumber, bank_code: selectedBank.code }),
      });
      const json = await res.json();
      if (json.account_name) {
        setVerifiedName(json.account_name);
        setAddStep('confirm');
      } else {
        Alert.alert('Verification Failed', json.error ?? 'Account not found. Check the number and bank.');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setVerifying(false);
    }
  };

  // The name we'll actually save — verified (NG) or manually entered (GH)
  const effectiveAccountName = acctFmt.manualName ? manualAccountName.trim() : verifiedName;

  const linkAccount = async () => {
    if (!user || !selectedBank || !accountNumber || !effectiveAccountName) return;
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${EDGE_BASE}/link-bank-account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          account_number: accountNumber,
          bank_code: selectedBank.code,
          bank_name: selectedBank.name,
          account_name: effectiveAccountName,
          set_default: payoutAccounts.length === 0,
        }),
      });
      const json = await res.json();
      if (json.account) {
        await refreshRider();
        cancelFlow();
        Alert.alert('Bank Linked!', `${selectedBank.name} account ending in ${accountNumber.slice(-4)} is now connected.`);
      } else {
        Alert.alert('Failed', json.error ?? 'Could not link account. Try again.');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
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
      {
        text: 'Remove', style: 'destructive', onPress: async () => {
          await supabase.from('rider_payout_accounts').delete().eq('id', id);
          await refreshRider();
        },
      },
    ]);
  };

  const currentBanks = banksByCountry[selectedCountry] ?? [];
  const filteredBanks = currentBanks.filter(b =>
    b.name.toLowerCase().includes(bankSearch.toLowerCase())
  );

  // ── Bank picker modal ────────────────────────────────────────────────────
  const BankPickerModal = (
    <Modal visible={addStep === 'pick_bank'} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.modal}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Select Bank</Text>
          <Pressable onPress={cancelFlow} hitSlop={8}>
            <Feather name="x" size={22} color="#071929" />
          </Pressable>
        </View>

        {/* Country toggle */}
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
            style={styles.searchInput}
            placeholder="Search banks…"
            placeholderTextColor="#4A6B8A"
            value={bankSearch}
            onChangeText={setBankSearch}
            autoFocus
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
          />
        )}
      </View>
    </Modal>
  );

  // ── Main screen ──────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      {BankPickerModal}
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        {/* Existing accounts */}
        {payoutAccounts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Your Accounts</Text>
            {payoutAccounts.map(acc => (
              <View key={acc.id} style={[styles.card, acc.is_default && styles.cardDefault]}>
                <View style={styles.accHeader}>
                  <View style={styles.bankIconWrap}>
                    <Feather name="credit-card" size={20} color="#005CE6" />
                  </View>
                  {acc.is_default && (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultText}>Default</Text>
                    </View>
                  )}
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

        {/* Add account — idle state */}
        {addStep === 'idle' && (
          <>
            <Text style={styles.sectionTitle}>
              {payoutAccounts.length === 0 ? 'Link Your Bank Account' : 'Add Another Account'}
            </Text>
            {payoutAccounts.length === 0 && (
              <View style={styles.emptyHint}>
                <Feather name="info" size={16} color="#005CE6" />
                <Text style={styles.emptyHintText}>
                  Link a bank account to receive your 80% earnings. Verified instantly via Paystack.
                </Text>
              </View>
            )}
            <GradientButton title="+ Add Bank Account" onPress={startAddFlow} />
          </>
        )}

        {/* Step: Enter account number */}
        {(addStep === 'enter_number' || addStep === 'confirm') && selectedBank && (
          <>
            <Text style={styles.sectionTitle}>Add Account</Text>
            <View style={styles.stepCard}>
              {/* Selected bank display */}
              <Pressable style={styles.selectedBankRow} onPress={() => setAddStep('pick_bank')}>
                <View>
                  <Text style={styles.stepLabel}>Bank</Text>
                  <Text style={styles.selectedBankName}>{selectedBank.name}</Text>
                </View>
                <Text style={styles.changeText}>Change</Text>
              </Pressable>

              <View style={styles.divider} />

              <Text style={styles.stepLabel}>Account Number</Text>
              <TextInput
                style={styles.acctInput}
                placeholder={'0'.repeat(acctFmt.minLen)}
                placeholderTextColor="#4A6B8A"
                value={accountNumber}
                onChangeText={v => setAccountNumber(v.replace(/\D/g, '').slice(0, acctFmt.maxLen))}
                keyboardType="numeric"
                maxLength={acctFmt.maxLen}
                autoFocus={addStep === 'enter_number'}
                editable={addStep === 'enter_number'}
              />
              <Text style={styles.acctHint}>
                {accountNumber.length}/{acctFmt.maxLen} digits · {acctFmt.hint}
              </Text>

              {/* Continue button — for manual-name countries (Ghana): skip Paystack, go to confirm */}
              {!acctFmt.autoVerify && !acctFmt.manualName && addStep === 'enter_number' && !verifying && (
                <Pressable
                  style={[styles.verifyBtn, accountNumber.length < acctFmt.minLen && styles.verifyBtnDisabled]}
                  onPress={verifyAccount}
                  disabled={accountNumber.length < acctFmt.minLen}
                >
                  <Text style={[styles.verifyBtnText, accountNumber.length < acctFmt.minLen && styles.verifyBtnTextDisabled]}>
                    Verify Account
                  </Text>
                </Pressable>
              )}
              {acctFmt.manualName && addStep === 'enter_number' && (
                <Pressable
                  style={[styles.verifyBtn, accountNumber.length < acctFmt.minLen && styles.verifyBtnDisabled]}
                  onPress={verifyAccount}
                  disabled={accountNumber.length < acctFmt.minLen}
                >
                  <Text style={[styles.verifyBtnText, accountNumber.length < acctFmt.minLen && styles.verifyBtnTextDisabled]}>
                    Continue →
                  </Text>
                </Pressable>
              )}

              {/* Verifying spinner (Nigeria only) */}
              {verifying && (
                <View style={styles.verifyingRow}>
                  <ActivityIndicator color="#005CE6" size="small" />
                  <Text style={styles.verifyingText}>Verifying with Paystack…</Text>
                </View>
              )}

              {/* Confirm step — Nigeria: show Paystack-verified name */}
              {addStep === 'confirm' && !acctFmt.manualName && verifiedName ? (
                <>
                  <View style={styles.divider} />
                  <Text style={styles.stepLabel}>Account Name (Verified)</Text>
                  <View style={styles.verifiedNameRow}>
                    <Feather name="check-circle" size={18} color="#00875A" />
                    <Text style={styles.verifiedName}>{verifiedName}</Text>
                  </View>
                  <Text style={styles.confirmHint}>
                    Make sure this matches the account you want to receive payouts in.
                  </Text>
                  <View style={styles.confirmActions}>
                    <GradientButton title={saving ? 'Linking…' : 'Confirm & Link Account'} onPress={linkAccount} loading={saving} />
                    <Pressable style={styles.cancelBtn} onPress={cancelFlow}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {/* Confirm step — Ghana: rider enters their account name manually */}
              {addStep === 'confirm' && acctFmt.manualName ? (
                <>
                  <View style={styles.divider} />
                  <Text style={styles.stepLabel}>Account Holder Name</Text>
                  <TextInput
                    style={styles.acctInput}
                    placeholder="e.g. Kwame Mensah"
                    placeholderTextColor="#4A6B8A"
                    value={manualAccountName}
                    onChangeText={setManualAccountName}
                    autoCapitalize="words"
                    autoFocus
                  />
                  <Text style={styles.confirmHint}>
                    Enter the name exactly as registered with your bank.
                  </Text>
                  <View style={styles.confirmActions}>
                    <GradientButton
                      title={saving ? 'Linking…' : 'Confirm & Link Account'}
                      onPress={linkAccount}
                      loading={saving}
                    />
                    <Pressable style={styles.cancelBtn} onPress={() => setAddStep('enter_number')}>
                      <Text style={styles.cancelText}>Back</Text>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {addStep === 'enter_number' && !verifying ? (
                <Pressable style={styles.cancelBtn} onPress={cancelFlow}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
              ) : null}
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
  sectionTitle: {
    color: '#4A6B8A', fontSize: 12, fontWeight: '700',
    letterSpacing: 1, marginBottom: 14, marginTop: 8, textTransform: 'uppercase',
  },

  // Existing account cards
  card: {
    backgroundColor: '#F4F9FF', borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: '#C5D9F5', marginBottom: 14,
  },
  cardDefault: { borderColor: '#005CE6' },
  accHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  bankIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center',
  },
  defaultBadge: { backgroundColor: 'rgba(0,92,230,0.12)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  defaultText: { color: '#005CE6', fontSize: 11, fontWeight: '700' },
  bankName: { color: '#071929', fontSize: 17, fontWeight: '700', marginBottom: 4 },
  accNum: { color: '#3A7FBD', fontSize: 15, letterSpacing: 2, marginBottom: 6 },
  accName: { color: '#4A6B8A', fontSize: 14, marginBottom: 14 },
  accActions: { flexDirection: 'row', gap: 10 },
  accBtn: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20,
    backgroundColor: '#EDF3FF', borderWidth: 1, borderColor: '#C5D9F5',
  },
  accBtnDanger: { backgroundColor: '#FFF5F5', borderColor: '#FFCDD2' },
  accBtnText: { color: '#005CE6', fontSize: 13, fontWeight: '600' },

  // Empty hint
  emptyHint: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: '#F0F6FF', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#C5D9F5', marginBottom: 20,
  },
  emptyHintText: { flex: 1, color: '#005CE6', fontSize: 13, lineHeight: 19 },

  // Bank picker modal
  modal: { flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, paddingTop: 28, borderBottomWidth: 1, borderBottomColor: '#C5D9F5',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#071929' },

  // Country toggle
  countryRow: {
    flexDirection: 'row', gap: 10,
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#EDF3FF',
  },
  countryTab: {
    flex: 1, paddingVertical: 10, alignItems: 'center',
    borderRadius: 24, backgroundColor: '#F4F9FF',
    borderWidth: 1, borderColor: '#C5D9F5',
  },
  countryTabActive: { backgroundColor: '#005CE6', borderColor: '#005CE6' },
  countryTabText: { color: '#4A6B8A', fontWeight: '700', fontSize: 14 },
  countryTabTextActive: { color: '#FFFFFF' },

  searchRow: {
    flexDirection: 'row', alignItems: 'center',
    margin: 16, backgroundColor: '#EDF3FF',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    borderWidth: 1, borderColor: '#C5D9F5',
  },
  searchInput: { flex: 1, color: '#071929', fontSize: 15 },
  bankRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 16, paddingHorizontal: 20,
  },
  bankRowText: { color: '#071929', fontSize: 15, fontWeight: '500' },
  separator: { height: 1, backgroundColor: '#F4F9FF', marginHorizontal: 20 },

  // Add flow step card
  stepCard: {
    backgroundColor: '#F4F9FF', borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: '#C5D9F5',
  },
  selectedBankRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16,
  },
  selectedBankName: { color: '#071929', fontSize: 16, fontWeight: '700', marginTop: 2 },
  changeText: { color: '#005CE6', fontSize: 14, fontWeight: '600' },
  stepLabel: { color: '#4A6B8A', fontSize: 12, fontWeight: '600', letterSpacing: 0.5, marginBottom: 6 },
  acctInput: {
    backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#C5D9F5',
    borderRadius: 12, padding: 16, color: '#071929', fontSize: 20,
    fontWeight: '700', letterSpacing: 3,
  },
  acctHint: { color: '#4A6B8A', fontSize: 12, marginTop: 6, marginBottom: 4 },
  divider: { height: 1, backgroundColor: '#C5D9F5', marginVertical: 16 },
  verifyBtn: {
    marginTop: 14, backgroundColor: '#005CE6', borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  verifyBtnDisabled: { backgroundColor: '#EDF3FF' },
  verifyBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  verifyBtnTextDisabled: { color: '#C5D9F5' },
  verifyingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  verifyingText: { color: '#4A6B8A', fontSize: 14 },
  verifiedNameRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  verifiedName: { color: '#071929', fontSize: 17, fontWeight: '700' },
  confirmHint: { color: '#4A6B8A', fontSize: 13, lineHeight: 18, marginBottom: 20 },
  confirmActions: { gap: 12 },
  cancelBtn: { alignItems: 'center', paddingVertical: 12 },
  cancelText: { color: '#4A6B8A', fontSize: 14, textDecorationLine: 'underline' },
});
