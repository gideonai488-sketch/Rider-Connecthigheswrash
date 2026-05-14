import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: '#0D0E1A' },
        headerStyle: { backgroundColor: '#0D0E1A' },
        headerTintColor: '#6C6FF5',
        headerTitleStyle: { color: '#F0F0FA', fontWeight: '600', fontSize: 17 },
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
