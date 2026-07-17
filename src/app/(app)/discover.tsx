import type { ReactElement } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import VerifiedBadge from '../../components/VerifiedBadge';

type Pro = {
  id: string;
  user_id: string | null;
  name: string | null;
  role: string | null;
  location: string | null;
  photo_url: string | null;
  banner_url: string | null;
  specialisms: string[] | null;
  services: string[] | null;
  is_verified?: boolean | null;
};

type EventItem = {
  id: string;
  title: string;
  category: string;
  dates: string;
  venue: string;
  location: string;
  image: string;
  attendees: string[];
  extraAttendees: number;
};

const CATEGORIES = ['Events', 'People', 'Jobs', 'Stables', 'Services'] as const;
type Category = (typeof CATEGORIES)[number];

// Mock events until a real events table exists in the backend
const EVENTS: EventItem[] = [
  {
    id: 'summit-2026',
    title: 'Global Equestrian Summit 2026',
    category: 'Conference',
    dates: 'May 22 – 24, 2026',
    venue: 'Wellington International',
    location: 'Wellington, Florida',
    image: 'https://picsum.photos/seed/summit-venue/800/450',
    attendees: [
      'https://randomuser.me/api/portraits/women/44.jpg',
      'https://randomuser.me/api/portraits/men/32.jpg',
      'https://randomuser.me/api/portraits/women/65.jpg',
    ],
    extraAttendees: 128,
  },
  {
    id: 'young-horse-clinic',
    title: 'Young Horse Development Clinic',
    category: 'Clinic',
    dates: 'June 10 – 11, 2026',
    venue: 'Stable View',
    location: 'Aiken, South Carolina',
    image: 'https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?w=800&q=70',
    attendees: [
      'https://randomuser.me/api/portraits/men/76.jpg',
      'https://randomuser.me/api/portraits/women/12.jpg',
    ],
    extraAttendees: 34,
  },
  {
    id: 'summer-grand-prix',
    title: 'CSI3* Summer Grand Prix',
    category: 'Competition',
    dates: 'July 26 – 28, 2026',
    venue: 'Tops International Arena',
    location: 'Valkenswaard, Netherlands',
    image: 'https://images.unsplash.com/photo-1534773728080-33d31da27ae5?w=800&q=70',
    attendees: [
      'https://randomuser.me/api/portraits/women/33.jpg',
      'https://randomuser.me/api/portraits/men/45.jpg',
    ],
    extraAttendees: 86,
  },
  {
    id: 'nations-cup-final',
    title: 'FEI Nations Cup Final',
    category: 'Competition',
    dates: 'September 18 – 21, 2026',
    venue: 'Real Club de Polo',
    location: 'Barcelona, Spain',
    image: 'https://picsum.photos/seed/nations-cup/800/450',
    attendees: [
      'https://randomuser.me/api/portraits/men/22.jpg',
      'https://randomuser.me/api/portraits/women/29.jpg',
    ],
    extraAttendees: 203,
  },
];

// ─── Icons ───────────────────────────────────────────────────────────────────

const ICON_INK = '#374151';

