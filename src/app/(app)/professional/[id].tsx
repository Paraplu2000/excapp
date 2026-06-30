import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/auth';
import DateRangePicker from '../../../components/DateRangePicker';
import LocationAutocomplete from '../../../components/LocationAutocomplete';
import { sendPush } from '../../../lib/notifications';

const { width: SW } = Dimensions.get('window');
const BANNER_H = Math.round(SW * 0.58);
const AVATAR_SIZE = 108;
const AVATAR_BORDER = 4;
const AVATAR_TOTAL = AVATAR_SIZE + AVATAR_BORDER * 2;  // 116
const SHEET_RADIUS = 28;
// Avatar center sits exactly at the banner's bottom edge (where the rounded sheet begins)
const AVATAR_OVERLAP = Math.round(AVATAR_TOTAL / 2) + SHEET_RADIUS; // 58 + 28 = 86

type CareerHighlight = { year: string; title: string; location: string };

type DbProfessional = {
  id: string;
  user_id: string | null;
  name: string | null;
  role: string | null;
  location: string | null;
  bio: string | null;
  photo_url: string | null;
  banner_url: string | null;
  availability: string | null;
  day_rate: string | null;
  session_rate: string | null;
  experience_level: string | null;
  languages: string[] | null;
  licences: string[] | null;
  qualifications: string[] | null;
  specialisms: string[] | null;
  memberships: string[] | null;
  rating: number | null;
  career_highlights: CareerHighlight[] | null;
};

type Review = {
  id: string;
  reviewer: string;
  rating: number;
  comment: string;
  date: string;
};

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {[1, 2, 3, 4, 5].map(i => (
        <Text key={i} style={{ fontSize: size, color: i <= Math.round(rating) ? '#C8932A' : '#E0E0E0' }}>
          ★
        </Text>
      ))}
    </View>
  );
}

