import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, Alert, Image, Pressable,
  TextInput, ActivityIndicator, FlatList, Modal,
} from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { GradientButton } from '@/components/GradientButton';
import { Feather } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

const EDGE_BASE = process.env.EXPO_PUBLIC_EDGE_FUNCTIONS_BASE_URL!;

const DOC_STEPS = [
  { kind: 'license',   title: "Driver's License",       desc: "Upload the front of your valid driver's license." },
  { kind: 'id',        title: "National ID",             desc: "Upload your valid national ID card." },
  { kind: 'vehicle',   title: "Vehicle Registration",    desc: "Upload your vehicle registration document." },
  { kind: 'insurance', title: "Insurance Document",      desc: "Upload your vehicle insurance policy." },
];

interface PaystackBank { id: number; name: string; code: string; }

export default function OnboardingScreen() {
  const { user, refreshRider } = useAuth();
  const [step, setStep] = useState(0); // 0-3 = docs, 4 = bank, 5 = done
  const [loading, setLoading] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);

  // Bank step state
  const [banks, setBanks] = useState<PaystackBank[]>([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [showBankPicker, setShowBankPicker] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [selectedBank, setSelectedBank] = useState<PaystackBank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [verifiedName, setVerifiedName] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [bankSubStep, setBankSubStep] = useState<'pick' | 'number' | 'confirm'>('pick');

  // Load banks when entering bank step
  useEffect(() => {
    if (step === 4) fetchBanks();
  }, [step]);

  // Auto-verify on 10-digit entry
  useEffect(() => {
    if (accountNumber.length === 10 && selectedBank && bankSubStep === 'number') {
      verifyAccount();
    }
  }, [accountNumber]);

  const fetchBanks = async () => {
    if (banks.length > 0) return;
    setBanksLoading(true);
    try {
      // Banks list is a public endpoint — use the public key directly in the app
      const res = await fetch(
        'https://api.paystack.co/bank?country=nigeria&perPage=200&use_cursor=false',
        { headers: { Authorization: `Bearer ${process.env.EXPO_PUBLIC_PAYSTACK_PUBLIC_KEY}` } }
      );
      const json = await res.json();
      if (json.status && json.data) {
        setBanks(json.data.map((b: any) => ({ id: b.id, name: b.name, code: b.code })));
      }
    } catch { /* non-fatal */ } finally {
      setBanksLoading(false);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.length > 0) {
      setImageUri(result.assets[0].uri);
    }
  };

  const uploadDoc = async () => {
    if (!imageUri || !user) { Alert.alert('Error', 'Please select an image first'); return; }
    setLoading(true);
    const kind = DOC_STEPS[step].kind;
    const filename = `${kind}_${Date.now()}.jpg`;
    const path = `${user.id}/${kind}/${filename}`;
    try {
      const fileExt = imageUri.split('.').pop()?.toLowerCase() || 'jpeg';
      const fileData = { uri: imageUri, type: `image/${fileExt}`, name: filename } as any;
      const { error: uploadError } = await supabase.storage
        .from('rider-documents').upload(path, fileData, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: publicUrlData } = supabase.storage.from('rider-documents').getPublicUrl(path);
      const { error: dbError } = await supabase.from('rider_documents').upsert({
        rider_id: user.id, kind, status: 'pending', file_url: publicUrlData.publicUrl,
      });
      if (dbError) throw dbError;
      setImageUri(null);
      setStep(step + 1);
    } catch (e: any) {
      Alert.alert('Upload Failed', e.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyAccount = async () => {
    if (!selectedBank || accountNumber.length !== 10) return;
    setVerifying(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${EDGE_BASE}/verify-bank-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ account_number: accountNumber, bank_code: selectedBank.code }),
      });
      const json = await res.json();
      if (json.account_name) {
        setVerifiedName(json.account_name);
        setBankSubStep('confirm');
      } else {
        Alert.alert('Not Found', json.error ?? 'Could not verify account. Check the number and bank.');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setVerifying(false);
    }
  };

  const linkBankAndFinish = async () => {
    if (!user || !selectedBank || !accountNumber || !verifiedName) return;
    setLoading(true);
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
          set_default: true,
        }),
      });
      const json = await res.json();
      if (json.account) {
        await refreshRider();
        setStep(5);
      } else {
        Alert.alert('Failed', json.error ?? 'Could not link account. Try again.');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const skipAll = () => router.replace('/(tabs)');

  // ── Done screen ───────────────────────────────────────────────────────────
  if (step === 5) {
    return (
      <View style={styles.doneContainer}>
        <View style={styles.iconCircle}>
          <Feather name="check" size={40} color="#00875A" />
        </View>
        <Text style={styles.doneTitle}>All Set!</Text>
        <Text style={styles.doneSubtitle}>
          Your bank account is linked. You'll receive 80% of each delivery straight to your account.
        </Text>
        <View style={{ width: '100%', paddingHorizontal: 24, marginTop: 40 }}>
          <GradientButton title="Start Riding" onPress={() => router.replace('/(tabs)')} />
        </View>
      </View>
    );
  }

  const isDocStep = step < 4;
  const totalSteps = 5;

  const skipDoc = () => { setImageUri(null); setStep(step + 1); };
  const filteredBanks = banks.filter(b => b.name.toLowerCase().includes(bankSearch.toLowerCase()));

  // ── Bank picker modal ────────────────────────────────────────────────────
  const BankPickerModal = (
    <Modal visible={showBankPicker} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.modal}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Select Bank</Text>
          <Pressable onPress={() => setShowBankPicker(false)} hitSlop={8}>
            <Feather name="x" size={22} color="#071929" />
          </Pressable>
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
              <Pressable style={styles.bankRow} onPress={() => {
                setSelectedBank(item);
                setBankSearch('');
                setShowBankPicker(false);
                setAccountNumber('');
                setVerifiedName('');
                setBankSubStep('number');
              }}>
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

  return (
    <View style={styles.container}>
      {BankPickerModal}

      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.stepIndicator}>Step {step + 1} of {totalSteps}</Text>
          <Pressable onPress={skipAll} hitSlop={8}>
            <Text style={styles.skipAllText}>Skip all</Text>
          </Pressable>
        </View>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${((step) / totalSteps) * 100}%` }]} />
        </View>
      </View>

      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scroll}>

        {/* ── Document steps 0-3 ── */}
        {isDocStep && (
          <View style={styles.content}>
            <Text style={styles.title}>{DOC_STEPS[step].title}</Text>
            <Text style={styles.subtitle}>{DOC_STEPS[step].desc}</Text>
            <Text style={styles.optionalBadge}>Optional</Text>

            <Pressable style={styles.imagePicker} onPress={pickImage}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.previewImage} />
              ) : (
                <View style={styles.placeholderContainer}>
                  <Feather name="camera" size={32} color="#4A6B8A" />
                  <Text style={styles.placeholderText}>Tap to take or pick photo</Text>
                </View>
              )}
            </Pressable>

            <View style={{ marginTop: 24 }}>
              <GradientButton title="Upload & Continue" onPress={uploadDoc} loading={loading} disabled={!imageUri} />
            </View>
            <Pressable style={styles.skipButton} onPress={skipDoc}>
              <Text style={styles.skipButtonText}>Skip for now</Text>
            </Pressable>
          </View>
        )}

        {/* ── Bank step 4 ── */}
        {step === 4 && (
          <View style={styles.content}>
            <Text style={styles.title}>Bank Account</Text>
            <Text style={styles.subtitle}>Link your account to receive 80% of every delivery.</Text>
            <Text style={styles.optionalBadge}>Optional</Text>

            <View style={styles.bankCard}>
              {/* Pick bank */}
              <Pressable style={styles.bankPickerBtn} onPress={() => setShowBankPicker(true)}>
                <View>
                  <Text style={styles.bankPickerLabel}>Bank</Text>
                  <Text style={[styles.bankPickerValue, !selectedBank && { color: '#4A6B8A' }]}>
                    {selectedBank ? selectedBank.name : 'Tap to select bank'}
                  </Text>
                </View>
                <Feather name="chevron-down" size={18} color="#005CE6" />
              </Pressable>

              {selectedBank && (
                <>
                  <View style={styles.divider} />

                  <Text style={styles.bankPickerLabel}>Account Number</Text>
                  <TextInput
                    style={styles.acctInput}
                    placeholder="0000000000"
                    placeholderTextColor="#4A6B8A"
                    value={accountNumber}
                    onChangeText={v => {
                      const clean = v.replace(/\D/g, '').slice(0, 10);
                      setAccountNumber(clean);
                      if (clean.length < 10) { setVerifiedName(''); setBankSubStep('number'); }
                    }}
                    keyboardType="numeric"
                    maxLength={10}
                  />
                  <Text style={styles.acctHint}>{accountNumber.length}/10 digits</Text>

                  {verifying && (
                    <View style={styles.verifyingRow}>
                      <ActivityIndicator color="#005CE6" size="small" />
                      <Text style={styles.verifyingText}>Verifying with Paystack…</Text>
                    </View>
                  )}

                  {bankSubStep === 'confirm' && verifiedName ? (
                    <>
                      <View style={styles.divider} />
                      <View style={styles.verifiedNameRow}>
                        <Feather name="check-circle" size={18} color="#00875A" />
                        <Text style={styles.verifiedName}>{verifiedName}</Text>
                      </View>
                      <Text style={styles.confirmHint}>Confirm this is your account.</Text>
                    </>
                  ) : null}
                </>
              )}
            </View>

            {bankSubStep === 'confirm' && verifiedName ? (
              <View style={{ marginTop: 24, gap: 4 }}>
                <GradientButton
                  title={loading ? 'Linking…' : 'Confirm & Link Account'}
                  onPress={linkBankAndFinish}
                  loading={loading}
                />
              </View>
            ) : null}

            <Pressable style={styles.skipButton} onPress={skipAll}>
              <Text style={styles.skipButtonText}>Skip for now — go to app</Text>
            </Pressable>
          </View>
        )}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { paddingTop: 60, paddingHorizontal: 24, paddingBottom: 16, backgroundColor: '#F4F9FF', borderBottomWidth: 1, borderBottomColor: '#C5D9F5' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  stepIndicator: { color: '#005CE6', fontSize: 14, fontWeight: 'bold' },
  skipAllText: { color: '#4A6B8A', fontSize: 14, textDecorationLine: 'underline' },
  progressBar: { height: 4, backgroundColor: '#C5D9F5', borderRadius: 2 },
  progressFill: { height: '100%', backgroundColor: '#005CE6', borderRadius: 2 },
  scroll: { flexGrow: 1, padding: 24 },
  content: { flex: 1 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#071929', marginBottom: 6 },
  subtitle: { fontSize: 15, color: '#4A6B8A', marginBottom: 8 },
  optionalBadge: {
    fontSize: 12, color: '#005CE6', fontWeight: '600', backgroundColor: '#EDF3FF',
    alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 20, marginBottom: 24, overflow: 'hidden',
  },
  imagePicker: {
    height: 200, backgroundColor: '#EDF3FF', borderRadius: 16,
    borderWidth: 1, borderColor: '#C5D9F5', overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  placeholderContainer: { alignItems: 'center', gap: 12 },
  placeholderText: { color: '#4A6B8A', fontSize: 14 },
  skipButton: { marginTop: 16, alignItems: 'center', paddingVertical: 12 },
  skipButtonText: { color: '#4A6B8A', fontSize: 15, textDecorationLine: 'underline' },

  // Bank step
  bankCard: {
    backgroundColor: '#F4F9FF', borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: '#C5D9F5',
  },
  bankPickerBtn: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  bankPickerLabel: { color: '#4A6B8A', fontSize: 12, fontWeight: '600', letterSpacing: 0.5, marginBottom: 4 },
  bankPickerValue: { color: '#071929', fontSize: 16, fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#C5D9F5', marginVertical: 16 },
  acctInput: {
    backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#C5D9F5',
    borderRadius: 12, padding: 14, color: '#071929', fontSize: 20,
    fontWeight: '700', letterSpacing: 3, marginTop: 8,
  },
  acctHint: { color: '#4A6B8A', fontSize: 12, marginTop: 6 },
  verifyingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  verifyingText: { color: '#4A6B8A', fontSize: 14 },
  verifiedNameRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  verifiedName: { color: '#071929', fontSize: 17, fontWeight: '700' },
  confirmHint: { color: '#4A6B8A', fontSize: 13, lineHeight: 18 },

  // Bank picker modal
  modal: { flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, paddingTop: 28, borderBottomWidth: 1, borderBottomColor: '#C5D9F5',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#071929' },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', margin: 16,
    backgroundColor: '#EDF3FF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    borderWidth: 1, borderColor: '#C5D9F5',
  },
  searchInput: { flex: 1, color: '#071929', fontSize: 15 },
  bankRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 16, paddingHorizontal: 20,
  },
  bankRowText: { color: '#071929', fontSize: 15, fontWeight: '500' },
  separator: { height: 1, backgroundColor: '#F4F9FF', marginHorizontal: 20 },

  // Done screen
  doneContainer: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 24 },
  iconCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(34,197,94,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 24,
  },
  doneTitle: { fontSize: 26, fontWeight: 'bold', color: '#071929', marginBottom: 12 },
  doneSubtitle: { fontSize: 15, color: '#4A6B8A', textAlign: 'center', lineHeight: 23 },
});
