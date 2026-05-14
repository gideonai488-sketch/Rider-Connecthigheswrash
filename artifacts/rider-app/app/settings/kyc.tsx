import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { KycKind } from '@/types';

const DOCS: { kind: KycKind; label: string; desc: string; icon: string }[] = [
  { kind: 'license', label: "Driver's License", desc: 'Front of your driving licence', icon: 'credit-card' },
  { kind: 'id', label: 'National ID', desc: 'Government-issued photo ID', icon: 'user' },
  { kind: 'vehicle', label: 'Vehicle Registration', desc: "Your vehicle's registration certificate", icon: 'truck' },
  { kind: 'insurance', label: 'Insurance', desc: 'Current insurance certificate', icon: 'shield' },
];

const STATUS_STYLE: Record<string, { color: string; bg: string; icon: string }> = {
  approved: { color: '#00E5A0', bg: 'rgba(0,229,160,0.12)', icon: 'check-circle' },
  pending:  { color: '#F59E0B', bg: 'rgba(245,158,11,0.12)', icon: 'clock' },
  rejected: { color: '#EF4444', bg: 'rgba(239,68,68,0.12)', icon: 'x-circle' },
  missing:  { color: '#4A8AAA', bg: 'rgba(74,138,170,0.08)', icon: 'upload' },
};

export default function KycScreen() {
  const { user, riderDocuments, refreshRider } = useAuth();
  const [uploading, setUploading] = useState<KycKind | null>(null);

  const getDoc = (kind: KycKind) => riderDocuments.find(d => d.kind === kind);

  const handleUpload = async (kind: KycKind) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      quality: 0.85,
      allowsEditing: true,
    });
    if (result.canceled || !result.assets[0]) return;
    if (!user) return;

    setUploading(kind);
    try {
      const asset = result.assets[0];
      const ext = asset.uri.split('.').pop() ?? 'jpg';
      const path = `${user.id}/${kind}/${Date.now()}.${ext}`;

      const response = await fetch(asset.uri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from('rider-documents')
        .upload(path, blob, { upsert: true, contentType: `image/${ext}` });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('rider-documents')
        .getPublicUrl(path);

      const existing = getDoc(kind);
      if (existing) {
        await supabase
          .from('rider_documents')
          .update({ file_url: publicUrl, status: 'pending' })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('rider_documents')
          .insert({ rider_id: user.id, kind, file_url: publicUrl, status: 'pending' });
      }

      await refreshRider();
      Alert.alert('Uploaded', `${kind.charAt(0).toUpperCase() + kind.slice(1)} document submitted for review.`);
    } catch (e: any) {
      Alert.alert('Upload Failed', e.message ?? 'Please try again.');
    } finally {
      setUploading(null);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <Feather name="info" size={16} color="#00BFFF" />
        <Text style={styles.infoText}>
          Documents are reviewed by our team within 24–48 hours. You need all 4 approved to go online.
        </Text>
      </View>

      {DOCS.map(doc => {
        const existing = getDoc(doc.kind);
        const rawStatus = existing ? existing.status : 'missing';
        const statusKey = rawStatus in STATUS_STYLE ? rawStatus : 'missing';
        const s = STATUS_STYLE[statusKey];
        const isUploading = uploading === doc.kind;

        return (
          <View key={doc.kind} style={styles.docCard}>
            {/* Header row */}
            <View style={styles.docHeader}>
              <View style={styles.docIconWrap}>
                <Feather name={doc.icon as any} size={22} color="#00BFFF" />
              </View>
              <View style={styles.docInfo}>
                <Text style={styles.docLabel}>{doc.label}</Text>
                <Text style={styles.docDesc}>{doc.desc}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: s.bg }]}>
                <Feather name={s.icon as any} size={12} color={s.color} />
                <Text style={[styles.statusText, { color: s.color }]}>
                  {rawStatus.toUpperCase()}
                </Text>
              </View>
            </View>

            {/* Preview thumbnail */}
            {existing?.file_url && (
              <Image
                source={{ uri: existing.file_url }}
                style={styles.preview}
                resizeMode="cover"
              />
            )}

            {/* Rejection reason */}
            {rawStatus === 'rejected' && (
              <View style={styles.rejectedNote}>
                <Feather name="alert-triangle" size={13} color="#EF4444" />
                <Text style={styles.rejectedText}>
                  Document rejected — please re-upload a clear, valid document.
                </Text>
              </View>
            )}

            {/* Upload button */}
            <Pressable
              style={[
                styles.uploadBtn,
                rawStatus === 'approved' && styles.uploadBtnDisabled,
              ]}
              onPress={() => handleUpload(doc.kind)}
              disabled={isUploading || rawStatus === 'approved'}
            >
              {isUploading ? (
                <ActivityIndicator color="#00BFFF" size="small" />
              ) : (
                <>
                  <Feather
                    name={rawStatus === 'approved' ? 'check' : 'upload'}
                    size={15}
                    color={rawStatus === 'approved' ? '#00E5A0' : '#00BFFF'}
                  />
                  <Text style={[
                    styles.uploadBtnText,
                    rawStatus === 'approved' && { color: '#00E5A0' },
                  ]}>
                    {rawStatus === 'approved'
                      ? 'Approved'
                      : existing
                        ? 'Replace Document'
                        : 'Upload Document'}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020D1C' },
  content: { padding: 16, paddingBottom: 60 },

  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(0,191,255,0.07)',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,191,255,0.2)',
    marginBottom: 20,
  },
  infoText: { flex: 1, color: '#A0C8E0', fontSize: 13, lineHeight: 19 },

  docCard: {
    backgroundColor: '#051828',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#0D3362',
    padding: 16,
    marginBottom: 16,
    gap: 14,
  },

  docHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  docIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(0,191,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  docInfo: { flex: 1 },
  docLabel: { color: '#EEF5FF', fontSize: 15, fontWeight: '700', marginBottom: 2 },
  docDesc: { color: '#4A8AAA', fontSize: 12 },

  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },

  preview: {
    width: '100%',
    height: 130,
    borderRadius: 10,
    backgroundColor: '#071E3A',
  },

  rejectedNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239,68,68,0.08)',
    borderRadius: 8,
    padding: 10,
  },
  rejectedText: { flex: 1, color: '#EF4444', fontSize: 12 },

  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#00BFFF',
    backgroundColor: 'rgba(0,191,255,0.06)',
  },
  uploadBtnDisabled: {
    borderColor: '#00E5A0',
    backgroundColor: 'rgba(0,229,160,0.06)',
  },
  uploadBtnText: { color: '#00BFFF', fontSize: 14, fontWeight: '700' },
});
