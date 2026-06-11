import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/auth';
import { sendPush } from '../../../lib/notifications';

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  text: string;
  created_at: string;
};

type Conversation = {
  id: string;
  client_id: string;
  professional_user_id: string;
  professional_name: string | null;
  client_name: string | null;
};

export default function ChannelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const flatRef = useRef<FlatList>(null);

  useEffect(() => {
    loadConversation();
    loadMessages();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const ch = supabase
      .channel(`msgs-${id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `conversation_id=eq.${id}`,
      }, (payload) => {
        const msg = payload.new as Message;
        setMessages((prev) => [msg, ...prev]);
        markRead();
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]);

  async function markRead() {
    if (!user || !id) return;
    const { error } = await supabase.from('conversation_reads').upsert(
      { conversation_id: id, user_id: user.id, last_read_at: new Date().toISOString() },
      { onConflict: 'conversation_id,user_id' },
    );
    if (error) console.warn('[markRead]', error.message);
  }

  async function loadConversation() {
    const [convRes] = await Promise.all([
      supabase.from('conversations').select('*').eq('id', id).single(),
      markRead(),
    ]);
    if (convRes.data) setConversation(convRes.data);
  }

  async function loadMessages() {
    setLoading(true);
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(100);
    setMessages(data ?? []);
    setLoading(false);
  }

  async function sendMessage() {
    const msgText = text.trim();
    if (!msgText || !user || sending) return;
    setSending(true);
    setText('');

    await supabase.from('messages').insert({
      conversation_id: id,
      sender_id: user.id,
      text: msgText,
    });

    await supabase.from('conversations').update({
      last_message: msgText,
      last_message_at: new Date().toISOString(),
    }).eq('id', id);

    if (conversation) {
      const recipientId = user.id === conversation.client_id
        ? conversation.professional_user_id
        : conversation.client_id;
      const senderName = user.id === conversation.client_id
        ? (conversation.client_name ?? 'Someone')
        : (conversation.professional_name ?? 'Someone');
      sendPush(recipientId, senderName, msgText, { screen: 'channel', id: id as string });
    }

    setSending(false);
  }

  const otherName = conversation
    ? (user?.id === conversation.client_id ? conversation.professional_name : conversation.client_name) ?? 'Chat'
    : 'Chat';

  function formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.navigate('/messages' as any)} hitSlop={12} style={s.backBtn}>
          <Text style={s.back}>←</Text>
        </TouchableOpacity>
        <View style={s.headerAvatar}>
          <Text style={s.headerAvatarText}>{otherName[0]?.toUpperCase() ?? '?'}</Text>
        </View>
        <Text style={s.headerName} numberOfLines={1}>{otherName}</Text>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={s.center}><ActivityIndicator color="#111111" /></View>
      ) : (
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(m) => m.id}
          inverted
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: m }) => {
            const mine = m.sender_id === user?.id;
            return (
              <View style={[s.msgRow, mine ? s.msgRowMine : s.msgRowTheirs]}>
                <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleTheirs]}>
                  <Text style={[s.bubbleText, mine ? s.bubbleTextMine : s.bubbleTextTheirs]}>
                    {m.text}
                  </Text>
                  <Text style={[s.bubbleTime, mine ? s.bubbleTimeMine : s.bubbleTimeTheirs]}>
                    {formatTime(m.created_at)}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={s.emptyWrap}>
              <Text style={s.emptyText}>No messages yet. Say hello!</Text>
            </View>
          }
        />
      )}

      {/* Input */}
      <View style={s.inputRow}>
        <TextInput
          style={s.input}
          value={text}
          onChangeText={setText}
          placeholder="Type a message…"
          placeholderTextColor="#BBBBBB"
          multiline
          maxLength={1000}
          returnKeyType="default"
        />
        <TouchableOpacity
          style={[s.sendBtn, (!text.trim() || sending) && s.sendBtnDisabled]}
          onPress={sendMessage}
          disabled={!text.trim() || sending}
          activeOpacity={0.8}>
          <Text style={s.sendBtnText}>↑</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 60, paddingBottom: 14,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#EBEBEB', gap: 10,
  },
  backBtn: { paddingRight: 4 },
  back: { fontSize: 22, color: '#111111', fontWeight: '600' },
  headerAvatar: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center',
  },
  headerAvatarText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  headerName: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111111' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  listContent: { paddingHorizontal: 16, paddingVertical: 12 },

  msgRow: { marginBottom: 8, flexDirection: 'row' },
  msgRowMine: { justifyContent: 'flex-end' },
  msgRowTheirs: { justifyContent: 'flex-start' },

  bubble: { maxWidth: '78%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 },
  bubbleMine: { backgroundColor: '#111111', borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#FFFFFF', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#EBEBEB' },

  bubbleText: { fontSize: 15, lineHeight: 21 },
  bubbleTextMine: { color: '#FFFFFF' },
  bubbleTextTheirs: { color: '#111111' },

  bubbleTime: { fontSize: 10, marginTop: 4 },
  bubbleTimeMine: { color: 'rgba(255,255,255,0.55)', textAlign: 'right' },
  bubbleTimeTheirs: { color: '#BBBBBB' },

  emptyWrap: { flex: 1, alignItems: 'center', paddingTop: 60 },
  emptyText: { color: '#AAAAAA', fontSize: 14 },

  inputRow: {
    flexDirection: 'row', alignItems: 'flex-end',
    backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#EBEBEB',
    paddingHorizontal: 12, paddingVertical: 10, gap: 8,
  },
  input: {
    flex: 1, backgroundColor: '#F5F5F5', borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 15, color: '#111111', maxHeight: 120,
    borderWidth: 1, borderColor: '#EBEBEB',
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: '#CCCCCC' },
  sendBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginTop: -1 },
});
