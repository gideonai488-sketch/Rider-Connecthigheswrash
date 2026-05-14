import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import {
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const HERO = require('@/assets/images/hero-rider.png');
const ICON = require('@/assets/images/icon.png');

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();

  const handleGetStarted = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/(auth)/sign-up');
  };

  const handleSignIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(auth)/sign-in');
  };

  return (
    <View style={styles.root}>
      <ImageBackground source={HERO} style={styles.hero} resizeMode="cover">
        {/* Top bar */}
        <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
          <View style={styles.logoRow}>
            <Image source={ICON} style={styles.logoIcon} resizeMode="contain" />
            <View>
              <Text style={styles.logoName}>HighestWash</Text>
              <Text style={styles.logoRole}>RIDER</Text>
            </View>
          </View>
          <Pressable style={styles.signInBtn} onPress={handleSignIn}>
            <Text style={styles.signInBtnText}>Sign in</Text>
          </Pressable>
        </View>

        {/* Bottom gradient + content */}
        <LinearGradient
          colors={['transparent', 'rgba(1,12,26,0.82)', '#010C1A']}
          locations={[0, 0.45, 1]}
          style={styles.gradient}
        >
          {/* Live badge */}
          <View style={styles.badge}>
            <View style={styles.badgeDot} />
            <Text style={styles.badgeText}>LIVE IN 19 COUNTRIES</Text>
          </View>

          {/* Headline */}
          <Text style={styles.headline}>
            {'Your city.\nYour hours.\n'}
            <Text style={styles.headlineAccent}>Your money.</Text>
          </Text>

          {/* Subtitle */}
          <Text style={styles.subtitle}>
            Deliver on your schedule. Get paid in your local currency.{'\n'}No boss, no shifts — just rides.
          </Text>

          {/* Get Started */}
          <Pressable style={styles.ctaBtn} onPress={handleGetStarted} android_ripple={{ color: '#ddd' }}>
            <Text style={styles.ctaBtnText}>Get started</Text>
            <Feather name="arrow-right" size={18} color="#020D1C" style={{ marginLeft: 6 }} />
          </Pressable>

          {/* Already have account */}
          <Pressable onPress={handleSignIn} style={styles.existingRow}>
            <Text style={styles.existingText}>I already have an account</Text>
          </Pressable>

          {/* Trust line */}
          <View style={styles.trustRow}>
            <Feather name="shield" size={13} color="#4A8AAA" />
            <Text style={styles.trustText}>Verified riders · Insured trips</Text>
          </View>

          {/* Stats */}
          <View style={[styles.statsRow, { paddingBottom: insets.bottom + 24 }]}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>10k+</Text>
              <Text style={styles.statLabel}>Riders</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>19</Text>
              <Text style={styles.statLabel}>Countries</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>Weekly</Text>
              <Text style={styles.statLabel}>Payouts</Text>
            </View>
          </View>
        </LinearGradient>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#010C1A',
  },
  hero: {
    flex: 1,
  },

  // Top bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  logoName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  logoRole: {
    color: '#78B4D0',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 2,
  },
  signInBtn: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 7,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  signInBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },

  // Bottom overlay
  gradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 80,
    paddingHorizontal: 24,
  },

  // Badge
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 20,
    gap: 7,
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#00E5A0',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },

  // Headline
  headline: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 44,
    marginBottom: 14,
  },
  headlineAccent: {
    color: '#00BFFF',
  },

  // Subtitle
  subtitle: {
    color: 'rgba(240,240,250,0.8)',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 28,
  },

  // CTA
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 32,
    paddingVertical: 16,
    paddingHorizontal: 32,
    marginBottom: 16,
  },
  ctaBtnText: {
    color: '#020D1C',
    fontSize: 16,
    fontWeight: '700',
  },

  // Already have account
  existingRow: {
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 12,
  },
  existingText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },

  // Trust
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 24,
  },
  trustText: {
    color: '#4A8AAA',
    fontSize: 12,
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 20,
    gap: 0,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    color: '#4A8AAA',
    fontSize: 11,
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
});
