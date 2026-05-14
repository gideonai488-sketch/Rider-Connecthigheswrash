import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, Alert, ScrollView } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { GradientButton } from '@/components/GradientButton';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Feather } from '@expo/vector-icons';

export default function PayoutsSettingsScreen() {
  const { user, payoutAccounts, refreshRider } = useAuth();
  
  const [bankName, setBankName] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAddAccount = async () => {
    if (!user || !bankName || !accountNumber || !accountName) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    setLoading(true);
    try {
      await supabase.from('rider_payout_accounts').insert({
        rider_id: user.id,
        bank_name: bankName,
        bank_code: bankCode,
        account_number: accountNumber,
        account_name: accountName,
        is_default: payoutAccounts.length === 0,
      });
      await refreshRider();
      setBankName('');
      setBankCode('');
      setAccountNumber('');
      setAccountName('');
      Alert.alert('Success', 'Account added successfully');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scroll}>
        <Text style={styles.sectionTitle}>Your Accounts</Text>
        {payoutAccounts.map(acc => (
          <View key={acc.id} style={styles.card}>
            <View style={styles.accHeader}>
              <Feather name="credit-card" size={24} color="#6C6FF5" />
              {acc.is_default && <View style={styles.defaultBadge}><Text style={styles.defaultText}>Default</Text></View>}
            </View>
            <Text style={styles.bankName}>{acc.bank_name}</Text>
            <Text style={styles.accNum}>•••• {acc.account_number.slice(-4)}</Text>
            <Text style={styles.accName}>{acc.account_name}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Add New Account</Text>
        <View style={styles.formCard}>
          <TextInput style={styles.input} placeholder="Bank Name" placeholderTextColor="#7B7E99" value={bankName} onChangeText={setBankName} />
          <TextInput style={styles.input} placeholder="Bank Code (Optional)" placeholderTextColor="#7B7E99" value={bankCode} onChangeText={setBankCode} />
          <TextInput style={styles.input} placeholder="Account Number" placeholderTextColor="#7B7E99" value={accountNumber} onChangeText={setAccountNumber} keyboardType="numeric" />
          <TextInput style={styles.input} placeholder="Account Holder Name" placeholderTextColor="#7B7E99" value={accountName} onChangeText={setAccountName} />
          <View style={{ marginTop: 8 }}>
            <GradientButton title="Add Account" onPress={handleAddAccount} loading={loading} />
          </View>
        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  scroll: { padding: 24, paddingBottom: 40 },
  sectionTitle: { color: '#7B7E99', fontSize: 14, fontWeight: 'bold', marginBottom: 12, marginTop: 16, textTransform: 'uppercase' },
  card: { backgroundColor: '#141525', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#1E2040', marginBottom: 12 },
  accHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  defaultBadge: { backgroundColor: 'rgba(108,111,245,0.2)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  defaultText: { color: '#6C6FF5', fontSize: 10, fontWeight: 'bold' },
  bankName: { color: '#F0F0FA', fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  accNum: { color: '#C0C2D8', fontSize: 16, marginBottom: 8, letterSpacing: 2 },
  accName: { color: '#7B7E99', fontSize: 14 },
  formCard: { gap: 16 },
  input: { backgroundColor: '#1A1C35', borderWidth: 1, borderColor: '#1E2040', borderRadius: 12, padding: 16, color: '#F0F0FA', fontSize: 16 },
});