import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Line } from 'react-native-svg';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';

type Contact = {
  conversationId: string;
  userId: string;
  name: string;
  photo: string | null;
  lastMessageAt: string | null;
};

function SearchIcon() {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="7" stroke="#AAAAAA" strokeWidth={2} />
      <Line x1="16.5" y1="16.5" x2="21" y2="21" stroke="#AAAAAA" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export default function NewMessageScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchContacts();
  }, [user?.id]);

  async function fetchContacts() {
    if (!user) return;
    setLoading(true);
    const { data: convs } = await supabase
      .from('conversations')
      .select('id, client_id, professional_user_id, professional_name, client_name, last_message_at')
      .or(`client_id.eq.${user.id},professional_user_id.eq.${user.id}`)
      .order('last_message_at', { ascending: false });

    const rows = convs ?? [];
    const otherIds = [...new Set(
      rows.map(c => user.id === c.client_id ? c.professional_user_id : c.client_id)
    )];

    let photoMap: Record<string, string> = {};
    if (otherIds.length > 0) {
      const { data: photos } = await supabase
        .from('profiles')
        .select('id, photo_url')
        .in('id', otherIds);
      for (const p of photos ?? []) {
        if ((p as any).photo_url) photoMap[p.id] = (p as any).photo_url;
      }
    }

    // One conversation per other-participant already, but dedupe defensively
    // and keep the most recently active conversation per person.
    const seen = new Map<string, Contact>();
    for (const c of rows) {
      const otherId = user.id === c.client_id ? c.professional_user_id : c.client_id;
      const name = (user.id === c.client_id ? c.professional_name : c.client_name) ?? 'Unknown';
      if (seen.has(otherId)) continue;
      seen.set(otherId, {
        conversationId: c.id,
        userId: otherId,
        name,
        photo: photoMap[otherId] ?? null,
        lastMessageAt: c.last_message_at,
      });
    }

    setContacts([...seen.values()]);
    setLoading(false);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(c => c.name.toLowerCase().includes(q));
  }, [contacts, query]);

  function openContact(c: Contact) {
    router.replace({ pathname: '/channel/[id]', params: { id: c.conversationId } } as any);
  }

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={s.backBtn}>
          <Text style={s.back}>←</Text>
        </TouchableOpacity>
        <Text style={s.title}>New Message</Text>
        <View style={s.backBtn} />
      </View>

      <View style={s.searchBar}>
        <SearchIcon />
        <TextInput
          style={s.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search people you've messaged"
          placeholderTextColor="#ABABAB"
        />
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator color="#111111" /></View>
      ) : contacts.length === 0 ? (
        <View style={s.center}>
          <Text style={s.emptyIcon}>👋</Text>
          <Text style={s.emptyTitle}>No one to show yet</Text>
          <Text style={s.emptySub}>Once you message a professional or client, they'll show up here</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.center}>
          <Text style={s.emptyTitle}>No results</Text>
          <Text style={s.emptySub}>Try a different search</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={s.sectionLabel}>PEOPLE YOU'VE MESSAGED</Text>
          {filtered.map((c) => (
            <TouchableOpacity
              key={c.userId}
              style={s.row}
              activeOpacity={0.7}
              onPress={() => openContact(c)}>
              <View style={s.avatarWrap}>
                {c.photo ? (
                  <Image source={{ uri: c.photo }} style={s.avatarImg} />
                ) : (
                  <View style={s.avatar}>
                    <Text style={s.avatarText}>{c.name[0]?.toUpperCase() ?? '?'}</Text>
                  </View>
                )}
              </View>
              <Text style={s.name} numberOfLines={1}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', paddingTop: 60 },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, marginBottom: 16,
  },
  backBtn: { width: 24 },
  back: { fontSize: 22, color: '#111111', fontWeight: '600' },
  title: { fontSize: 17, color: '#1C2B4A', fontFamily: 'Inter_700Bold' },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 20, marginBottom: 12,
    backgroundColor: '#F2F2F5', borderRadius: 22,
    paddingHorizontal: 16, height: 44,
  },
  searchInput: {
    flex: 1, fontSize: 15, color: '#111111', fontFamily: 'Inter_400Regular',
    paddingVertical: 0,
  },

  sectionLabel: {
    fontSize: 11, color: '#9A9A9A', fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.5, paddingHorizontal: 20, marginBottom: 8,
  },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emptyIcon: { fontSize: 44, marginBottom: 14 },
  emptyTitle: { fontSize: 17, color: '#111111', marginBottom: 6, textAlign: 'center', fontFamily: 'Inter_700Bold' },
  emptySub: { fontSize: 13, color: '#999999', textAlign: 'center', lineHeight: 19, fontFamily: 'Inter_400Regular' },

  row: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    paddingHorizontal: 20, paddingVertical: 12, gap: 14,
  },
  avatarWrap: { flexShrink: 0 },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center',
  },
  avatarImg: { width: 48, height: 48, borderRadius: 24 },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'Inter_700Bold' },
  name: { fontSize: 15, color: '#1F2937', flex: 1, fontFamily: 'Inter_600SemiBold' },
});
