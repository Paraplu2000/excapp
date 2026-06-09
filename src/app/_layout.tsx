import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '../context/auth';

function RootLayoutNav() {
  const { onboarded } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const seg = segments as string[];
    if (seg.length === 0) return;
    const inOnboarding = seg[0] === '(onboarding)';
    if (!onboarded && !inOnboarding) {
      router.replace('/(onboarding)' as any);
    } else if (onboarded && inOnboarding) {
      router.replace('/(app)' as any);
    }
  }, [onboarded, segments]);

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Screen name="(app)" />
      <Stack.Screen name="(onboarding)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}
