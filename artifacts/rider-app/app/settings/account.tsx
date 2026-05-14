import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, Alert, Pressable } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { GradientButton } from '@/components/GradientButton';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { router } from 'expo-router';

export default function AccountSettingsScreen() {
  const { user, profile, refreshRider, signOut } = useAuth();
  
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [city, setCity] = useState(profile?.city || '');
  const [area, setArea] = useState(profile?.area || '');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!user) return;
    setLoading(true);
    try {
      await supabase.from('profiles').update({
        full_name: fullName,
        phone,
        city,
        area,
      }).eq('id', user.id);
      await refreshRider();
      Alert.alert('Success', 'Profile updated successfully');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Account', 'Are you sure? This action cannot be undone and you will lose all data.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.access_token) {
              await fetch(`${process.env.EXPO_PUBLIC_EDGE_FUNCTIONS_BASE_URL}/delete-account`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({}),
              });
            }
          } catch {}
          await signOut();
          router.replace('/welcome');
      }}
    ]);
  };

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollViewCompat contentContainerStyle={styles.scroll}>
        <Text style={styles.sectionTitle}>Personal Details</Text>
        <View style={styles.formCard}>
          <TextInput style={styles.input} placeholder="Full Name" placeholderTextColor="#7B7E99" value={fullName} onChangeText={setFullName} />
          <TextInput style={styles.input} placeholder="Phone Number" placeholderTextColor="#7B7E99" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <TextInput style={styles.input} placeholder="City" placeholderTextColor="#7B7E99" value={city} onChangeText={setCity} />
          <TextInput style={styles.input} placeholder="Area" placeholderTextColor="#7B7E99" value={area} onChangeText={setArea} />
          <View style={{ marginTop: 8 }}>
            <GradientButton title="Save Changes" onPress={handleSave} loading={loading} />
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: '#EF4444', marginTop: 40 }]}>Danger Zone</Text>
        <Pressable style={styles.deleteBtn} onPress={handleDelete}>
          <Text style={styles.deleteText}>Delete Account</Text>
        </Pressable>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  scroll: { padding: 24, paddingBottom: 40 },
  sectionTitle: { color: '#7B7E99', fontSize: 14, fontWeight: 'bold', marginBottom: 16, textTransform: 'uppercase' },
  formCard: { gap: 16 },
  input: { backgroundColor: '#1A1C35', borderWidth: 1, borderColor: '#1E2040', borderRadius: 12, padding: 16, color: '#F0F0FA', fontSize: 16 },
  deleteBtn: { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderWidth: 1, borderColor: '#EF4444', borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  deleteText: { color: '#EF4444', fontSize: 16, fontWeight: 'bold' },
});