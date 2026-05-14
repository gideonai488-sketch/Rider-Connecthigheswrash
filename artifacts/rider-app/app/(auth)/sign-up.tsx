import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Alert, ScrollView, Modal, Pressable } from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { GradientButton } from '@/components/GradientButton';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Feather } from '@expo/vector-icons';

const CURRENCIES = ['USD', 'NGN', 'GHS', 'KES', 'ZAR', 'GBP', 'EUR', 'MAD', 'QAR', 'SAR', 'EGP', 'MYR', 'AED', 'AUD', 'CAD', 'SGD', 'PHP', 'KWD', 'MXN', 'XOF', 'CHF'];

export default function SignUpScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(false);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);

  const handleSignUp = async () => {
    if (!email || !password || !fullName) {
      Alert.alert('Error', 'Please fill in required fields');
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          requested_role: 'rider',
          full_name: fullName,
          phone,
          country,
          country_code: countryCode,
          city,
          area,
          currency,
        },
      },
    });

    if (error) {
      Alert.alert('Sign Up Failed', error.message);
      setLoading(false);
    } else {
      if (data.user) {
        await supabase.from('riders').insert({ id: data.user.id });
      }
      setLoading(false);
      router.replace('/(auth)/onboarding');
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Join as a rider</Text>
        </View>

        <View style={styles.form}>
          <TextInput style={styles.input} placeholder="Full Name" placeholderTextColor="#7B7E99" value={fullName} onChangeText={setFullName} />
          <TextInput style={styles.input} placeholder="Email" placeholderTextColor="#7B7E99" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <TextInput style={styles.input} placeholder="Password" placeholderTextColor="#7B7E99" value={password} onChangeText={setPassword} secureTextEntry />
          
          <View style={styles.row}>
            <TextInput style={[styles.input, { flex: 1 }]} placeholder="Code (e.g. +234)" placeholderTextColor="#7B7E99" value={countryCode} onChangeText={setCountryCode} />
            <TextInput style={[styles.input, { flex: 2 }]} placeholder="Phone Number" placeholderTextColor="#7B7E99" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          </View>
          
          <TextInput style={styles.input} placeholder="Country" placeholderTextColor="#7B7E99" value={country} onChangeText={setCountry} />
          <TextInput style={styles.input} placeholder="City" placeholderTextColor="#7B7E99" value={city} onChangeText={setCity} />
          <TextInput style={styles.input} placeholder="Area / Zone" placeholderTextColor="#7B7E99" value={area} onChangeText={setArea} />

          <Pressable style={styles.dropdown} onPress={() => setShowCurrencyModal(true)}>
            <Text style={styles.dropdownText}>Currency: {currency}</Text>
            <Feather name="chevron-down" size={20} color="#7B7E99" />
          </Pressable>

          <View style={{ marginTop: 16 }}>
            <GradientButton title="Sign Up" onPress={handleSignUp} loading={loading} />
          </View>

          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <Link href="/(auth)/sign-in" asChild>
              <Text style={styles.loginLink}>Sign In</Text>
            </Link>
          </View>
        </View>
      </KeyboardAwareScrollViewCompat>

      <Modal visible={showCurrencyModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Currency</Text>
            <ScrollView>
              {CURRENCIES.map(curr => (
                <Pressable
                  key={curr}
                  style={styles.modalItem}
                  onPress={() => {
                    setCurrency(curr);
                    setShowCurrencyModal(false);
                  }}
                >
                  <Text style={styles.modalItemText}>{curr}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable style={styles.modalClose} onPress={() => setShowCurrencyModal(false)}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  scroll: { flexGrow: 1, padding: 24, paddingTop: 60 },
  header: { marginBottom: 32 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#F0F0FA', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#7B7E99' },
  form: { gap: 16 },
  row: { flexDirection: 'row', gap: 16 },
  input: { backgroundColor: '#1A1C35', borderWidth: 1, borderColor: '#1E2040', borderRadius: 12, padding: 16, color: '#F0F0FA', fontSize: 16 },
  dropdown: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1A1C35', borderWidth: 1, borderColor: '#1E2040', borderRadius: 12, padding: 16 },
  dropdownText: { color: '#F0F0FA', fontSize: 16 },
  loginContainer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  loginText: { color: '#7B7E99', fontSize: 14 },
  loginLink: { color: '#6C6FF5', fontSize: 14, fontWeight: 'bold' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#141525', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '60%' },
  modalTitle: { color: '#F0F0FA', fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
  modalItem: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1E2040' },
  modalItemText: { color: '#F0F0FA', fontSize: 16 },
  modalClose: { marginTop: 16, alignItems: 'center', padding: 16 },
  modalCloseText: { color: '#6C6FF5', fontSize: 16, fontWeight: 'bold' },
});