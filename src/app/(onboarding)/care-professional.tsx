import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/auth';
import type { CareProfile } from '../../context/auth';
import LocationAutocomplete from '../../components/LocationAutocomplete';

const TOTAL_STEPS = 4;

const DISCIPLINES = [
  { key: 'physio', label: 'Physiotherapist', desc: 'Shockwave, laser, TENS, rehabilitation' },
  { key: 'osteopath', label: 'Osteopath', desc: 'Osteopathic manipulation, myofascial release' },
  { key: 'farrier', label: 'Farrier', desc: 'Performance, remedial and orthopaedic shoeing' },
  { key: 'dentist', label: 'Equine Dentist', desc: 'Routine float, bit fitting, extractions' },
  { key: 'vet', label: 'Equine Vet', desc: 'Sport medicine, lameness, pre-purchase exams' },
  { key: 'other', label: 'Other', desc: 'Another care or therapy discipline' },
];

const QUALIFICATIONS: Record<string, string[]> = {
  physio: ['ACPAT Registered', 'Chartered Physiotherapist', 'McTimoney Trained', 'Hartpury Diploma'],
  osteopath: ['Registered Osteopath', 'Hartpury Diploma', 'ICREO Certified', 'McTimoney Trained'],
  farrier: ['AWCF', 'DipWCF', 'RSS Registered', 'Diploma in Farriery'],
  dentist: ['BEVA/BVDA Qualified', 'Level 3 EDT', 'Level 4 EDT', 'BVSc'],
  vet: ['MRCVS', 'Diploma in Equine Surgery', 'CertES', 'RCVS Specialist'],
  other: ['Degree Qualified', 'Diploma', 'Certificate', 'Registered Practitioner'],
};

const SERVICES: Record<string, string[]> = {
  physio: ['Shockwave Therapy', 'Laser Therapy', 'Kinesio Taping', 'TENS / EMS', 'Hydrotherapy', 'Rehabilitation Programmes', 'Gait Analysis'],
  osteopath: ['Osteopathic Manipulation', 'Myofascial Release', 'Rehabilitation', 'Biomechanical Assessment', 'Post-Surgery Rehab'],
  farrier: ['Performance Shoeing', 'Remedial Shoeing', 'Barefoot Trimming', 'Orthopaedic Shoeing', 'Competition Prep', 'Cold Shoeing'],
  dentist: ['Routine Float', 'Bit Fitting', 'Wolf Tooth Extraction', 'Radiography', 'Incisor Reduction'],
  vet: ['Lameness Investigation', 'Sport Medicine', 'Pre-purchase Exam', 'Dentistry', 'Nerve Blocks', 'Emergency Cover'],
  other: ['Assessment', 'Treatment', 'Rehabilitation', 'Consultation'],
};

const MEMBERSHIPS: Record<string, string[]> = {
  physio: ['ACPAT', 'CSP', 'IEBWA', 'BAEDT'],
  osteopath: ['IEBWA', 'GOSC', 'BAEDT'],
  farrier: ['Farriers Registration Council', 'WCF', 'AFA'],
  dentist: ['BEVA', 'BVDA', 'EDT Register'],
  vet: ['RCVS', 'BVA', 'BEVA'],
  other: ['IEBWA', 'Professional Register'],
};

const PRACTICE_TYPES = [
  { key: 'mobile', label: 'Mobile only', desc: 'I travel to yards and venues' },
  { key: 'clinic', label: 'Clinic-based', desc: 'Clients come to my practice' },
  { key: 'both', label: 'Both', desc: 'Mobile and clinic appointments' },
];

const AVAILABILITY_OPTIONS = ['Available now', 'Available this week', 'By arrangement'];

type FormData = {
  discipline: string;
  name: string;
  location: string;
  bio: string;
  qualifications: string[];
  services: string[];
  memberships: string[];
  practiceType: string;
  coverageArea: string;
  routeBased: boolean;
  sessionRate: string;
  availability: string;
};

