import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/auth';

export default function SignUpScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = email.includes('@') && password.length >= 6;

  async function handleSignUp() {
    setError('');
    setSaving(true);
    const { error } = await signUp(email.trim(), password);
    setSaving(false);
    if (error) {
      setError(error);
    } else {
      router.push('/(onboarding)/user-type' as any);
    }
  }

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Text style={s.backText}>← Back</Text>
        </TouchableOpacity>

        <View style={s.inner}>
          <Text style={s.title}>Create account</Text>
          <Text style={s.sub}>You'll use this email and password to log in.</Text>

          <View style={s.field}>
            <Text style={s.label}>EMAIL</Text>
            <TextInput
              style={s.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor="#BBBBBB"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
          </View>

          <View style={s.field}>
            <Text style={s.label}>PASSWORD</Text>
            <TextInput
              style={s.input}
              value={password}
              onChangeText={setPassword}
              placeholder="At least 6 characters"
              placeholderTextColor="#BBBBBB"
              secureTextEntry
              autoComplete="new-password"
            />
          </View>

          {error !== '' && <Text style={s.error}>{error}</Text>}
        </View>

        <View style={s.footer}>
          <TouchableOpacity
            style={[s.btn, (!canSubmit || saving) && s.btnDisabled]}
            onPress={handleSignUp}
            disabled={!canSubmit || saving}
            activeOpacity={0.85}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.btnText}>Continue</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  backBtn: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 },
  backText: { color: '#999999', fontSize: 15 },
  inner: { flex: 1, paddingHorizontal: 24, paddingTop: 36 },
  title: { fontSize: 30, fontWeight: '800', color: '#111111', letterSpacing: -0.5, marginBottom: 6 },
  sub: { fontSize: 14, color: '#999999', marginBottom: 36, lineHeight: 21 },
  field: { marginBottom: 20 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: '#AAAAAA', marginBottom: 8 },
  input: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#111111',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  error: { color: '#DC2626', fontSize: 13, marginTop: 8 },
  footer: { paddingHorizontal: 20, paddingBottom: 16, paddingTop: 8 },
  btn: { backgroundColor: '#111111', borderRadius: 14, paddingVertical: 17, alignItems: 'center' },
  btnDisabled: { opacity: 0.25 },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16, letterSpacing: 0.2 },
});
