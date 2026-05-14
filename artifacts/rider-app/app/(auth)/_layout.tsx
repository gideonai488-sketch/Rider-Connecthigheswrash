import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: '#FFFFFF' },
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTintColor: '#005CE6',
        headerTitleStyle: { color: '#071929', fontWeight: '600', fontSize: 17 },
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
