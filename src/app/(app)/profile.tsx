import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import type { AnyProfile, CareProfile, FreelancerProfile } from '../../context/auth';
import LocationAutocomplete from '../../components/LocationAutocomplete';

// ─── Constants ───────────────────────────────────────────────────────────────

const EXPERIENCE_LEVELS = ['National', 'CSI2★', 'CSI3★', 'CSI4★', 'CSI5★+'];
const ALL_LICENCES = ['C+E Truck Licence', 'B Car Licence', 'HGV', 'ADR', 'FEI Athlete Licence', 'First Aid'];
const ALL_LANGUAGES = ['English', 'Dutch', 'French', 'German', 'Spanish', 'Portuguese', 'Polish'];
const AVAILABILITY_OPTIONS = ['Available now', 'Available this week', 'By arrangement'];

const SPECIALISMS_BY_ROLE: Record<string, string[]> = {
  groom: ['Show Groom', 'Yard Groom', 'Stallion Handler', 'Foal Handler', 'Plaiting', 'Competition Prep', 'FEI Stabling'],
  rider: ['Young Horse', 'Dressage', 'Show Jumping', 'Eventing', 'Breaking & Backing'],
  driver: ['Horse Transport', 'International Routes', 'Air Cargo Coordination'],
  other: ['Show Groom', 'Rider', 'Driver', 'Yard Management', 'Event Support'],
};

const QUALIFICATIONS_BY_DISCIPLINE: Record<string, string[]> = {
  physio: ['ACPAT Registered', 'Chartered Physiotherapist', 'McTimoney Trained', 'Hartpury Diploma'],
  osteopath: ['Registered Osteopath', 'Hartpury Diploma', 'ICREO Certified', 'McTimoney Trained'],
  farrier: ['AWCF', 'DipWCF', 'RSS Registered', 'Diploma in Farriery'],
  dentist: ['BEVA/BVDA Qualified', 'Level 3 EDT', 'Level 4 EDT', 'BVSc'],
  vet: ['MRCVS', 'Diploma in Equine Surgery', 'CertES', 'RCVS Specialist'],
  other: ['Degree Qualified', 'Diploma', 'Certificate', 'Registered Practitioner'],
};

const SERVICES_BY_DISCIPLINE: Record<string, string[]> = {
  physio: ['Shockwave Therapy', 'Laser Therapy', 'Kinesio Taping', 'TENS / EMS', 'Hydrotherapy', 'Rehabilitation Programmes', 'Gait Analysis'],
  osteopath: ['Osteopathic Manipulation', 'Myofascial Release', 'Rehabilitation', 'Biomechanical Assessment', 'Post-Surgery Rehab'],
  farrier: ['Performance Shoeing', 'Remedial Shoeing', 'Barefoot Trimming', 'Orthopaedic Shoeing', 'Competition Prep', 'Cold Shoeing'],
  dentist: ['Routine Float', 'Bit Fitting', 'Wolf Tooth Extraction', 'Radiography', 'Incisor Reduction'],
  vet: ['Lameness Investigation', 'Sport Medicine', 'Pre-purchase Exam', 'Dentistry', 'Nerve Blocks', 'Emergency Cover'],
  other: ['Assessment', 'Treatment', 'Rehabilitation', 'Consultation'],
};

const MEMBERSHIPS_BY_DISCIPLINE: Record<string, string[]> = {
  physio: ['ACPAT', 'CSP', 'IEBWA', 'BAEDT'],
  osteopath: ['IEBWA', 'GOSC', 'BAEDT'],
  farrier: ['Farriers Registration Council', 'WCF', 'AFA'],
  dentist: ['BEVA', 'BVDA', 'EDT Register'],
  vet: ['RCVS', 'BVA', 'BEVA'],
  other: ['IEBWA', 'Professional Register'],
};

const ROLE_LABELS: Record<string, string> = {
  groom: 'Groom', rider: 'Rider', driver: 'Driver (C+E)', other: 'Multiple / Other',
  physio: 'Physiotherapist', osteopath: 'Osteopath', farrier: 'Farrier',
  dentist: 'Equine Dentist', vet: 'Equine Vet',
};

const PRACTICE_LABELS: Record<string, string> = {
  mobile: 'Mobile only', clinic: 'Clinic-based', both: 'Both mobile & clinic',
};

