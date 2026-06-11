import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import { sendPush } from '../../lib/notifications';
import MiniCalendar from '../../components/MiniCalendar';
import type { MarkedDates } from '../../components/MiniCalendar';
import type { BookingStatus, IncomingRequest, MyBooking } from '../../data/bookings';

// ─── Status colours ───────────────────────────────────────────────────────────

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

const DOT_MINE = '#111111';
const DOT_CONFIRMED = '#16A34A';
const DOT_PENDING = '#D97706';
const DOT_DONE = '#CCCCCC';

// ─── Date helpers ─────────────────────────────────────────────────────────────

function getDatesInRange(start: string, end: string): string[] {
  const result: string[] = [];
  const s = new Date(start + 'T00:00:00');
  const e = new Date(end + 'T00:00:00');
  const cur = new Date(s);
  while (cur <= e) {
    result.push(cur.toISOString().split('T')[0]);
    cur.setDate(cur.getDate() + 1);
  }
  return result;
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function formatDayLabel(dateString: string): string {
  const today = todayISO();
  const date = new Date(dateString + 'T00:00:00');
  const day = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  if (dateString === today) return `Today — ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
  return day;
}

function formatDateRange(start: string | null, end: string | null): string {
  if (!start) return '—';
  const s = new Date(start + 'T00:00:00');
  const e = end ? new Date(end + 'T00:00:00') : s;
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  if (!end || start === end) return s.toLocaleDateString('en-GB', opts);
  return `${s.toLocaleDateString('en-GB', opts)} – ${e.toLocaleDateString('en-GB', opts)}`;
}

function fallbackAvatar(name: string) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=111111&color=fff&size=128`;
}

// ─── Calendar helpers ─────────────────────────────────────────────────────────

type DayItem =
  | { kind: 'mine'; booking: MyBooking }
  | { kind: 'incoming'; booking: IncomingRequest; status: BookingStatus };

function buildCalendarData(
  myBookings: MyBooking[],
  incoming: IncomingRequest[],
  incomingStatuses: Record<string, BookingStatus>,
  selectedDate: string,
) {
  const dotsMap: Record<string, { key: string; color: string }[]> = {};

  function addDot(date: string, key: string, color: string) {
    if (!dotsMap[date]) dotsMap[date] = [];
    if (dotsMap[date].length < 3) dotsMap[date].push({ key, color });
  }

  for (const b of myBookings) {
    if (!b.startDate || !b.endDate) continue;
    const color = b.status === 'Completed' ? DOT_DONE : DOT_MINE;
    for (const d of getDatesInRange(b.startDate, b.endDate)) addDot(d, `mine-${b.id}`, color);
  }

  for (const r of incoming) {
    if (!r.startDate || !r.endDate) continue;
    const st = incomingStatuses[r.id];
    const color = st === 'Confirmed' ? DOT_CONFIRMED : st === 'Pending' ? DOT_PENDING : DOT_DONE;
    for (const d of getDatesInRange(r.startDate, r.endDate)) addDot(d, `incoming-${r.id}`, color);
  }

  const marked: MarkedDates = {};
  for (const [date, dots] of Object.entries(dotsMap)) marked[date] = { dots };

  if (marked[selectedDate]) {
    marked[selectedDate] = { ...marked[selectedDate], selected: true, selectedColor: '#111111' };
  } else {
    marked[selectedDate] = { selected: true, selectedColor: '#111111', dots: [] };
  }

  return marked;
}

function getItemsForDate(
  date: string,
  myBookings: MyBooking[],
  incoming: IncomingRequest[],
  incomingStatuses: Record<string, BookingStatus>,
): DayItem[] {
  const items: DayItem[] = [];
  for (const b of myBookings) {
    if (b.startDate && b.endDate && getDatesInRange(b.startDate, b.endDate).includes(date)) {
      items.push({ kind: 'mine', booking: b });
    }
  }
  for (const r of incoming) {
    if (r.startDate && r.endDate && getDatesInRange(r.startDate, r.endDate).includes(date)) {
      items.push({ kind: 'incoming', booking: r, status: incomingStatuses[r.id] });
    }
  }
  return items;
}

// ─── Small components ─────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <View style={[badge.wrap, { backgroundColor: STATUS_BG[status], borderColor: STATUS_BORDER[status] }]}>
      <Text style={[badge.text, { color: STATUS_COLOR[status] }]}>{status}</Text>
    </View>
  );
}

