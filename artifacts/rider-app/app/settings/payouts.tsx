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
              <Feather name="credit-card" size={24} color="#00BFFF" />
              {acc.is_default && <View style={styles.defaultBadge}><Text style={styles.defaultText}>Default</Text></View>}
            </View>
            <Text style={styles.bankName}>{acc.bank_name}</Text>
            <Text style={styles.accNum}>•••• {acc.account_number.slice(-4)}</Text>
            <Text style={styles.accName}>{acc.account_name}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Add New Account</Text>
        <View style={styles.formCard}>
          <TextInput style={styles.input} placeholder="Bank Name" placeholderTextColor="#4A8AAA" value={bankName} onChangeText={setBankName} />
          <TextInput style={styles.input} placeholder="Bank Code (Optional)" placeholderTextColor="#4A8AAA" value={bankCode} onChangeText={setBankCode} />
          <TextInput style={styles.input} placeholder="Account Number" placeholderTextColor="#4A8AAA" value={accountNumber} onChangeText={setAccountNumber} keyboardType="numeric" />
          <TextInput style={styles.input} placeholder="Account Holder Name" placeholderTextColor="#4A8AAA" value={accountName} onChangeText={setAccountName} />
          <View style={{ marginTop: 8 }}>
            <GradientButton title="Add Account" onPress={handleAddAccount} loading={loading} />
          </View>
        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020D1C' },
  scroll: { padding: 24, paddingBottom: 40 },
  sectionTitle: { color: '#4A8AAA', fontSize: 14, fontWeight: 'bold', marginBottom: 12, marginTop: 16, textTransform: 'uppercase' },
  card: { backgroundColor: '#051828', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#0D3362', marginBottom: 12 },
  accHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  defaultBadge: { backgroundColor: 'rgba(0,191,255,0.2)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  defaultText: { color: '#00BFFF', fontSize: 10, fontWeight: 'bold' },
  bankName: { color: '#EEF5FF', fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  accNum: { color: '#A0C8E0', fontSize: 16, marginBottom: 8, letterSpacing: 2 },
  accName: { color: '#4A8AAA', fontSize: 14 },
  formCard: { gap: 16 },
  input: { backgroundColor: '#071E3A', borderWidth: 1, borderColor: '#0D3362', borderRadius: 12, padding: 16, color: '#EEF5FF', fontSize: 16 },
});