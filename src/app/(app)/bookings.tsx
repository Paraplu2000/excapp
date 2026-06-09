import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { INCOMING, MY_BOOKINGS } from '../../data/bookings';
import type { BookingStatus } from '../../data/bookings';

const STATUS_COLORS: Record<BookingStatus, string> = {
  Pending: '#f59e0b',
  Confirmed: '#4ade80',
  Completed: 'rgba(255,255,255,0.3)',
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

function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <View style={[badge.wrap, { backgroundColor: STATUS_BG[status] }]}>
      <Text style={[badge.text, { color: STATUS_COLORS[status] }]}>{status}</Text>
    </View>
  );
}

const badge = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  text: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
});

export default function BookingsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<'mine' | 'incoming'>('mine');
  const [incomingStatuses, setIncomingStatuses] = useState<Record<number, BookingStatus>>(
    Object.fromEntries(INCOMING.map((r) => [r.id, r.status]))
  );

  const pendingCount = INCOMING.filter((r) => incomingStatuses[r.id] === 'Pending').length;

  function handleAccept(id: number) {
    setIncomingStatuses((prev) => ({ ...prev, [id]: 'Confirmed' }));
  }

  function handleDecline(id: number) {
    setIncomingStatuses((prev) => ({ ...prev, [id]: 'Declined' }));
  }

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerLabel}>BOOKINGS</Text>
        <View style={s.toggle}>
          <TouchableOpacity
            style={[s.toggleBtn, tab === 'mine' && s.toggleBtnActive]}
            onPress={() => setTab('mine')}>
            <Text style={[s.toggleText, tab === 'mine' && s.toggleTextActive]}>My bookings</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.toggleBtn, tab === 'incoming' && s.toggleBtnActive]}
            onPress={() => setTab('incoming')}>
            <Text style={[s.toggleText, tab === 'incoming' && s.toggleTextActive]}>
              {`Requests${pendingCount > 0 ? ` · ${pendingCount}` : ''}`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {tab === 'mine' && (
        <ScrollView style={s.list} showsVerticalScrollIndicator={false}>
          {MY_BOOKINGS.length === 0 ? (
            <EmptyState
              title="No bookings yet"
              sub="Browse professionals on the home tab to make your first booking."
            />
          ) : (
            MY_BOOKINGS.map((b) => (
              <TouchableOpacity
                key={b.id}
                style={s.card}
                onPress={() =>
                  router.push({
                    pathname: '/booking/[id]',
                    params: { id: String(b.id), type: 'mine' },
                  } as any)
                }
                activeOpacity={0.8}>
                <Image source={{ uri: b.photo }} style={s.photo} />
                <View style={s.cardBody}>
                  <View style={s.cardTop}>
                    <Text style={s.name}>{b.professional}</Text>
                    <StatusBadge status={b.status} />
                  </View>
                  <Text style={s.role}>{b.role}</Text>
                  <Text style={s.meta}>📅 {b.dates}</Text>
                  <Text style={s.meta}>📍 {b.location}</Text>
                  <Text style={s.type}>{b.type}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}

      {tab === 'incoming' && (
        <ScrollView style={s.list} showsVerticalScrollIndicator={false}>
          {INCOMING.length === 0 ? (
            <EmptyState
              title="No requests yet"
              sub="When someone books you, their request will appear here."
            />
          ) : (
            INCOMING.map((r) => {
              const status = incomingStatuses[r.id];
              return (
                <TouchableOpacity
                  key={r.id}
                  style={s.card}
                  onPress={() =>
                    router.push({
                      pathname: '/booking/[id]',
                      params: { id: String(r.id), type: 'incoming' },
                    } as any)
                  }
                  activeOpacity={0.8}>
                  <Image source={{ uri: r.photo }} style={s.photo} />
                  <View style={s.cardBody}>
                    <View style={s.cardTop}>
                      <Text style={s.name}>{r.from}</Text>
                      <StatusBadge status={status} />
                    </View>
                    <Text style={s.meta}>📅 {r.dates}</Text>
                    <Text style={s.meta}>📍 {r.location}</Text>
                    <Text style={s.type}>{r.type}</Text>
                    {r.note !== '' && (
                      <Text style={s.note} numberOfLines={2}>{r.note}</Text>
                    )}

                    {status === 'Pending' && (
                      <View style={s.actions}>
                        <TouchableOpacity
                          style={s.btnAccept}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleAccept(r.id);
                          }}
                          activeOpacity={0.8}>
                          <Text style={s.btnAcceptText}>Accept</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.btnDecline}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleDecline(r.id);
                          }}
                          activeOpacity={0.8}>
                          <Text style={s.btnDeclineText}>Decline</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </View>
  );
}

function EmptyState({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={empty.wrap}>
      <Text style={empty.title}>{title}</Text>
      <Text style={empty.sub}>{sub}</Text>
    </View>
  );
}

const empty = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 36 },
  title: { color: 'rgba(255,255,255,0.5)', fontSize: 17, fontWeight: '700', marginBottom: 8 },
  sub: { color: 'rgba(255,255,255,0.28)', fontSize: 13, textAlign: 'center', lineHeight: 20 },
});

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0e14', paddingTop: 60 },
  header: {
    paddingHorizontal: 20,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 3, color: 'rgba(255,255,255,0.32)' },
  toggle: {
    flexDirection: 'row',
    backgroundColor: '#0e1018',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    overflow: 'hidden',
  },
  toggleBtn: { paddingHorizontal: 14, paddingVertical: 7 },
  toggleBtnActive: { backgroundColor: '#FFFFFF' },
  toggleText: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.4)' },
  toggleTextActive: { color: '#0a0e14' },

  list: { flex: 1, paddingHorizontal: 16 },
  card: {
    backgroundColor: '#0e1018',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  photo: { width: 52, height: 52, borderRadius: 26, marginRight: 12, marginTop: 2 },
  cardBody: { flex: 1 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  name: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', flex: 1, marginRight: 8 },
  role: { color: 'rgba(255,255,255,0.45)', fontSize: 12, marginBottom: 6 },
  meta: { color: 'rgba(255,255,255,0.38)', fontSize: 12, marginBottom: 2 },
  type: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '500', marginTop: 6 },
  note: { color: 'rgba(255,255,255,0.35)', fontSize: 12, lineHeight: 17, marginTop: 6, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btnAccept: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnAcceptText: { color: '#0a0e14', fontWeight: '700', fontSize: 13 },
  btnDecline: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  btnDeclineText: { color: 'rgba(255,255,255,0.5)', fontSize: 13 },
});