const badge = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1 },
  text: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
});

function EmptyState({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={empty.wrap}>
      <Text style={empty.title}>{title}</Text>
      <Text style={empty.sub}>{sub}</Text>
    </View>
  );
}

const empty = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 36 },
  title: { color: '#999999', fontSize: 17, fontWeight: '700', marginBottom: 8 },
  sub: { color: '#BBBBBB', fontSize: 13, textAlign: 'center', lineHeight: 20 },
});

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function BookingsScreen() {
  const router = useRouter();
  const { user, professionalId } = useAuth();
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [listTab, setListTab] = useState<'mine' | 'incoming'>('mine');
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [myBookings, setMyBookings] = useState<MyBooking[]>([]);
  const [incoming, setIncoming] = useState<IncomingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [incomingStatuses, setIncomingStatuses] = useState<Record<string, BookingStatus>>({});

  useFocusEffect(
    useCallback(() => {
      if (!user) { setLoading(false); return; }

      async function fetchBookings() {
      setLoading(true);

      const [myRes, incRes] = await Promise.all([
        supabase
          .from('bookings')
          .select('*')
          .eq('client_id', user!.id)
          .order('start_date', { ascending: false }),
        professionalId
          ? supabase
              .from('bookings')
              .select('*')
              .eq('professional_id', professionalId)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [] as any[], error: null }),
      ]);

      if (myRes.data) {
        setMyBookings(
          myRes.data.map((r) => ({
            id: r.id,
            professionalId: r.professional_id ?? '',
            professional: r.professional_name ?? 'Unknown',
            role: r.professional_role ?? '',
            photo: r.professional_photo ?? fallbackAvatar(r.professional_name ?? 'P'),
            dates: formatDateRange(r.start_date, r.end_date),
            startDate: r.start_date ?? '',
            endDate: r.end_date ?? '',
            location: r.location ?? '',
            type: r.type ?? '',
            note: r.note ?? '',
            status: r.status as BookingStatus,
          })),
        );
      }

      if (incRes.data) {
        const mapped: IncomingRequest[] = incRes.data.map((r) => ({
          id: r.id,
          clientId: r.client_id ?? '',
          from: r.client_name ?? 'Unknown',
          photo: fallbackAvatar(r.client_name ?? 'C'),
          dates: formatDateRange(r.start_date, r.end_date),
          startDate: r.start_date ?? '',
          endDate: r.end_date ?? '',
          location: r.location ?? '',
          type: r.type ?? '',
          note: r.note ?? '',
          status: r.status as BookingStatus,
        }));
        setIncoming(mapped);
        setIncomingStatuses(Object.fromEntries(mapped.map((r) => [r.id, r.status])));
      }

      setLoading(false);
    }

      fetchBookings();
    }, [user?.id, professionalId])
  );

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`bookings-mine-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `client_id=eq.${user.id}` },
        (payload) => {
          const b = payload.new as any;
          setMyBookings((prev) =>
            prev.map((mb) => mb.id === b.id ? { ...mb, status: b.status as BookingStatus } : mb),
          );
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  useEffect(() => {
    if (!professionalId) return;
    const channel = supabase
      .channel(`bookings-inc-${professionalId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `professional_id=eq.${professionalId}` },
        (payload) => {
          const b = payload.new as any;
          setIncomingStatuses((prev) => ({ ...prev, [b.id]: b.status as BookingStatus }));
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [professionalId]);

  const pendingCount = incoming.filter((r) => incomingStatuses[r.id] === 'Pending').length;

  async function handleAccept(id: string) {
    await supabase.from('bookings').update({ status: 'Confirmed' }).eq('id', id);
    setIncomingStatuses((prev) => ({ ...prev, [id]: 'Confirmed' }));
    const req = incoming.find((r) => r.id === id);
    if (req?.clientId) {
      sendPush(req.clientId, 'Booking confirmed!', 'Your booking has been accepted', { screen: 'booking', id, type: 'mine' });
    }
  }

  function handleDecline(id: string) {
    Alert.alert('Decline booking', 'Are you sure you want to decline this request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Decline',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('bookings').update({ status: 'Declined' }).eq('id', id);
          setIncomingStatuses((prev) => ({ ...prev, [id]: 'Declined' }));
          const req = incoming.find((r) => r.id === id);
          if (req?.clientId) {
            sendPush(req.clientId, 'Booking declined', 'Your booking request was declined', { screen: 'booking', id, type: 'mine' });
          }
        },
      },
    ]);
  }

  const markedDates = useMemo(
    () => buildCalendarData(myBookings, incoming, incomingStatuses, selectedDate),
    [myBookings, incoming, incomingStatuses, selectedDate],
  );

  const selectedDayItems = useMemo(
    () => getItemsForDate(selectedDate, myBookings, incoming, incomingStatuses),
    [selectedDate, myBookings, incoming, incomingStatuses],
  );

  return (
    <View style={s.container}>
      {/* ── Header ── */}
      <View style={s.header}>
        <Text style={s.headerLabel}>BOOKINGS</Text>
        <View style={s.viewToggle}>
          <TouchableOpacity
            style={[s.viewBtn, viewMode === 'list' && s.viewBtnActive]}
            onPress={() => setViewMode('list')}>
            <Text style={[s.viewBtnText, viewMode === 'list' && s.viewBtnTextActive]}>List</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.viewBtn, viewMode === 'calendar' && s.viewBtnActive]}
            onPress={() => setViewMode('calendar')}>
            <Text style={[s.viewBtnText, viewMode === 'calendar' && s.viewBtnTextActive]}>Calendar</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── LIST VIEW ── */}
      {viewMode === 'list' && (
        <>
          <View style={s.tabRow}>
            <TouchableOpacity
              style={[s.tab, listTab === 'mine' && s.tabActive]}
              onPress={() => setListTab('mine')}>
              <Text style={[s.tabText, listTab === 'mine' && s.tabTextActive]}>My bookings</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.tab, listTab === 'incoming' && s.tabActive]}
              onPress={() => setListTab('incoming')}>
              <Text style={[s.tabText, listTab === 'incoming' && s.tabTextActive]}>
                {`Requests${pendingCount > 0 ? ` · ${pendingCount}` : ''}`}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={s.list} showsVerticalScrollIndicator={false}>
            {loading ? (
              <View style={{ alignItems: 'center', paddingTop: 60 }}>
                <ActivityIndicator color="#111111" />
              </View>
            ) : listTab === 'mine' ? (
              myBookings.length === 0 ? (
                <EmptyState title="No bookings yet" sub="Browse professionals on the home tab to make your first booking." />
              ) : (
                myBookings.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={s.card}
                    onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id, type: 'mine' } } as any)}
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
              )
            ) : (
              incoming.length === 0 ? (
                <EmptyState title="No requests yet" sub="When someone books you, their request will appear here." />
              ) : (
                incoming.map((r) => {
                  const status = incomingStatuses[r.id];
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={s.card}
                      onPress={() => router.push({ pathname: '/booking/[id]', params: { id: r.id, type: 'incoming' } } as any)}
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
                        {r.note !== '' && <Text style={s.note} numberOfLines={2}>{r.note}</Text>}
                        {status === 'Pending' && (
                          <View style={s.actions}>
                            <TouchableOpacity
                              style={s.btnAccept}
                              onPress={(e) => { e.stopPropagation(); handleAccept(r.id); }}
                              activeOpacity={0.8}>
                              <Text style={s.btnAcceptText}>Accept</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={s.btnDecline}
                              onPress={(e) => { e.stopPropagation(); handleDecline(r.id); }}
                              activeOpacity={0.8}>
                              <Text style={s.btnDeclineText}>Decline</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
        </>
      )}

      {/* ── CALENDAR VIEW ── */}
      {viewMode === 'calendar' && (
        <ScrollView showsVerticalScrollIndicator={false}>
          <MiniCalendar
            current={selectedDate}
            selectedDate={selectedDate}
            onDayPress={setSelectedDate}
            markedDates={markedDates}
          />

          <View style={s.legend}>
            <LegendDot color={DOT_MINE} label="My bookings" />
            <LegendDot color={DOT_CONFIRMED} label="Confirmed" />
            <LegendDot color={DOT_PENDING} label="Pending" />
            <LegendDot color={DOT_DONE} label="Completed" />
          </View>

          <View style={s.daySection}>
            <Text style={s.dayLabel}>{formatDayLabel(selectedDate)}</Text>

            {selectedDayItems.length === 0 ? (
              <View style={s.dayEmpty}>
                <Text style={s.dayEmptyText}>No bookings on this day</Text>
              </View>
            ) : (
              selectedDayItems.map((item) => {
                if (item.kind === 'mine') {
                  const b = item.booking;
                  return (
                    <TouchableOpacity
                      key={`mine-${b.id}`}
                      style={[s.dayCard, { borderLeftColor: b.status === 'Completed' ? DOT_DONE : DOT_MINE }]}
                      onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id, type: 'mine' } } as any)}
                      activeOpacity={0.8}>
                      <Image source={{ uri: b.photo }} style={s.dayPhoto} />
                      <View style={s.dayCardBody}>
                        <View style={s.dayCardTop}>
                          <Text style={s.dayCardName}>{b.professional}</Text>
                          <StatusBadge status={b.status} />
                        </View>
                        <Text style={s.dayCardRole}>{b.role}</Text>
                        <Text style={s.dayCardMeta}>📍 {b.location}  ·  {b.type}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                } else {
                  const r = item.booking;
                  const color = item.status === 'Confirmed' ? DOT_CONFIRMED : item.status === 'Pending' ? DOT_PENDING : DOT_DONE;
                  return (
                    <TouchableOpacity
                      key={`incoming-${r.id}`}
                      style={[s.dayCard, { borderLeftColor: color }]}
                      onPress={() => router.push({ pathname: '/booking/[id]', params: { id: r.id, type: 'incoming' } } as any)}
                      activeOpacity={0.8}>
                      <Image source={{ uri: r.photo }} style={s.dayPhoto} />
                      <View style={s.dayCardBody}>
                        <View style={s.dayCardTop}>
                          <Text style={s.dayCardName}>{r.from}</Text>
                          <StatusBadge status={item.status} />
                        </View>
                        <Text style={s.dayCardRole}>Booking request</Text>
                        <Text style={s.dayCardMeta}>📍 {r.location}  ·  {r.type}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                }
              })
            )}
          </View>

          <View style={{ height: 48 }} />
        </ScrollView>
      )}
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={ld.wrap}>
      <View style={[ld.dot, { backgroundColor: color }]} />
      <Text style={ld.text}>{label}</Text>
    </View>
  );
}

