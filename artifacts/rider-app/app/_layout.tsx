import 'react-native-url-polyfill/auto';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
// On web the Google Fonts CDN often times out in the preview environment.
// We skip loading custom fonts on web and fall back to system fonts instead.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { RiderProvider } from '@/context/RiderContext';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';

SplashScreen.preventAutoHideAsync();
const queryClient = new QueryClient();

function RootLayoutNav() {
  const { session, isLoading, rider, isReadyToWork, user } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;

    // Auth screens (sign-up, sign-in, onboarding, verify-phone, forgot) navigate
    // themselves after completing their action — don't interrupt them.
    if (segments[0] === '(auth)') return;
    if (segments.some(s => s === 'verify-phone')) return;

    if (!session) {
      router.replace('/welcome');
    } else if (!rider) {
      router.replace('/(auth)/sign-up');
    } else if (!isReadyToWork) {
      router.replace('/(auth)/onboarding');
    } else {
      router.replace('/(tabs)');
      registerForPushNotificationsAsync();
    }
    // segments is intentionally read but NOT listed as a dep —
    // this guard reacts to auth state changes only, not user navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, isLoading, rider, isReadyToWork]);

  async function registerForPushNotificationsAsync() {
    if (!user) return;

    // expo-notifications requires a development build with a projectId.
    // In Expo Go the PushNotificationIOS / NativeAppState native modules don't
    // exist and crash on import — skip entirely here.
    if (Constants.appOwnership === 'expo') return;
    if (Platform.OS === 'web') return;

    try {
      // Dynamic import so the module is never evaluated at startup in Expo Go
      const Notifications = await import('expo-notifications');

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') return;

      const token = (await Notifications.getExpoPushTokenAsync()).data;
      await supabase.from('riders').update({ push_token: token }).eq('id', user.id);
    } catch (e) {
      // Non-fatal — push notifications are a nice-to-have
      console.warn('Push token registration skipped:', e);
    }
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="job/[id]" options={{ headerShown: true, headerTitle: 'Job Details', headerStyle: { backgroundColor: '#FFFFFF' }, headerTintColor: '#071929' }} />
      <Stack.Screen name="chat/[orderId]" options={{ headerShown: true, headerTitle: 'Chat', headerStyle: { backgroundColor: '#FFFFFF' }, headerTintColor: '#071929' }} />
      <Stack.Screen name="settings/notifications" options={{ headerShown: true, headerTitle: 'Notifications', headerStyle: { backgroundColor: '#FFFFFF' }, headerTintColor: '#071929' }} />
      <Stack.Screen name="settings/payouts" options={{ headerShown: true, headerTitle: 'Payout Accounts', headerStyle: { backgroundColor: '#FFFFFF' }, headerTintColor: '#071929' }} />
      <Stack.Screen name="settings/account" options={{ headerShown: true, headerTitle: 'Account', headerStyle: { backgroundColor: '#FFFFFF' }, headerTintColor: '#071929' }} />
      <Stack.Screen name="settings/vehicle" options={{ headerShown: true, headerTitle: 'Vehicle Info', headerStyle: { backgroundColor: '#FFFFFF' }, headerTintColor: '#005CE6' }} />
      <Stack.Screen name="settings/kyc" options={{ headerShown: true, headerTitle: 'KYC Documents', headerStyle: { backgroundColor: '#FFFFFF' }, headerTintColor: '#005CE6' }} />
    </Stack>
  );
}

export default function RootLayout() {
  // Skip custom font loading on web — Google Fonts CDN times out in the preview
  // environment and causes an uncaught FontFaceObserver error. Native gets Inter.
  const [fontsLoaded, fontError] = useFonts(
    Platform.OS === 'web'
      ? {}
      : { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold }
  );

  useEffect(() => {
    if (Platform.OS === 'web' || fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (Platform.OS !== 'web' && !fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <AuthProvider>
                <RiderProvider>
                  <RootLayoutNav />
                </RiderProvider>
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
