import { useEffect, useRef } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { AuthProvider } from '../context/auth';

export default function RootLayout() {
  const router = useRouter();
  const responseListener = useRef<ReturnType<typeof Notifications.addNotificationResponseReceivedListener> | null>(null);

  useEffect(() => {
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = (response.notification.request.content.data ?? {}) as Record<string, string>;
      if (data.screen === 'channel' && data.id) {
        router.navigate({ pathname: '/channel/[id]', params: { id: data.id } } as any);
      } else if (data.screen === 'booking' && data.id) {
        router.navigate({ pathname: '/booking/[id]', params: { id: data.id, type: data.type ?? 'mine' } } as any);
      }
    });
    return () => {
      responseListener.current?.remove();
    };
  }, []);

  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(app)" />
        <Stack.Screen name="(onboarding)" />
      </Stack>
    </AuthProvider>
  );
}
