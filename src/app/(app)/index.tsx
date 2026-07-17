import * as SecureStore from 'expo-secure-store';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import ProfessionalMap from '../../components/professional-map';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';

const MAP_H = Math.round(Dimensions.get('window').height * 0.40);

type Professional = {
  id: string;
  name: string;
  role: string;
  category: string;
  location: string;
  availability: string;
  availableNow: boolean;
  rating: string;
  photo: string;
  coordinate: { latitude: number; longitude: number } | null;
  routePoints?: { latitude: number; longitude: number }[];
  rate: number | null;
  languages: string[];
  tags: string[];
};

type Notif = {
  id: string;
  icon: string;
  title: string;
  sub: string;
  time: string;
  type: 'booking' | 'message';
  bookingId?: string;
  bookingType?: 'mine' | 'incoming';
  conversationId?: string;
};

const chips = ['All', 'Grooms', 'Physios', 'Farriers', 'Riders', 'Drivers'];

function BellIcon({ size = 22, color = '#111111' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
    </Svg>
  );
}

function FilterIcon({ size = 18, color = '#4B5563' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 7h16M7 12h10M10 17h4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function formatTimeAgo(iso: string): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function reviewToNotif(r: any): Notif | null {
  if (!r.booking_id) return null;
  const time = formatTimeAgo(r.created_at ?? '');
  const sub = r.comment ? r.comment.slice(0, 70) + (r.comment.length > 70 ? '…' : '') : '';
  return {
    id: `review-${r.id}`,
    icon: '⭐',
    title: `${r.reviewer_name ?? 'Someone'} left you a ${r.rating}-star review`,
    sub,
    time,
    type: 'booking',
    bookingId: r.booking_id,
    bookingType: 'incoming',
  };
}

function bookingToNotif(b: any, as_: 'client' | 'professional'): Notif | null {
  const time = formatTimeAgo(b.created_at ?? '');
  const dateStr = b.start_date ? formatDate(b.start_date) : '';
  const sub = [b.type, dateStr].filter(Boolean).join(' · ');

  if (as_ === 'professional') {
    if (b.status === 'Pending') return { id: `req-${b.id}`, icon: '📋', title: `New request from ${b.client_name ?? 'a client'}`, sub, time, type: 'booking', bookingId: b.id, bookingType: 'incoming' };
    if (b.status === 'Cancelled') return { id: `cancel-inc-${b.id}`, icon: '🚫', title: `${b.client_name ?? 'A client'} cancelled their booking`, sub, time, type: 'booking', bookingId: b.id, bookingType: 'incoming' };
  } else {
    if (b.status === 'Confirmed') return { id: `conf-${b.id}`, icon: '✅', title: `${b.professional_name ?? 'Professional'} confirmed your booking`, sub, time, type: 'booking', bookingId: b.id, bookingType: 'mine' };
    if (b.status === 'Declined') return { id: `decl-${b.id}`, icon: '❌', title: `${b.professional_name ?? 'Professional'} declined your request`, sub, time, type: 'booking', bookingId: b.id, bookingType: 'mine' };
    if (b.status === 'Pending') return { id: `pend-${b.id}`, icon: '⏳', title: `Awaiting reply from ${b.professional_name ?? 'Professional'}`, sub, time, type: 'booking', bookingId: b.id, bookingType: 'mine' };
    if (b.status === 'Cancelled') return { id: `cancel-cl-${b.id}`, icon: '🚫', title: `Booking with ${b.professional_name ?? 'Professional'} was cancelled`, sub, time, type: 'booking', bookingId: b.id, bookingType: 'mine' };
  }
  return null;
}

export default function HomeScreen() {
  const [activeChip, setActiveChip] = useState('All');
  const [search, setSearch] = useState('');
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [panelOpen, setPanelOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [fAvailableNow, setFAvailableNow] = useState(false);
  const [fMinRating, setFMinRating] = useState<number | null>(null);
  const [fMaxRate, setFMaxRate] = useState<number | null>(null);
  const [fLanguages, setFLanguages] = useState<string[]>([]);
  const router = useRouter();
  const { user, professionalId, dbProfile, profile } = useAuth();

  useFocusEffect(useCallback(() => { fetchProfessionals(); }, []));
  useEffect(() => { if (!user) return; fetchNotifications(); }, [user?.id, professionalId]);

  useEffect(() => {
    if (!user) return;
    const channels: ReturnType<typeof supabase.channel>[] = [];

    if (professionalId) {
      const ch = supabase
        .channel(`notif-inc-${professionalId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bookings', filter: `professional_id=eq.${professionalId}` },
          (payload) => {
            const n = bookingToNotif(payload.new as any, 'professional');
            if (n) { setNotifs((p) => [n, ...p]); setUnread((p) => p + 1); }
          })
        .subscribe();
      channels.push(ch);

      const ch3 = supabase
        .channel(`notif-reviews-${professionalId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reviews', filter: `professional_id=eq.${professionalId}` },
          (payload) => {
            const n = reviewToNotif(payload.new as any);
            if (n) { setNotifs((p) => [n, ...p]); setUnread((p) => p + 1); }
          })
        .subscribe();
      channels.push(ch3);
    }

    const ch2 = supabase
      .channel(`notif-mine-${user.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `client_id=eq.${user.id}` },
        (payload) => {
          const n = bookingToNotif(payload.new as any, 'client');
          if (n) {
            setNotifs((p) => [n, ...p.filter((x) => x.bookingId !== (payload.new as any).id)]);
            setUnread((p) => p + 1);
          }
        })
      .subscribe();
    channels.push(ch2);

    const chMsgs = supabase
      .channel(`notif-msgs-${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `sender_id=neq.${user.id}`,
      }, async (payload) => {
        const msg = payload.new as any;
        const { data: conv } = await supabase
          .from('conversations')
          .select('id, professional_name, client_name, client_id, professional_user_id')
          .eq('id', msg.conversation_id)
          .maybeSingle();
        if (!conv) return;
        if (conv.client_id !== user.id && conv.professional_user_id !== user.id) return;
        const senderName = user.id === conv.client_id
          ? (conv.professional_name ?? 'Professional')
          : (conv.client_name ?? 'Client');
        const n: Notif = {
          id: `msg-${msg.id}`,
          icon: '💬',
          title: `New message from ${senderName}`,
          sub: String(msg.text).slice(0, 70) + (String(msg.text).length > 70 ? '…' : ''),
          time: 'just now',
          type: 'message',
          conversationId: conv.id,
        };
        setNotifs((p) => [n, ...p.filter((x) => !(x.type === 'message' && x.conversationId === conv.id))]);
        setUnread((p) => p + 1);
      })
      .subscribe();
    channels.push(chMsgs);

    return () => { channels.forEach((ch) => supabase.removeChannel(ch)); };
  }, [user?.id, professionalId]);

  async function fetchProfessionals() {
    setLoading(true);
    const { data } = await supabase
      .from('professionals')
      .select('id, name, role, category, location, availability, photo_url, rating, lat, lng, route_points, day_rate, session_rate, languages, specialisms, services')
      .order('created_at', { ascending: false });
    if (data) {
      setProfessionals(data.map((p) => {
        const rateMatch = /(\d+)/.exec(p.day_rate ?? p.session_rate ?? '');
        return {
          id: p.id, name: p.name ?? '', role: p.role ?? '', category: p.category ?? '',
          location: p.location ?? '', availability: p.availability ?? '',
          availableNow: p.availability === 'Available now',
          rating: p.rating ? String(p.rating) : '—',
          photo: p.photo_url ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(p.name ?? 'P')}&background=111111&color=fff&size=128`,
          coordinate: p.lat && p.lng ? { latitude: p.lat, longitude: p.lng } : null,
          routePoints: p.route_points ?? undefined,
          rate: rateMatch ? parseInt(rateMatch[1], 10) : null,
          languages: p.languages ?? [],
          tags: [...(p.specialisms ?? []), ...(p.services ?? [])],
        };
      }));
    }
    setLoading(false);
  }

  async function fetchNotifications() {
    if (!user) return;
    setNotifLoading(true);
    const all: Notif[] = [];

    const clearedKey = `notifs_cleared_${user.id}`;
    const clearedAt = await SecureStore.getItemAsync(clearedKey);
    const since = clearedAt ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    if (professionalId) {
      const { data } = await supabase.from('bookings').select('*').eq('professional_id', professionalId).gte('created_at', since).order('created_at', { ascending: false }).limit(15);
      for (const b of data ?? []) { const n = bookingToNotif(b, 'professional'); if (n) all.push(n); }

      const { data: revData } = await supabase.from('reviews').select('*').eq('professional_id', professionalId).gte('created_at', since).order('created_at', { ascending: false }).limit(10);
      for (const r of revData ?? []) { const n = reviewToNotif(r); if (n) all.push(n); }
    }

    const { data: clientBookings } = await supabase.from('bookings').select('*').eq('client_id', user.id).gte('created_at', since).order('created_at', { ascending: false }).limit(15);
    for (const b of clientBookings ?? []) { const n = bookingToNotif(b, 'client'); if (n) all.push(n); }

    // Unread message conversations
    const [{ data: convData }, { data: reads }] = await Promise.all([
      supabase
        .from('conversations')
        .select('id, professional_name, client_name, client_id, professional_user_id, last_message, last_message_at')
        .or(`client_id.eq.${user.id},professional_user_id.eq.${user.id}`)
        .not('last_message_at', 'is', null)
        .order('last_message_at', { ascending: false })
        .limit(20),
      supabase
        .from('conversation_reads')
        .select('conversation_id, last_read_at')
        .eq('user_id', user.id),
    ]);
    const readMap = new Map((reads ?? []).map((r: any) => [r.conversation_id, r.last_read_at]));
    for (const conv of convData ?? []) {
      const lastRead = readMap.get(conv.id);
      const unread = !lastRead || new Date(conv.last_message_at) > new Date(lastRead);
      if (!unread) continue;
      const senderName = user.id === conv.client_id
        ? (conv.professional_name ?? 'Professional')
        : (conv.client_name ?? 'Client');
      all.push({
        id: `msg-conv-${conv.id}`,
        icon: '💬',
        title: `New message from ${senderName}`,
        sub: (conv.last_message ?? '').slice(0, 70),
        time: formatTimeAgo(conv.last_message_at ?? ''),
        type: 'message',
        conversationId: conv.id,
      });
    }

    setNotifs(all);
    setUnread(Math.min(all.length, 99));
    setNotifLoading(false);
  }

  const filtered = professionals.filter((p) => {
    const matchesChip = activeChip === 'All' || p.category === activeChip;
    const q = search.toLowerCase();
    const matchesSearch =
      p.name.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q));
    const matchesAvail = !fAvailableNow || p.availableNow;
    const matchesRating = fMinRating == null || (parseFloat(p.rating) || 0) >= fMinRating;
    const matchesRate = fMaxRate == null || (p.rate != null && p.rate <= fMaxRate);
    const matchesLang = fLanguages.length === 0 || fLanguages.some((l) => p.languages.includes(l));
    return matchesChip && matchesSearch && matchesAvail && matchesRating && matchesRate && matchesLang;
  });

  const filtersActive = fAvailableNow || fMinRating != null || fMaxRate != null || fLanguages.length > 0;

  const notifPan = useMemo(
    () => PanResponder.create({
      onMoveShouldSetPanResponder: (_, gs) => gs.dy > 8 && Math.abs(gs.dy) > Math.abs(gs.dx),
      onPanResponderRelease: (_, gs) => { if (gs.dy > 80) setPanelOpen(false); },
    }),
    [],
  );

  const initials = dbProfile?.name
    ? dbProfile.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'ME';

  return (
    <View style={s.container}>
      {/* Full-page map background */}
      <View style={StyleSheet.absoluteFill}>
        <ProfessionalMap professionals={filtered.filter(p => p.coordinate !== null) as any} />
      </View>

      {/* Top controls — a normal layer that only covers its own area */}
      <View style={s.topOverlay}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity
            style={s.bellBtn}
            onPress={() => { setPanelOpen(true); setUnread(0); }}
            activeOpacity={0.7}>
            <BellIcon size={22} color="#111111" />
            {unread > 0 && (
              <View style={s.badge}>
                <Text style={s.badgeText}>{unread > 9 ? '9+' : String(unread)}</Text>
              </View>
            )}
          </TouchableOpacity>
          <Text style={s.brand}>EquiXConnect</Text>
          <TouchableOpacity style={s.avatar} onPress={() => router.push('/profile' as any)} activeOpacity={0.8}>
            {(profile as any)?.photo_url ? (
              <Image source={{ uri: (profile as any).photo_url }} style={s.avatarImg} />
            ) : (
              <Text style={s.avatarText}>{initials}</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={s.searchWrap}>
          <TextInput
            style={s.searchInput}
            placeholder="Search"
            placeholderTextColor="#999999"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Text style={s.clearBtn}>✕</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={s.filterBtn} onPress={() => setFilterOpen(true)} hitSlop={8} activeOpacity={0.7}>
            <FilterIcon />
            {filtersActive && <View style={s.filterDot} />}
          </TouchableOpacity>
        </View>

        {/* Category chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipsWrap} contentContainerStyle={{ paddingRight: 16 }}>
          {chips.map((chip) => (
            <TouchableOpacity key={chip} style={[s.chip, activeChip === chip && s.chipActive]} onPress={() => setActiveChip(chip)}>
              <Text style={[s.chipText, activeChip === chip && s.chipTextActive]}>{chip}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

      </View>

      {/* Bottom floating professional cards — separate layer */}
      <View style={s.bottomOverlay}>
        {loading ? (
          <View style={s.bottomCenter}><ActivityIndicator color="#111111" /></View>
        ) : filtered.length === 0 ? (
          <View style={s.bottomCenter}>
            <View style={s.bCard}><Text style={s.bEmptyText}>No professionals found</Text></View>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={s.bottomScroll}
            contentContainerStyle={s.bottomContent}>
            {filtered.map((p) => (
              <View key={p.id} style={s.bCard}>
                <View style={s.bTop}>
                  <Image source={{ uri: p.photo }} style={s.bPhoto} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.bName} numberOfLines={1}>{p.name}</Text>
                    <Text style={s.bRole} numberOfLines={1}>{p.role}</Text>
                  </View>
                  <TouchableOpacity
                    style={s.bBtn}
                    activeOpacity={0.85}
                    onPress={() => router.push({ pathname: '/professional/[id]', params: { id: String(p.id), from: 'home' } } as any)}>
                    <Text style={s.bBtnText}>View</Text>
                  </TouchableOpacity>
                </View>
                <Text style={s.bMeta} numberOfLines={1}>{p.location}  ·  ★ {p.rating}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Filters sheet — plain view, not Modal (Modal is unreliable on web) */}
      {filterOpen && (
        <View style={np.overlayFill}>
          <TouchableOpacity style={np.backdrop} activeOpacity={1} onPress={() => setFilterOpen(false)} />
          <View style={np.sheet}>
            <View style={np.handle} />
            <View style={np.titleRow}>
              <Text style={np.title}>Filters</Text>
              {filtersActive && (
                <TouchableOpacity onPress={() => { setFAvailableNow(false); setFMinRating(null); setFMaxRate(null); setFLanguages([]); }}>
                  <Text style={np.clearAll}>Reset</Text>
                </TouchableOpacity>
              )}
            </View>

            <Text style={fm.label}>AVAILABILITY</Text>
            <TouchableOpacity
              style={[fm.option, fAvailableNow && fm.optionActive]}
              onPress={() => setFAvailableNow((v) => !v)}
              activeOpacity={0.8}>
              <Text style={[fm.optionText, fAvailableNow && fm.optionTextActive]}>Available now only</Text>
            </TouchableOpacity>

            <Text style={fm.label}>MINIMUM RATING</Text>
            <View style={fm.row}>
              {[null, 4, 4.5].map((r) => (
                <TouchableOpacity
                  key={String(r)}
                  style={[fm.chip, fMinRating === r && fm.chipActive]}
                  onPress={() => setFMinRating(r)}
                  activeOpacity={0.8}>
                  <Text style={[fm.chipText, fMinRating === r && fm.chipTextActive]}>
                    {r == null ? 'Any' : `★ ${r}+`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={fm.label}>MAX RATE</Text>
            <View style={fm.row}>
              {[null, 100, 150, 250].map((r) => (
                <TouchableOpacity
                  key={String(r)}
                  style={[fm.chip, fMaxRate === r && fm.chipActive]}
                  onPress={() => setFMaxRate(r)}
                  activeOpacity={0.8}>
                  <Text style={[fm.chipText, fMaxRate === r && fm.chipTextActive]}>
                    {r == null ? 'Any' : `≤ €${r}`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={fm.label}>LANGUAGES</Text>
            <View style={[fm.row, { flexWrap: 'wrap' }]}>
              {['English', 'Dutch', 'French', 'German', 'Spanish'].map((lang) => {
                const active = fLanguages.includes(lang);
                return (
                  <TouchableOpacity
                    key={lang}
                    style={[fm.chip, active && fm.chipActive]}
                    onPress={() => setFLanguages((prev) => active ? prev.filter((l) => l !== lang) : [...prev, lang])}
                    activeOpacity={0.8}>
                    <Text style={[fm.chipText, active && fm.chipTextActive]}>{lang}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={fm.applyBtn} onPress={() => setFilterOpen(false)} activeOpacity={0.85}>
              <Text style={fm.applyText}>Show {filtered.length} professional{filtered.length === 1 ? '' : 's'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Notification panel — plain view, not Modal (Modal is unreliable on web) */}
      {panelOpen && (
        <View style={np.overlayFill}>
          <TouchableOpacity style={np.backdrop} activeOpacity={1} onPress={() => setPanelOpen(false)} />
          <View style={np.sheet} {...notifPan.panHandlers}>
            <TouchableOpacity onPress={() => setPanelOpen(false)} activeOpacity={1}>
              <View style={np.handle} />
            </TouchableOpacity>
            <View style={np.titleRow}>
              <Text style={np.title}>Notifications</Text>
              {notifs.length > 0 && (
                <TouchableOpacity onPress={async () => {
                  if (!user) return;
                  await SecureStore.setItemAsync(`notifs_cleared_${user.id}`, new Date().toISOString());
                  setNotifs([]);
                }}>
                  <Text style={np.clearAll}>Clear all</Text>
                </TouchableOpacity>
              )}
            </View>
            {notifLoading ? (
              <View style={np.center}><ActivityIndicator color="#111111" /></View>
            ) : notifs.length === 0 ? (
              <View style={np.empty}>
                <Text style={np.emptyIcon}>🔔</Text>
                <Text style={np.emptyTitle}>You're all caught up</Text>
                <Text style={np.emptySub}>New bookings and updates will appear here</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {notifs.map((n, i) => (
                  <TouchableOpacity
                    key={n.id}
                    style={[np.item, i < notifs.length - 1 && np.itemBorder]}
                    onPress={() => {
                      setPanelOpen(false);
                      if (n.type === 'message' && n.conversationId) {
                        router.push({ pathname: '/channel/[id]', params: { id: n.conversationId } } as any);
                      } else if (n.bookingId) {
                        router.push({ pathname: '/booking/[id]', params: { id: n.bookingId, type: n.bookingType } } as any);
                      }
                    }}
                    activeOpacity={0.7}>
                    <View style={np.iconWrap}><Text style={np.icon}>{n.icon}</Text></View>
                    <View style={np.body}>
                      <Text style={np.itemTitle}>{n.title}</Text>
                      {n.sub ? <Text style={np.itemSub}>{n.sub}</Text> : null}
                      <Text style={np.itemTime}>{n.time}</Text>
                    </View>
                    <Text style={np.arrow}>›</Text>
                  </TouchableOpacity>
                ))}
                <View style={{ height: 24 }} />
              </ScrollView>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },

  topOverlay: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 56 },
  bottomOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14 },
  brand: { fontSize: 19, fontFamily: 'Lora_700Bold', color: '#101828', letterSpacing: -0.2 },
  bellBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: 1, right: 1,
    backgroundColor: '#DC2626', borderRadius: 8, minWidth: 16, height: 16,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 38, height: 38, borderRadius: 19 },
  avatarText: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 15 },

  searchWrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 22, marginHorizontal: 16, paddingHorizontal: 16, paddingVertical: 12,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)', marginBottom: 12,
  },
  searchIcon: { fontSize: 14, fontFamily: 'Inter_400Regular', marginRight: 8 },
  searchInput: { flex: 1, color: '#111111', fontSize: 14, fontFamily: 'Inter_400Regular' },
  clearBtn: { color: '#BBBBBB', fontSize: 15, fontFamily: 'Inter_400Regular', paddingLeft: 8 },

  chipsWrap: { paddingLeft: 16, marginBottom: 10, flexGrow: 0, flexShrink: 0 },
  chip: { backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, marginRight: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  chipActive: { backgroundColor: '#111111', borderColor: '#111111' },
  chipText: { color: '#666666', fontSize: 12, fontWeight: '500', fontFamily: 'Inter_500Medium' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Inter_700Bold' },

  scroll: { flex: 1 },
  mapWrap: { height: MAP_H, marginBottom: 10 },

  sectionRow: { paddingHorizontal: 20, marginBottom: 10 },
  sectionLabel: { fontSize: 10, fontWeight: '700', fontFamily: 'Inter_700Bold', letterSpacing: 2, color: '#AAAAAA' },

  list: { paddingHorizontal: 16 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 10, flexDirection: 'row', borderWidth: 1, borderColor: '#EBEBEB' },
  photo: { width: 58, height: 58, borderRadius: 29, marginRight: 12 },
  cardInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2, gap: 6 },
  name: { color: '#111111', fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', flexShrink: 1 },
  verifiedBadge: { backgroundColor: '#F0F9FF', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: '#BAE6FD' },
  verifiedText: { color: '#0369A1', fontSize: 9, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  role: { color: '#666666', fontSize: 12, fontFamily: 'Inter_400Regular', marginBottom: 3 },
  location: { color: '#999999', fontSize: 11, fontFamily: 'Inter_400Regular', marginBottom: 8 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  availRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  availText: { fontSize: 11, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  rating: { color: '#D97706', fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyText: { color: '#AAAAAA', fontSize: 16, fontFamily: 'Inter_400Regular' },

  // Bottom floating cards over the map
  bottomScroll: { flexGrow: 0, marginBottom: 14 },
  bottomContent: { paddingHorizontal: 16, gap: 10 },
  bottomCenter: { alignItems: 'center', marginBottom: 14, paddingHorizontal: 16 },
  bCard: {
    backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 18, padding: 14,
    width: 300, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 4,
  },
  bTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bPhoto: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#EBEBEB' },
  bName: { fontSize: 13.5, color: '#101828', fontFamily: 'Inter_600SemiBold' },
  bRole: { fontSize: 12, color: '#6B7280', marginTop: 1, fontFamily: 'Inter_400Regular' },
  bBtn: { backgroundColor: '#101828', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 9 },
  bBtnText: { color: '#FFFFFF', fontSize: 12.5, fontFamily: 'Inter_600SemiBold' },
  bMeta: { fontSize: 11.5, color: '#9CA3AF', marginTop: 9, fontFamily: 'Inter_400Regular' },
  bEmptyText: { fontSize: 13, color: '#999999', textAlign: 'center', fontFamily: 'Inter_400Regular' },

  filterBtn: { paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: '#E5E7EB' },
  filterDot: {
    position: 'absolute', top: -2, right: -4,
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#C8932A',
  },
});

const fm = StyleSheet.create({
  label: { fontSize: 10, fontWeight: '700', fontFamily: 'Inter_700Bold', letterSpacing: 2, color: '#AAAAAA', marginBottom: 10, marginTop: 6 },
  option: {
    borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 12,
    paddingVertical: 13, paddingHorizontal: 14, marginBottom: 16, backgroundColor: '#F9F9F9',
  },
  optionActive: { borderColor: '#101828', backgroundColor: '#F1F3F7' },
  optionText: { fontSize: 14, color: '#666666', fontFamily: 'Inter_500Medium' },
  optionTextActive: { color: '#101828', fontFamily: 'Inter_600SemiBold' },
  row: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  chip: {
    borderWidth: 1, borderColor: '#EBEBEB', borderRadius: 18,
    paddingHorizontal: 16, paddingVertical: 9, backgroundColor: '#F9F9F9',
  },
  chipActive: { backgroundColor: '#101828', borderColor: '#101828' },
  chipText: { fontSize: 13, color: '#666666', fontFamily: 'Inter_500Medium' },
  chipTextActive: { color: '#FFFFFF', fontFamily: 'Inter_600SemiBold' },
  applyBtn: { backgroundColor: '#101828', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  applyText: { color: '#FFFFFF', fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});

const np = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  overlayFill: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 1000, elevation: 1000 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingBottom: 40, paddingTop: 16, maxHeight: '85%' },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#DDDDDD', alignSelf: 'center', marginBottom: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '700', fontFamily: 'Lora_700Bold', color: '#101828' },
  clearAll: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#999999', textDecorationLine: 'underline' },
  center: { paddingVertical: 60, alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyIcon: { fontSize: 40, fontFamily: 'Inter_400Regular', marginBottom: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#111111', marginBottom: 6 },
  emptySub: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#999999', textAlign: 'center', lineHeight: 20 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  iconWrap: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F5F5F5', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  icon: { fontSize: 18, fontFamily: 'Inter_400Regular' },
  body: { flex: 1 },
  itemTitle: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#111111', marginBottom: 2, lineHeight: 19 },
  itemSub: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#999999', marginBottom: 3 },
  itemTime: { fontSize: 11, fontFamily: 'Inter_400Regular', color: '#BBBBBB' },
  arrow: { fontSize: 20, fontFamily: 'Inter_400Regular', color: '#CCCCCC' },
});
