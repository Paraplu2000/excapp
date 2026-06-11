import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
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

export default function MessagesScreen() {
  const { user } = useAuth();
  const { setUnreadMessages } = useUnread();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [readMap, setReadMap] = useState<Record<string, string>>({});
  const [photoMap, setPhotoMap] = useState<Record<string, string>>({});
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
    setReadMap(prev => {
      const next = { ...prev };
      for (const r of readsRes.data ?? []) {
        const existing = prev[r.conversation_id];
        if (!existing || new Date(r.last_read_at) > new Date(existing)) {
          next[r.conversation_id] = r.last_read_at;
        }
      }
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
    if (days === 0) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (days === 1) return 'Yesterday';
    if (days < 7) return d.toLocaleDateString('en-GB', { weekday: 'short' });
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  function openConversation(c: Conversation) {
    setReadMap(prev => ({ ...prev, [c.id]: new Date().toISOString() }));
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

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Messages</Text>
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator color="#111111" /></View>
      ) : conversations.length === 0 ? (
        <View style={s.center}>
          <Text style={s.emptyIcon}>💬</Text>
          <Text style={s.emptyTitle}>No conversations yet</Text>
          <Text style={s.emptySub}>Tap "Send Message" on a professional's profile to start a chat</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {conversations.map((c) => {
            const name = otherName(c);
            const uid = otherUserId(c);
            const photo = photoMap[uid];
            const unread = isUnread(c);
            return (
              <TouchableOpacity
                key={c.id}
                style={[s.thread, unread && s.threadUnread]}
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
                  {unread && <View style={s.avatarBadge} />}
                </View>
                <View style={s.threadBody}>
                  <View style={s.threadTop}>
                    <Text style={[s.threadName, unread && s.threadNameUnread]} numberOfLines={1}>{name}</Text>
                    <Text style={[s.threadTime, unread && s.threadTimeUnread]}>
                      {formatTime(c.last_message_at)}
                    </Text>
                  </View>
                  <Text style={[s.threadPreview, unread && s.threadPreviewUnread]} numberOfLines={1}>
                    {c.last_message ?? 'No messages yet'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const BLUE = '#208AEF';

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: 60 },
  header: { paddingHorizontal: 20, marginBottom: 20 },
  title: { fontSize: 26, fontWeight: '800', color: '#111111', letterSpacing: -0.5 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emptyIcon: { fontSize: 44, marginBottom: 14 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#111111', marginBottom: 6, textAlign: 'center' },
  emptySub: { fontSize: 13, color: '#999999', textAlign: 'center', lineHeight: 19 },

  thread: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#F0F0F0', gap: 12,
  },
  threadUnread: { backgroundColor: '#EFF6FF' },

  avatarWrap: { position: 'relative', flexShrink: 0 },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center',
  },
  avatarImg: { width: 48, height: 48, borderRadius: 24 },
  avatarBadge: {
    position: 'absolute', top: 0, right: 0,
    width: 14, height: 14, borderRadius: 7,
    backgroundColor: BLUE, borderWidth: 2, borderColor: '#EFF6FF',
  },
  avatarText: { color: '#FFFFFF', fontWeight: '700', fontSize: 17 },

  threadBody: { flex: 1, minWidth: 0 },
  threadTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3, gap: 8 },

  threadName: { fontSize: 15, color: '#111111', fontWeight: '500', flex: 1 },
  threadNameUnread: { fontWeight: '800' },

  threadTime: { fontSize: 11, color: '#AAAAAA', flexShrink: 0 },
  threadTimeUnread: { color: BLUE, fontWeight: '600' },

  threadPreview: { fontSize: 13, color: '#AAAAAA' },
  threadPreviewUnread: { color: '#111111', fontWeight: '600' },
});
