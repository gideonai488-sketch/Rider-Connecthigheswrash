import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  isOnline: boolean;
  onToggle: () => Promise<void>;
  size?: 'small' | 'large';
}

export function OnlineToggle({ isOnline, onToggle, size = 'small' }: Props) {
  const [loading, setLoading] = useState(false);

  const handlePress = async () => {
    if (loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    await onToggle();
    setLoading(false);
  };

  if (size === 'large') {
    return (
      <Pressable onPress={handlePress} style={styles.largeWrap}>
        {isOnline ? (
          <LinearGradient
            colors={['#00875A', '#00A86B']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.largePill}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <View style={styles.largeInner}>
                <View style={styles.largeDotOn} />
                <Text style={styles.largeTextOn}>ONLINE</Text>
                <Text style={styles.largeSub}>Tap to go offline</Text>
              </View>
            )}
          </LinearGradient>
        ) : (
          <View style={styles.largePillOff}>
            {loading ? (
              <ActivityIndicator color="#4A6B8A" size="small" />
            ) : (
              <View style={styles.largeInner}>
                <View style={styles.largeDotOff} />
                <Text style={styles.largeTextOff}>OFFLINE</Text>
                <Text style={styles.largeSubOff}>Tap to go online</Text>
              </View>
            )}
          </View>
        )}
      </Pressable>
    );
  }

  // small (header pill)
  return (
    <Pressable onPress={handlePress} style={styles.container} hitSlop={8}>
      {isOnline ? (
        <LinearGradient
          colors={['#00875A', '#007A50']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.pill}
        >
          <View style={styles.dotOn} />
          {loading
            ? <ActivityIndicator color="#FFF" size="small" style={{ marginLeft: 4 }} />
            : <Text style={styles.textOn}>ONLINE</Text>
          }
        </LinearGradient>
      ) : (
        <View style={styles.pillOff}>
          <View style={styles.dotOff} />
          {loading
            ? <ActivityIndicator color="#4A6B8A" size="small" style={{ marginLeft: 4 }} />
            : <Text style={styles.textOff}>OFFLINE</Text>
          }
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // ── small ────────────────────────────────────────────────────────────────
  container: { borderRadius: 24, overflow: 'hidden', alignSelf: 'flex-start' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 9,
  },
  pillOff: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 9,
    backgroundColor: '#F4F9FF',
    borderWidth: 1.5, borderColor: '#C5D9F5',
    borderRadius: 24,
  },
  dotOn: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.8)' },
  dotOff: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#9CA3AF' },
  textOn: { color: '#FFFFFF', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 },
  textOff: { color: '#4A6B8A', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 },

  // ── large ────────────────────────────────────────────────────────────────
  largeWrap: { borderRadius: 20, overflow: 'hidden', width: '100%' },
  largePill: {
    paddingVertical: 20, paddingHorizontal: 28,
    alignItems: 'center', justifyContent: 'center',
  },
  largePillOff: {
    paddingVertical: 20, paddingHorizontal: 28,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F4F9FF',
    borderWidth: 2, borderColor: '#C5D9F5',
    borderRadius: 20,
  },
  largeInner: { alignItems: 'center', gap: 4 },
  largeDotOn: {
    width: 12, height: 12, borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.7)', marginBottom: 4,
  },
  largeDotOff: {
    width: 12, height: 12, borderRadius: 6,
    backgroundColor: '#9CA3AF', marginBottom: 4,
  },
  largeTextOn: { color: '#FFFFFF', fontWeight: '900', fontSize: 22, letterSpacing: 2 },
  largeTextOff: { color: '#071929', fontWeight: '900', fontSize: 22, letterSpacing: 2 },
  largeSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  largeSubOff: { color: '#4A6B8A', fontSize: 12, marginTop: 2 },
});
