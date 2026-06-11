import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/auth';

export default function Index() {
  const { session, dbProfile, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator size="large" color="#111111" />
      </View>
    );
  }

  if (!session) return <Redirect href="/(onboarding)" />;
  if (!dbProfile) return <Redirect href="/(onboarding)/user-type" />;
  return <Redirect href="/(app)" />;
}
