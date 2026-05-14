import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: '#020D1C' },
        headerStyle: { backgroundColor: '#020D1C' },
        headerTintColor: '#00BFFF',
        headerTitleStyle: { color: '#EEF5FF', fontWeight: '600', fontSize: 17 },
        headerShadowVisible: false,
        headerBackTitle: 'Back',
      }}
    >
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="sign-up" options={{ title: 'Create Account' }} />
      <Stack.Screen name="onboarding" options={{ title: 'Setup Profile', headerBackVisible: false }} />
      <Stack.Screen name="forgot" options={{ title: 'Reset Password' }} />
    </Stack>
  );
}
