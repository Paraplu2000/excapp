import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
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
import { useAuth } from '../../context/auth';
import LocationAutocomplete from '../../components/LocationAutocomplete';

const TOTAL_STEPS = 4;

const ROLES = [
  { key: 'groom', label: 'Groom', desc: 'Show grooming, yard work, stable management' },
  { key: 'rider', label: 'Rider', desc: 'Competition riding, young horse development' },
  { key: 'driver', label: 'Driver (C+E)', desc: 'Horse transport, international routes' },
  { key: 'other', label: 'Multiple / Other', desc: 'More than one role, or something else' },
];

const SPECIALISMS: Record<string, string[]> = {
  groom: ['Show Groom', 'Yard Groom', 'Stallion Handler', 'Foal Handler', 'Plaiting', 'Competition Prep', 'FEI Stabling'],
  rider: ['Young Horse', 'Dressage', 'Show Jumping', 'Eventing', 'Breaking & Backing'],
  driver: ['Horse Transport', 'International Routes', 'Air Cargo Coordination'],
  other: ['Show Groom', 'Rider', 'Driver', 'Yard Management', 'Event Support'],
};

const EXPERIENCE_LEVELS = ['National', 'CSI2★', 'CSI3★', 'CSI4★', 'CSI5★+'];
const LICENCES = ['C+E Truck Licence', 'B Car Licence', 'HGV', 'ADR', 'FEI Athlete Licence', 'First Aid'];
const LANGUAGES = ['English', 'Dutch', 'French', 'German', 'Spanish', 'Portuguese', 'Polish'];
const AVAILABILITY_OPTIONS = ['Available now', 'Available this week', 'By arrangement'];

type FormData = {
  role: string;
  name: string;
  location: string;
  bio: string;
  experienceLevel: string;
  specialisms: string[];
  licences: string[];
  languages: string[];
  availability: string;
  dayRate: string;
};

function ProgressBar({ current }: { current: number }) {
  return (
    <View style={pb.wrap}>
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <View
          key={i}
          style={[
            pb.seg,
            i < current ? pb.done : i === current ? pb.active : pb.pending,
          ]}
        />
      ))}
    </View>
  );
}

const pb = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: 5, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 6 },
  seg: { flex: 1, height: 3, borderRadius: 2 },
  done: { backgroundColor: '#111111' },
  active: { backgroundColor: 'rgba(0,0,0,0.35)' },
  pending: { backgroundColor: '#EBEBEB' },
});

function SelectChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[ch.base, active && ch.active]}
      onPress={onPress}
      activeOpacity={0.7}>
      <Text style={[ch.text, active && ch.textActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const ch = StyleSheet.create({
  base: {
    backgroundColor: '#F5F5F5',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    marginRight: 8,
    marginBottom: 8,
  },
  active: { backgroundColor: '#111111', borderColor: '#111111' },
  text: { color: '#666666', fontSize: 13, fontWeight: '500' },
  textActive: { color: '#FFFFFF', fontWeight: '700' },
});

export default function FreelancerOnboarding() {
  const router = useRouter();
  const { completeOnboarding } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [form, setForm] = useState<FormData>({
    role: '',
    name: '',
    location: '',
    bio: '',
    experienceLevel: '',
    specialisms: [],
    licences: [],
    languages: [],
    availability: '',
    dayRate: '',
  });

  function setField<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleMulti(key: 'specialisms' | 'licences' | 'languages', val: string) {
    setForm((f) => {
      const arr = f[key] as string[];
      return {
        ...f,
        [key]: arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val],
      };
    });
  }

  function canAdvance() {
    if (step === 0) return form.role !== '';
    if (step === 1) return form.name.trim() !== '' && form.location.trim() !== '';
    if (step === 2) return form.experienceLevel !== '';
    if (step === 3) return form.availability !== '';
    return true;
  }

  async function handleNext() {
    if (step < TOTAL_STEPS - 1) {
      setStep(step + 1);
    } else {
      setSaving(true);
      setSaveError('');
      const { error } = await completeOnboarding('freelancer', form);
      setSaving(false);
      if (error) {
        setSaveError(error);
      } else {
        router.replace('/(app)' as any);
      }
    }
  }

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.topBar}>
          <TouchableOpacity onPress={() => (step === 0 ? router.back() : setStep(step - 1))}>
            <Text style={s.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={s.stepLabel}>{step + 1} / {TOTAL_STEPS}</Text>
        </View>

        <ProgressBar current={step} />

        <ScrollView
          style={s.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {step === 0 && <Step1 form={form} setField={setField} />}
          {step === 1 && <Step2 form={form} setField={setField} />}
          {step === 2 && <Step3 form={form} setField={setField} toggleMulti={toggleMulti} />}
          {step === 3 && <Step4 form={form} setField={setField} />}
        </ScrollView>

        <View style={s.footer}>
          {saveError !== '' && <Text style={s.saveError}>{saveError}</Text>}
          <TouchableOpacity
            style={[s.btnNext, (!canAdvance() || saving) && s.btnNextDisabled]}
            onPress={handleNext}
            disabled={!canAdvance() || saving}
            activeOpacity={0.85}>
            {saving
              ? <ActivityIndicator color="#FFFFFF" />
              : <Text style={s.btnNextText}>{step === TOTAL_STEPS - 1 ? 'Create my profile' : 'Continue'}</Text>
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Step1({ form, setField }: { form: FormData; setField: any }) {
  return (
    <View style={s.stepWrap}>
      <Text style={s.stepTitle}>What do you do?</Text>
      <Text style={s.stepSub}>Select your primary role. You can add more later.</Text>
      {ROLES.map((r) => (
        <TouchableOpacity
          key={r.key}
          style={[s.roleCard, form.role === r.key && s.roleCardSelected]}
          onPress={() => setField('role', r.key)}
          activeOpacity={0.75}>
          <Text style={[s.roleLabel, form.role === r.key && s.roleLabelSelected]}>
            {r.label}
          </Text>
          <Text style={[s.roleDesc, form.role === r.key && s.roleDescSelected]}>
            {r.desc}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function Step2({ form, setField }: { form: FormData; setField: any }) {
  return (
    <View style={s.stepWrap}>
      <Text style={s.stepTitle}>About you</Text>
      <Text style={s.stepSub}>This appears on your public profile.</Text>

      <View style={s.field}>
        <Text style={s.fieldLabel}>FULL NAME</Text>
        <TextInput
          style={s.input}
          value={form.name}
          onChangeText={(v) => setField('name', v)}
          placeholder="Your name"
          placeholderTextColor="#BBBBBB"
          autoCapitalize="words"
        />
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>BASE LOCATION</Text>
        <LocationAutocomplete value={form.location} onSelect={(v) => setField('location', v)} placeholder="Search for your location" />
      </View>

      <View style={s.field}>
        <View style={s.fieldLabelRow}>
          <Text style={s.fieldLabel}>BIO</Text>
          <Text style={s.charCount}>{form.bio.length} / 160</Text>
        </View>
        <TextInput
          style={[s.input, s.inputMultiline]}
          value={form.bio}
          onChangeText={(v) => v.length <= 160 && setField('bio', v)}
          placeholder="Two or three sentences about your experience and what you offer."
          placeholderTextColor="#BBBBBB"
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
      </View>
    </View>
  );
}

function Step3({
  form,
  setField,
  toggleMulti,
}: {
  form: FormData;
  setField: any;
  toggleMulti: any;
}) {
  const specialisms = SPECIALISMS[form.role] ?? SPECIALISMS.other;

  return (
    <View style={s.stepWrap}>
      <Text style={s.stepTitle}>Your credentials</Text>
      <Text style={s.stepSub}>Select everything that applies.</Text>

      <View style={s.field}>
        <Text style={s.fieldLabel}>EXPERIENCE LEVEL</Text>
        <View style={s.chipRow}>
          {EXPERIENCE_LEVELS.map((lvl) => (
            <SelectChip
              key={lvl}
              label={lvl}
              active={form.experienceLevel === lvl}
              onPress={() =>
                setField('experienceLevel', form.experienceLevel === lvl ? '' : lvl)
              }
            />
          ))}
        </View>
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>SPECIALISMS</Text>
        <View style={s.chipRow}>
          {specialisms.map((sp) => (
            <SelectChip
              key={sp}
              label={sp}
              active={form.specialisms.includes(sp)}
              onPress={() => toggleMulti('specialisms', sp)}
            />
          ))}
        </View>
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>LICENCES</Text>
        <View style={s.chipRow}>
          {LICENCES.map((lic) => (
            <SelectChip
              key={lic}
              label={lic}
              active={form.licences.includes(lic)}
              onPress={() => toggleMulti('licences', lic)}
            />
          ))}
        </View>
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>LANGUAGES</Text>
        <View style={s.chipRow}>
          {LANGUAGES.map((lang) => (
            <SelectChip
              key={lang}
              label={lang}
              active={form.languages.includes(lang)}
              onPress={() => toggleMulti('languages', lang)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

function Step4({ form, setField }: { form: FormData; setField: any }) {
  return (
    <View style={s.stepWrap}>
      <Text style={s.stepTitle}>Availability & rate</Text>
      <Text style={s.stepSub}>You can update this any time from your profile.</Text>

      <View style={s.field}>
        <Text style={s.fieldLabel}>CURRENT AVAILABILITY</Text>
        {AVAILABILITY_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt}
            style={[s.radioRow, form.availability === opt && s.radioRowSelected]}
            onPress={() => setField('availability', opt)}
            activeOpacity={0.75}>
            <View style={[s.radioCircle, form.availability === opt && s.radioCircleFilled]} />
            <Text style={[s.radioText, form.availability === opt && s.radioTextSelected]}>
              {opt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>DAY RATE (OPTIONAL)</Text>
        <View style={s.rateRow}>
          <Text style={s.rateCurrency}>€</Text>
          <TextInput
            style={[s.input, s.rateInput]}
            value={form.dayRate}
            onChangeText={(v) => setField('dayRate', v.replace(/[^0-9]/g, ''))}
            placeholder="150"
            placeholderTextColor="#BBBBBB"
            keyboardType="number-pad"
          />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 2,
  },
  backText: {
    color: '#999999',
    fontSize: 15,
  },
  stepLabel: {
    color: '#BBBBBB',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
  },
  scroll: { flex: 1 },
  stepWrap: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 48,
  },
  stepTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#111111',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  stepSub: {
    fontSize: 14,
    color: '#999999',
    marginBottom: 28,
    lineHeight: 20,
  },
  roleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  roleCardSelected: {
    borderColor: '#111111',
    backgroundColor: '#F9F9F9',
  },
  roleLabel: {
    color: '#111111',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  roleLabelSelected: {
    color: '#111111',
  },
  roleDesc: {
    color: '#999999',
    fontSize: 13,
  },
  roleDescSelected: {
    color: '#666666',
  },
  field: {
    marginBottom: 26,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#AAAAAA',
    marginBottom: 10,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  charCount: {
    fontSize: 11,
    color: '#BBBBBB',
  },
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
  inputMultiline: {
    minHeight: 100,
    paddingTop: 14,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    gap: 12,
  },
  radioRowSelected: {
    borderColor: '#111111',
    backgroundColor: '#F9F9F9',
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#DDDDDD',
  },
  radioCircleFilled: {
    borderColor: '#111111',
    backgroundColor: '#111111',
  },
  radioText: {
    color: '#666666',
    fontSize: 14,
  },
  radioTextSelected: {
    color: '#111111',
    fontWeight: '600',
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    paddingLeft: 16,
  },
  rateCurrency: {
    color: '#AAAAAA',
    fontSize: 16,
    marginRight: 2,
  },
  rateInput: {
    flex: 1,
    backgroundColor: 'transparent',
    borderWidth: 0,
    paddingLeft: 4,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: 8,
  },
  btnNext: {
    backgroundColor: '#111111',
    borderRadius: 14,
    paddingVertical: 17,
    alignItems: 'center',
  },
  btnNextDisabled: {
    opacity: 0.25,
  },
  btnNextText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.2,
  },
  saveError: {
    color: '#DC2626',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 10,
  },
});