const ld = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 11, color: '#999999' },
});

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: 60 },

  header: {
    paddingHorizontal: 20,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 3, color: '#AAAAAA' },

  viewToggle: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    overflow: 'hidden',
  },
  viewBtn: { paddingHorizontal: 14, paddingVertical: 7 },
  viewBtnActive: { backgroundColor: '#111111' },
  viewBtnText: { fontSize: 12, fontWeight: '600', color: '#AAAAAA' },
  viewBtnTextActive: { color: '#FFFFFF' },

  tabRow: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 14, gap: 8 },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  tabActive: { backgroundColor: '#111111', borderColor: '#111111' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#999999' },
  tabTextActive: { color: '#FFFFFF' },

  list: { flex: 1, paddingHorizontal: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  photo: { width: 52, height: 52, borderRadius: 26, marginRight: 12, marginTop: 2 },
  cardBody: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  name: { color: '#111111', fontSize: 15, fontWeight: '700', flex: 1, marginRight: 8 },
  role: { color: '#666666', fontSize: 12, marginBottom: 6 },
  meta: { color: '#999999', fontSize: 12, marginBottom: 2 },
  type: { color: '#555555', fontSize: 12, fontWeight: '500', marginTop: 6 },
  note: { color: '#888888', fontSize: 12, lineHeight: 17, marginTop: 6, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btnAccept: { flex: 1, backgroundColor: '#111111', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  btnAcceptText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  btnDecline: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#EBEBEB' },
  btnDeclineText: { color: '#999999', fontSize: 13 },

  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 10,
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    marginBottom: 20,
  },

  daySection: { paddingHorizontal: 16 },
  dayLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#AAAAAA',
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  dayEmpty: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  dayEmptyText: { color: '#BBBBBB', fontSize: 14 },

  dayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#EBEBEB',
    borderLeftWidth: 4,
  },
  dayPhoto: { width: 46, height: 46, borderRadius: 23, marginRight: 12 },
  dayCardBody: { flex: 1 },
  dayCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  dayCardName: { color: '#111111', fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 },
  dayCardRole: { color: '#666666', fontSize: 12, marginBottom: 4 },
  dayCardMeta: { color: '#999999', fontSize: 11 },
});
