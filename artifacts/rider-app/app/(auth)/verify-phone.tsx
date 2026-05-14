import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientButton } from '@/components/GradientButton';
import { supabase } from '@/lib/supabase';

export default function VerifyPhoneScreen() {
  const insets = useSafeAreaInsets();
  const { phone } = useLocalSearchParams<{ phone: string }>();

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(60);
  const [resending, setResending] = useState(false);
  const inputs = useRef<(TextInput | null)[]>([]);

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const timer = setInterval(() => setResendCountdown(c => c - 1), 1000);
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const handleChange = (val: string, idx: number) => {
    if (!/^\d*$/.test(val)) return;
    const next = [...otp];
    next[idx] = val.slice(-1);
    setOtp(next);
    if (val && idx < 5) inputs.current[idx + 1]?.focus();
  };

  const handleKeyPress = (e: any, idx: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[idx] && idx > 0) {
      inputs.current[idx - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const token = otp.join('');
    if (token.length < 6) {
      Alert.alert('Enter Code', 'Please enter the 6-digit code we sent you.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      phone: phone ?? '',
      token,
      type: 'phone_change',
    });
    setLoading(false);
    if (error) {
      Alert.alert('Invalid Code', error.message);
    } else {
      router.replace('/(auth)/onboarding');
    }
  };

  const handleResend = async () => {
    if (resendCountdown > 0 || resending) return;
    setResending(true);
    const { error } = await supabase.auth.updateUser({ phone: phone ?? '' });
    setResending(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setResendCountdown(60);
      setOtp(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    }
  };

  const masked = phone
    ? phone.slice(0, -4).replace(/\d/g, '•') + phone.slice(-4)
    : '';

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24 }]}>
      <Pressable style={styles.back} onPress={() => router.back()}>
        <Feather name="arrow-left" size={22} color="#005CE6" />
      </Pressable>

      <View style={styles.content}>
        <View style={styles.iconWrap}>
          <Feather name="message-circle" size={36} color="#005CE6" />
        </View>

        <Text style={styles.title}>Verify your number</Text>
        <Text style={styles.sub}>
          Enter the 6-digit code sent to{'\n'}
          <Text style={styles.phone}>{masked}</Text>
        </Text>

        <View style={styles.otpRow}>
          {otp.map((digit, idx) => (
            <TextInput
              key={idx}
              ref={r => { inputs.current[idx] = r; }}
              style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
              value={digit}
              onChangeText={val => handleChange(val, idx)}
              onKeyPress={e => handleKeyPress(e, idx)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
              autoFocus={idx === 0}
            />
          ))}
        </View>

        <View style={styles.btnWrap}>
          <GradientButton
            title="Verify"
            onPress={handleVerify}
            loading={loading}
          />
        </View>

        <Pressable
          style={[styles.resend, resendCountdown > 0 && styles.resendDisabled]}
          onPress={handleResend}
          disabled={resendCountdown > 0 || resending}
        >
          {resendCountdown > 0 ? (
            <Text style={styles.resendText}>
              Resend code in{' '}
              <Text style={styles.resendTimer}>{resendCountdown}s</Text>
            </Text>
          ) : (
            <Text style={[styles.resendText, { color: '#005CE6' }]}>
              {resending ? 'Sending…' : 'Resend code'}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  back: { paddingHorizontal: 20, paddingVertical: 8 },

  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 32,
  },

  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#EDF3FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },

  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#071929',
    textAlign: 'center',
    marginBottom: 10,
  },
  sub: {
    fontSize: 15,
    color: '#4A6B8A',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 36,
  },
  phone: { fontWeight: '700', color: '#071929' },

  otpRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 36,
  },
  otpBox: {
    width: 46,
    height: 56,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#C5D9F5',
    backgroundColor: '#F4F9FF',
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: '#071929',
  },
  otpBoxFilled: {
    borderColor: '#005CE6',
    backgroundColor: '#EDF3FF',
  },

  btnWrap: { width: '100%', marginBottom: 20 },

  resend: { paddingVertical: 12 },
  resendDisabled: { opacity: 0.6 },
  resendText: { fontSize: 14, color: '#4A6B8A', textAlign: 'center' },
  resendTimer: { fontWeight: '700', color: '#005CE6' },
});