function SearchGlyph({ color = '#AAAAAA', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="7" stroke={color} strokeWidth={2} />
      <Line x1="16.5" y1="16.5" x2="21" y2="21" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function PeopleIcon({ color = ICON_INK, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="9" cy="8" r="3.2" stroke={color} strokeWidth={1.7} />
      <Path d="M3.5 19c.7-3 3-4.5 5.5-4.5s4.8 1.5 5.5 4.5" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Circle cx="16.5" cy="9" r="2.5" stroke={color} strokeWidth={1.7} />
      <Path d="M15.5 14.6c2.3.2 4.3 1.5 5 4" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

function JobsIcon({ color = ICON_INK, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.5" y="7.5" width="17" height="12" rx="2" stroke={color} strokeWidth={1.7} />
      <Path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17" stroke={color} strokeWidth={1.7} />
    </Svg>
  );
}

function EventsGlyph({ color = ICON_INK, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.5" y="5" width="17" height="15.5" rx="2" stroke={color} strokeWidth={1.7} />
      <Path d="M3.5 9.5h17M8 3v4M16 3v4" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

function StablesIcon({ color = ICON_INK, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 20V10l8-6 8 6v10" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
      <Path d="M9.5 20v-6h5v6" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
    </Svg>
  );
}

function ServicesIcon({ color = ICON_INK, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M10 13a4.5 4.5 0 0 0 6.4.4l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.7 1.7" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M14 11a4.5 4.5 0 0 0-6.4-.4l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.7-1.7" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

const CATEGORY_ICONS: Record<Category, (p: { color?: string; size?: number }) => ReactElement> = {
  People: PeopleIcon,
  Jobs: JobsIcon,
  Events: EventsGlyph,
  Stables: StablesIcon,
  Services: ServicesIcon,
};

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function DiscoverScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [pros, setPros] = useState<Pro[]>([]);
  const [ratings, setRatings] = useState<Record<string, { avg: number; count: number }>>({});
  const [myPhoto, setMyPhoto] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('Events');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [prosRes, revRes] = await Promise.all([
        supabase.from('professionals')
          .select('*')
          .limit(20),
        supabase.from('reviews').select('professional_id, rating').limit(1000),
      ]);
      setPros(prosRes.data ?? []);
      const agg: Record<string, { sum: number; count: number }> = {};
      for (const r of revRes.data ?? []) {
        agg[r.professional_id] = agg[r.professional_id] ?? { sum: 0, count: 0 };
        agg[r.professional_id].sum += r.rating ?? 0;
        agg[r.professional_id].count += 1;
      }
      const out: Record<string, { avg: number; count: number }> = {};
      for (const [k, v] of Object.entries(agg)) out[k] = { avg: v.sum / v.count, count: v.count };
      setRatings(out);
      setLoading(false);
    })();
    if (user) {
      // Avatar lives on profiles for clients but on professionals for pros
      supabase.from('profiles').select('photo_url').eq('id', user.id).single()
        .then(({ data }) => {
          if ((data as any)?.photo_url) { setMyPhoto((data as any).photo_url); return; }
          supabase.from('professionals').select('photo_url').eq('user_id', user.id).single()
            .then(({ data: prof }) => { if ((prof as any)?.photo_url) setMyPhoto((prof as any).photo_url); });
        });
    }
  }, [user?.id]);

  const filteredPros = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pros;
    return pros.filter((p) => {
      const hay = [p.name, p.role, p.location, ...(p.specialisms ?? []), ...(p.services ?? [])]
        .filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [pros, query]);

  function tagsFor(p: Pro): string[] {
    return [...(p.specialisms ?? []), ...(p.services ?? [])].slice(0, 3);
  }

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>Discover</Text>
        <TouchableOpacity onPress={() => router.push('/profile' as any)} activeOpacity={0.8}>
          {myPhoto ? (
            <Image source={{ uri: myPhoto }} style={s.headerAvatar} />
          ) : (
            <View style={s.headerAvatarFallback} />
          )}
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={s.searchBar}>
        <SearchGlyph />
        <TextInput
          style={s.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search professionals, skills, or keywords"
          placeholderTextColor="#ABABAB"
        />
      </View>

      {/* Category row */}
      <View style={s.catRow}>
        {CATEGORIES.map((c) => {
          const Icon = CATEGORY_ICONS[c];
          const active = category === c;
          return (
            <TouchableOpacity key={c} style={s.catItem} onPress={() => setCategory(c)} activeOpacity={0.7}>
              <View style={[s.catCircle, active && s.catCircleActive]}>
                <Icon color={active ? '#FFFFFF' : ICON_INK} />
              </View>
              <Text style={[s.catLabel, active && s.catLabelActive]}>{c}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.list}>
        {category === 'People' && (
          <>
            <View style={s.sectionRow}>
              <Text style={s.sectionTitle}>Featured Professionals</Text>
              <Text style={s.seeAll}>See all</Text>
            </View>

            {loading ? (
              <View style={s.center}><ActivityIndicator color="#111111" /></View>
            ) : filteredPros.length === 0 ? (
              <Text style={s.emptyText}>No professionals match your search.</Text>
            ) : (
              filteredPros.map((p) => {
                const r = ratings[p.id];
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={s.proCard}
                    activeOpacity={0.85}
                    onPress={() => router.push({ pathname: '/professional/[id]', params: { id: p.id } } as any)}>
                    <View style={s.proTop}>
                      {p.photo_url ? (
                        <Image source={{ uri: p.photo_url }} style={s.proAvatar} />
                      ) : (
                        <View style={[s.proAvatar, s.proAvatarFallback]}>
                          <Text style={s.proAvatarInitial}>{p.name?.[0]?.toUpperCase() ?? '?'}</Text>
                        </View>
                      )}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={s.proNameRow}>
                          <Text style={s.proName} numberOfLines={1}>{p.name}</Text>
                          {p.is_verified ? <VerifiedBadge size={13} /> : null}
                        </View>
                        <Text style={s.proRole} numberOfLines={1}>{p.role}</Text>
                        <Text style={s.proLocation} numberOfLines={1}>{p.location}</Text>
                      </View>
                      {r && (
                        <Text style={s.proRating}>★ {r.avg.toFixed(1)} ({r.count})</Text>
                      )}
                    </View>

                    {tagsFor(p).length > 0 && (
                      <View style={s.tagRow}>
                        {tagsFor(p).map((t) => (
                          <View key={t} style={s.tag}><Text style={s.tagText}>{t}</Text></View>
                        ))}
                      </View>
                    )}

                    {p.banner_url ? (
                      <Image source={{ uri: p.banner_url }} style={s.proBanner} resizeMode="cover" />
                    ) : null}
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}

        {category === 'Events' && (
          EVENTS.map((e) => (
            <View key={e.id} style={s.eventCard}>
              <Image source={{ uri: e.image }} style={s.eventImg} resizeMode="cover" />
              <View style={s.eventBody}>
                <Text style={s.eventTitle}>{e.title}</Text>
                <Text style={s.eventDates}>{e.dates}</Text>
                <Text style={s.eventVenue}>{e.venue}</Text>
                <Text style={s.eventLocation}>{e.location}</Text>
                <View style={s.eventFooter}>
                  <View style={s.attendeeRow}>
                    {e.attendees.map((a, i) => (
                      <Image key={a} source={{ uri: a }} style={[s.attendeeAvatar, i > 0 && { marginLeft: -10 }]} />
                    ))}
                    <View style={[s.attendeeMore, { marginLeft: -10 }]}>
                      <Text style={s.attendeeMoreText}>+{e.extraAttendees}</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          ))
        )}

        {(category === 'Jobs' || category === 'Stables' || category === 'Services') && (
          <View style={s.center}>
            <Text style={s.emptyTitle}>{category} coming soon</Text>
            <Text style={s.emptyText}>This part of Discover is on its way.</Text>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: 60 },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, marginBottom: 14,
  },
  title: { fontSize: 30, color: '#1C2B4A', letterSpacing: -0.3, fontFamily: 'Lora_700Bold' },
  headerAvatar: { width: 36, height: 36, borderRadius: 18 },
  headerAvatarFallback: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#111111' },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 20, marginBottom: 16,
    backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 1, borderColor: '#EBEBEB',
    paddingHorizontal: 16, height: 44,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#111111', fontFamily: 'Inter_400Regular', paddingVertical: 0 },

  catRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingHorizontal: 20, marginBottom: 18,
  },
  catItem: { alignItems: 'center', gap: 6 },
  catCircle: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EBEBEB',
    alignItems: 'center', justifyContent: 'center',
  },
  catCircleActive: { backgroundColor: '#101828', borderColor: '#101828' },
  catLabel: { fontSize: 11, color: '#6B7280', fontFamily: 'Inter_500Medium' },
  catLabelActive: { color: '#101828', fontFamily: 'Inter_600SemiBold' },

  list: { paddingHorizontal: 16 },
  sectionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 4, marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, color: '#101828', fontFamily: 'Inter_700Bold' },
  seeAll: { fontSize: 13, color: '#6B7280', fontFamily: 'Inter_500Medium' },

  center: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 16, color: '#101828', fontFamily: 'Inter_700Bold', marginBottom: 6 },
  emptyText: { fontSize: 13, color: '#999999', textAlign: 'center', fontFamily: 'Inter_400Regular' },

  proCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, marginBottom: 14,
    borderWidth: 1, borderColor: '#EBEBEB', overflow: 'hidden',
  },
  proTop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  proAvatar: { width: 46, height: 46, borderRadius: 23 },
  proAvatarFallback: { backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center' },
  proAvatarInitial: { color: '#FFFFFF', fontSize: 17, fontFamily: 'Lora_700Bold' },
  proNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  proName: { fontSize: 13.5, color: '#101828', fontFamily: 'Inter_600SemiBold', flexShrink: 1 },
  verifiedDot: {
    width: 15, height: 15, borderRadius: 7.5, backgroundColor: '#1D9BF0',
    alignItems: 'center', justifyContent: 'center',
  },
  verifiedCheck: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '900' },
  proRole: { fontSize: 12.5, color: '#555555', marginTop: 1, fontFamily: 'Inter_400Regular' },
  proLocation: { fontSize: 11.5, color: '#9CA3AF', marginTop: 1, fontFamily: 'Inter_400Regular' },
  proRating: { fontSize: 12.5, color: '#C8932A', fontFamily: 'Inter_600SemiBold', flexShrink: 0 },

  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 14, paddingBottom: 12 },
  tag: { backgroundColor: '#F3F4F6', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 5 },
  tagText: { fontSize: 11.5, color: '#374151', fontFamily: 'Inter_500Medium' },

  proBanner: { width: '100%', height: 170, backgroundColor: '#EBEBEB' },

  eventCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, marginBottom: 14,
    borderWidth: 1, borderColor: '#EBEBEB', overflow: 'hidden',
  },
  eventImg: { width: '100%', height: 160, backgroundColor: '#EBEBEB' },
  eventBody: { padding: 14 },
  eventTitle: { fontSize: 19, color: '#101828', lineHeight: 25, marginBottom: 6, fontFamily: 'Lora_700Bold' },
  eventDates: { fontSize: 13, color: '#6B7280', marginBottom: 2, fontFamily: 'Inter_500Medium' },
  eventVenue: { fontSize: 13, color: '#6B7280', marginBottom: 2, fontFamily: 'Inter_400Regular' },
  eventLocation: { fontSize: 12, color: '#9CA3AF', fontFamily: 'Inter_400Regular' },
  eventFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  attendeeRow: { flexDirection: 'row', alignItems: 'center' },
  attendeeAvatar: {
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: '#EBEBEB',
  },
  attendeeMore: {
    height: 26, borderRadius: 13, paddingHorizontal: 7,
    backgroundColor: '#F3F4F6', borderWidth: 2, borderColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  attendeeMoreText: { fontSize: 10.5, color: '#374151', fontFamily: 'Inter_600SemiBold' },
});
