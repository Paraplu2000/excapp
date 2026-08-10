import { useLocalSearchParams, useRouter } from 'expo-router';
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
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/auth';
import { sendPush } from '../../../lib/notifications';
import type { BookingStatus } from '../../../data/bookings';

const STATUS_COLOR: Record<BookingStatus, string> = {
  Pending: '#D97706',
  Confirmed: '#16A34A',
  Completed: '#999999',
  Declined: '#DC2626',
  Cancelled: '#DC2626',
};

const STATUS_BG: Record<BookingStatus, string> = {
  Pending: '#FFFBEB',
  Confirmed: '#F0FDF4',
  Completed: '#F5F5F5',
  Declined: '#FEF2F2',
  Cancelled: '#FEF2F2',
};

const STATUS_BORDER: Record<BookingStatus, string> = {
  Pending: '#FDE68A',
  Confirmed: '#BBF7D0',
  Completed: '#EBEBEB',
  Declined: '#FECACA',
  Cancelled: '#FECACA',
};

function formatDate(d: string | null): string {
  if (!d) return '—';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateRange(start: string | null, end: string | null): string {
  if (!start) return '—';
  if (!end || start === end) return formatDate(start);
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export default function BookingDetail() {
  const { id, type } = useLocalSearchParams<{ id: string; type: string }>();
  const router = useRouter();
  function goBack() {
    if (router.canGoBack()) router.back();
    else router.navigate('/bookings' as any);
  }
  const { user } = useAuth();

  const isMine = type === 'mine';

  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<BookingStatus>('Pending');
  const [actioned, setActioned] = useState(false);
  const [reviewVisible, setReviewVisible] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [msgLoading, setMsgLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    supabase
      .from('bookings')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data }) => {
        if (data) {
          setBooking(data);
          setStatus(data.status as BookingStatus);
        }
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    if (!id || !isMine || !user) return;
    supabase
      .from('reviews')
      .select('id')
      .eq('booking_id', id)
      .eq('reviewer_id', user.id)
      .then(({ data }) => {
        if (data && data.length > 0) setReviewed(true);
      });
  }, [id, isMine, user?.id]);

  async function handleAccept() {
    await supabase.from('bookings').update({ status: 'Confirmed' }).eq('id', id);
    setStatus('Confirmed');
    setActioned(true);
    if (booking?.client_id) {
      sendPush(booking.client_id, 'Booking confirmed!', `Your booking has been accepted`, { screen: 'booking', id: id as string, type: 'mine' });
    }
  }

  function handleDecline() {
    Alert.alert('Decline booking', 'Are you sure you want to decline this request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Decline',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('bookings').update({ status: 'Declined' }).eq('id', id);
          setStatus('Declined');
          setActioned(true);
          if (booking?.client_id) {
            sendPush(booking.client_id, 'Booking declined', `Your booking request was declined`, { screen: 'booking', id: id as string, type: 'mine' });
          }
        },
      },
    ]);
  }

  function handleCancel() {
    Alert.alert('Cancel booking', 'Are you sure you want to cancel this booking?', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel booking',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('bookings').update({ status: 'Cancelled' }).eq('id', id);
          setStatus('Cancelled');
        },
      },
    ]);
  }

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`booking-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `id=eq.${id}` },
        (payload) => {
          const b = payload.new as any;
          setBooking(b);
          setStatus(b.status as BookingStatus);
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id]);

  async function handleMessage() {
    if (!user || !booking) return;
    setMsgLoading(true);
    try {
      let profUserId: string | null = null;
      let clientUserId: string = '';

      if (isMine) {
        const { data: prof } = await supabase
          .from('professionals').select('user_id').eq('id', booking.professional_id).single();
        profUserId = prof?.user_id ?? null;
        clientUserId = user.id;
      } else {
        profUserId = user.id;
        clientUserId = booking.client_id;
      }

      if (!profUserId) {
        Alert.alert('Cannot message', 'This professional has not yet set up messaging.');
        return;
      }

      const { data: existingList } = await supabase
        .from('conversations').select('id')
        .eq('client_id', clientUserId)
        .eq('professional_user_id', profUserId)
        .order('created_at', { ascending: true })
        .limit(1);

      const existing = existingList?.[0] ?? null;
      if (existing?.id) {
        router.navigate({ pathname: '/channel/[id]', params: { id: existing.id } } as any);
        return;
      }

      const { data: created, error } = await supabase
        .from('conversations').insert({
          client_id: clientUserId,
          professional_user_id: profUserId,
          professional_id: booking.professional_id,
          professional_name: booking.professional_name ?? 'Professional',
          client_name: booking.client_name ?? 'Client',
        }).select('id').single();

      if (error) throw error;
      if (!created?.id) throw new Error('Could not create conversation.');
      router.navigate({ pathname: '/channel/[id]', params: { id: created.id } } as any);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not open chat. Please try again.');
    } finally {
      setMsgLoading(false);
    }
  }

  async function submitReview() {
    if (reviewRating === 0 || !user || !booking) return;
    setSubmittingReview(true);
    await supabase.from('reviews').insert({
      booking_id: id,
      professional_id: booking.professional_id,
      reviewer_id: user.id,
      reviewer_name: user.email?.split('@')[0] ?? 'Client',
      rating: reviewRating,
      comment: reviewComment,
    });
    setSubmittingReview(false);
    setReviewed(true);
    setReviewVisible(false);
    setReviewComment('');
    setReviewRating(0);
  }

  if (loading) {
    return (
      <View style={s.container}>
        <TouchableOpacity style={s.backBtn} onPress={goBack}>
          <Text style={s.backText}>← Back</Text>
        </TouchableOpacity>
        <View style={s.center}>
          <ActivityIndicator color="#111111" />
        </View>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={s.container}>
        <TouchableOpacity style={s.backBtn} onPress={goBack}>
          <Text style={s.backText}>← Back</Text>
        </TouchableOpacity>
        <View style={s.center}>
          <Text style={s.notFoundText}>Booking not found</Text>
        </View>
      </View>
    );
  }

  const name = isMine ? booking.professional_name : booking.client_name;
  const subtitle = isMine ? booking.professional_role : 'Booking request';
  const photo =
    booking.professional_photo ??
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name ?? 'U')}&background=111111&color=fff&size=128`;

  return (
    <View style={s.container}>
      <TouchableOpacity style={s.backBtn} onPress={goBack}>
        <Text style={s.backText}>← Back</Text>
      </TouchableOpacity>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
        <View style={s.hero}>
          <Image source={{ uri: photo }} style={s.photo} />
          <Text style={s.name}>{name}</Text>
          <Text style={s.subtitle}>{subtitle}</Text>
          <View style={[s.statusBadge, { backgroundColor: STATUS_BG[status], borderColor: STATUS_BORDER[status] }]}>
            <Text style={[s.statusText, { color: STATUS_COLOR[status] }]}>{status}</Text>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionLabel}>BOOKING DETAILS</Text>
          <View style={s.detailCard}>
            <DetailRow icon="📅" label="Dates" value={formatDateRange(booking.start_date, booking.end_date)} />
            <DetailRow icon="📍" label="Location" value={booking.location ?? '—'} />
            <DetailRow icon="💼" label="Type of work" value={booking.type ?? '—'} last />
          </View>
        </View>

        {booking.note ? (
          <View style={s.section}>
            <Text style={s.sectionLabel}>NOTES</Text>
            <View style={s.noteCard}>
              <Text style={s.noteText}>{booking.note}</Text>
            </View>
          </View>
        ) : null}

        <View style={s.section}>
          <Text style={s.sectionLabel}>ACTIONS</Text>

          {!isMine && status === 'Pending' && !actioned && (
            <View style={s.actionRow}>
              <TouchableOpacity style={s.btnAccept} onPress={handleAccept} activeOpacity={0.85}>
                <Text style={s.btnAcceptText}>Accept booking</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.btnDecline} onPress={handleDecline} activeOpacity={0.85}>
                <Text style={s.btnDeclineText}>Decline</Text>
              </TouchableOpacity>
            </View>
          )}

          {actioned && (
            <View style={s.actionedMsg}>
              <Text style={s.actionedText}>
                {status === 'Confirmed'
                  ? 'Booking accepted. The client has been notified.'
                  : 'Booking declined. The client has been notified.'}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[s.btnSecondary, msgLoading && { opacity: 0.6 }]}
            activeOpacity={0.8}
            onPress={handleMessage}
            disabled={msgLoading}>
            <Text style={s.btnSecondaryText}>{msgLoading ? 'Opening…' : 'Send message'}</Text>
          </TouchableOpacity>

          {isMine && status !== 'Completed' && status !== 'Cancelled' && (
            <TouchableOpacity style={s.btnDanger} onPress={handleCancel} activeOpacity={0.8}>
              <Text style={s.btnDangerText}>Cancel booking</Text>
            </TouchableOpacity>
          )}

          {isMine && booking.professional_id && (
            <TouchableOpacity
              style={s.btnGhost}
              onPress={() =>
                router.push({
                  pathname: '/professional/[id]',
                  params: { id: booking.professional_id, from: 'bookings' },
                } as any)
              }
              activeOpacity={0.8}>
              <Text style={s.btnGhostText}>View profile</Text>
            </TouchableOpacity>
          )}

          {isMine && (status === 'Confirmed' || status === 'Completed') && (
            reviewed ? (
              <View style={s.reviewedBadge}>
                <Text style={s.reviewedText}>★ Review submitted — thank you</Text>
              </View>
            ) : (
              <TouchableOpacity style={s.btnReview} onPress={() => setReviewVisible(true)} activeOpacity={0.85}>
                <Text style={s.btnReviewText}>Leave a Review</Text>
              </TouchableOpacity>
            )
          )}
        </View>
      </ScrollView>

      {/* Review Modal */}
      <Modal visible={reviewVisible} animationType="slide" transparent onRequestClose={() => setReviewVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={m.overlay}>
          <TouchableOpacity style={m.backdrop} activeOpacity={1} onPress={() => setReviewVisible(false)} />
          <View style={m.sheet}>
            <View style={m.handle} />
            <Text style={m.title}>Leave a Review</Text>
            <Text style={m.subtitle}>{booking.professional_name}</Text>

            <View style={m.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setReviewRating(star)} hitSlop={8}>
                  <Text style={[m.star, { color: star <= reviewRating ? '#D97706' : '#DDDDDD' }]}>★</Text>
                </TouchableOpacity>
              ))}
            </View>
            {reviewRating > 0 && (
              <Text style={m.ratingLabel}>
                {['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][reviewRating]}
              </Text>
            )}

            <TextInput
              style={m.input}
              placeholder="Share your experience (optional)"
              placeholderTextColor="#BBBBBB"
              multiline
              numberOfLines={4}
              value={reviewComment}
              onChangeText={setReviewComment}
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[m.submitBtn, (reviewRating === 0 || submittingReview) && m.submitBtnDisabled]}
              onPress={submitReview}
              disabled={submittingReview}
              activeOpacity={0.85}>
              {submittingReview
                ? <ActivityIndicator color="#FFFFFF" />
                : <Text style={m.submitText}>Submit Review</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function DetailRow({ icon, label, value, last }: { icon: string; label: string; value: string; last?: boolean }) {
  return (
    <View style={[dr.row, !last && dr.border]}>
      <Text style={dr.icon}>{icon}</Text>
      <View style={dr.body}>
        <Text style={dr.label}>{label}</Text>
        <Text style={dr.value}>{value}</Text>
      </View>
    </View>
  );
}

const dr = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 12, gap: 12 },
  border: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  icon: { fontSize: 15, marginTop: 1 },
  body: { flex: 1 },
  label: { color: '#999999', fontSize: 11, marginBottom: 2 },
  value: { color: '#111111', fontSize: 14, fontWeight: '500' },
});

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: 60 },
  backBtn: { paddingHorizontal: 20, paddingBottom: 10 },
  backText: { color: '#666666', fontSize: 15 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFoundText: { color: '#AAAAAA', fontSize: 16 },

  hero: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 20 },
  photo: { width: 80, height: 80, borderRadius: 40, marginBottom: 14, borderWidth: 3, borderColor: '#FFFFFF' },
  name: { color: '#111111', fontSize: 22, fontWeight: '800', marginBottom: 4, textAlign: 'center' },
  subtitle: { color: '#666666', fontSize: 13, marginBottom: 14 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1 },
  statusText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },

  section: { paddingHorizontal: 20, marginBottom: 24 },
  sectionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: '#AAAAAA', marginBottom: 12 },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  noteCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#EBEBEB' },
  noteText: { color: '#555555', fontSize: 14, lineHeight: 21 },

  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  btnAccept: { flex: 1, backgroundColor: '#111111', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnAcceptText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  btnDecline: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  btnDeclineText: { color: '#999999', fontSize: 15 },
  actionedMsg: {
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  actionedText: { color: '#666666', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  btnSecondary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBEBEB',
    marginBottom: 10,
  },
  btnSecondaryText: { color: '#111111', fontSize: 15, fontWeight: '500' },
  btnDanger: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: 10,
  },
  btnDangerText: { color: '#DC2626', fontSize: 15 },
  btnGhost: { paddingVertical: 12, alignItems: 'center' },
  btnGhostText: { color: '#AAAAAA', fontSize: 13, textDecorationLine: 'underline' },
  btnReview: {
    backgroundColor: '#111111',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  btnReviewText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  reviewedBadge: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  reviewedText: { color: '#16A34A', fontSize: 14, fontWeight: '600' },
});

const m = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingBottom: 40,
    paddingTop: 16,
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#DDDDDD', alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '800', color: '#111111', marginBottom: 4, textAlign: 'center' },
  subtitle: { fontSize: 13, color: '#999999', textAlign: 'center', marginBottom: 24 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginBottom: 8 },
  star: { fontSize: 40 },
  ratingLabel: { textAlign: 'center', fontSize: 13, color: '#666666', marginBottom: 20 },
  input: {
    borderWidth: 1,
    borderColor: '#EBEBEB',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: '#111111',
    height: 100,
    marginBottom: 20,
  },
  submitBtn: { backgroundColor: '#111111', borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  submitBtnDisabled: { backgroundColor: '#CCCCCC' },
  submitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
});
