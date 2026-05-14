import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Alert } from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { GradientButton } from '@/components/GradientButton';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Feather } from '@expo/vector-icons';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    if (!email) return;
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setLoading(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setSent(true);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scroll}>
        <Link href="/(auth)/sign-in" style={styles.backLink}>
          <Feather name="arrow-left" size={24} color="#071929" />
        </Link>
        <View style={styles.header}>
          <Text style={styles.title}>Reset Password</Text>
          <Text style={styles.subtitle}>Enter your email to receive reset instructions</Text>
        </View>

        {sent ? (
          <View style={styles.successBox}>
            <Feather name="check-circle" size={48} color="#00875A" style={{ marginBottom: 16 }} />
            <Text style={styles.successTitle}>Email Sent</Text>
            <Text style={styles.successText}>Check your inbox for the password reset link.</Text>
            <View style={{ marginTop: 24, width: '100%' }}>
              <GradientButton title="Back to Sign In" onPress={() => router.replace('/(auth)/sign-in')} />
            </View>
          </View>
        ) : (
          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#4A6B8A"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <View style={{ marginTop: 8 }}>
              <GradientButton title="Send Reset Link" onPress={handleReset} loading={loading} />
            </View>
          </View>
        )}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flexGrow: 1, padding: 24, paddingTop: 60 },
  backLink: { marginBottom: 32 },
  header: { marginBottom: 40 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#071929', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#4A6B8A' },
  form: { gap: 16 },
  input: { backgroundColor: '#EDF3FF', borderWidth: 1, borderColor: '#C5D9F5', borderRadius: 12, padding: 16, color: '#071929', fontSize: 16 },
  successBox: { alignItems: 'center', backgroundColor: '#F4F9FF', padding: 32, borderRadius: 16, borderWidth: 1, borderColor: '#C5D9F5' },
  successTitle: { fontSize: 20, fontWeight: 'bold', color: '#071929', marginBottom: 8 },
  successText: { color: '#4A6B8A', textAlign: 'center' },
});