// ─── Small helpers ────────────────────────────────────────────────────────────

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress?: () => void }) {
  return (
    <TouchableOpacity style={[ch.chip, active && ch.chipActive]} onPress={onPress} activeOpacity={onPress ? 0.7 : 1} disabled={!onPress}>
      <Text style={[ch.chipText, active && ch.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}
const ch = StyleSheet.create({
  chip: { backgroundColor: '#F5F5F5', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: '#EBEBEB', marginRight: 6, marginBottom: 6 },
  chipActive: { backgroundColor: '#111111', borderColor: '#111111' },
  chipText: { color: '#666666', fontSize: 12, fontWeight: '500' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
});

function SectionLabel({ title }: { title: string }) {
  return <Text style={sl.text}>{title}</Text>;
}
const sl = StyleSheet.create({ text: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: '#AAAAAA', marginBottom: 12 } });

function Card({ children }: { children: React.ReactNode }) {
  return <View style={card.wrap}>{children}</View>;
}
const card = StyleSheet.create({
  wrap: { backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 16, borderWidth: 1, borderColor: '#EBEBEB' },
});

function FieldRow({ label, value, last, editing, onChangeText, placeholder, multiline, keyboardType }: {
  label: string; value: string; last?: boolean; editing: boolean;
  onChangeText: (v: string) => void; placeholder?: string; multiline?: boolean; keyboardType?: any;
}) {
  return (
    <View style={[fr.row, !last && fr.border]}>
      <Text style={fr.label}>{label}</Text>
      {editing ? (
        <TextInput style={[fr.input, multiline && fr.inputMulti]} value={value} onChangeText={onChangeText}
          placeholder={placeholder ?? label} placeholderTextColor="#BBBBBB" multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'auto'} keyboardType={keyboardType ?? 'default'} />
      ) : (
        <Text style={fr.value} numberOfLines={multiline ? 0 : 1}>
          {value || <Text style={fr.empty}>Not set</Text>}
        </Text>
      )}
    </View>
  );
}
const fr = StyleSheet.create({
  row: { paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  border: {},
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, color: '#AAAAAA', marginBottom: 5 },
  value: { fontSize: 14, color: '#111111', fontWeight: '500' },
  empty: { color: '#CCCCCC', fontStyle: 'italic' },
  input: { fontSize: 14, color: '#111111', borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#F9F9F9' },
  inputMulti: { minHeight: 72, paddingTop: 10 },
});

function RadioRow({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[rr.row, selected && rr.rowSelected]} onPress={onPress} activeOpacity={0.75}>
      <View style={[rr.circle, selected && rr.circleFilled]} />
      <Text style={[rr.text, selected && rr.textSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}
const rr = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 14, backgroundColor: '#F5F5F5', borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: '#EBEBEB', gap: 12 },
  rowSelected: { borderColor: '#111111', backgroundColor: '#F9F9F9' },
  circle: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#DDDDDD' },
  circleFilled: { borderColor: '#111111', backgroundColor: '#111111' },
  text: { color: '#666666', fontSize: 14 },
  textSelected: { color: '#111111', fontWeight: '600' },
});

function SettingRow({ icon, label, value, onPress, last, danger }: {
  icon: string; label: string; value?: string; onPress?: () => void; last?: boolean; danger?: boolean;
}) {
  return (
    <TouchableOpacity style={[sr.row, !last && sr.border]} onPress={onPress} activeOpacity={0.7}>
      <Text style={sr.icon}>{icon}</Text>
      <View style={sr.body}>
        <Text style={[sr.label, danger && sr.labelDanger]}>{label}</Text>
        {value ? <Text style={sr.value}>{value}</Text> : null}
      </View>
      <Text style={sr.arrow}>›</Text>
    </TouchableOpacity>
  );
}
const sr = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, gap: 12 },
  border: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  icon: { fontSize: 17, width: 26, textAlign: 'center' },
  body: { flex: 1 },
  label: { fontSize: 15, color: '#111111', fontWeight: '500' },
  labelDanger: { color: '#DC2626' },
  value: { fontSize: 12, color: '#AAAAAA', marginTop: 1 },
  arrow: { fontSize: 20, color: '#CCCCCC' },
});

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, userType, updateProfile, logout, user, professionalId, dbProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [clientPhotoUrl, setClientPhotoUrl] = useState<string | null>(null);
  const [draft, setDraft] = useState<AnyProfile | null>(profile ? { ...profile } : null);
  const [profReviews, setProfReviews] = useState<any[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [replyInputId, setReplyInputId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replySaving, setReplySaving] = useState(false);

  // Settings modal states
  const [changePwVisible, setChangePwVisible] = useState(false);
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [licenseVisible, setLicenseVisible] = useState(false);
  const [licenseUploading, setLicenseUploading] = useState(false);
  const [licenseSubmitted, setLicenseSubmitted] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);
  const [profilePublic, setProfilePublic] = useState(true);
  const [allowMessages, setAllowMessages] = useState(true);

  useEffect(() => { if (profile) setDraft({ ...profile }); }, [profile]);

  useEffect(() => {
    if (!professionalId && user) {
      supabase.from('profiles').select('photo_url').eq('id', user.id).single()
        .then(({ data }) => { if ((data as any)?.photo_url) setClientPhotoUrl((data as any).photo_url); });
    }
    if (professionalId) {
      supabase.from('professionals').select('banner_url').eq('id', professionalId).single()
        .then(({ data }) => { if ((data as any)?.banner_url) setBannerUrl((data as any).banner_url); });
    }
  }, [user?.id, professionalId]);

  useEffect(() => {
    if (!professionalId) return;
    setReviewsLoading(true);
    supabase.from('reviews').select('*').eq('professional_id', professionalId)
      .order('created_at', { ascending: false })
      .then(({ data }) => { setProfReviews(data ?? []); setReviewsLoading(false); });
  }, [professionalId]);

  const displayName = (draft as any)?.name ?? dbProfile?.name ?? user?.email?.split('@')[0] ?? 'User';
  const displayPhoto = (draft as any)?.photo_url ?? clientPhotoUrl;
  const initials = displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();

  const isFreelancer = userType === 'freelancer';
  const fp = (draft ?? {}) as FreelancerProfile;
  const cp = (draft ?? {}) as CareProfile;
  const roleKey = isFreelancer ? fp.role : cp.discipline;
  const roleLabel = ROLE_LABELS[roleKey] ?? roleKey;

  function set(key: string, value: any) {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function toggle(key: string, val: string) {
    setDraft((prev) => {
      if (!prev) return prev;
      const arr = ((prev as any)[key] ?? []) as string[];
      return { ...prev, [key]: arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val] };
    });
  }

  async function handleSave() {
    if (!draft || !user) return;
    setSaving(true);
    let row: Record<string, unknown>;
    if (isFreelancer) {
      const d = draft as FreelancerProfile;
      row = { name: d.name, location: d.location, bio: d.bio, availability: d.availability, day_rate: d.dayRate, experience_level: d.experienceLevel, specialisms: d.specialisms, licences: d.licences, languages: d.languages };
    } else {
      const d = draft as CareProfile;
      row = { name: d.name, location: d.location, bio: d.bio, availability: d.availability, session_rate: d.sessionRate, qualifications: d.qualifications, services: d.services, memberships: d.memberships, practice_type: d.practiceType, coverage_area: d.coverageArea, route_based: d.routeBased };
    }
    const { error } = await supabase.from('professionals').update(row).eq('user_id', user.id);
    if (error) { Alert.alert('Error saving', error.message); setSaving(false); return; }
    await supabase.from('profiles').update({ name: (draft as any).name }).eq('id', user.id);
    updateProfile(draft);
    setSaving(false);
    setEditing(false);
  }

  async function pickPhoto() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission required', 'Please allow photo library access.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, aspect: [1, 1], quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setUploadingPhoto(true);
    try {
      const uri = result.assets[0].uri;
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' as any });
      const binaryStr = atob(base64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
      const path = `${user!.id}.jpg`;
      const { error: uploadError } = await supabase.storage.from('Avatars').upload(path, bytes.buffer, { contentType: 'image/jpeg', upsert: true });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('Avatars').getPublicUrl(path);
      const url = `${urlData.publicUrl}?t=${Date.now()}`;
      if (professionalId) {
        await supabase.from('professionals').update({ photo_url: url }).eq('user_id', user!.id);
        set('photo_url', url);
      } else {
        await supabase.from('profiles').update({ photo_url: url } as any).eq('id', user!.id);
        setClientPhotoUrl(url);
      }
    } catch (e: any) {
      Alert.alert('Upload failed', e.message ?? 'Could not upload photo');
    }
    setUploadingPhoto(false);
  }

  async function pickBanner() {
    if (!professionalId) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission required', 'Please allow photo library access.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, aspect: [16, 9], quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setUploadingBanner(true);
    try {
      const uri = result.assets[0].uri;
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' as any });
      const binaryStr = atob(base64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
      const path = `banner_${user!.id}.jpg`;
      const { error: uploadError } = await supabase.storage.from('Avatars').upload(path, bytes.buffer, { contentType: 'image/jpeg', upsert: true });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('Avatars').getPublicUrl(path);
      const url = `${urlData.publicUrl}?t=${Date.now()}`;
      await supabase.from('professionals').update({ banner_url: url }).eq('user_id', user!.id);
      setBannerUrl(url);
    } catch (e: any) {
      Alert.alert('Upload failed', e.message ?? 'Could not upload banner');
    }
    setUploadingBanner(false);
  }

  async function handleChangePassword() {
    if (!newPw || !confirmPw) { Alert.alert('Please fill in both fields.'); return; }
    if (newPw !== confirmPw) { Alert.alert('Passwords don\'t match', 'Please make sure both passwords are the same.'); return; }
    if (newPw.length < 8) { Alert.alert('Too short', 'Password must be at least 8 characters.'); return; }
    setPwSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPw });
    if (error) { Alert.alert('Error', error.message); }
    else {
      Alert.alert('Password updated', 'Your password has been changed successfully.');
      setChangePwVisible(false);
      setNewPw(''); setConfirmPw('');
    }
    setPwSaving(false);
  }

  async function pickLicense() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission required', 'Please allow photo library access.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1, base64: true,
    });
    if (result.canceled || !result.assets?.[0]?.base64) return;
    setLicenseUploading(true);
    try {
      const b64 = result.assets[0].base64!;
      const binaryStr = atob(b64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
      const path = `${user!.id}/license.jpg`;
      const { error } = await supabase.storage.from('verifications').upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
      if (error) throw error;
      setLicenseSubmitted(true);
      Alert.alert('Document submitted', 'Your license has been submitted for verification. We\'ll review it within 24 hours.');
    } catch (e: any) {
      Alert.alert('Upload failed', e.message ?? 'Could not upload document');
    }
    setLicenseUploading(false);
  }

  function handleCancel() { setDraft(profile ? { ...profile } : null); setEditing(false); }

  function handleLogout() {
    Alert.alert('Sign out', 'This will return you to the welcome screen.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => { logout(); router.replace('/(onboarding)' as any); } },
    ]);
  }

  async function submitReply() {
    if (!replyInputId || !replyDraft.trim()) return;
    setReplySaving(true);
    const text = replyDraft.trim();
    await supabase.from('reviews').update({ reply: text, replied_at: new Date().toISOString() }).eq('id', replyInputId);
    setProfReviews((prev) => prev.map((r) => r.id === replyInputId ? { ...r, reply: text } : r));
    setReplyInputId(null); setReplyDraft(''); setReplySaving(false);
  }

  const specOptions = SPECIALISMS_BY_ROLE[fp.role] ?? SPECIALISMS_BY_ROLE.other;
  const qualOptions = QUALIFICATIONS_BY_DISCIPLINE[cp.discipline] ?? QUALIFICATIONS_BY_DISCIPLINE.other;
  const svcOptions = SERVICES_BY_DISCIPLINE[cp.discipline] ?? SERVICES_BY_DISCIPLINE.other;
  const membOptions = MEMBERSHIPS_BY_DISCIPLINE[cp.discipline] ?? MEMBERSHIPS_BY_DISCIPLINE.other;

  return (
    <View style={s.container}>
      {/* Top bar */}
      <View style={s.topBar}>
        {profile && editing ? (
          <>
            <TouchableOpacity onPress={handleCancel} style={s.topAction}>
              <Text style={s.topCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={s.topTitle}>Edit Profile</Text>
            <TouchableOpacity onPress={handleSave} style={s.topAction} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#111111" /> : <Text style={s.topSave}>Save</Text>}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={s.topTitle}>Profile</Text>
            {profile ? (
              <TouchableOpacity onPress={() => setEditing(true)} style={s.topAction}>
                <Text style={s.topEdit}>Edit</Text>
              </TouchableOpacity>
            ) : <View style={s.topAction} />}
          </>
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* ── Hero — ALL USERS ── */}
        <View style={s.heroSection}>
          {/* Banner — professionals only */}
          {profile && (
            <TouchableOpacity style={s.bannerWrap} onPress={pickBanner} disabled={uploadingBanner} activeOpacity={0.85}>
              {bannerUrl ? (
                <Image source={{ uri: bannerUrl }} style={s.bannerImg} resizeMode="cover" />
              ) : (
                <View style={s.bannerEmpty}>
                  {uploadingBanner
                    ? <ActivityIndicator color="#FFFFFF" />
                    : <>
                        <Text style={s.bannerEmptyIcon}>🖼️</Text>
                        <Text style={s.bannerEmptyText}>Tap to add a cover photo</Text>
                      </>}
                </View>
              )}
              {bannerUrl && (
                <View style={s.bannerEditBadge}>
                  {uploadingBanner
                    ? <ActivityIndicator size="small" color="#FFFFFF" />
                    : <Text style={s.bannerEditText}>✏️ Edit cover</Text>}
                </View>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity style={[s.AvatarsWrap, profile && s.AvatarsWrapBanner]} onPress={pickPhoto} disabled={uploadingPhoto} activeOpacity={0.8}>
            {displayPhoto ? (
              <Image source={{ uri: displayPhoto }} style={s.AvatarsImg} />
            ) : (
              <View style={s.Avatars}>
                <Text style={s.AvatarsText}>{initials}</Text>
              </View>
            )}
            <View style={s.photoOverlay}>
              {uploadingPhoto
                ? <ActivityIndicator size="small" color="#FFFFFF" />
                : <Text style={s.photoOverlayText}>📷</Text>}
            </View>
          </TouchableOpacity>

          {profile && editing ? (
            <TextInput
              style={s.nameInput}
              value={fp.name ?? cp.name}
              onChangeText={(v) => set('name', v)}
              placeholder="Your full name"
              placeholderTextColor="#BBBBBB"
              textAlign="center"
            />
          ) : (
            <Text style={s.heroName}>{displayName}</Text>
          )}
          <Text style={s.heroEmail}>{user?.email}</Text>
          {profile && (
            <>
              <View style={s.verifiedBadge}>
                <Text style={s.verifiedText}>✓  VERIFIED PRO</Text>
              </View>
              <Text style={s.heroRole}>{roleLabel}</Text>
              <Text style={s.heroLocation}>📍 {(fp.location ?? cp.location) || 'Location not set'}</Text>
            </>
          )}
        </View>

        {/* ── Professional profile sections ── */}
        {profile && draft && (
          <>
            <View style={s.section}>
              <SectionLabel title="ABOUT" />
              {editing ? (
                <View style={s.bioInputWrap}>
                  <View style={s.bioLabelRow}>
                    <Text style={s.bioCharCount}>{(fp.bio ?? cp.bio ?? '').length} / 160</Text>
                  </View>
                  <TextInput
                    style={s.bioInput}
                    value={fp.bio ?? cp.bio ?? ''}
                    onChangeText={(v) => v.length <= 160 && set('bio', v)}
                    placeholder="Two or three sentences about your experience and what you offer."
                    placeholderTextColor="#BBBBBB" multiline textAlignVertical="top"
                  />
                </View>
              ) : (
                <Text style={s.bioText}>
                  {(fp.bio ?? cp.bio) || <Text style={s.emptyText}>Add a bio to your profile.</Text>}
                </Text>
              )}
            </View>

            <View style={s.section}>
              <SectionLabel title="DETAILS" />
              <Card>
                <View style={[fr.row, fr.border]}>
                  <Text style={fr.label}>LOCATION</Text>
                  {editing ? (
                    <LocationAutocomplete value={fp.location ?? cp.location ?? ''} onSelect={(v) => set('location', v)} placeholder="Search for your location" />
                  ) : (
                    <Text style={fr.value} numberOfLines={1}>
                      {(fp.location ?? cp.location) || <Text style={fr.empty}>Not set</Text>}
                    </Text>
                  )}
                </View>
                {isFreelancer ? (
                  <View style={fr.row}>
                    <Text style={fr.label}>DAY RATE</Text>
                    {editing ? (
                      <View style={s.rateRow}>
                        <Text style={s.rateCurrency}>€</Text>
                        <TextInput style={[fr.input, { flex: 1 }]} value={fp.dayRate ?? ''} onChangeText={(v) => set('dayRate', v.replace(/[^0-9]/g, ''))}
                          placeholder="150" placeholderTextColor="#BBBBBB" keyboardType="number-pad" />
                        <Text style={s.rateUnit}>/ day</Text>
                      </View>
                    ) : (
                      <Text style={fr.value}>{fp.dayRate ? `€${fp.dayRate} / day` : <Text style={fr.empty}>Not set</Text>}</Text>
                    )}
                  </View>
                ) : (
                  <>
                    <View style={[fr.row, fr.border]}>
                      <Text style={fr.label}>SESSION RATE</Text>
                      {editing ? (
                        <View style={s.rateRow}>
                          <Text style={s.rateCurrency}>€</Text>
                          <TextInput style={[fr.input, { flex: 1 }]} value={cp.sessionRate ?? ''} onChangeText={(v) => set('sessionRate', v.replace(/[^0-9]/g, ''))}
                            placeholder="85" placeholderTextColor="#BBBBBB" keyboardType="number-pad" />
                          <Text style={s.rateUnit}>/ session</Text>
                        </View>
                      ) : (
                        <Text style={fr.value}>{cp.sessionRate ? `€${cp.sessionRate} / session` : <Text style={fr.empty}>Not set</Text>}</Text>
                      )}
                    </View>
                    <FieldRow label="COVERAGE AREA" value={cp.coverageArea ?? ''} editing={editing} onChangeText={(v) => set('coverageArea', v)} placeholder="e.g. Belgian Limburg, southern Netherlands" last />
                  </>
                )}
              </Card>
            </View>

            <View style={s.section}>
              <SectionLabel title="AVAILABILITY" />
              {editing ? (
                AVAILABILITY_OPTIONS.map((opt) => (
                  <RadioRow key={opt} label={opt} selected={(fp.availability ?? cp.availability) === opt} onPress={() => set('availability', opt)} />
                ))
              ) : (
                <View style={s.availDisplay}>
                  <View style={[s.availDot, { backgroundColor: (fp.availability ?? cp.availability) === 'Available now' ? '#16A34A' : '#D97706' }]} />
                  <Text style={[s.availText, { color: (fp.availability ?? cp.availability) === 'Available now' ? '#16A34A' : '#D97706' }]}>
                    {(fp.availability ?? cp.availability) || 'Not set'}
                  </Text>
                </View>
              )}
            </View>

            {isFreelancer && (
              <>
                <View style={s.section}>
                  <SectionLabel title="EXPERIENCE LEVEL" />
                  <View style={s.chipGrid}>
                    {EXPERIENCE_LEVELS.map((lvl) => (
                      <Chip key={lvl} label={lvl} active={fp.experienceLevel === lvl}
                        onPress={editing ? () => set('experienceLevel', fp.experienceLevel === lvl ? '' : lvl) : undefined} />
                    ))}
                  </View>
                </View>
                <View style={s.section}>
                  <SectionLabel title="SPECIALISMS" />
                  <View style={s.chipGrid}>
                    {(editing ? specOptions : (fp.specialisms?.length ? fp.specialisms : [])).map((sp) => (
                      <Chip key={sp} label={sp} active={fp.specialisms?.includes(sp) ?? false} onPress={editing ? () => toggle('specialisms', sp) : undefined} />
                    ))}
                    {!editing && !fp.specialisms?.length && <Text style={s.emptyText}>None added</Text>}
                  </View>
                </View>
                <View style={s.section}>
                  <SectionLabel title="LICENCES" />
                  <View style={s.chipGrid}>
                    {(editing ? ALL_LICENCES : (fp.licences?.length ? fp.licences : [])).map((lic) => (
                      <Chip key={lic} label={lic} active={fp.licences?.includes(lic) ?? false} onPress={editing ? () => toggle('licences', lic) : undefined} />
                    ))}
                    {!editing && !fp.licences?.length && <Text style={s.emptyText}>None added</Text>}
                  </View>
                </View>
                <View style={s.section}>
                  <SectionLabel title="LANGUAGES" />
                  <View style={s.chipGrid}>
                    {(editing ? ALL_LANGUAGES : (fp.languages?.length ? fp.languages : [])).map((lang) => (
                      <Chip key={lang} label={lang} active={fp.languages?.includes(lang) ?? false} onPress={editing ? () => toggle('languages', lang) : undefined} />
                    ))}
                    {!editing && !fp.languages?.length && <Text style={s.emptyText}>None added</Text>}
                  </View>
                </View>
              </>
            )}

            {!isFreelancer && (
              <>
                <View style={s.section}>
                  <SectionLabel title="PRACTICE TYPE" />
                  {editing ? (
                    Object.entries(PRACTICE_LABELS).map(([key, label]) => (
                      <RadioRow key={key} label={label} selected={cp.practiceType === key} onPress={() => set('practiceType', key)} />
                    ))
                  ) : (
                    <Text style={s.singleValue}>{PRACTICE_LABELS[cp.practiceType] || 'Not set'}</Text>
                  )}
                </View>
                <View style={s.section}>
                  <SectionLabel title="ROUTE-BASED WORKING" />
                  <View style={s.switchRow}>
                    <View style={s.switchLabel}>
                      <Text style={s.switchTitle}>I work routes</Text>
                      <Text style={s.switchSub}>Clients on your circuit can book open slots</Text>
                    </View>
                    <Switch value={cp.routeBased ?? false} onValueChange={editing ? (v) => set('routeBased', v) : undefined}
                      trackColor={{ false: '#DDDDDD', true: '#111111' }} thumbColor="#FFFFFF" disabled={!editing} />
                  </View>
                </View>
                <View style={s.section}>
                  <SectionLabel title="QUALIFICATIONS" />
                  <View style={s.chipGrid}>
                    {(editing ? qualOptions : (cp.qualifications?.length ? cp.qualifications : [])).map((q) => (
                      <Chip key={q} label={q} active={cp.qualifications?.includes(q) ?? false} onPress={editing ? () => toggle('qualifications', q) : undefined} />
                    ))}
                    {!editing && !cp.qualifications?.length && <Text style={s.emptyText}>None added</Text>}
                  </View>
                </View>
                <View style={s.section}>
                  <SectionLabel title="SERVICES OFFERED" />
                  <View style={s.chipGrid}>
                    {(editing ? svcOptions : (cp.services?.length ? cp.services : [])).map((sv) => (
                      <Chip key={sv} label={sv} active={cp.services?.includes(sv) ?? false} onPress={editing ? () => toggle('services', sv) : undefined} />
                    ))}
                    {!editing && !cp.services?.length && <Text style={s.emptyText}>None added</Text>}
                  </View>
                </View>
                <View style={s.section}>
                  <SectionLabel title="PROFESSIONAL MEMBERSHIPS" />
                  <View style={s.chipGrid}>
                    {(editing ? membOptions : (cp.memberships?.length ? cp.memberships : [])).map((m) => (
                      <Chip key={m} label={m} active={cp.memberships?.includes(m) ?? false} onPress={editing ? () => toggle('memberships', m) : undefined} />
                    ))}
                    {!editing && !cp.memberships?.length && <Text style={s.emptyText}>None added</Text>}
                  </View>
                </View>
              </>
            )}

            {/* Reviews */}
            <View style={s.section}>
              <SectionLabel title={`REVIEWS${profReviews.length > 0 ? `  ·  ${profReviews.length}` : ''}`} />
              {reviewsLoading ? (
                <ActivityIndicator color="#111111" />
              ) : profReviews.length === 0 ? (
                <Text style={s.emptyText}>No reviews yet — they'll appear here once clients leave feedback.</Text>
              ) : (
                profReviews.map((r) => {
                  const isReplying = replyInputId === r.id;
                  return (
                    <View key={r.id} style={rv.card}>
                      <View style={rv.top}>
                        <View style={{ flexDirection: 'row', gap: 2 }}>
                          {[1,2,3,4,5].map((i) => <Text key={i} style={{ fontSize: 14, color: i <= r.rating ? '#D97706' : '#DDDDDD' }}>★</Text>)}
                        </View>
                        <Text style={rv.date}>{new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                      </View>
                      {r.comment ? <Text style={rv.comment}>"{r.comment}"</Text> : null}
                      <Text style={rv.reviewer}>— {r.reviewer_name ?? 'Client'}</Text>
                      {r.reply && !isReplying ? (
                        <View style={rv.replyBubble}>
                          <Text style={rv.replyLabel}>YOUR REPLY</Text>
                          <Text style={rv.replyText}>{r.reply}</Text>
                          <TouchableOpacity onPress={() => { setReplyInputId(r.id); setReplyDraft(r.reply); }} style={{ marginTop: 8 }}>
                            <Text style={rv.editLink}>Edit reply</Text>
                          </TouchableOpacity>
                        </View>
                      ) : !r.reply && !isReplying ? (
                        <TouchableOpacity style={rv.replyBtn} onPress={() => { setReplyInputId(r.id); setReplyDraft(''); }} activeOpacity={0.7}>
                          <Text style={rv.replyBtnText}>Reply</Text>
                        </TouchableOpacity>
                      ) : null}
                      {isReplying && (
                        <View style={rv.inputWrap}>
                          <TextInput style={rv.input} value={replyDraft} onChangeText={setReplyDraft}
                            placeholder="Write your reply…" placeholderTextColor="#BBBBBB" multiline textAlignVertical="top" autoFocus />
                          <View style={rv.actions}>
                            <TouchableOpacity onPress={() => { setReplyInputId(null); setReplyDraft(''); }}>
                              <Text style={rv.cancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[rv.saveBtn, (!replyDraft.trim() || replySaving) && rv.saveBtnOff]}
                              onPress={submitReply} disabled={!replyDraft.trim() || replySaving} activeOpacity={0.85}>
                              {replySaving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={rv.saveText}>Save reply</Text>}
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}

        {/* ── Account settings — ALL USERS ── */}
        <View style={s.section}>
          <SectionLabel title="ACCOUNT" />
          <Card>
            <SettingRow icon="🔑" label="Change Password" onPress={() => setChangePwVisible(true)} />
            <SettingRow icon="🪪" label="License Verification"
              value={licenseSubmitted ? 'Submitted — under review' : 'Upload your licence document'}
              onPress={() => setLicenseVisible(true)} />
            <SettingRow icon="🔒" label="Privacy Settings" value="Who can see your profile" onPress={() => setPrivacyVisible(true)} />
            <SettingRow icon="🔔" label="Notifications" value="Manage alerts" onPress={() => Alert.alert('Notifications', 'Push notification settings will be available in the next update.')} />
            <SettingRow icon="💬" label="Help & Support" onPress={() => Alert.alert('Help & Support', 'For help, email us at support@equixconnect.com')} />
            <SettingRow icon="📄" label="Terms & Privacy Policy" last onPress={() => Alert.alert('Terms & Privacy', 'Full terms and privacy policy available at equixconnect.com/legal')} />
          </Card>

          <TouchableOpacity style={s.logoutBtn} onPress={handleLogout} activeOpacity={0.7}>
            <Text style={s.logoutText}>Sign out</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 48 }} />
      </ScrollView>

      {/* ── Change Password Modal ── */}
      <Modal visible={changePwVisible} animationType="slide" transparent onRequestClose={() => setChangePwVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={m.overlay}>
          <TouchableOpacity style={m.backdrop} activeOpacity={1} onPress={() => setChangePwVisible(false)} />
          <View style={m.sheet}>
            <View style={m.handle} />
            <Text style={m.title}>Change Password</Text>
            <Text style={m.label}>NEW PASSWORD</Text>
            <TextInput style={m.input} value={newPw} onChangeText={setNewPw} placeholder="At least 8 characters"
              placeholderTextColor="#BBBBBB" secureTextEntry autoCapitalize="none" />
            <Text style={m.label}>CONFIRM PASSWORD</Text>
            <TextInput style={m.input} value={confirmPw} onChangeText={setConfirmPw} placeholder="Repeat new password"
              placeholderTextColor="#BBBBBB" secureTextEntry autoCapitalize="none" />
            <TouchableOpacity
              style={[m.btn, (!newPw || !confirmPw || pwSaving) && m.btnDisabled]}
              onPress={handleChangePassword} disabled={!newPw || !confirmPw || pwSaving} activeOpacity={0.85}>
              {pwSaving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={m.btnText}>Update Password</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── License Verification Modal ── */}
      <Modal visible={licenseVisible} animationType="slide" transparent onRequestClose={() => setLicenseVisible(false)}>
        <View style={m.overlay}>
          <TouchableOpacity style={m.backdrop} activeOpacity={1} onPress={() => setLicenseVisible(false)} />
          <View style={m.sheet}>
            <View style={m.handle} />
            <Text style={m.title}>License Verification</Text>
            <Text style={m.subtitle}>Upload a photo of your licence, certificate, or registration document. We'll review it within 24 hours and add the verified badge to your profile.</Text>
            {licenseSubmitted ? (
              <View style={m.submittedBox}>
                <Text style={m.submittedIcon}>✅</Text>
                <Text style={m.submittedText}>Document submitted</Text>
                <Text style={m.submittedSub}>We'll review it within 24 hours.</Text>
                <TouchableOpacity onPress={pickLicense} style={{ marginTop: 12 }}>
                  <Text style={{ color: '#0369A1', fontSize: 13 }}>Upload a different document</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={[m.uploadBtn, licenseUploading && m.btnDisabled]} onPress={pickLicense} disabled={licenseUploading} activeOpacity={0.85}>
                {licenseUploading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={m.btnText}>📎  Choose Document</Text>}
              </TouchableOpacity>
            )}
            <Text style={m.uploadNote}>Accepted: photos of your licence card, certificate, or official registration letter.</Text>
          </View>
        </View>
      </Modal>

      {/* ── Privacy Settings Modal ── */}
      <Modal visible={privacyVisible} animationType="slide" transparent onRequestClose={() => setPrivacyVisible(false)}>
        <View style={m.overlay}>
          <TouchableOpacity style={m.backdrop} activeOpacity={1} onPress={() => setPrivacyVisible(false)} />
          <View style={m.sheet}>
            <View style={m.handle} />
            <Text style={m.title}>Privacy Settings</Text>
            <View style={m.privacyRow}>
              <View style={m.privacyLabel}>
                <Text style={m.privacyTitle}>Public profile</Text>
                <Text style={m.privacySub}>Your profile appears in search results</Text>
              </View>
              <Switch value={profilePublic} onValueChange={setProfilePublic}
                trackColor={{ false: '#DDDDDD', true: '#111111' }} thumbColor="#FFFFFF" />
            </View>
            <View style={[m.privacyRow, { borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingTop: 16 }]}>
              <View style={m.privacyLabel}>
                <Text style={m.privacyTitle}>Allow direct messages</Text>
                <Text style={m.privacySub}>Clients can message you directly</Text>
              </View>
              <Switch value={allowMessages} onValueChange={setAllowMessages}
                trackColor={{ false: '#DDDDDD', true: '#111111' }} thumbColor="#FFFFFF" />
            </View>
            <TouchableOpacity style={[m.btn, { marginTop: 24 }]} onPress={() => setPrivacyVisible(false)} activeOpacity={0.85}>
              <Text style={m.btnText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: 60 },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  topTitle: { fontSize: 17, fontWeight: '700', color: '#111111' },
  topAction: { minWidth: 60 },
  topEdit: { color: '#111111', fontSize: 15, fontWeight: '600', textAlign: 'right' },
  topSave: { color: '#111111', fontSize: 15, fontWeight: '700', textAlign: 'right' },
  topCancel: { color: '#999999', fontSize: 15 },

  scroll: { paddingHorizontal: 16 },

  heroSection: { alignItems: 'center', paddingVertical: 20 },

  bannerWrap: { width: '100%', height: 160, marginBottom: 16, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1a1a2e' },
  bannerImg: { width: '100%', height: '100%' },
  bannerEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  bannerEmptyIcon: { fontSize: 28 },
  bannerEmptyText: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '500' },
  bannerEditBadge: {
    position: 'absolute', bottom: 10, right: 10,
    backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  bannerEditText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },

  AvatarsWrap: { alignItems: 'center', marginBottom: 14, position: 'relative' },
  AvatarsWrapBanner: { marginTop: -20 },
  Avatars: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center' },
  AvatarsText: { color: '#FFFFFF', fontWeight: '700', fontSize: 30 },
  AvatarsImg: { width: 88, height: 88, borderRadius: 44 },
  photoOverlay: {
    position: 'absolute', bottom: 0, right: 0,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#F5F5F5',
  },
  photoOverlayText: { fontSize: 13 },

  heroName: { fontSize: 24, fontWeight: '800', color: '#111111', marginBottom: 4, letterSpacing: -0.4 },
  heroEmail: { fontSize: 13, color: '#AAAAAA', marginBottom: 10 },
  nameInput: { fontSize: 22, fontWeight: '700', color: '#111111', marginBottom: 4, borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#F9F9F9', textAlign: 'center', minWidth: 200 },

  verifiedBadge: { backgroundColor: '#F0F9FF', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#BAE6FD', marginBottom: 8 },
  verifiedText: { color: '#0369A1', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  heroRole: { fontSize: 14, color: '#666666', marginBottom: 4 },
  heroLocation: { fontSize: 12, color: '#999999' },

  section: { marginBottom: 24 },

  bioInputWrap: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#EBEBEB' },
  bioLabelRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 6 },
  bioCharCount: { fontSize: 11, color: '#BBBBBB' },
  bioInput: { fontSize: 14, color: '#111111', lineHeight: 21, minHeight: 90 },
  bioText: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#EBEBEB', fontSize: 14, color: '#444444', lineHeight: 21 },

  availDisplay: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  availDot: { width: 8, height: 8, borderRadius: 4 },
  availText: { fontSize: 14, fontWeight: '600' },

  chipGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  singleValue: { fontSize: 14, color: '#111111', fontWeight: '500' },

  switchRow: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#EBEBEB', gap: 14 },
  switchLabel: { flex: 1 },
  switchTitle: { fontSize: 15, fontWeight: '700', color: '#111111', marginBottom: 3 },
  switchSub: { fontSize: 12, color: '#999999', lineHeight: 17 },

  logoutBtn: { marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 15, alignItems: 'center', borderWidth: 1, borderColor: '#FECACA' },
  logoutText: { color: '#DC2626', fontSize: 15, fontWeight: '600' },

  emptyText: { color: '#CCCCCC', fontSize: 13, fontStyle: 'italic' },

  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  rateCurrency: { fontSize: 15, color: '#999999' },
  rateUnit: { fontSize: 13, color: '#999999' },
});

const rv = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: '#EBEBEB' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  date: { fontSize: 11, color: '#AAAAAA' },
  comment: { fontSize: 14, color: '#333333', lineHeight: 21, fontStyle: 'italic', marginBottom: 6 },
  reviewer: { fontSize: 12, color: '#999999', marginBottom: 10 },
  replyBubble: { backgroundColor: '#F5F5F5', borderRadius: 10, padding: 12, borderLeftWidth: 3, borderLeftColor: '#111111' },
  replyLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 1, color: '#AAAAAA', marginBottom: 4 },
  replyText: { fontSize: 13, color: '#333333', lineHeight: 19 },
  editLink: { fontSize: 12, color: '#999999', textDecorationLine: 'underline' },
  replyBtn: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  replyBtnText: { fontSize: 13, color: '#111111', fontWeight: '600' },
  inputWrap: { marginTop: 10 },
  input: { borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 10, padding: 12, fontSize: 14, color: '#111111', backgroundColor: '#F9F9F9', minHeight: 80, marginBottom: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cancelText: { fontSize: 14, color: '#999999' },
  saveBtn: { backgroundColor: '#111111', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 9 },
  saveBtnOff: { backgroundColor: '#CCCCCC' },
  saveText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});

const m = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingBottom: 48, paddingTop: 16 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#DDDDDD', alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '800', color: '#111111', marginBottom: 20, textAlign: 'center' },
  subtitle: { fontSize: 13, color: '#666666', lineHeight: 20, marginBottom: 20, textAlign: 'center' },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, color: '#AAAAAA', marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#111111', backgroundColor: '#F9F9F9', marginBottom: 16 },
  btn: { backgroundColor: '#111111', borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  btnDisabled: { backgroundColor: '#CCCCCC' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  uploadBtn: { backgroundColor: '#111111', borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  uploadNote: { fontSize: 12, color: '#AAAAAA', textAlign: 'center', marginTop: 14, lineHeight: 18 },
  submittedBox: { alignItems: 'center', paddingVertical: 20 },
  submittedIcon: { fontSize: 40, marginBottom: 10 },
  submittedText: { fontSize: 16, fontWeight: '700', color: '#16A34A', marginBottom: 4 },
  submittedSub: { fontSize: 13, color: '#999999' },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 16 },
  privacyLabel: { flex: 1 },
  privacyTitle: { fontSize: 15, fontWeight: '600', color: '#111111', marginBottom: 3 },
  privacySub: { fontSize: 12, color: '#999999' },
});
