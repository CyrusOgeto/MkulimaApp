// import { Stack, useRootNavigationState, useRouter } from 'expo-router';
// import * as SecureStore from 'expo-secure-store';
// import { useEffect, useState } from 'react';
// import { ActivityIndicator, StyleSheet, View } from 'react-native';

// export default function RootLayout() {
//   const [isLoading, setIsLoading] = useState(true);
//   const [isAuthenticated, setIsAuthenticated] = useState(false);
  
//   const router = useRouter();
//   // This tells us if Expo Router is actually ready to handle navigation
//   const rootNavigationState = useRootNavigationState();

//   useEffect(() => {
//     async function checkAuth() {
//       try {
//         const token = await SecureStore.getItemAsync('userToken');
//         setIsAuthenticated(!!token);
//       } catch (error) {
//         setIsAuthenticated(false);
//       } finally {
//         setIsLoading(false);
//       }
//     }
//     checkAuth();
//   }, []);

//   useEffect(() => {
//     // 1. If the app is still loading, or Expo Router isn't ready yet, DO NOTHING.
//     if (isLoading || !rootNavigationState?.key) return;

//     // 2. Once everything is ready, redirect if necessary
//     if (!isAuthenticated) {
//       router.replace('/auth/login');
//     }
//   }, [isLoading, isAuthenticated, rootNavigationState?.key]);

//   // Show the spinner while we wait for SecureStore AND Expo Router to be ready
//   if (isLoading || !rootNavigationState?.key) {
//     return (
//       <View style={styles.loadingContainer}>
//         <ActivityIndicator size="large" color="#107C10" />
//       </View>
//     );
//   }

//   return (
//     <Stack screenOptions={{ headerShown: false }}>
//       <Stack.Screen name="(tabs)" />
//       {/* //<Stack.Screen name="auth/login" /> */}
//     </Stack>
//   );
// }

// const styles = StyleSheet.create({
//   loadingContainer: {
//     flex: 1,
//     backgroundColor: '#121212',
//     justifyContent: 'center',
//     alignItems: 'center',
//   },
// });
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="auth/login" />
    </Stack>
  );
}