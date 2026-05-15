import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { GradientButton } from '@/components/GradientButton';
import { COUNTRIES, Country } from '@/lib/countries';
import { supabase } from '@/lib/supabase';

const CURRENCIES = [
  'USD','NGN','GHS','KES','ZAR','GBP','EUR','MAD',
  'QAR','SAR','EGP','MYR','AED','AUD','CAD','SGD',
  'PHP','KWD','MXN','XOF','CHF',
];

export default function SignUpScreen() {
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(false);

  const [showCountryModal, setShowCountryModal] = useState(false);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');

  const filteredCountries = COUNTRIES.filter(c =>
    c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
    c.dial.includes(countrySearch)
  );

  const handleSignUp = async () => {
    if (!email || !password || !fullName) {
      Alert.alert('Missing Fields', 'Please fill in your name, email and password.');
      return;
    }
    setLoading(true);

    const fullPhone = selectedCountry ? `${selectedCountry.dial}${phone}` : phone;

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            requested_role: 'rider',
            full_name: fullName,
            phone: fullPhone,
            country: selectedCountry?.name ?? '',
            country_code: selectedCountry?.code ?? '',
            city,
            area,
            currency,
          },
        },
      });

      if (error) {
        Alert.alert('Sign Up Failed', error.message);
        return;
      }

      if (data.user) {
        // Save all fields to both tables
        const [profileResult, riderResult] = await Promise.all([
          supabase.from('profiles').upsert({
            id: data.user.id,
            full_name: fullName,
            email,
            phone: fullPhone,
            country: selectedCountry?.name ?? '',
            country_code: selectedCountry?.code ?? '',
            city,
            area,
            currency,
          }),
          supabase.from('riders').upsert({
            id: data.user.id,
            city,
            area,
            country_code: selectedCountry?.code ?? '',
          }),
        ]);
        if (profileResult.error || riderResult.error) {
          const msg = profileResult.error?.message ?? riderResult.error?.message ?? 'Profile setup failed.';
          Alert.alert('Account Warning', `Your account was created but we could not save all your details: ${msg}\n\nYou can update them from your profile.`);
        }

        // Trigger SMS OTP via Prelude edge function
        if (fullPhone) {
          try {
            const { data: { session: s } } = await supabase.auth.getSession();
            await fetch(
              `${process.env.EXPO_PUBLIC_EDGE_FUNCTIONS_BASE_URL}/send-otp`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${s?.access_token ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
                },
                body: JSON.stringify({ phone: fullPhone }),
              }
            );
          } catch (_smsErr) {
            // OTP screen has a resend button — proceed anyway
          }
        }
      }

      // Navigate regardless — OTP screen lets them resend if SMS didn't arrive
      if (fullPhone) {
        router.replace({ pathname: '/(auth)/verify-phone', params: { phone: fullPhone } });
      } else {
        router.replace('/(auth)/onboarding');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}>
        <View style={styles.form}>
          {/* Full Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. John Doe"
              placeholderTextColor="#4A6B8A"
              value={fullName}
              onChangeText={setFullName}
            />
          </View>

          {/* Email */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor="#4A6B8A"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          {/* Password */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Min. 8 characters"
              placeholderTextColor="#4A6B8A"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          {/* Country picker */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Country</Text>
            <Pressable
              style={styles.picker}
              onPress={() => { Haptics.selectionAsync(); setShowCountryModal(true); }}
            >
              {selectedCountry ? (
                <View style={styles.pickerSelected}>
                  <Text style={styles.pickerFlag}>{selectedCountry.flag}</Text>
                  <Text style={styles.pickerText}>{selectedCountry.name}</Text>
                  <Text style={styles.pickerDial}>{selectedCountry.dial}</Text>
                </View>
              ) : (
                <Text style={styles.pickerPlaceholder}>Select your country</Text>
              )}
              <Feather name="chevron-down" size={18} color="#4A6B8A" />
            </Pressable>
          </View>

          {/* Phone — show dial code prefix once country selected */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Phone Number</Text>
            <View style={styles.phoneRow}>
              {selectedCountry && (
                <View style={styles.dialBadge}>
                  <Text style={styles.dialText}>{selectedCountry.dial}</Text>
                </View>
              )}
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Phone number"
                placeholderTextColor="#4A6B8A"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            </View>
          </View>

          {/* City */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>City</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Lagos"
              placeholderTextColor="#4A6B8A"
              value={city}
              onChangeText={setCity}
            />
          </View>

          {/* Area / Zone */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Area / Zone</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Victoria Island"
              placeholderTextColor="#4A6B8A"
              value={area}
              onChangeText={setArea}
            />
          </View>

          {/* Currency picker */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Preferred Currency</Text>
            <Pressable
              style={styles.picker}
              onPress={() => { Haptics.selectionAsync(); setShowCurrencyModal(true); }}
            >
              <Text style={styles.pickerText}>{currency}</Text>
              <Feather name="chevron-down" size={18} color="#4A6B8A" />
            </Pressable>
          </View>

          <View style={{ marginTop: 8 }}>
            <GradientButton title="Create Account" onPress={handleSignUp} loading={loading} />
          </View>

          <Pressable style={styles.signinRow} onPress={() => router.back()}>
            <Text style={styles.signinText}>Already have an account? </Text>
            <Text style={styles.signinLink}>Sign In</Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollViewCompat>

      {/* ---- Country Picker Modal ---- */}
      <Modal visible={showCountryModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Country</Text>
            <Pressable onPress={() => setShowCountryModal(false)}>
              <Feather name="x" size={24} color="#071929" />
            </Pressable>
          </View>
          <View style={styles.searchRow}>
            <Feather name="search" size={16} color="#4A6B8A" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search country or dial code..."
              placeholderTextColor="#4A6B8A"
              value={countrySearch}
              onChangeText={setCountrySearch}
              autoFocus
            />
          </View>
          <FlatList
            data={filteredCountries}
            keyExtractor={item => item.code}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                style={[
                  styles.countryItem,
                  selectedCountry?.code === item.code && styles.countryItemSelected,
                ]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setSelectedCountry(item);
                  setShowCountryModal(false);
                  setCountrySearch('');
                }}
              >
                <Text style={styles.countryFlag}>{item.flag}</Text>
                <Text style={styles.countryName}>{item.name}</Text>
                <Text style={styles.countryDial}>{item.dial}</Text>
                {selectedCountry?.code === item.code && (
                  <Feather name="check" size={16} color="#005CE6" />
                )}
              </Pressable>
            )}
          />
        </View>
      </Modal>

      {/* ---- Currency Picker Modal ---- */}
      <Modal visible={showCurrencyModal} animationType="slide" transparent>
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>Select Currency</Text>
            <ScrollView>
              {CURRENCIES.map(curr => (
                <Pressable
                  key={curr}
                  style={[styles.currItem, curr === currency && styles.currItemSelected]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setCurrency(curr);
                    setShowCurrencyModal(false);
                  }}
                >
                  <Text style={[styles.currText, curr === currency && { color: '#005CE6' }]}>{curr}</Text>
                  {curr === currency && <Feather name="check" size={16} color="#005CE6" />}
                </Pressable>
              ))}
            </ScrollView>
            <Pressable style={styles.sheetClose} onPress={() => setShowCurrencyModal(false)}>
              <Text style={styles.sheetCloseText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { padding: 20 },
  form: { gap: 4 },

  fieldGroup: { marginBottom: 16 },
  label: { color: '#2A5A8A', fontSize: 13, fontWeight: '600', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: '#F4F9FF',
    borderWidth: 1,
    borderColor: '#C5D9F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#071929',
    fontSize: 16,
  },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F4F9FF',
    borderWidth: 1,
    borderColor: '#C5D9F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  pickerSelected: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  pickerFlag: { fontSize: 22 },
  pickerText: { color: '#071929', fontSize: 16, flex: 1 },
  pickerDial: { color: '#4A6B8A', fontSize: 14, marginRight: 8 },
  pickerPlaceholder: { color: '#4A6B8A', fontSize: 16, flex: 1 },

  phoneRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  dialBadge: {
    backgroundColor: '#C5D9F5',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#C5D9F5',
  },
  dialText: { color: '#071929', fontSize: 16, fontWeight: '600' },

  signinRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  signinText: { color: '#4A6B8A', fontSize: 14 },
  signinLink: { color: '#005CE6', fontSize: 14, fontWeight: 'bold' },

  /* Country modal (full sheet) */
  modal: { flex: 1, backgroundColor: '#FFFFFF', paddingTop: 16 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 },
  modalTitle: { color: '#071929', fontSize: 20, fontWeight: '700' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F9FF',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#C5D9F5',
  },
  searchInput: { flex: 1, color: '#071929', fontSize: 15 },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF3FF',
    gap: 12,
  },
  countryItemSelected: { backgroundColor: 'rgba(0,92,230,0.1)' },
  countryFlag: { fontSize: 24, width: 32, textAlign: 'center' },
  countryName: { flex: 1, color: '#071929', fontSize: 15 },
  countryDial: { color: '#4A6B8A', fontSize: 14, minWidth: 50, textAlign: 'right' },

  /* Currency modal (bottom sheet) */
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#F4F9FF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '65%' },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#C8DCF0', alignSelf: 'center', marginBottom: 20 },
  currItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#C5D9F5' },
  currItemSelected: { },
  currText: { color: '#071929', fontSize: 16 },
  sheetClose: { marginTop: 16, alignItems: 'center', paddingVertical: 14 },
  sheetCloseText: { color: '#4A6B8A', fontSize: 16 },
});