function ProgressBar({ current }: { current: number }) {
  return (
    <View style={pb.wrap}>
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <View
          key={i}
          style={[pb.seg, i < current ? pb.done : i === current ? pb.active : pb.pending]}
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

function SelectChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[ch.base, active && ch.active]} onPress={onPress} activeOpacity={0.7}>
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

export default function CareProfessionalOnboarding() {
  const router = useRouter();
  const { completeOnboarding } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [form, setForm] = useState<FormData>({
    discipline: '',
    name: '',
    location: '',
    bio: '',
    qualifications: [],
    services: [],
    memberships: [],
    practiceType: '',
    coverageArea: '',
    routeBased: false,
    sessionRate: '',
    availability: '',
  });

  function setField<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleMulti(key: 'qualifications' | 'services' | 'memberships', val: string) {
    setForm((f) => {
      const arr = f[key] as string[];
      return {
        ...f,
        [key]: arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val],
      };
    });
  }

  function canAdvance() {
    if (step === 0) return form.discipline !== '';
    if (step === 1) return form.name.trim() !== '' && form.location.trim() !== '';
    if (step === 2) return form.qualifications.length > 0;
    if (step === 3) return form.practiceType !== '' && form.availability !== '';
    return true;
  }

  async function handleNext() {
    if (step < TOTAL_STEPS - 1) {
      setStep(step + 1);
    } else {
      setSaving(true);
      setSaveError('');
      const { error } = await completeOnboarding('care', form as CareProfile);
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
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.topBar}>
          <TouchableOpacity onPress={() => (step === 0 ? router.back() : setStep(step - 1))}>
            <Text style={s.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={s.stepLabel}>{step + 1} / {TOTAL_STEPS}</Text>
        </View>

        <ProgressBar current={step} />

        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {step === 0 && <Step1 form={form} setField={setField} />}
          {step === 1 && <Step2 form={form} setField={setField} />}
          {step === 2 && <Step3 form={form} toggleMulti={toggleMulti} />}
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
      <Text style={s.stepSub}>Select your discipline.</Text>
      {DISCIPLINES.map((d) => (
        <TouchableOpacity
          key={d.key}
          style={[s.roleCard, form.discipline === d.key && s.roleCardSelected]}
          onPress={() => setField('discipline', d.key)}
          activeOpacity={0.75}>
          <Text style={[s.roleLabel, form.discipline === d.key && s.roleLabelSelected]}>{d.label}</Text>
          <Text style={[s.roleDesc, form.discipline === d.key && s.roleDescSelected]}>{d.desc}</Text>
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
          placeholder="Your practice, experience and approach in two or three sentences."
          placeholderTextColor="#BBBBBB"
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
      </View>
    </View>
  );
}

function Step3({ form, toggleMulti }: { form: FormData; toggleMulti: any }) {
  const disc = form.discipline || 'other';
  const quals = QUALIFICATIONS[disc] ?? QUALIFICATIONS.other;
  const svcs = SERVICES[disc] ?? SERVICES.other;
  const membs = MEMBERSHIPS[disc] ?? MEMBERSHIPS.other;

  return (
    <View style={s.stepWrap}>
      <Text style={s.stepTitle}>Qualifications & services</Text>
      <Text style={s.stepSub}>Select everything that applies.</Text>

      <View style={s.field}>
        <Text style={s.fieldLabel}>QUALIFICATIONS</Text>
        <View style={s.chipRow}>
          {quals.map((q) => (
            <SelectChip
              key={q}
              label={q}
              active={form.qualifications.includes(q)}
              onPress={() => toggleMulti('qualifications', q)}
            />
          ))}
        </View>
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>SERVICES OFFERED</Text>
        <View style={s.chipRow}>
          {svcs.map((sv) => (
            <SelectChip
              key={sv}
              label={sv}
              active={form.services.includes(sv)}
              onPress={() => toggleMulti('services', sv)}
            />
          ))}
        </View>
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>PROFESSIONAL MEMBERSHIPS</Text>
        <View style={s.chipRow}>
          {membs.map((m) => (
            <SelectChip
              key={m}
              label={m}
              active={form.memberships.includes(m)}
              onPress={() => toggleMulti('memberships', m)}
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
      <Text style={s.stepTitle}>Practice & availability</Text>
      <Text style={s.stepSub}>Tell clients how you work and where you cover.</Text>

      <View style={s.field}>
        <Text style={s.fieldLabel}>PRACTICE TYPE</Text>
        {PRACTICE_TYPES.map((pt) => (
          <TouchableOpacity
            key={pt.key}
            style={[s.roleCard, form.practiceType === pt.key && s.roleCardSelected]}
            onPress={() => setField('practiceType', pt.key)}
            activeOpacity={0.75}>
            <Text style={[s.roleLabel, form.practiceType === pt.key && s.roleLabelSelected]}>{pt.label}</Text>
            <Text style={[s.roleDesc, form.practiceType === pt.key && s.roleDescSelected]}>{pt.desc}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>COVERAGE AREA</Text>
        <TextInput
          style={s.input}
          value={form.coverageArea}
          onChangeText={(v) => setField('coverageArea', v)}
          placeholder="e.g. Belgian Limburg, southern Netherlands"
          placeholderTextColor="#BBBBBB"
        />
      </View>

      <View style={s.field}>
        <View style={s.toggleRow}>
          <View style={s.toggleText}>
            <Text style={s.toggleLabel}>I work routes</Text>
            <Text style={s.toggleSub}>
              You travel a circuit and take bookings along the way. Clients on your route can book open slots.
            </Text>
          </View>
          <Switch
            value={form.routeBased}
            onValueChange={(v) => setField('routeBased', v)}
            trackColor={{ false: '#DDDDDD', true: '#111111' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>SESSION RATE (OPTIONAL)</Text>
        <View style={s.rateRow}>
          <Text style={s.rateCurrency}>€</Text>
          <TextInput
            style={[s.input, s.rateInput]}
            value={form.sessionRate}
            onChangeText={(v) => setField('sessionRate', v.replace(/[^0-9]/g, ''))}
            placeholder="85"
            placeholderTextColor="#BBBBBB"
            keyboardType="number-pad"
          />
        </View>
      </View>

      <View style={s.field}>
        <Text style={s.fieldLabel}>CURRENT AVAILABILITY</Text>
        {AVAILABILITY_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt}
            style={[s.radioRow, form.availability === opt && s.radioRowSelected]}
            onPress={() => setField('availability', opt)}
            activeOpacity={0.75}>
            <View style={[s.radioCircle, form.availability === opt && s.radioCircleFilled]} />
            <Text style={[s.radioText, form.availability === opt && s.radioTextSelected]}>{opt}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 2,
  },
  backText: { color: '#999999', fontSize: 15 },
  stepLabel: { color: '#BBBBBB', fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  scroll: { flex: 1 },
  stepWrap: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 48 },
  stepTitle: { fontSize: 26, fontWeight: '800', color: '#111111', letterSpacing: -0.5, marginBottom: 6 },
  stepSub: { fontSize: 14, color: '#999999', marginBottom: 28, lineHeight: 20 },
  roleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  roleCardSelected: { borderColor: '#111111', backgroundColor: '#F9F9F9' },
  roleLabel: { color: '#111111', fontSize: 16, fontWeight: '700', marginBottom: 3 },
  roleLabelSelected: { color: '#111111' },
  roleDesc: { color: '#999999', fontSize: 13 },
  roleDescSelected: { color: '#666666' },
  field: { marginBottom: 26 },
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
  charCount: { fontSize: 11, color: '#BBBBBB' },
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
  inputMultiline: { minHeight: 100, paddingTop: 14 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F5F5F5',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    gap: 14,
  },
  toggleText: { flex: 1 },
  toggleLabel: { color: '#111111', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  toggleSub: { color: '#999999', fontSize: 13, lineHeight: 18 },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    paddingLeft: 16,
  },
  rateCurrency: { color: '#AAAAAA', fontSize: 16, marginRight: 2 },
  rateInput: { flex: 1, backgroundColor: 'transparent', borderWidth: 0, paddingLeft: 4 },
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
  radioRowSelected: { borderColor: '#111111', backgroundColor: '#F9F9F9' },
  radioCircle: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#DDDDDD' },
  radioCircleFilled: { borderColor: '#111111', backgroundColor: '#111111' },
  radioText: { color: '#666666', fontSize: 14 },
  radioTextSelected: { color: '#111111', fontWeight: '600' },
  footer: { paddingHorizontal: 20, paddingBottom: 16, paddingTop: 8 },
  btnNext: {
    backgroundColor: '#111111',
    borderRadius: 14,
    paddingVertical: 17,
    alignItems: 'center',
  },
  btnNextDisabled: { opacity: 0.25 },
  btnNextText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16, letterSpacing: 0.2 },
  saveError: { color: '#DC2626', fontSize: 13, textAlign: 'center', marginBottom: 10 },
});
