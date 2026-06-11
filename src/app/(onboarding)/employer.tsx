import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import LocationAutocomplete from '../../components/LocationAutocomplete';

const COMPANY_TYPES = [
  'Competition Stable',
  'Stud Farm',
  'Racing Yard',
  'Livery Yard',
  'Riding School',
  'Private Yard',
  'Breeding Operation',
  'Other',
];

const ROLES_NEEDED = [
  'Show Groom', 'Yard Groom', 'Rider', 'Driver (C+E)',
  'Physiotherapist', 'Farrier', 'Equine Dentist', 'Osteopath',
  'Vet', 'Yard Manager', 'General Assistant',
];

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[s.chip, active && s.chipActive]} onPress={onPress} activeOpacity={0.7}>
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function SectionLabel({ title }: { title: string }) {
  return <Text style={s.sectionLabel}>{title}</Text>;
}

export default function EmployerOnboarding() {
  const router = useRouter();
  const { user } = useAuth();

  const [companyName, setCompanyName] = useState('');
  const [companyType, setCompanyType] = useState('');
  const [location, setLocation] = useState('');
  const [about, setAbout] = useState('');
  const [horseCount, setHorseCount] = useState('');
  const [website, setWebsite] = useState('');
  const [rolesNeeded, setRolesNeeded] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function toggleRole(role: string) {
    setRolesNeeded((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  }

  async function handleSubmit() {
    if (!companyName.trim()) { Alert.alert('Company name required', 'Please enter your yard or company name.'); return; }
    if (!companyType) { Alert.alert('Company type required', 'Please select the type of operation.'); return; }
    if (!location.trim()) { Alert.alert('Location required', 'Please select your location.'); return; }

    const currentUser = user ?? (await supabase.auth.getUser()).data.user;
    if (!currentUser) { Alert.alert('Not signed in'); return; }

    setSaving(true);
    try {
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: currentUser.id,
        email: currentUser.email,
        name: companyName.trim(),
        user_type: 'employer',
      });
      if (profileError) throw profileError;

      const { error: empError } = await supabase.from('employers').insert({
        user_id: currentUser.id,
        company_name: companyName.trim(),
        company_type: companyType,
        location: location.trim(),
        about: about.trim(),
        horse_count: horseCount.trim() || null,
        website: website.trim() || null,
        roles_needed: rolesNeeded,
      });
      if (empError) throw empError;

      router.replace('/(app)' as any);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save your profile. Please try again.');
    }
    setSaving(false);
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={s.topBar}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
            <Text style={s.back}>← Back</Text>
          </TouchableOpacity>
          <Text style={s.step}>Employer profile</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Text style={s.heading}>Tell us about your yard</Text>
          <Text style={s.subheading}>This helps professionals understand who you are before accepting a booking.</Text>

          <SectionLabel title="COMPANY / YARD NAME *" />
          <TextInput
            style={s.input}
            value={companyName}
            onChangeText={setCompanyName}
            placeholder="e.g. De Laubry Stables"
            placeholderTextColor="#BBBBBB"
            autoCapitalize="words"
          />

          <SectionLabel title="TYPE OF OPERATION *" />
          <View style={s.chipGrid}>
            {COMPANY_TYPES.map((t) => (
              <Chip key={t} label={t} active={companyType === t} onPress={() => setCompanyType(t)} />
            ))}
          </View>

          <SectionLabel title="LOCATION *" />
          <LocationAutocomplete value={location} onSelect={setLocation} placeholder="Search for your location" />

          <SectionLabel title="NUMBER OF HORSES" />
          <TextInput
            style={s.input}
            value={horseCount}
            onChangeText={(v) => setHorseCount(v.replace(/[^0-9]/g, ''))}
            placeholder="e.g. 30"
            placeholderTextColor="#BBBBBB"
            keyboardType="number-pad"
          />

          <SectionLabel title="ABOUT YOUR YARD" />
          <TextInput
            style={[s.input, s.inputMulti]}
            value={about}
            onChangeText={(v) => v.length <= 300 && setAbout(v)}
            placeholder="Describe your yard, the discipline, and what you're looking for in a professional."
            placeholderTextColor="#BBBBBB"
            multiline
            textAlignVertical="top"
          />
          <Text style={s.charCount}>{about.length} / 300</Text>

          <SectionLabel title="ROLES YOU TYPICALLY NEED" />
          <View style={s.chipGrid}>
            {ROLES_NEEDED.map((r) => (
              <Chip key={r} label={r} active={rolesNeeded.includes(r)} onPress={() => toggleRole(r)} />
            ))}
          </View>

          <SectionLabel title="WEBSITE (OPTIONAL)" />
          <TextInput
            style={s.input}
            value={website}
            onChangeText={setWebsite}
            placeholder="e.g. www.delaubrystables.com"
            placeholderTextColor="#BBBBBB"
            autoCapitalize="none"
            keyboardType="url"
          />

          <TouchableOpacity
            style={[s.btn, saving && s.btnDisabled]}
            onPress={handleSubmit}
            disabled={saving}
            activeOpacity={0.85}>
            <Text style={s.btnText}>{saving ? 'Saving…' : 'Create employer profile'}</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  back: { color: '#999999', fontSize: 15 },
  step: { fontSize: 13, color: '#AAAAAA', fontWeight: '600' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },

  heading: { fontSize: 26, fontWeight: '800', color: '#111111', letterSpacing: -0.5, marginBottom: 8 },
  subheading: { fontSize: 14, color: '#999999', lineHeight: 21, marginBottom: 28 },

  sectionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: '#AAAAAA', marginBottom: 10, marginTop: 4 },

  input: {
    borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 15, color: '#111111', backgroundColor: '#F9F9F9', marginBottom: 20,
  },
  inputMulti: { minHeight: 110, paddingTop: 13, marginBottom: 4 },
  charCount: { fontSize: 11, color: '#BBBBBB', textAlign: 'right', marginBottom: 20 },

  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 },
  chip: { backgroundColor: '#F5F5F5', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#EBEBEB', marginRight: 8, marginBottom: 8 },
  chipActive: { backgroundColor: '#111111', borderColor: '#111111' },
  chipText: { color: '#666666', fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  btn: { backgroundColor: '#111111', borderRadius: 14, paddingVertical: 17, alignItems: 'center', marginTop: 8 },
  btnDisabled: { backgroundColor: '#CCCCCC' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
});
