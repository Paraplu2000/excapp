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

const EVENT_TYPES = [
  'Show Jumping', 'Dressage', 'Eventing', 'Western',
  'Endurance', 'Vaulting', 'Driving', 'Polo',
  'Clinics', 'TREC', 'Working Equitation', 'Other',
];

const ROLES_NEEDED = [
  'Show Groom', 'Lead Rein Groom', 'Lorry Driver (C+E)',
  'Course Builder', 'Steward', 'Stable Manager',
  'Medical / First Aid', 'General Volunteer', 'Yard Manager',
];

const EVENT_SIZES = ['Under 50 horses', '50–150 horses', '150–300 horses', '300+ horses'];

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

export default function OrganiserOnboarding() {
  const router = useRouter();
  const { user } = useAuth();

  const [orgName, setOrgName] = useState('');
  const [eventTypes, setEventTypes] = useState<string[]>([]);
  const [location, setLocation] = useState('');
  const [eventsPerYear, setEventsPerYear] = useState('');
  const [eventSize, setEventSize] = useState('');
  const [about, setAbout] = useState('');
  const [rolesNeeded, setRolesNeeded] = useState<string[]>([]);
  const [website, setWebsite] = useState('');
  const [saving, setSaving] = useState(false);

  function toggle(list: string[], setList: (v: string[]) => void, item: string) {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  async function handleSubmit() {
    if (!orgName.trim()) { Alert.alert('Name required', 'Please enter your organisation or event name.'); return; }
    if (eventTypes.length === 0) { Alert.alert('Event type required', 'Please select at least one type of event.'); return; }
    if (!location.trim()) { Alert.alert('Location required', 'Please select your location.'); return; }

    const currentUser = user ?? (await supabase.auth.getUser()).data.user;
    if (!currentUser) { Alert.alert('Not signed in'); return; }

    setSaving(true);
    try {
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: currentUser.id,
        email: currentUser.email,
        name: orgName.trim(),
        user_type: 'organiser',
      });
      if (profileError) throw profileError;

      const { error: orgError } = await supabase.from('event_organisers').insert({
        user_id: currentUser.id,
        organisation_name: orgName.trim(),
        event_types: eventTypes,
        location: location.trim(),
        events_per_year: eventsPerYear.replace(/[^0-9]/g, '') || null,
        event_size: eventSize || null,
        about: about.trim(),
        roles_needed: rolesNeeded,
        website: website.trim() || null,
      });
      if (orgError) throw orgError;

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
          <Text style={s.step}>Event organiser profile</Text>
          <View style={{ width: 80 }} />
        </View>

        <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Text style={s.heading}>Tell us about your events</Text>
          <Text style={s.subheading}>This helps professionals understand what you organise and what kind of help you need.</Text>

          <SectionLabel title="ORGANISATION / EVENT NAME *" />
          <TextInput
            style={s.input}
            value={orgName}
            onChangeText={setOrgName}
            placeholder="e.g. Flanders Grand Prix"
            placeholderTextColor="#BBBBBB"
            autoCapitalize="words"
          />

          <SectionLabel title="TYPE OF EVENTS *" />
          <View style={s.chipGrid}>
            {EVENT_TYPES.map((t) => (
              <Chip key={t} label={t} active={eventTypes.includes(t)} onPress={() => toggle(eventTypes, setEventTypes, t)} />
            ))}
          </View>

          <SectionLabel title="MAIN LOCATION *" />
          <LocationAutocomplete value={location} onSelect={setLocation} placeholder="Search for your location" />

          <SectionLabel title="NUMBER OF EVENTS PER YEAR (OPTIONAL)" />
          <TextInput
            style={s.input}
            value={eventsPerYear}
            onChangeText={(v) => setEventsPerYear(v.replace(/[^0-9]/g, ''))}
            placeholder="e.g. 6"
            placeholderTextColor="#BBBBBB"
            keyboardType="number-pad"
          />

          <SectionLabel title="TYPICAL EVENT SIZE" />
          <View style={s.chipGrid}>
            {EVENT_SIZES.map((sz) => (
              <Chip key={sz} label={sz} active={eventSize === sz} onPress={() => setEventSize(sz === eventSize ? '' : sz)} />
            ))}
          </View>

          <SectionLabel title="ABOUT YOUR EVENTS" />
          <TextInput
            style={[s.input, s.inputMulti]}
            value={about}
            onChangeText={(v) => v.length <= 300 && setAbout(v)}
            placeholder="Describe your events, the level of competition, and what makes your shows special."
            placeholderTextColor="#BBBBBB"
            multiline
            textAlignVertical="top"
          />
          <Text style={s.charCount}>{about.length} / 300</Text>

          <SectionLabel title="ROLES YOU NEED FOR EVENTS" />
          <View style={s.chipGrid}>
            {ROLES_NEEDED.map((r) => (
              <Chip key={r} label={r} active={rolesNeeded.includes(r)} onPress={() => toggle(rolesNeeded, setRolesNeeded, r)} />
            ))}
          </View>

          <SectionLabel title="WEBSITE (OPTIONAL)" />
          <TextInput
            style={s.input}
            value={website}
            onChangeText={setWebsite}
            placeholder="e.g. www.flandersgrandprix.com"
            placeholderTextColor="#BBBBBB"
            autoCapitalize="none"
            keyboardType="url"
          />

          <TouchableOpacity
            style={[s.btn, saving && s.btnDisabled]}
            onPress={handleSubmit}
            disabled={saving}
            activeOpacity={0.85}>
            <Text style={s.btnText}>{saving ? 'Saving…' : 'Create organiser profile'}</Text>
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
