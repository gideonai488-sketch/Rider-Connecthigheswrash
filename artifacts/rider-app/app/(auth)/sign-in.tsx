import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Alert } from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { GradientButton } from '@/components/GradientButton';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { LinearGradient } from 'expo-linear-gradient';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      Alert.alert('Sign In Failed', error.message);
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['rgba(0,92,230,0.15)', 'transparent']} style={styles.topGradient} />
      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>Highest Wash Rider</Text>
          <Text style={styles.subtitle}>Sign in to your rider account</Text>
        </View>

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
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#4A6B8A"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <View style={styles.forgotContainer}>
            <Link href="/(auth)/forgot" asChild>
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Link>
          </View>

          <GradientButton title="Sign In" onPress={handleSignIn} loading={loading} />

          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>Don't have an account? </Text>
            <Link href="/(auth)/sign-up" asChild>
              <Text style={styles.signupLink}>Sign Up</Text>
            </Link>
          </View>
        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
  },
  scroll: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  header: {
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#071929',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#4A6B8A',
  },
  form: {
    gap: 16,
  },
  input: {
    backgroundColor: '#EDF3FF',
    borderWidth: 1,
    borderColor: '#C5D9F5',
    borderRadius: 12,
    padding: 16,
    color: '#071929',
    fontSize: 16,
  },
  forgotContainer: {
    alignItems: 'flex-end',
  },
  forgotText: {
    color: '#005CE6',
    fontSize: 14,
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  signupText: {
    color: '#4A6B8A',
    fontSize: 14,
  },
  signupLink: {
    color: '#005CE6',
    fontSize: 14,
    fontWeight: 'bold',
  },
});