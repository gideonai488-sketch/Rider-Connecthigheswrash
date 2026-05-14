import React, { useState } from 'react';
import { StyleSheet, Text, View, Alert, Image, Pressable, TextInput } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { GradientButton } from '@/components/GradientButton';
import { Feather } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';

const DOC_STEPS = [
  { kind: 'license', title: "Driver's License", desc: "Upload the front of your valid driver's license." },
  { kind: 'id', title: "National ID", desc: "Upload your valid national ID card." },
  { kind: 'vehicle', title: "Vehicle Registration", desc: "Upload your vehicle registration document." },
  { kind: 'insurance', title: "Insurance Document", desc: "Upload your vehicle insurance policy." },
];

export default function OnboardingScreen() {
  const { user, refreshRider } = useAuth();
  const [step, setStep] = useState(0); // 0-3 for docs, 4 for bank, 5 done
  const [loading, setLoading] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);

  // Bank form state
  const [bankName, setBankName] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImageUri(result.assets[0].uri);
    }
  };

  const uploadDoc = async () => {
    if (!imageUri || !user) {
      Alert.alert('Error', 'Please select an image first');
      return;
    }
    setLoading(true);
    const kind = DOC_STEPS[step].kind;
    const filename = `${kind}_${Date.now()}.jpg`;
    const path = `${user.id}/${kind}/${filename}`;

    try {
      // Simplified upload approach for React Native
      const fileExt = imageUri.split('.').pop()?.toLowerCase() || 'jpeg';
      const fileData = { uri: imageUri, type: `image/${fileExt}`, name: filename } as any;

      const { data, error: uploadError } = await supabase.storage.from('rider-documents').upload(path, fileData, { upsert: true });

      if (uploadError) {
        throw uploadError;
      }

      const { data: publicUrlData } = supabase.storage.from('rider-documents').getPublicUrl(path);

      const { error: dbError } = await supabase.from('rider_documents').upsert({
        rider_id: user.id,
        kind,
        status: 'pending',
        file_url: publicUrlData.publicUrl,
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

  const saveBankDetails = async () => {
    if (!user || !bankName || !bankCode || !accountNumber || !accountName) {
      Alert.alert('Error', 'Please fill in all bank details');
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
        is_default: true,
      });

      await supabase.from('riders').update({
        bank_name: bankName,
        bank_code: bankCode,
        bank_account: accountNumber,
      }).eq('id', user.id);

      await refreshRider();
      setStep(5);
    } catch (e: any) {
      Alert.alert('Save Failed', e.message);
    } finally {
      setLoading(false);
    }
  };

  if (step === 5) {
    return (
      <View style={styles.doneContainer}>
        <View style={styles.iconCircle}>
          <Feather name="check" size={40} color="#22C55E" />
        </View>
        <Text style={styles.doneTitle}>Documents Submitted!</Text>
        <Text style={styles.doneSubtitle}>Your account is pending admin approval. You can explore the app in the meantime.</Text>
        <View style={{ width: '100%', paddingHorizontal: 24, marginTop: 40 }}>
          <GradientButton title="Go to App" onPress={() => router.replace('/(tabs)')} />
        </View>
      </View>
    );
  }

  const isDocStep = step < 4;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.stepIndicator}>Step {step + 1} of 5</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${((step) / 5) * 100}%` }]} />
        </View>
      </View>

      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scroll}>
        {isDocStep ? (
          <View style={styles.content}>
            <Text style={styles.title}>{DOC_STEPS[step].title}</Text>
            <Text style={styles.subtitle}>{DOC_STEPS[step].desc}</Text>

            <Pressable style={styles.imagePicker} onPress={pickImage}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.previewImage} />
              ) : (
                <View style={styles.placeholderContainer}>
                  <Feather name="camera" size={32} color="#7B7E99" />
                  <Text style={styles.placeholderText}>Tap to take or pick photo</Text>
                </View>
              )}
            </Pressable>

            <View style={{ marginTop: 24 }}>
              <GradientButton title="Upload & Continue" onPress={uploadDoc} loading={loading} disabled={!imageUri} />
            </View>
          </View>
        ) : (
          <View style={styles.content}>
            <Text style={styles.title}>Bank Account</Text>
            <Text style={styles.subtitle}>Where should we send your payouts?</Text>

            <View style={styles.form}>
              <TextInput style={styles.input} placeholder="Bank Name" placeholderTextColor="#7B7E99" value={bankName} onChangeText={setBankName} />
              <TextInput style={styles.input} placeholder="Bank Code (Routing)" placeholderTextColor="#7B7E99" value={bankCode} onChangeText={setBankCode} />
              <TextInput style={styles.input} placeholder="Account Number" placeholderTextColor="#7B7E99" value={accountNumber} onChangeText={setAccountNumber} keyboardType="numeric" />
              <TextInput style={styles.input} placeholder="Account Holder Name" placeholderTextColor="#7B7E99" value={accountName} onChangeText={setAccountName} />
            </View>

            <View style={{ marginTop: 24 }}>
              <GradientButton title="Complete Setup" onPress={saveBankDetails} loading={loading} />
            </View>
          </View>
        )}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  header: { paddingTop: 60, paddingHorizontal: 24, paddingBottom: 16, backgroundColor: '#141525', borderBottomWidth: 1, borderBottomColor: '#1E2040' },
  stepIndicator: { color: '#6C6FF5', fontSize: 14, fontWeight: 'bold', marginBottom: 8 },
  progressBar: { height: 4, backgroundColor: '#1E2040', borderRadius: 2 },
  progressFill: { height: '100%', backgroundColor: '#6C6FF5', borderRadius: 2 },
  scroll: { flexGrow: 1, padding: 24 },
  content: { flex: 1 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#F0F0FA', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#7B7E99', marginBottom: 32 },
  imagePicker: { height: 200, backgroundColor: '#1A1C35', borderRadius: 16, borderWidth: 1, borderColor: '#1E2040', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  placeholderContainer: { alignItems: 'center', gap: 12 },
  placeholderText: { color: '#7B7E99', fontSize: 14 },
  form: { gap: 16 },
  input: { backgroundColor: '#1A1C35', borderWidth: 1, borderColor: '#1E2040', borderRadius: 12, padding: 16, color: '#F0F0FA', fontSize: 16 },
  doneContainer: { flex: 1, backgroundColor: '#0D0E1A', alignItems: 'center', justifyContent: 'center', padding: 24 },
  iconCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(34, 197, 94, 0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  doneTitle: { fontSize: 24, fontWeight: 'bold', color: '#F0F0FA', marginBottom: 12 },
  doneSubtitle: { fontSize: 16, color: '#7B7E99', textAlign: 'center', lineHeight: 24 },
});