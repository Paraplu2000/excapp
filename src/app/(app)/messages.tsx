import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/auth';
import { useUnread } from '../../context/unread';

type Conversation = {
  id: string;
  client_id: string;
  professional_user_id: string;
  professional_name: string | null;
  client_name: string | null;
  last_message: string | null;
  last_message_at: string | null;
};

const BLUE = '#208AEF';

function PlusIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Line x1="12" y1="4" x2="12" y2="20" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
      <Line x1="4" y1="12" x2="20" y2="12" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

function SearchIcon() {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="7" stroke="#AAAAAA" strokeWidth={2} />
      <Line x1="16.5" y1="16.5" x2="21" y2="21" stroke="#AAAAAA" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export default function MessagesScreen() {
  const { user } = useAuth();
  const { setUnreadMessages } = useUnread();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [readMap, setReadMap] = useState<Record<string, string>>({});
  const [photoMap, setPhotoMap] = useState<Record<string, string>>({});
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (user) fetchAll();
    }, [user?.id]),
  );

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`convos-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => {
        fetchAll();
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  // Keep tab badge in sync
  useEffect(() => {
    const count = conversations.filter(c => isUnread(c)).length;
    setUnreadMessages(count);
  }, [conversations, readMap]);

  async function fetchAll() {
    if (!user) return;
    setLoading(true);
    const [convsRes, readsRes] = await Promise.all([
      supabase
        .from('conversations')
        .select('id, client_id, professional_user_id, professional_name, client_name, last_message, last_message_at')
        .or(`client_id.eq.${user.id},professional_user_id.eq.${user.id}`)
        .order('last_message_at', { ascending: false }),
      supabase
        .from('conversation_reads')
        .select('conversation_id, last_read_at')
        .eq('user_id', user.id),
    ]);

    const convs = convsRes.data ?? [];
    setConversations(convs);

    // Merge DB reads with any optimistic updates already in state,
    // keeping the LATER timestamp so a local "mark read on tap" is never overwritten
    let mergedReads: Record<string, string> = {};
    setReadMap(prev => {
      const next = { ...prev };
      for (const r of readsRes.data ?? []) {
        const existing = prev[r.conversation_id];
        if (!existing || new Date(r.last_read_at) > new Date(existing)) {
          next[r.conversation_id] = r.last_read_at;
        }
      }
      mergedReads = next;
      return next;
    });

    // Fetch the other person's profile photo for each conversation
    const otherIds = [...new Set(
      convs.map(c => user.id === c.client_id ? c.professional_user_id : c.client_id)
    )];
    if (otherIds.length > 0) {
      const { data: photos } = await supabase
        .from('profiles')
        .select('id, photo_url')
        .in('id', otherIds);
      const pmap: Record<string, string> = {};
      for (const p of photos ?? []) {
        if ((p as any).photo_url) pmap[p.id] = (p as any).photo_url;
      }
      setPhotoMap(pmap);
    }

    // Compute real unread counts per conversation from the messages table
    if (convs.length > 0) {
      const { data: incoming } = await supabase
        .from('messages')
        .select('conversation_id, sender_id, created_at, text')
        .in('conversation_id', convs.map(c => c.id))
        .neq('sender_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1000);

      const counts: Record<string, number> = {};
      for (const m of incoming ?? []) {
        // Skip hidden reaction markers so likes don't inflate unread badges
        if (/^\[\[(like|unlike):/.test((m as any).text ?? '')) continue;
        const lastRead = mergedReads[m.conversation_id];
        if (!lastRead || new Date(m.created_at) > new Date(lastRead)) {
          counts[m.conversation_id] = (counts[m.conversation_id] ?? 0) + 1;
        }
      }
      setUnreadCounts(counts);
    }

    setLoading(false);
  }

  function isUnread(c: Conversation): boolean {
    if (!c.last_message_at || !c.last_message) return false;
    const lastRead = readMap[c.id];
    if (!lastRead) return true;
    return new Date(c.last_message_at) > new Date(lastRead);
  }

  function otherName(c: Conversation): string {
    return (user?.id === c.client_id ? c.professional_name : c.client_name) ?? 'Unknown';
  }

  function otherUserId(c: Conversation): string {
    return user?.id === c.client_id ? c.professional_user_id : c.client_id;
  }

  function formatTime(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    const days = Math.floor((now.getTime() - d.getTime()) / 86400000);
    if (days === 0) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    if (days === 1) return 'Yesterday';
    if (days < 7) return d.toLocaleDateString('en-US', { weekday: 'long' });
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function openConversation(c: Conversation) {
    setReadMap(prev => ({ ...prev, [c.id]: new Date().toISOString() }));
    setUnreadCounts(prev => ({ ...prev, [c.id]: 0 }));
    router.push({ pathname: '/channel/[id]', params: { id: c.id } } as any);
  }

  function confirmDelete(c: Conversation) {
    const name = otherName(c);
    Alert.alert(
      'Delete conversation',
      `Remove your chat with ${name}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setConversations(prev => prev.filter(x => x.id !== c.id));
            await supabase.from('conversations').delete().eq('id', c.id);
          },
        },
      ],
    );
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(c => {
      const name = otherName(c).toLowerCase();
      const preview = (c.last_message ?? '').toLowerCase();
      return name.includes(q) || preview.includes(q);
    });
  }, [conversations, query]);

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Messages</Text>
        <TouchableOpacity style={s.composeBtn} activeOpacity={0.8} onPress={() => router.push('/new-message' as any)}>
          <PlusIcon />
        </TouchableOpacity>
      </View>

      <View style={s.searchBar}>
        <SearchIcon />
        <TextInput
          style={s.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search messages"
          placeholderTextColor="#ABABAB"
        />
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator color="#111111" /></View>
      ) : conversations.length === 0 ? (
        <View style={s.center}>
          <Text style={s.emptyIcon}>💬</Text>
          <Text style={s.emptyTitle}>No conversations yet</Text>
          <Text style={s.emptySub}>Tap "Send Message" on a professional's profile to start a chat</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.center}>
          <Text style={s.emptyTitle}>No results</Text>
          <Text style={s.emptySub}>Try a different search</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {filtered.map((c) => {
            const name = otherName(c);
            const uid = otherUserId(c);
            const photo = photoMap[uid];
            const unread = unreadCounts[c.id] ?? 0;
            return (
              <TouchableOpacity
                key={c.id}
                style={s.thread}
                activeOpacity={0.7}
                onPress={() => openConversation(c)}
                onLongPress={() => confirmDelete(c)}
                delayLongPress={500}>
                <View style={s.avatarWrap}>
                  {photo ? (
                    <Image source={{ uri: photo }} style={s.avatarImg} />
                  ) : (
                    <View style={s.avatar}>
                      <Text style={s.avatarText}>{name[0]?.toUpperCase() ?? '?'}</Text>
                    </View>
                  )}
                </View>
                <View style={s.threadBody}>
                  <View style={s.threadTop}>
                    <Text style={s.threadName} numberOfLines={1}>{name}</Text>
                    <Text style={s.threadTime}>{formatTime(c.last_message_at)}</Text>
                  </View>
                  <View style={s.threadBottom}>
                    <Text style={s.threadPreview} numberOfLines={1}>
                      {c.last_message ?? 'No messages yet'}
                    </Text>
                    {unread > 0 && (
                      <View style={s.unreadBadge}>
                        <Text style={s.unreadBadgeText}>{unread > 9 ? '9+' : unread}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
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
  title: { fontSize: 30, color: '#1C2B4A', letterSpacing: -0.3, fontFamily: 'Lora_700Bold' },
  composeBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#1C2B4A', alignItems: 'center', justifyContent: 'center',
  },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 20, marginBottom: 18,
    backgroundColor: '#F2F2F5', borderRadius: 22,
    paddingHorizontal: 16, height: 44,
  },
  searchInput: {
    flex: 1, fontSize: 15, color: '#111111', fontFamily: 'Inter_400Regular',
    paddingVertical: 0,
  },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emptyIcon: { fontSize: 44, marginBottom: 14 },
  emptyTitle: { fontSize: 17, color: '#111111', marginBottom: 6, textAlign: 'center', fontFamily: 'Inter_700Bold' },
  emptySub: { fontSize: 13, color: '#999999', textAlign: 'center', lineHeight: 19, fontFamily: 'Inter_400Regular' },

  thread: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    paddingHorizontal: 20, paddingVertical: 15, gap: 14,
  },

  avatarWrap: { flexShrink: 0 },
  avatar: {
    width: 54, height: 54, borderRadius: 27,
    backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center',
  },
  avatarImg: { width: 54, height: 54, borderRadius: 27 },
  avatarText: { color: '#FFFFFF', fontSize: 18, fontFamily: 'Inter_700Bold' },

  threadBody: { flex: 1, minWidth: 0 },
  threadTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 },

  threadName: { fontSize: 14, color: '#1F2937', flex: 1, fontFamily: 'Inter_600SemiBold' },
  threadTime: { fontSize: 12, color: '#9A9A9A', flexShrink: 0, fontFamily: 'Inter_400Regular' },

  threadBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  threadPreview: { fontSize: 13.5, color: '#8E8E8E', flex: 1, fontFamily: 'Inter_400Regular' },

  unreadBadge: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5,
    backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  unreadBadgeText: { color: '#FFFFFF', fontSize: 11, fontFamily: 'Inter_700Bold' },
});
