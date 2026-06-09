import { useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.top}>
          <Text style={styles.logo}>EXC</Text>
          <Text style={styles.logoSub}>EQUIXCONNECT</Text>
        </View>

        <View style={styles.middle}>
          <Text style={styles.tagline}>Find your next{'\n'}season. Connect{'\n'}with the people{'\n'}who make it work.</Text>
          <Text style={styles.taglineSub}>
            The professional marketplace for the equine industry.
          </Text>
        </View>

        <View style={styles.bottom}>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => router.push('/(onboarding)/user-type' as any)}
            activeOpacity={0.85}>
            <Text style={styles.btnPrimaryText}>Get started</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnGhost} activeOpacity={0.6}>
            <Text style={styles.btnGhostText}>Already have an account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0e14',
  },
  inner: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'space-between',
    paddingTop: 32,
    paddingBottom: 8,
  },
  top: {},
  logo: {
    fontSize: 72,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -3,
    lineHeight: 70,
  },
  logoSub: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.28)',
    letterSpacing: 4.5,
    marginTop: 4,
  },
  middle: {
    paddingBottom: 12,
  },
  tagline: {
    fontSize: 34,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 40,
    letterSpacing: -0.8,
  },
  taglineSub: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.38)',
    marginTop: 18,
    lineHeight: 21,
  },
  bottom: {
    paddingBottom: 8,
    gap: 8,
  },
  btnPrimary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 17,
    alignItems: 'center',
  },
  btnPrimaryText: {
    color: '#0a0e14',
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.2,
  },
  btnGhost: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnGhostText: {
    color: 'rgba(255,255,255,0.38)',
    fontSize: 14,
  },
});
