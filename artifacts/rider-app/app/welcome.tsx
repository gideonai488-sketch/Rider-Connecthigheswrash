import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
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
        {/* Overlay to darken photo slightly */}
        <View style={styles.overlay} />

        {/* Top bar — sits above everything */}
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

        {/* Scrollable bottom content area */}
        <LinearGradient
          colors={['transparent', 'rgba(1,12,26,0.88)', '#010C1A']}
          locations={[0, 0.38, 1]}
          style={styles.gradient}
        >
          <ScrollView
            contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 20 }]}
            showsVerticalScrollIndicator={false}
            bounces={false}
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

            {/* Get Started CTA */}
            <Pressable style={styles.ctaBtn} onPress={handleGetStarted} android_ripple={{ color: '#ddd' }}>
              <Text style={styles.ctaBtnText}>Get started</Text>
              <Feather name="arrow-right" size={18} color="#020D1C" style={{ marginLeft: 6 }} />
            </Pressable>

            {/* Sign-in link */}
            <Pressable onPress={handleSignIn} style={styles.existingRow}>
              <Text style={styles.existingText}>I already have an account</Text>
            </Pressable>

            {/* Trust line */}
            <View style={styles.trustRow}>
              <Feather name="shield" size={13} color="#4A8AAA" />
              <Text style={styles.trustText}>Verified riders · Insured trips</Text>
            </View>

            {/* Stats bar */}
            <View style={styles.statsRow}>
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
          </ScrollView>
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
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },

  // Top bar
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    zIndex: 10,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoIcon: {
    width: 38,
    height: 38,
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

  // Gradient fills the bottom ~65% of screen
  gradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: '70%',
    paddingTop: 60,
  },

  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 0,
  },

  // Badge
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 14,
    gap: 7,
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#00E5A0',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },

  // Headline
  headline: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 42,
    marginBottom: 10,
  },
  headlineAccent: {
    color: '#00BFFF',
  },

  // Subtitle
  subtitle: {
    color: 'rgba(240,240,250,0.8)',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 22,
  },

  // CTA
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 32,
    paddingVertical: 15,
    paddingHorizontal: 32,
    marginBottom: 12,
  },
  ctaBtnText: {
    color: '#020D1C',
    fontSize: 16,
    fontWeight: '700',
  },

  // Sign-in link
  existingRow: {
    alignItems: 'center',
    paddingVertical: 10,
    marginBottom: 8,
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
    marginBottom: 18,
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
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 16,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  statLabel: {
    color: '#4A8AAA',
    fontSize: 11,
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
});
