import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  StyleSheet, Text, View, TextInput, Alert, ScrollView,
  Pressable, FlatList, ActivityIndicator, Modal,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { GradientButton } from '@/components/GradientButton';
import { Feather } from '@expo/vector-icons';

const PAYSTACK_PK = process.env.EXPO_PUBLIC_PAYSTACK_PUBLIC_KEY!;

interface PaystackBank { id: number; name: string; code: string; }

type Step = 'idle' | 'pick_bank' | 'enter_number' | 'linking';

const COUNTRY_MAP: Record<string, string> = {
  NG: 'nigeria', GH: 'ghana', ZA: 'south africa', KE: 'kenya',
};
const SUPPORTED = [
  { code: 'NG', label: '🇳🇬 Nigeria', minLen: 10, maxLen: 10, hint: '10-digit NUBAN' },
  { code: 'GH', label: '🇬🇭 Ghana',   minLen: 10, maxLen: 16, hint: '10–16 digit account number' },
];

interface VerifiedAccount {
  account_name: string;
  account_number: string;
  recipient_code?: string;
}

export default function PayoutsSettingsScreen() {
  const { user, profile, payoutAccounts, refreshRider } = useAuth();

  const defaultCountry = SUPPORTED.find(c => c.code === profile?.country_code) ? (profile?.country_code ?? 'NG') : 'NG';

  const [banksByCountry, setBanksByCountry] = useState<Record<string, PaystackBank[]>>({});
  const [banksLoading, setBanksLoading] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(defaultCountry);

  const [step, setStep] = useState<Step>('idle');
  const [selectedBank, setSelectedBank] = useState<PaystackBank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [linking, setLinking] = useState(false);

  const [verifying, setVerifying] = useState(false);
  const [verifiedAccount, setVerifiedAccount] = useState<VerifiedAccount | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const fmt = SUPPORTED.find(c => c.code === selectedCountry) ?? SUPPORTED[0];
  const canLink = !!selectedBank && !!verifiedAccount && !linking && !verifying;
  const verifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchBanks = useCallback(async (code: string) => {
    if (banksByCountry[code]?.length) return;
    setBanksLoading(true);
    try {
      const country = COUNTRY_MAP[code] ?? 'nigeria';
      const res = await fetch(
        `https://api.paystack.co/bank?country=${encodeURIComponent(country)}&perPage=200&use_cursor=false`,
        { headers: { Authorization: `Bearer ${PAYSTACK_PK}` } }
      );
      const json = await res.json();
      if (json.status && json.data) {
        setBanksByCountry(prev => ({ ...prev, [code]: json.data.map((b: any) => ({ id: b.id, name: b.name, code: b.code })) }));
      } else {
        Alert.alert('Could not load banks', json.message ?? 'Try again.');
      }
    } catch (e: any) {
      Alert.alert('Network error', e.message);
    } finally {
      setBanksLoading(false);
    }
  }, [banksByCountry]);

  // Auto-verify with debounce — fires 600ms after the user stops typing.
  // Uses supabase.functions.invoke() so auth is handled automatically.
  useEffect(() => {
    if (verifyTimerRef.current) clearTimeout(verifyTimerRef.current);

    if (!selectedBank || accountNumber.length < fmt.minLen) {
      setVerifiedAccount(null);
      setVerifyError(null);
      setVerifying(false);
      return;
    }

    // Snapshot into locals — async callback must not close over stale state
    const bankCode = selectedBank.code;
    const acctNum = accountNumber;
    const country = selectedCountry;

    setVerifying(true);
    setVerifiedAccount(null);
    setVerifyError(null);

    verifyTimerRef.current = setTimeout(async () => {
      try {
        const { data, error } = await supabase.functions.invoke('verify-bank-account', {
          body: { account_number: acctNum, bank_code: bankCode, country },
        });

        if (error) {
          // Extract the real error body from FunctionsHttpError
          let msg = error.message ?? 'Could not verify account.';
          try {
            if (typeof (error as any).context?.json === 'function') {
              const body = await (error as any).context.json();
              msg = body?.error ?? body?.message ?? msg;
            }
          } catch {}
          setVerifyError(msg);
        } else if (!data?.account_name) {
          setVerifyError(data?.error ?? 'Could not verify account. Check the number and try again.');
        } else {
          setVerifiedAccount({
            account_name: data.account_name,
            account_number: data.account_number ?? acctNum,
            recipient_code: data.recipient_code,
          });
        }
      } catch (e: any) {
        setVerifyError(e.message ?? 'Network error — please check your connection.');
      } finally {
        setVerifying(false);
      }
    }, 600);

    return () => {
      if (verifyTimerRef.current) clearTimeout(verifyTimerRef.current);
    };
  }, [accountNumber, selectedBank, selectedCountry, fmt.minLen]);

  const reset = () => {
    setStep('idle');
    setSelectedBank(null);
    setAccountNumber('');
    setBankSearch('');
    setVerifiedAccount(null);
    setVerifyError(null);
  };

  const pickBank = (bank: PaystackBank) => {
    setSelectedBank(bank);
    setBankSearch('');
    setAccountNumber('');
    setVerifiedAccount(null);
    setVerifyError(null);
    setStep('enter_number');
  };

  const linkAccount = async () => {
    if (!user || !selectedBank || !verifiedAccount || !canLink) return;
    setLinking(true);
    setStep('linking');
    try {
      const { data, error } = await supabase.functions.invoke('link-bank-account', {
        body: {
          account_number: verifiedAccount.account_number,
          bank_code: selectedBank.code,
          bank_name: selectedBank.name,
          account_name: verifiedAccount.account_name,
          recipient_code: verifiedAccount.recipient_code,
          set_default: payoutAccounts.length === 0,
          country: selectedCountry,
        },
      });

      let linkErr = '';
      if (error) {
        linkErr = error.message ?? 'Could not link account.';
        try {
          if (typeof (error as any).context?.json === 'function') {
            const body = await (error as any).context.json();
            linkErr = body?.error ?? body?.message ?? linkErr;
          }
        } catch {}
      } else if (!data?.account) {
        linkErr = data?.error ?? 'Could not link account. Check the account number and try again.';
      }

      if (linkErr) {
        setStep('enter_number');
        Alert.alert('Link Failed', linkErr);
      } else {
        await refreshRider();
        reset();
        Alert.alert('Bank Linked!', `${selectedBank.name} ••••${accountNumber.slice(-4)} is now connected.`);
      }
    } catch (e: any) {
      setStep('enter_number');
      Alert.alert('Error', e.message);
    } finally {
      setLinking(false);
    }
  };

  const setDefault = async (id: string) => {
    if (!user) return;
    await supabase.from('rider_payout_accounts').update({ is_default: false }).eq('rider_id', user.id);
    await supabase.from('rider_payout_accounts').update({ is_default: true }).eq('id', id);
    await refreshRider();
  };

  const removeAccount = (id: string) => Alert.alert('Remove Account', 'Remove this payout account?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: async () => { await supabase.from('rider_payout_accounts').delete().eq('id', id); await refreshRider(); } },
  ]);

  const currentBanks = banksByCountry[selectedCountry] ?? [];
  const filteredBanks = currentBanks.filter(b => b.name.toLowerCase().includes(bankSearch.toLowerCase()));

  return (
    <View style={styles.container}>

      {/* ── Bank picker modal ── */}
      <Modal visible={step === 'pick_bank'} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Bank</Text>
            <Pressable onPress={reset} hitSlop={12}><Feather name="x" size={22} color="#071929" /></Pressable>
          </View>

          {/* Country toggle */}
          <View style={styles.countryRow}>
            {SUPPORTED.map(c => (
              <Pressable
                key={c.code}
                style={[styles.countryTab, selectedCountry === c.code && styles.countryTabActive]}
                onPress={() => { setSelectedCountry(c.code); setBankSearch(''); fetchBanks(c.code); }}
              >
                <Text style={[styles.countryTabText, selectedCountry === c.code && styles.countryTabTextActive]}>{c.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.searchRow}>
            <Feather name="search" size={16} color="#4A6B8A" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput} placeholder="Search banks…" placeholderTextColor="#4A6B8A"
              value={bankSearch} onChangeText={setBankSearch} autoFocus
            />
          </View>

          {banksLoading
            ? <ActivityIndicator style={{ marginTop: 40 }} color="#005CE6" size="large" />
            : <FlatList
                data={filteredBanks}
                keyExtractor={b => String(b.id)}
                renderItem={({ item }) => (
                  <Pressable style={styles.bankRow} onPress={() => pickBank(item)}>
                    <Text style={styles.bankRowText}>{item.name}</Text>
                    <Feather name="chevron-right" size={16} color="#C5D9F5" />
                  </Pressable>
                )}
                ItemSeparatorComponent={() => <View style={styles.sep} />}
                ListEmptyComponent={<Text style={styles.emptyBanks}>{currentBanks.length === 0 ? 'Loading banks…' : 'No banks match'}</Text>}
              />
          }
        </View>
      </Modal>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        {/* Existing accounts */}
        {payoutAccounts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Your Accounts</Text>
            {payoutAccounts.map(acc => (
              <View key={acc.id} style={[styles.card, acc.is_default && styles.cardActive]}>
                <View style={styles.accTop}>
                  <View style={styles.bankIcon}><Feather name="credit-card" size={20} color="#005CE6" /></View>
                  {acc.is_default && <View style={styles.badge}><Text style={styles.badgeText}>Default</Text></View>}
                </View>
                <Text style={styles.bankName}>{acc.bank_name}</Text>
                <Text style={styles.accNum}>•••• •••• {acc.account_number.slice(-4)}</Text>
                <Text style={styles.accHolder}>{acc.account_name}</Text>
                <View style={styles.accActions}>
                  {!acc.is_default && <Pressable style={styles.accBtn} onPress={() => setDefault(acc.id)}><Text style={styles.accBtnText}>Set Default</Text></Pressable>}
                  <Pressable style={[styles.accBtn, styles.accBtnDanger]} onPress={() => removeAccount(acc.id)}><Text style={[styles.accBtnText, { color: '#D32F2F' }]}>Remove</Text></Pressable>
                </View>
              </View>
            ))}
          </>
        )}

        {/* Add account */}
        {step === 'idle' && (
          <>
            <Text style={styles.sectionTitle}>{payoutAccounts.length === 0 ? 'Link Your Bank Account' : 'Add Another Account'}</Text>
            {payoutAccounts.length === 0 && (
              <View style={styles.infoBox}>
                <Feather name="info" size={16} color="#005CE6" />
                <Text style={styles.infoText}>Link a bank account to receive your 80% earnings payout via Paystack.</Text>
              </View>
            )}
            <GradientButton title="+ Add Bank Account" onPress={() => { setStep('pick_bank'); fetchBanks(selectedCountry); }} />
          </>
        )}

        {/* Enter number + link */}
        {(step === 'enter_number' || step === 'linking') && selectedBank && (
          <>
            <Text style={styles.sectionTitle}>Add Account</Text>
            <View style={styles.stepCard}>

              {/* Selected bank */}
              <Pressable style={styles.bankRow2} onPress={() => setStep('pick_bank')} disabled={linking}>
                <View>
                  <Text style={styles.label}>Bank</Text>
                  <Text style={styles.bankName2}>{selectedBank.name}</Text>
                </View>
                <View style={styles.changeChip}><Text style={styles.changeText}>Change</Text></View>
              </Pressable>

              <View style={styles.divider} />

              <Text style={styles.label}>Account Number</Text>
              <TextInput
                style={[styles.numInput, linking && styles.numInputLocked]}
                placeholder={'0'.repeat(fmt.minLen)}
                placeholderTextColor="#4A6B8A"
                value={accountNumber}
                onChangeText={v => {
                  setVerifiedAccount(null);
                  setVerifyError(null);
                  setAccountNumber(v.replace(/\D/g, '').slice(0, fmt.maxLen));
                }}
                keyboardType="numeric"
                maxLength={fmt.maxLen}
                editable={!linking}
                autoFocus
              />
              <Text style={styles.hint}>{fmt.hint} · {accountNumber.length}/{fmt.maxLen}</Text>

              {/* Verification status */}
              {verifying && (
                <View style={styles.verifyRow}>
                  <ActivityIndicator color="#005CE6" size="small" />
                  <Text style={styles.verifyText}>Verifying account…</Text>
                </View>
              )}
              {verifiedAccount && !verifying && (
                <View style={[styles.verifyRow, styles.verifySuccess]}>
                  <Feather name="check-circle" size={16} color="#00875A" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.verifySuccessName}>{verifiedAccount.account_name}</Text>
                    <Text style={styles.verifySuccessLabel}>Account verified</Text>
                  </View>
                </View>
              )}
              {verifyError && !verifying && (
                <View style={[styles.verifyRow, styles.verifyFail]}>
                  <Feather name="alert-circle" size={16} color="#D32F2F" />
                  <Text style={styles.verifyFailText}>{verifyError}</Text>
                </View>
              )}

              {linking && (
                <View style={styles.linkingRow}>
                  <ActivityIndicator color="#005CE6" size="small" />
                  <Text style={styles.linkingText}>Connecting to Paystack…</Text>
                </View>
              )}

              <View style={{ marginTop: 16 }}>
                <GradientButton
                  title={linking ? 'Linking…' : 'Link Account'}
                  onPress={linkAccount}
                  loading={linking}
                  disabled={!canLink}
                />
              </View>
              <Pressable style={styles.cancelBtn} onPress={reset} disabled={linking}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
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
  cardActive: { borderColor: '#005CE6' },
  accTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  bankIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center' },
  badge: { backgroundColor: 'rgba(0,92,230,0.12)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { color: '#005CE6', fontSize: 11, fontWeight: '700' },
  bankName: { color: '#071929', fontSize: 17, fontWeight: '700', marginBottom: 4 },
  accNum: { color: '#3A7FBD', fontSize: 15, letterSpacing: 2, marginBottom: 6 },
  accHolder: { color: '#4A6B8A', fontSize: 14, marginBottom: 14 },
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
  sep: { height: 1, backgroundColor: '#F4F9FF', marginHorizontal: 20 },
  emptyBanks: { color: '#4A6B8A', textAlign: 'center', marginTop: 40, fontSize: 15 },

  stepCard: { backgroundColor: '#F4F9FF', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#C5D9F5' },
  bankRow2: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  bankName2: { color: '#071929', fontSize: 16, fontWeight: '700', marginTop: 2 },
  changeChip: { backgroundColor: '#EDF3FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  changeText: { color: '#005CE6', fontSize: 13, fontWeight: '600' },
  label: { color: '#4A6B8A', fontSize: 12, fontWeight: '600', letterSpacing: 0.5, marginBottom: 6 },
  numInput: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#C5D9F5', borderRadius: 12, padding: 16, color: '#071929', fontSize: 22, fontWeight: '700', letterSpacing: 4 },
  numInputLocked: { backgroundColor: '#F0F4FA', color: '#4A6B8A' },
  hint: { color: '#4A6B8A', fontSize: 12, marginTop: 6 },
  divider: { height: 1, backgroundColor: '#C5D9F5', marginVertical: 16 },

  verifyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, backgroundColor: '#EDF3FF', borderRadius: 12 },
  verifyText: { color: '#005CE6', fontSize: 13 },
  verifySuccess: { backgroundColor: '#E8F5E9' },
  verifySuccessName: { color: '#00875A', fontSize: 14, fontWeight: '700' },
  verifySuccessLabel: { color: '#00875A', fontSize: 12, marginTop: 1 },
  verifyFail: { backgroundColor: '#FFF5F5' },
  verifyFailText: { color: '#D32F2F', fontSize: 13, flex: 1 },

  linkingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, backgroundColor: '#EDF3FF', borderRadius: 12 },
  linkingText: { color: '#005CE6', fontSize: 13, fontWeight: '600' },
  cancelBtn: { alignItems: 'center', paddingVertical: 14 },
  cancelText: { color: '#4A6B8A', fontSize: 14, fontWeight: '600' },
});
