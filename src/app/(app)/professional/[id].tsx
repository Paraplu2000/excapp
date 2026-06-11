import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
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

type DbProfessional = {
  id: string;
  user_id: string | null;
  name: string | null;
  role: string | null;
  location: string | null;
  bio: string | null;
  photo_url: string | null;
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
};

type Review = {
  id: string;
  reviewer: string;
  reviewerRole: string;
  rating: number;
  comment: string;
  date: string;
};

function Stars({ rating, size = 13 }: { rating: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {[1, 2, 3, 4, 5].map(i => (
        <Text key={i} style={{ fontSize: size, color: i <= rating ? '#D97706' : '#DDDDDD' }}>★</Text>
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

  const sheetPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) => gs.dy > 8 && Math.abs(gs.dy) > Math.abs(gs.dx),
        onPanResponderRelease: (_, gs) => { if (gs.dy > 80) setBookingVisible(false); },
      }),
    [],
  );

  useEffect(() => {
    if (!id) return;
    Promise.all([
      supabase.from('professionals').select('*').eq('id', id).single(),
      supabase
        .from('reviews')
        .select('id, rating, comment, created_at')
        .eq('professional_id', id)
        .order('created_at', { ascending: false }),
    ]).then(([profRes, reviewsRes]) => {
      if (profRes.data) {
        setProfessional(profRes.data);
      } else {
        setNotFound(true);
      }
      if (reviewsRes.data) {
        setReviews(
          reviewsRes.data.map((r) => ({
            id: r.id,
            reviewer: 'Client',
            reviewerRole: '',
            rating: r.rating,
            comment: r.comment ?? '',
            date: new Date(r.created_at).toLocaleDateString('en-GB', {
              month: 'short',
              year: 'numeric',
            }),
          }))
        );
      }
      setLoading(false);
    });
  }, [id]);

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : professional?.rating ?? null;

  if (loading) {
    return (
      <View style={s.container}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.navigate(from === 'search' ? '/search' : '/' as any)}>
          <Text style={s.backText}>← Back</Text>
        </TouchableOpacity>
        <View style={s.center}>
          <ActivityIndicator color="#111111" />
        </View>
      </View>
    );
  }

  if (notFound || !professional) {
    return (
      <View style={s.container}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.navigate(from === 'search' ? '/search' : '/' as any)}>
          <Text style={s.backText}>← Back</Text>
        </TouchableOpacity>
        <View style={s.center}>
          <Text style={s.errorText}>Professional not found</Text>
        </View>
      </View>
    );
  }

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
      const clientName = dbProfile?.name ?? user.email?.split('@')[0] ?? 'A client';
      sendPush(
        professional!.user_id,
        'New booking request',
        `${clientName} has requested a booking`,
        { screen: 'booking', id: '', type: 'incoming' },
      );
    }

    Alert.alert('Request sent!', 'Your booking request has been sent to the professional.');
  }

  async function handleMessage() {
    if (!user) { Alert.alert('Sign in required', 'Please sign in to send a message.'); return; }
    if (!professional) return;
    const profUserId = professional.user_id;
    if (!profUserId) {
      Alert.alert('Cannot message', 'This professional has not yet set up messaging.');
      return;
    }
    if (profUserId === user.id) {
      Alert.alert('', 'This is your own profile.');
      return;
    }
    setMsgLoading(true);
    try {
      const { data: existingList } = await supabase
        .from('conversations')
        .select('id')
        .eq('client_id', user.id)
        .eq('professional_user_id', profUserId)
        .order('created_at', { ascending: true })
        .limit(1);

      const existing = existingList?.[0] ?? null;
      if (existing?.id) {
        router.navigate({ pathname: '/channel/[id]', params: { id: existing.id } } as any);
        return;
      }

      const { data: created, error } = await supabase
        .from('conversations')
        .insert({
          client_id: user.id,
          professional_user_id: profUserId,
          professional_id: professional.id,
          professional_name: professional.name ?? 'Professional',
          client_name: dbProfile?.name ?? 'Client',
        })
        .select('id')
        .single();

      if (error) throw error;
      if (!created?.id) throw new Error('Could not create conversation.');
      router.navigate({ pathname: '/channel/[id]', params: { id: created.id } } as any);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not open chat. Please try again.');
    } finally {
      setMsgLoading(false);
    }
  }

  const name = professional.name ?? '';
  const photo = professional.photo_url
    ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=111111&color=fff&size=128`;
  const availableNow = professional.availability === 'Available now';
  const price = professional.day_rate ?? professional.session_rate ?? null;
  const languages = professional.languages?.join(', ') ?? null;
  const licences = professional.licences?.join(', ')
    ?? professional.qualifications?.join(', ')
    ?? null;
  const specialisms = professional.specialisms?.join(', ')
    ?? professional.memberships?.join(', ')
    ?? null;
  const ratingDisplay = professional.rating ? String(professional.rating) : '—';

  return (
    <View style={s.container}>
      <TouchableOpacity style={s.backBtn} onPress={() => router.navigate(from === 'search' ? '/search' : '/' as any)}>
        <Text style={s.backText}>← Back</Text>
      </TouchableOpacity>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
        {/* Hero */}
        <View style={s.hero}>
          <Image source={{ uri: photo }} style={s.photo} />
          <View style={s.verifiedBadge}>
            <Text style={s.verifiedText}>✓  VERIFIED PRO</Text>
          </View>
          <Text style={s.name}>{name}</Text>
          <Text style={s.role}>{professional.role}</Text>
          <Text style={s.location}>📍 {professional.location}</Text>
          <View style={s.availRow}>
            <View style={[s.dot, { backgroundColor: availableNow ? '#16A34A' : '#D97706' }]} />
            <Text style={[s.availText, { color: availableNow ? '#16A34A' : '#D97706' }]}>
              {professional.availability}
            </Text>
          </View>
        </View>

        {/* Stats bar */}
        <View style={s.statsCard}>
          <View style={s.stat}>
            <Text style={s.statVal}>{ratingDisplay}</Text>
            <Text style={s.statLabel}>RATING</Text>
          </View>
          {professional.experience_level ? (
            <>
              <View style={s.statDivider} />
              <View style={s.stat}>
                <Text style={s.statVal} numberOfLines={1} adjustsFontSizeToFit>
                  {professional.experience_level}
                </Text>
                <Text style={s.statLabel}>LEVEL</Text>
              </View>
            </>
          ) : null}
          <View style={s.statDivider} />
          <View style={s.stat}>
            <Text style={s.statVal}>{reviews.length}</Text>
            <Text style={s.statLabel}>REVIEWS</Text>
          </View>
        </View>

        {/* Rate + Rating */}
        {price && (
          <View style={s.rateRow}>
            <View style={s.rateChip}>
              <Text style={s.rateLabel}>RATE</Text>
              <Text style={s.rateVal}>{price}</Text>
            </View>
            <View style={s.ratingChip}>
              <Text style={s.ratingVal}>★ {ratingDisplay}</Text>
              <Text style={s.ratingLabel}>RATING</Text>
            </View>
          </View>
        )}

        {/* About */}
        {professional.bio ? (
          <View style={s.section}>
            <Text style={s.sectionTitle}>ABOUT</Text>
            <Text style={s.bio}>{professional.bio}</Text>
          </View>
        ) : null}

        {/* Details */}
        {(languages || licences || specialisms) ? (
          <View style={s.section}>
            <Text style={s.sectionTitle}>DETAILS</Text>
            <View style={s.detailCard}>
              {languages ? <InfoRow label="Languages" value={languages} last={!licences && !specialisms} /> : null}
              {licences ? <InfoRow label="Licences / Qualifications" value={licences} last={!specialisms} /> : null}
              {specialisms ? <InfoRow label="Specialisms" value={specialisms} last /> : null}
            </View>
          </View>
        ) : null}

        {/* Trust & Safety */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>TRUST & SAFETY</Text>
          <View style={s.trustCard}>
            {(['Identity Verified', 'Background Checked', 'References Verified'] as const).map((badge, i, arr) => (
              <View key={badge} style={[s.trustRow, i < arr.length - 1 && s.trustBorder]}>
                <View style={s.trustCheck}>
                  <Text style={s.trustCheckText}>✓</Text>
                </View>
                <Text style={s.trustLabel}>{badge}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Reviews */}
        <View style={s.section}>
          <View style={s.reviewsHeader}>
            <Text style={s.sectionTitle}>REVIEWS</Text>
            {avgRating !== null && reviews.length > 0 && (
              <View style={s.reviewsSummary}>
                <Stars rating={Math.round(Number(avgRating))} />
                <Text style={s.reviewsCount}>
                  {Number(avgRating).toFixed(1)} · {reviews.length} review{reviews.length !== 1 ? 's' : ''}
                </Text>
              </View>
            )}
          </View>

          {reviews.length === 0 ? (
            <View style={s.noReviews}>
              <Text style={s.noReviewsText}>No reviews yet.</Text>
            </View>
          ) : (
            reviews.map((r) => (
              <View key={r.id} style={s.reviewCard}>
                <View style={s.reviewTop}>
                  <Stars rating={r.rating} />
                  <Text style={s.reviewDate}>{r.date}</Text>
                </View>
                <Text style={s.reviewComment}>{'"'}{r.comment}{'"'}</Text>
                <View style={s.reviewAuthor}>
                  <View style={s.reviewAvatar}>
                    <Text style={s.reviewAvatarText}>{r.reviewer[0]}</Text>
                  </View>
                  <View>
                    <Text style={s.reviewerName}>{r.reviewer}</Text>
                    {r.reviewerRole ? <Text style={s.reviewerRole}>{r.reviewerRole}</Text> : null}
                  </View>
                </View>
              </View>
            ))
          )}
        </View>

        {/* CTA */}
        <View style={s.ctaWrap}>
          <TouchableOpacity style={s.btnPrimary} onPress={() => setBookingVisible(true)} activeOpacity={0.85}>
            <Text style={s.btnPrimaryText}>Request Booking</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.btnSecondary, msgLoading && { opacity: 0.6 }]}
            activeOpacity={0.8}
            onPress={handleMessage}
            disabled={msgLoading}>
            <Text style={s.btnSecondaryText}>{msgLoading ? 'Opening…' : 'Send Message'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Booking Modal */}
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
              onRangeChange={(start, end) => {
                setBStartDate(start);
                setBEndDate(end ?? '');
              }}
            />

            <Text style={bm.label}>LOCATION *</Text>
            <LocationAutocomplete
              value={bLocation}
              onSelect={setBLocation}
            />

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
              style={[bm.submitBtn, bSaving && bm.submitBtnDisabled]}
              onPress={handleBookingSubmit}
              disabled={bSaving}
              activeOpacity={0.85}>
              {bSaving
                ? <ActivityIndicator color="#FFFFFF" />
                : <Text style={bm.submitText}>Send Request</Text>}
            </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function InfoRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[ir.row, !last && ir.border]}>
      <Text style={ir.label}>{label}</Text>
      <Text style={ir.value}>{value}</Text>
    </View>
  );
}

const ir = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    alignItems: 'flex-start',
    gap: 12,
  },
  border: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  label: { color: '#999999', fontSize: 13 },
  value: { color: '#111111', fontSize: 13, fontWeight: '500', flex: 1, textAlign: 'right' },
});

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: 60 },
  backBtn: { paddingHorizontal: 20, paddingBottom: 10 },
  backText: { color: '#666666', fontSize: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: '#AAAAAA', fontSize: 16 },

  hero: { alignItems: 'center', paddingTop: 16, paddingBottom: 20, paddingHorizontal: 20 },
  photo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    marginBottom: 12,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginBottom: 10,
    gap: 4,
  },
  verifiedText: { color: '#0369A1', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  name: { fontSize: 26, fontWeight: '800', color: '#111111', marginBottom: 4, letterSpacing: -0.5 },
  role: { fontSize: 14, color: '#666666', marginBottom: 6 },
  location: { fontSize: 12, color: '#999999', marginBottom: 10 },
  availRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  availText: { fontSize: 12, fontWeight: '600' },

  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  stat: { flex: 1, alignItems: 'center' },
  statVal: { color: '#111111', fontWeight: '800', fontSize: 18, marginBottom: 3 },
  statLabel: { color: '#AAAAAA', fontSize: 8, letterSpacing: 1, fontWeight: '600' },
  statDivider: { width: 1, backgroundColor: '#EBEBEB' },

  rateRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    gap: 10,
    marginBottom: 20,
  },
  rateChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  rateLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 1, color: '#AAAAAA', marginBottom: 4 },
  rateVal: { fontSize: 15, fontWeight: '700', color: '#111111' },
  ratingChip: {
    flex: 1,
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'flex-start',
  },
  ratingVal: { fontSize: 18, fontWeight: '800', color: '#D97706', marginBottom: 2 },
  ratingLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 1, color: '#D97706' },

  section: { paddingHorizontal: 16, marginBottom: 24 },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#AAAAAA',
    marginBottom: 12,
  },
  bio: { color: '#444444', fontSize: 14, lineHeight: 22 },

  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },

  trustCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  trustBorder: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  trustCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustCheckText: { color: '#16A34A', fontSize: 11, fontWeight: '800' },
  trustLabel: { color: '#333333', fontSize: 13, fontWeight: '500' },

  reviewsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  reviewsSummary: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reviewsCount: { fontSize: 12, color: '#666666', fontWeight: '500' },
  noReviews: { paddingVertical: 20, alignItems: 'center' },
  noReviewsText: { color: '#AAAAAA', fontSize: 13 },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  reviewTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  reviewDate: { fontSize: 11, color: '#AAAAAA' },
  reviewComment: { fontSize: 14, color: '#333333', lineHeight: 21, fontStyle: 'italic', marginBottom: 12 },
  reviewAuthor: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reviewAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewAvatarText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  reviewerName: { fontSize: 13, fontWeight: '700', color: '#111111' },
  reviewerRole: { fontSize: 11, color: '#999999' },

  ctaWrap: { paddingHorizontal: 16, paddingBottom: 8, gap: 10 },
  btnPrimary: {
    backgroundColor: '#111111',
    borderRadius: 14,
    padding: 17,
    alignItems: 'center',
  },
  btnPrimaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  btnSecondary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 17,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  btnSecondaryText: { color: '#111111', fontSize: 15, fontWeight: '500' },
});

const bm = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingBottom: 40,
    paddingTop: 16,
    maxHeight: '90%',
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#DDDDDD', alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '800', color: '#111111', marginBottom: 4, textAlign: 'center' },
  subtitle: { fontSize: 13, color: '#999999', textAlign: 'center', marginBottom: 20 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, color: '#AAAAAA', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#EBEBEB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#111111',
    backgroundColor: '#F9F9F9',
    marginBottom: 14,
  },
  inputMulti: { height: 72, paddingTop: 10 },
  submitBtn: { backgroundColor: '#111111', borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  submitBtnDisabled: { backgroundColor: '#CCCCCC' },
  submitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
});
