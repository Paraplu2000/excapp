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

const DESIRED_ROLES = [
  'Show Groom', 'Yard Groom', 'Rider', 'Driver (C+E)',
  'Physiotherapist', 'Farrier', 'Equine Dentist', 'Osteopath',
  'Yard Manager', 'General Assistant', 'Stud Hand',
];

const EXPERIENCE_LEVELS = ['Entry level (0–2 yrs)', 'Mid level (2–5 yrs)', 'Senior (5–10 yrs)', 'Expert (10+ yrs)'];

const AVAILABILITY_OPTIONS = ['Immediately', '1 month notice', '2–3 months notice', 'By arrangement'];

const LANGUAGES = ['English', 'Dutch', 'French', 'German', 'Spanish', 'Portuguese', 'Other'];

const LICENCES = [
  'Driving licence (B)', 'C+E Licence', 'HGV', 'BHS Stage 1', 'BHS Stage 2',
  'BHS Stage 3', 'BHSAI', 'BHSI', 'BHSII', 'AWASUK', 'FEI Groom', 'First Aid',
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

export default function JobseekerOnboarding() {
  const router = useRouter();
  const { user } = useAuth();

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [desiredRoles, setDesiredRoles] = useState<string[]>([]);
  const [experienceLevel, setExperienceLevel] = useState('');
  const [availableFrom, setAvailableFrom] = useState('');
  const [expectedRate, setExpectedRate] = useState('');
  const [bio, setBio] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [licences, setLicences] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function toggle(list: string[], setList: (v: string[]) => void, item: string) {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  async function handleSubmit() {
    if (!name.trim()) { Alert.alert('Name required', 'Please enter your full name.'); return; }
    if (!location.trim()) { Alert.alert('Location required', 'Please select your location.'); return; }
    if (desiredRoles.length === 0) { Alert.alert('Role required', 'Please select at least one role you are looking for.'); return; }
    if (!experienceLevel) { Alert.alert('Experience required', 'Please select your experience level.'); return; }

    const currentUser = user ?? (await supabase.auth.getUser()).data.user;
    if (!currentUser) { Alert.alert('Not signed in'); return; }

    setSaving(true);
    try {
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: currentUser.id,
        email: currentUser.email,
        name: name.trim(),
        user_type: 'jobseeker',
      });
      if (profileError) throw profileError;

      const { error: jsError } = await supabase.from('jobseekers').insert({
        user_id: currentUser.id,
        name: name.trim(),
        location: location.trim(),
        desired_roles: desiredRoles,
        experience_level: experienceLevel,
        available_from: availableFrom || 'By arrangement',
        expected_rate: expectedRate.trim() || null,
        bio: bio.trim(),
        languages,
        licences,
      });
      if (jsError) throw jsError;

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
          <Text style={s.step}>Jobseeker profile</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Text style={s.heading}>Your job profile</Text>
          <Text style={s.subheading}>Employers and yards will see this when you apply or they discover you.</Text>

          <SectionLabel title="FULL NAME *" />
          <TextInput
            style={s.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Sophie Williams"
            placeholderTextColor="#BBBBBB"
            autoCapitalize="words"
          />

          <SectionLabel title="LOCATION *" />
          <LocationAutocomplete value={location} onSelect={setLocation} placeholder="Search for your location" />

          <SectionLabel title="ROLES YOU ARE LOOKING FOR *" />
          <View style={s.chipGrid}>
            {DESIRED_ROLES.map((r) => (
              <Chip key={r} label={r} active={desiredRoles.includes(r)} onPress={() => toggle(desiredRoles, setDesiredRoles, r)} />
            ))}
          </View>

          <SectionLabel title="EXPERIENCE LEVEL *" />
          <View style={s.chipGrid}>
            {EXPERIENCE_LEVELS.map((e) => (
              <Chip key={e} label={e} active={experienceLevel === e} onPress={() => setExperienceLevel(e)} />
            ))}
          </View>

          <SectionLabel title="AVAILABLE FROM" />
          <View style={s.chipGrid}>
            {AVAILABILITY_OPTIONS.map((a) => (
              <Chip key={a} label={a} active={availableFrom === a} onPress={() => setAvailableFrom(a)} />
            ))}
          </View>

          <SectionLabel title="EXPECTED DAY RATE (OPTIONAL)" />
          <View style={s.rateRow}>
            <Text style={s.currencySymbol}>€</Text>
            <TextInput
              style={[s.input, s.rateInput]}
              value={expectedRate}
              onChangeText={(v) => setExpectedRate(v.replace(/[^0-9]/g, ''))}
              placeholder="150"
              placeholderTextColor="#BBBBBB"
              keyboardType="number-pad"
            />
            <Text style={s.rateUnit}>/ day</Text>
          </View>

          <SectionLabel title="ABOUT YOU" />
          <TextInput
            style={[s.input, s.inputMulti]}
            value={bio}
            onChangeText={(v) => v.length <= 400 && setBio(v)}
            placeholder="Describe your experience, the disciplines you work in, and what kind of position you are looking for."
            placeholderTextColor="#BBBBBB"
            multiline
            textAlignVertical="top"
          />
          <Text style={s.charCount}>{bio.length} / 400</Text>

          <SectionLabel title="LANGUAGES" />
          <View style={s.chipGrid}>
            {LANGUAGES.map((l) => (
              <Chip key={l} label={l} active={languages.includes(l)} onPress={() => toggle(languages, setLanguages, l)} />
            ))}
          </View>

          <SectionLabel title="LICENCES & QUALIFICATIONS" />
          <View style={s.chipGrid}>
            {LICENCES.map((l) => (
              <Chip key={l} label={l} active={licences.includes(l)} onPress={() => toggle(licences, setLicences, l)} />
            ))}
          </View>

          <TouchableOpacity
            style={[s.btn, saving && s.btnDisabled]}
            onPress={handleSubmit}
            disabled={saving}
            activeOpacity={0.85}>
            <Text style={s.btnText}>{saving ? 'Saving…' : 'Create jobseeker profile'}</Text>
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

  rateRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  currencySymbol: { fontSize: 16, color: '#999999', marginRight: 8, marginBottom: 20 },
  rateInput: { flex: 1, marginBottom: 0 },
  rateUnit: { fontSize: 14, color: '#999999', marginLeft: 10, marginBottom: 20 },

  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 },
  chip: { backgroundColor: '#F5F5F5', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#EBEBEB', marginRight: 8, marginBottom: 8 },
  chipActive: { backgroundColor: '#111111', borderColor: '#111111' },
  chipText: { color: '#666666', fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  btn: { backgroundColor: '#111111', borderRadius: 14, paddingVertical: 17, alignItems: 'center', marginTop: 8 },
  btnDisabled: { backgroundColor: '#CCCCCC' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
});