export default function ProfessionalProfile() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const router = useRouter();
  const { user, dbProfile } = useAuth();
  const [professional, setProfessional] = useState<DbProfessional | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [bookingVisible, setBookingVisible] = useState(false);
  const [bStartDate, setBStartDate] = useState('');
  const [bEndDate, setBEndDate] = useState('');
  const [bLocation, setBLocation] = useState('');
  const [bType, setBType] = useState('');
  const [bNote, setBNote] = useState('');
  const [bSaving, setBSaving] = useState(false);
  const [msgLoading, setMsgLoading] = useState(false);

  const sheetPan = useMemo(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gs) => gs.dy > 8 && Math.abs(gs.dy) > Math.abs(gs.dx),
      onPanResponderRelease: (_, gs) => { if (gs.dy > 80) setBookingVisible(false); },
    }), []);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      supabase.from('professionals').select('*').eq('id', id).single(),
      supabase.from('reviews')
        .select('id, rating, comment, created_at, reviewer_name')
        .eq('professional_id', id)
        .order('created_at', { ascending: false }),
    ]).then(([profRes, revRes]) => {
      if (profRes.data) setProfessional(profRes.data);
      else setNotFound(true);
      if (revRes.data) {
        setReviews(revRes.data.map((r: any) => ({
          id: r.id,
          reviewer: r.reviewer_name ?? 'Client',
          rating: r.rating,
          comment: r.comment ?? '',
          date: new Date(r.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
        })));
      }
      setLoading(false);
    });
  }, [id]);

  async function handleBookingSubmit() {
    if (!user) { Alert.alert('Sign in required', 'Please sign in to make a booking.'); return; }
    if (!bStartDate || !bLocation || !bType) {
      Alert.alert('Missing fields', 'Please select dates, and fill in location and type of work.');
      return;
    }
    setBSaving(true);
    const { error } = await supabase.from('bookings').insert({
      client_id: user.id,
      client_name: dbProfile?.name ?? user.email?.split('@')[0] ?? 'Client',
      professional_id: professional!.id,
      professional_name: professional!.name,
      professional_role: professional!.role,
      professional_photo: professional!.photo_url,
      status: 'Pending',
      start_date: bStartDate,
      end_date: bEndDate || bStartDate,
      location: bLocation,
      type: bType,
      note: bNote,
    });
    setBSaving(false);
    if (error) { Alert.alert('Error', error.message); return; }
    setBookingVisible(false);
    setBStartDate(''); setBEndDate(''); setBLocation(''); setBType(''); setBNote('');
    if (professional!.user_id) {
      sendPush(professional!.user_id, 'New booking request',
        `${dbProfile?.name ?? 'A client'} has requested a booking`,
        { screen: 'booking', id: '', type: 'incoming' });
    }
    Alert.alert('Request sent!', 'Your booking request has been sent to the professional.');
  }

  async function handleMessage() {
    if (!user) { Alert.alert('Sign in required', 'Please sign in to send a message.'); return; }
    if (!professional) return;
    const profUserId = professional.user_id;
    if (!profUserId) { Alert.alert('Cannot message', 'This professional has not yet set up messaging.'); return; }
    if (profUserId === user.id) { Alert.alert('', 'This is your own profile.'); return; }
    setMsgLoading(true);
    try {
      const { data: existingList } = await supabase.from('conversations').select('id')
        .eq('client_id', user.id).eq('professional_user_id', profUserId)
        .order('created_at', { ascending: true }).limit(1);
      const existing = existingList?.[0] ?? null;
      if (existing?.id) {
        router.navigate({ pathname: '/channel/[id]', params: { id: existing.id } } as any);
        return;
      }
      const { data: created, error } = await supabase.from('conversations').insert({
        client_id: user.id,
        professional_user_id: profUserId,
        professional_id: professional.id,
        professional_name: professional.name ?? 'Professional',
        client_name: dbProfile?.name ?? 'Client',
      }).select('id').single();
      if (error) throw error;
      router.navigate({ pathname: '/channel/[id]', params: { id: created!.id } } as any);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not open chat. Please try again.');
    } finally {
      setMsgLoading(false);
    }
  }

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: 60 }}>
        <TouchableOpacity style={s.floatBack} onPress={() => router.navigate(from === 'search' ? '/search' : '/' as any)}>
          <Text style={s.floatBackText}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color="#111111" />
        </View>
      </View>
    );
  }

  if (notFound || !professional) {
    return (
      <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: 60 }}>
        <TouchableOpacity style={s.floatBack} onPress={() => router.navigate(from === 'search' ? '/search' : '/' as any)}>
          <Text style={s.floatBackText}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#AAAAAA', fontSize: 16 }}>Professional not found</Text>
        </View>
      </View>
    );
  }

  const name = professional.name ?? '';
  const avatarPhoto = professional.photo_url
    ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1a1a2e&color=fff&size=256`;
  const bannerPhoto = professional.banner_url ?? null;
  const avgRating = reviews.length > 0
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : professional.rating ?? null;
  const ratingDisplay = avgRating ? Number(avgRating).toFixed(1) : null;
  const price = professional.day_rate ?? professional.session_rate ?? null;
  const highlights: CareerHighlight[] = professional.career_highlights ?? [];
  const credentials = [
    ...(professional.qualifications ?? []),
    ...(professional.licences ?? []),
    ...(professional.memberships ?? []),
  ];
  const availableNow = professional.availability === 'Available now';

  return (
    <View style={s.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }}>

        {/* ─── BANNER + WHITE SHEET WRAPPER ─── */}
        <View>
          {/* Banner */}
          <View style={[s.banner, { height: BANNER_H }]}>
            {bannerPhoto ? (
              <Image source={{ uri: bannerPhoto }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <View style={[StyleSheet.absoluteFill, s.bannerFallback]} />
            )}
            <TouchableOpacity
              style={s.headerBtn}
              onPress={() => router.navigate(from === 'search' ? '/search' : '/' as any)}
              activeOpacity={0.85}>
              <Text style={s.headerBtnText}>←</Text>
            </TouchableOpacity>
            <View style={[s.headerBtn, s.headerBtnRight]}>
              <Text style={[s.headerBtnText, { letterSpacing: 2, fontSize: 14 }]}>•••</Text>
            </View>
          </View>

          {/* White rounded sheet — overlaps banner bottom */}
          <View style={s.sheet}>
            {/* Space for the bottom half of the avatar + gap before name */}
            <View style={{ height: AVATAR_TOTAL - AVATAR_OVERLAP + SHEET_RADIUS + 14 }} />

        {/* ─── INFO CARD ─── */}
        <View style={s.infoCard}>

          {/* name row */}
          <View style={s.nameRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={s.nameText}>{name}</Text>
                <View style={s.verifiedBadge}>
                  <Text style={s.verifiedIcon}>✓</Text>
                </View>
              </View>
              <Text style={s.roleText}>{professional.role}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <Text style={{ fontSize: 13, color: '#888' }}>⊙</Text>
                <Text style={s.locationText}>{professional.location}</Text>
              </View>
            </View>

            {ratingDisplay && (
              <View style={s.ratingBlock}>
                <Text style={s.ratingNumber}>{ratingDisplay}</Text>
                <Stars rating={Number(avgRating)} size={14} />
                <Text style={s.ratingCount}>({reviews.length})</Text>
              </View>
            )}
          </View>

          {/* availability */}
          <View style={s.availRow}>
            <View style={[s.availDot, { backgroundColor: availableNow ? '#16A34A' : '#D97706' }]} />
            <Text style={[s.availText, { color: availableNow ? '#16A34A' : '#D97706' }]}>
              {professional.availability ?? 'Contact for availability'}
            </Text>
          </View>
        </View>

        {/* ─── STATS ─── */}
        <View style={s.statsCard}>
          <StatCell value={professional.experience_level ?? '—'} label="Years Experience" />
          <View style={s.statLine} />
          <StatCell value={String(reviews.length)} label="Reviews" />
          {price ? (
            <>
              <View style={s.statLine} />
              <StatCell value={price} label="Rate" />
            </>
          ) : null}
        </View>

        {/* ─── ABOUT ─── */}
        {professional.bio ? (
          <Section title="About">
            <Text style={s.bioText}>{professional.bio}</Text>
          </Section>
        ) : null}

        {/* ─── CREDENTIALS ─── */}
        {credentials.length > 0 ? (
          <Section title="Credentials" seeAll>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.credRow}>
              {credentials.map((c, i) => (
                <View key={i} style={s.credCard}>
                  <Text style={s.credIcon}>🏅</Text>
                  <Text style={s.credLabel} numberOfLines={3}>{c}</Text>
                </View>
              ))}
            </ScrollView>
          </Section>
        ) : null}

        {/* ─── CAREER HIGHLIGHTS ─── */}
        {highlights.length > 0 ? (
          <Section title="Career Highlights" seeAll>
            {highlights.map((h, i) => (
              <View key={i} style={[s.highlightRow, i < highlights.length - 1 && s.highlightBorder]}>
                <Text style={s.highlightTrophy}>🏆</Text>
                <View style={s.highlightYear}>
                  <Text style={s.highlightYearText}>{h.year}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.highlightTitle}>{h.title}</Text>
                  <Text style={s.highlightLocation}>{h.location}</Text>
                </View>
              </View>
            ))}
          </Section>
        ) : null}

        {/* ─── SPECIALISMS ─── */}
        {(professional.specialisms?.length ?? 0) > 0 ? (
          <Section title="Specialisms">
            <View style={s.tagRow}>
              {professional.specialisms!.map((sp, i) => (
                <View key={i} style={s.tag}>
                  <Text style={s.tagText}>{sp}</Text>
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        {/* ─── TRUST & SAFETY ─── */}
        <Section title="Trust & Safety">
          <View style={s.trustCard}>
            {(['Identity Verified', 'Background Checked', 'References Verified'] as const).map((badge, i, arr) => (
              <View key={badge} style={[s.trustRow, i < arr.length - 1 && s.trustDivider]}>
                <View style={s.trustCheckCircle}>
                  <Text style={s.trustCheckText}>✓</Text>
                </View>
                <Text style={s.trustLabel}>{badge}</Text>
              </View>
            ))}
          </View>
        </Section>

        {/* ─── REVIEWS ─── */}
        <Section title={`Reviews${ratingDisplay ? `  ${ratingDisplay} ★` : ''}`}>
          {reviews.length === 0 ? (
            <Text style={{ color: '#AAAAAA', fontSize: 13 }}>No reviews yet.</Text>
          ) : (
            reviews.slice(0, 5).map((r) => (
              <View key={r.id} style={s.reviewCard}>
                <View style={s.reviewTop}>
                  <Stars rating={r.rating} />
                  <Text style={s.reviewDate}>{r.date}</Text>
                </View>
                {r.comment ? <Text style={s.reviewComment}>"{r.comment}"</Text> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
                  <View style={s.reviewerAvatar}>
                    <Text style={s.reviewerAvatarText}>{r.reviewer[0]?.toUpperCase()}</Text>
                  </View>
                  <Text style={s.reviewerName}>{r.reviewer}</Text>
                </View>
              </View>
            ))
          )}
        </Section>

          </View>{/* end sheet */}

          {/* Avatar — absolutely over the banner/sheet boundary */}
          <View style={s.avatarRow}>
            <View style={s.avatarRing}>
              <Image source={{ uri: avatarPhoto }} style={s.avatarImg} resizeMode="cover" />
            </View>
          </View>
        </View>{/* end banner+sheet wrapper */}

      </ScrollView>

      {/* ─── STICKY CTA ─── */}
      <View style={s.ctaBar}>
        <TouchableOpacity
          style={[s.ctaMsg, msgLoading && { opacity: 0.5 }]}
          onPress={handleMessage}
          disabled={msgLoading}
          activeOpacity={0.8}>
          <Text style={s.ctaMsgText}>{msgLoading ? '…' : 'Message'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.ctaBook} onPress={() => setBookingVisible(true)} activeOpacity={0.85}>
          <Text style={s.ctaBookText}>Request Booking</Text>
        </TouchableOpacity>
      </View>

      {/* ─── BOOKING MODAL ─── */}
      <Modal visible={bookingVisible} animationType="slide" transparent onRequestClose={() => setBookingVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={bm.overlay}>
          <TouchableOpacity style={bm.backdrop} activeOpacity={1} onPress={() => setBookingVisible(false)} />
          <View style={bm.sheet} {...sheetPan.panHandlers}>
            <TouchableOpacity onPress={() => setBookingVisible(false)} hitSlop={16} activeOpacity={1}>
              <View style={bm.handle} />
            </TouchableOpacity>
            <Text style={bm.title}>Request Booking</Text>
            <Text style={bm.subtitle}>{name}</Text>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={bm.label}>DATES *</Text>
              <DateRangePicker
                startDate={bStartDate || null}
                endDate={bEndDate || null}
                onRangeChange={(start, end) => { setBStartDate(start); setBEndDate(end ?? ''); }}
              />
              <Text style={bm.label}>LOCATION *</Text>
              <LocationAutocomplete value={bLocation} onSelect={setBLocation} />
              <Text style={bm.label}>TYPE OF WORK *</Text>
              <TextInput
                style={bm.input}
                placeholder="e.g. Competition grooming, Physio session"
                placeholderTextColor="#BBBBBB"
                value={bType}
                onChangeText={setBType}
              />
              <Text style={bm.label}>NOTES (optional)</Text>
              <TextInput
                style={[bm.input, bm.inputMulti]}
                placeholder="Any extra details for the professional"
                placeholderTextColor="#BBBBBB"
                multiline
                value={bNote}
                onChangeText={setBNote}
                textAlignVertical="top"
              />
              <TouchableOpacity
                style={[bm.submitBtn, bSaving && { backgroundColor: '#CCCCCC' }]}
                onPress={handleBookingSubmit}
                disabled={bSaving}
                activeOpacity={0.85}>
                {bSaving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={bm.submitText}>Send Request</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function StatCell({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.statCell}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function Section({ title, seeAll, children }: { title: string; seeAll?: boolean; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>{title}</Text>
        {seeAll && <Text style={s.seeAll}>See all</Text>}
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },

  // floating buttons for loading/error states
  floatBack: {
    position: 'absolute', top: 54, left: 16, zIndex: 10,
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.12, shadowRadius: 4, elevation: 3,
  },
  floatBackText: { fontSize: 20, color: '#111', fontWeight: '500', fontFamily: 'PlayfairDisplay_500Medium' },

  // Banner
  banner: { width: '100%', backgroundColor: '#1a1a2e', position: 'relative' },
  bannerFallback: { backgroundColor: '#1a1a2e' },
  headerBtn: {
    position: 'absolute', top: 54, left: 16, zIndex: 10,
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.12, shadowRadius: 4, elevation: 3,
  },
  headerBtnRight: { left: undefined, right: 16 },
  headerBtnText: { fontSize: 20, color: '#111', fontWeight: '500', fontFamily: 'PlayfairDisplay_500Medium' },

  // White rounded sheet
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -28,
    minHeight: 400,
  },

  // Avatar — absolutely positioned over banner/sheet boundary
  avatarRow: {
    position: 'absolute',
    top: BANNER_H - AVATAR_OVERLAP,
    left: 20,
    zIndex: 10,
  },
  avatarRing: {
    width: AVATAR_TOTAL, height: AVATAR_TOTAL, borderRadius: AVATAR_TOTAL / 2,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 5,
  },
  avatarImg: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2, margin: AVATAR_BORDER },

  // Info card
  infoCard: { backgroundColor: '#FFFFFF', paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  nameText: { fontSize: 26, fontWeight: '800', color: '#0D0D0D', letterSpacing: -0.5, lineHeight: 32, fontFamily: 'PlayfairDisplay_800ExtraBold' },
  verifiedBadge: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: '#2563EB',
    alignItems: 'center', justifyContent: 'center',
    marginTop: 3,
  },
  verifiedIcon: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', fontFamily: 'PlayfairDisplay_800ExtraBold' },
  roleText: { fontSize: 14, color: '#555555', fontWeight: '400', marginTop: 3, fontFamily: 'PlayfairDisplay_400Regular' },
  locationText: { fontSize: 13, color: '#888888', fontFamily: 'PlayfairDisplay_400Regular' },

  ratingBlock: { alignItems: 'center', paddingTop: 2 },
  ratingNumber: { fontSize: 28, fontWeight: '800', color: '#0D0D0D', letterSpacing: -0.5, fontFamily: 'PlayfairDisplay_800ExtraBold' },
  ratingCount: { fontSize: 12, color: '#999999', marginTop: 2, fontFamily: 'PlayfairDisplay_400Regular' },

  availRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  availDot: { width: 7, height: 7, borderRadius: 3.5 },
  availText: { fontSize: 12, fontWeight: '600', fontFamily: 'PlayfairDisplay_600SemiBold' },

  // Stats
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    overflow: 'hidden',
  },
  statCell: { flex: 1, alignItems: 'center', paddingVertical: 18, paddingHorizontal: 8 },
  statValue: { fontSize: 22, fontWeight: '800', color: '#0D0D0D', letterSpacing: -0.3, fontFamily: 'PlayfairDisplay_800ExtraBold' },
  statLabel: { fontSize: 11, color: '#999999', marginTop: 4, textAlign: 'center', fontFamily: 'PlayfairDisplay_400Regular' },
  statLine: { width: 1, backgroundColor: '#EBEBEB', marginVertical: 14 },

  // Sections
  section: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0D0D0D', letterSpacing: -0.2, fontFamily: 'PlayfairDisplay_700Bold' },
  seeAll: { fontSize: 13, color: '#6B7280', fontWeight: '500', fontFamily: 'PlayfairDisplay_500Medium' },

  // Bio
  bioText: { fontSize: 15, color: '#444444', lineHeight: 23, fontFamily: 'PlayfairDisplay_400Regular' },

  // Credentials
  credRow: { gap: 10, paddingBottom: 4 },
  credCard: {
    width: 88,
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14,
    padding: 12, alignItems: 'center', gap: 8,
    backgroundColor: '#FAFAFA',
  },
  credIcon: { fontSize: 26 },
  credLabel: { fontSize: 10, color: '#374151', fontWeight: '600', textAlign: 'center', lineHeight: 13, fontFamily: 'PlayfairDisplay_600SemiBold' },

  // Career Highlights
  highlightRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  highlightBorder: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  highlightTrophy: { fontSize: 22 },
  highlightYear: { minWidth: 44 },
  highlightYearText: { fontSize: 15, fontWeight: '800', color: '#0D0D0D', fontFamily: 'PlayfairDisplay_800ExtraBold' },
  highlightTitle: { fontSize: 14, fontWeight: '700', color: '#0D0D0D', lineHeight: 19, fontFamily: 'PlayfairDisplay_700Bold' },
  highlightLocation: { fontSize: 12, color: '#9CA3AF', marginTop: 1, fontFamily: 'PlayfairDisplay_400Regular' },

  // Specialisms
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { backgroundColor: '#F3F4F6', borderRadius: 20, paddingHorizontal: 13, paddingVertical: 7 },
  tagText: { fontSize: 13, color: '#374151', fontWeight: '500', fontFamily: 'PlayfairDisplay_500Medium' },

  // Trust
  trustCard: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14,
    paddingHorizontal: 16, backgroundColor: '#FFFFFF',
  },
  trustRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  trustDivider: { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  trustCheckCircle: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0',
    alignItems: 'center', justifyContent: 'center',
  },
  trustCheckText: { color: '#16A34A', fontSize: 12, fontWeight: '800', fontFamily: 'PlayfairDisplay_800ExtraBold' },
  trustLabel: { fontSize: 14, color: '#374151', fontWeight: '500', fontFamily: 'PlayfairDisplay_500Medium' },

  // Reviews
  reviewCard: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14,
    padding: 16, marginBottom: 10, backgroundColor: '#FAFAFA',
  },
  reviewTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  reviewDate: { fontSize: 11, color: '#9CA3AF', fontFamily: 'PlayfairDisplay_400Regular' },
  reviewComment: { fontSize: 14, color: '#374151', lineHeight: 21, fontStyle: 'italic', fontFamily: 'PlayfairDisplay_400Regular' },
  reviewerAvatar: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#1a1a2e', alignItems: 'center', justifyContent: 'center',
  },
  reviewerAvatarText: { color: '#FFFFFF', fontWeight: '700', fontSize: 11, fontFamily: 'PlayfairDisplay_700Bold' },
  reviewerName: { fontSize: 13, fontWeight: '600', color: '#555555', fontFamily: 'PlayfairDisplay_600SemiBold' },

  // CTA
  ctaBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: '#E5E7EB',
    paddingHorizontal: 16, paddingTop: 12, paddingBottom: 30,
    gap: 10,
  },
  ctaMsg: {
    flex: 1,
    borderWidth: 1.5, borderColor: '#D1D5DB', borderRadius: 14,
    paddingVertical: 14, alignItems: 'center',
  },
  ctaMsgText: { fontSize: 15, fontWeight: '600', color: '#111111', fontFamily: 'PlayfairDisplay_600SemiBold' },
  ctaBook: {
    flex: 2,
    backgroundColor: '#111111', borderRadius: 14,
    paddingVertical: 14, alignItems: 'center',
  },
  ctaBookText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF', fontFamily: 'PlayfairDisplay_700Bold' },
});

const bm = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 24, paddingBottom: 40, paddingTop: 16,
    maxHeight: '90%',
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#DDDDDD', alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '800', color: '#111111', marginBottom: 4, textAlign: 'center', fontFamily: 'PlayfairDisplay_800ExtraBold' },
  subtitle: { fontSize: 13, color: '#999999', textAlign: 'center', marginBottom: 20, fontFamily: 'PlayfairDisplay_400Regular' },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, color: '#AAAAAA', marginBottom: 6, fontFamily: 'PlayfairDisplay_700Bold' },
  input: {
    borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 14, color: '#111111', backgroundColor: '#F9F9F9', marginBottom: 14,
    fontFamily: 'PlayfairDisplay_400Regular',
  },
  inputMulti: { height: 72, paddingTop: 10 },
  submitBtn: { backgroundColor: '#111111', borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  submitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16, fontFamily: 'PlayfairDisplay_700Bold' },
});
