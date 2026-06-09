import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { INCOMING, MY_BOOKINGS } from '../../../data/bookings';
import type { BookingStatus } from '../../../data/bookings';

const STATUS_COLOR: Record<BookingStatus, string> = {
  Pending: '#f59e0b',
  Confirmed: '#4ade80',
  Completed: 'rgba(255,255,255,0.35)',
  Declined: '#f87171',
  Cancelled: '#f87171',
};

const STATUS_BG: Record<BookingStatus, string> = {
  Pending: 'rgba(245,158,11,0.1)',
  Confirmed: 'rgba(74,222,128,0.1)',
  Completed: 'rgba(255,255,255,0.06)',
  Declined: 'rgba(248,113,113,0.1)',
  Cancelled: 'rgba(248,113,113,0.1)',
};

export default function BookingDetail() {
  const { id, type } = useLocalSearchParams<{ id: string; type: string }>();
  const router = useRouter();

  const isMine = type === 'mine';
  const booking = isMine
    ? MY_BOOKINGS.find((b) => b.id === Number(id))
    : INCOMING.find((r) => r.id === Number(id));

  const [status, setStatus] = useState<BookingStatus>(booking?.status ?? 'Pending');
  const [actioned, setActioned] = useState(false);

  if (!booking) {
    return (
      <View style={s.container}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Text style={s.backText}>← Back</Text>
        </TouchableOpacity>
        <View style={s.notFound}>
          <Text style={s.notFoundText}>Booking not found</Text>
        </View>
      </View>
    );
  }

  const name = isMine ? (booking as typeof MY_BOOKINGS[0]).professional : (booking as typeof INCOMING[0]).from;
  const subtitle = isMine ? (booking as typeof MY_BOOKINGS[0]).role : 'Booking request';

  function handleAccept() {
    setStatus('Confirmed');
    setActioned(true);
  }

  function handleDecline() {
    setStatus('Declined');
    setActioned(true);
  }

  return (
    <View style={s.container}>
      <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
        <Text style={s.backText}>← Back</Text>
      </TouchableOpacity>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
        {/* Hero */}
        <View style={s.hero}>
          <Image source={{ uri: booking.photo }} style={s.photo} />
          <Text style={s.name}>{name}</Text>
          <Text style={s.subtitle}>{subtitle}</Text>
          <View style={[s.statusBadge, { backgroundColor: STATUS_BG[status] }]}>
            <Text style={[s.statusText, { color: STATUS_COLOR[status] }]}>{status}</Text>
          </View>
        </View>

        {/* Details */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>BOOKING DETAILS</Text>
          <View style={s.detailCard}>
            <DetailRow icon="📅" label="Dates" value={booking.dates} />
            <DetailRow icon="📍" label="Location" value={booking.location} />
            <DetailRow icon="💼" label="Type of work" value={booking.type} last />
          </View>
        </View>

        {booking.note !== '' && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>NOTES</Text>
            <View style={s.noteCard}>
              <Text style={s.noteText}>{booking.note}</Text>
            </View>
          </View>
        )}

        {/* Actions */}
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

          <TouchableOpacity style={s.btnSecondary} activeOpacity={0.8}>
            <Text style={s.btnSecondaryText}>Send message</Text>
          </TouchableOpacity>

          {isMine && status !== 'Completed' && status !== 'Cancelled' && (
            <TouchableOpacity style={s.btnDanger} activeOpacity={0.8}>
              <Text style={s.btnDangerText}>Cancel booking</Text>
            </TouchableOpacity>
          )}

          {isMine && (
            <TouchableOpacity
              style={s.btnGhost}
              onPress={() =>
                router.push(
                  `/professional/${(booking as typeof MY_BOOKINGS[0]).professionalId}` as any
                )
              }
              activeOpacity={0.8}>
              <Text style={s.btnGhostText}>View profile</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
  last,
}: {
  icon: string;
  label: string;
  value: string;
  last?: boolean;
}) {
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
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    gap: 12,
  },
  border: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  icon: { fontSize: 15, marginTop: 1 },
  body: { flex: 1 },
  label: { color: 'rgba(255,255,255,0.35)', fontSize: 11, marginBottom: 2 },
  value: { color: '#FFFFFF', fontSize: 14, fontWeight: '500' },
});

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0e14', paddingTop: 60 },
  backBtn: { paddingHorizontal: 20, paddingBottom: 10 },
  backText: { color: 'rgba(255,255,255,0.5)', fontSize: 15 },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFoundText: { color: 'rgba(255,255,255,0.3)', fontSize: 16 },

  hero: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  photo: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  name: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginBottom: 4, textAlign: 'center' },
  subtitle: { color: 'rgba(255,255,255,0.45)', fontSize: 13, marginBottom: 14 },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  statusText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },

  section: { paddingHorizontal: 20, marginBottom: 24 },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.32)',
    marginBottom: 12,
  },
  detailCard: {
    backgroundColor: '#0e1018',
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  noteCard: {
    backgroundColor: '#0e1018',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  noteText: { color: 'rgba(255,255,255,0.6)', fontSize: 14, lineHeight: 21 },

  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  btnAccept: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnAcceptText: { color: '#0a0e14', fontWeight: '700', fontSize: 15 },
  btnDecline: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  btnDeclineText: { color: 'rgba(255,255,255,0.5)', fontSize: 15 },
  actionedMsg: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
  },
  actionedText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  btnSecondary: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    marginBottom: 10,
  },
  btnSecondaryText: { color: '#FFFFFF', fontSize: 15 },
  btnDanger: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.25)',
    marginBottom: 10,
  },
  btnDangerText: { color: '#f87171', fontSize: 15 },
  btnGhost: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnGhostText: { color: 'rgba(255,255,255,0.3)', fontSize: 13, textDecorationLine: 'underline' },
});
