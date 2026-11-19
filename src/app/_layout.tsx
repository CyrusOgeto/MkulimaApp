import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* The main app with the tabs */}
      <Stack.Screen name="(tabs)" />
      
      {/* The login screen */}
      <Stack.Screen name="auth/login" />
    </Stack>
  );
}