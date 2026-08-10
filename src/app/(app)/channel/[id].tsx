import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as WebBrowser from 'expo-web-browser';
import { Audio } from 'expo-av';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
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

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

// Attachments are encoded inside the existing text column as
// [[att:<kind>:<safe-filename>:<url>]] so no schema migration is needed.
type AttachmentKind = 'image' | 'audio' | 'file';
type Attachment = { kind: AttachmentKind; name: string; url: string };

function encodeAttachment(kind: AttachmentKind, name: string, url: string): string {
  return `[[att:${kind}:${name}:${url}]]`;
}

function parseAttachment(text: string): Attachment | null {
  const m = /^\[\[att:(image|audio|file):([^:]*):(.+)\]\]$/.exec(text);
  if (!m) return null;
  return { kind: m[1] as AttachmentKind, name: m[2], url: m[3] };
}

// Double-tap likes are stored as hidden marker messages so no schema change
// is needed: [[like:<message-uuid>]] / [[unlike:<message-uuid>]]
function parseReaction(text: string): { action: 'like' | 'unlike'; target: string } | null {
  const m = /^\[\[(like|unlike):([0-9a-fA-F-]{36})\]\]$/.exec(text);
  if (!m) return null;
  return { action: m[1] as 'like' | 'unlike', target: m[2] };
}

// RN's Alert renders nothing on web — route through the browser dialog there
function notify(title: string, msg: string) {
  if (Platform.OS === 'web') { (globalThis as any).alert?.(`${title}\n\n${msg}`); return; }
  Alert.alert(title, msg);
}

// ─── Composer / bubble icons ─────────────────────────────────────────────────

function CameraIcon({ color = '#4B5563', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 7.5h3.2L9 5h6l1.8 2.5H20a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 20.5H4A1.5 1.5 0 0 1 2.5 19V9A1.5 1.5 0 0 1 4 7.5z" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
      <Circle cx="12" cy="13.5" r="3.4" stroke={color} strokeWidth={1.7} />
    </Svg>
  );
}

function PaperclipIcon({ color = '#4B5563', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M20.5 11.5l-8.2 8.2a5.3 5.3 0 0 1-7.5-7.5l8.5-8.5a3.6 3.6 0 0 1 5.1 5.1l-8.5 8.5a1.9 1.9 0 0 1-2.7-2.7l7.8-7.8" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function MicIcon({ color = '#4B5563', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="9.2" y="2.8" width="5.6" height="11.4" rx="2.8" stroke={color} strokeWidth={1.7} />
      <Path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M12 18v3.2M8.8 21.2h6.4" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

function StopIcon({ color = '#DC2626', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6.5" y="6.5" width="11" height="11" rx="2" fill={color} />
    </Svg>
  );
}

function PlayIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 5.3v13.4c0 .8.9 1.3 1.6.9l10.5-6.7c.6-.4.6-1.4 0-1.8L9.6 4.4c-.7-.4-1.6.1-1.6.9z" fill={color} />
    </Svg>
  );
}

function PauseIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="7" y="5.5" width="3.4" height="13" rx="1.7" fill={color} />
      <Rect x="13.6" y="5.5" width="3.4" height="13" rx="1.7" fill={color} />
    </Svg>
  );
}

function FileIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6.5 3h7L18.5 8v12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M13.5 3v5h5" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  );
}

type Conversation = {
  id: string;
  client_id: string;
  professional_user_id: string;
  professional_id: string | null;
  professional_name: string | null;
  client_name: string | null;
};

export default function ChannelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  function goBack() {
    if (router.canGoBack()) router.back();
    else router.navigate('/messages' as any);
  }
  const { user } = useAuth();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [pendingVoice, setPendingVoice] = useState<{ uri: string; mime: string; name: string } | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const lastTapRef = useRef<Record<string, number>>({});

  // Split hidden reaction markers out of the message list and aggregate likes
  const { visibleMessages, likes } = useMemo(() => {
    const likeState: Record<string, Record<string, boolean>> = {};
    for (let i = messages.length - 1; i >= 0; i--) {
      const r = parseReaction(messages[i].text);
      if (r) {
        likeState[r.target] = likeState[r.target] ?? {};
        likeState[r.target][messages[i].sender_id] = r.action === 'like';
      }
    }
    const real = messages.filter((m) => !parseReaction(m.text));
    const counts: Record<string, { count: number; mine: boolean }> = {};
    for (const [target, users] of Object.entries(likeState)) {
      const likers = Object.entries(users).filter(([, liked]) => liked).map(([uid]) => uid);
      if (likers.length > 0) {
        counts[target] = { count: likers.length, mine: user ? users[user.id] === true : false };
      }
    }
    return { visibleMessages: real, likes: counts };
  }, [messages, user?.id]);

  async function toggleLike(m: Message) {
    if (!user) return;
    const marker = `[[${likes[m.id]?.mine ? 'unlike' : 'like'}:${m.id}]]`;
    // Optimistic local row; the realtime INSERT event delivers the real one
    setMessages((prev) => [
      { id: `tmp-${Date.now()}`, conversation_id: id as string, sender_id: user.id, text: marker, created_at: new Date().toISOString() },
      ...prev,
    ]);
    await supabase.from('messages').insert({ conversation_id: id, sender_id: user.id, text: marker });
  }

  function handleBubbleTap(m: Message) {
    const now = Date.now();
    const last = lastTapRef.current[m.id] ?? 0;
    lastTapRef.current[m.id] = now;
    if (now - last < 300) toggleLike(m);
  }

  useEffect(() => {
    return () => { soundRef.current?.unloadAsync(); };
  }, []);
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

  async function touchConversationAndNotify(preview: string) {
    await supabase.from('conversations').update({
      last_message: preview,
      last_message_at: new Date().toISOString(),
    }).eq('id', id);

    if (conversation && user) {
      const recipientId = user.id === conversation.client_id
        ? conversation.professional_user_id
        : conversation.client_id;
      const senderName = user.id === conversation.client_id
        ? (conversation.client_name ?? 'Someone')
        : (conversation.professional_name ?? 'Someone');
      sendPush(recipientId, senderName, preview, { screen: 'channel', id: id as string });
    }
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
    await touchConversationAndNotify(msgText);

    setSending(false);
  }

  async function readUriBytes(uri: string): Promise<Uint8Array> {
    if (Platform.OS === 'web') {
      const res = await fetch(uri);
      return new Uint8Array(await res.arrayBuffer());
    }
    const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' as any });
    const binaryStr = atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
    return bytes;
  }

  async function uploadAndSend(uri: string, filename: string, mime: string) {
    if (!user) return;
    setUploading(true);
    try {
      const bytes = await readUriBytes(uri);
      if (bytes.length > MAX_ATTACHMENT_BYTES) {
        notify('Too large', 'Attachments are limited to 10 MB.');
        setUploading(false);
        return;
      }
      const safeName = filename.replace(/[^A-Za-z0-9._-]/g, '_');
      const path = `chat/${id}/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage.from('Avatars')
        .upload(path, bytes, { contentType: mime, upsert: false });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('Avatars').getPublicUrl(path);

      const kind: AttachmentKind = mime.startsWith('image/') ? 'image' : mime.startsWith('audio/') ? 'audio' : 'file';
      const preview = kind === 'image' ? 'Photo' : kind === 'audio' ? 'Voice memo' : filename;
      const { error: msgErr } = await supabase.from('messages').insert({
        conversation_id: id,
        sender_id: user.id,
        text: encodeAttachment(kind, safeName, urlData.publicUrl),
      });
      if (msgErr) throw msgErr;
      await touchConversationAndNotify(preview);
    } catch (e: any) {
      console.warn('[attachment]', e?.message);
      notify('Upload failed', e?.message ?? 'Could not send attachment');
    }
    setUploading(false);
  }

  async function pickPhoto() {
    if (uploading) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { notify('Permission required', 'Please allow photo library access.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) return;
    const name = asset.fileName ?? `photo_${Date.now()}.jpg`;
    await uploadAndSend(asset.uri, name, asset.mimeType ?? 'image/jpeg');
  }

  async function pickFile() {
    if (uploading) return;
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) return;
    await uploadAndSend(asset.uri, asset.name ?? `file_${Date.now()}`, asset.mimeType ?? 'application/octet-stream');
  }

  async function toggleRecording() {
    if (uploading) return;
    if (recording) {
      // Stop and hold for preview — sending happens from the preview bar
      try {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        setRecording(null);
        if (uri) {
          const ext = Platform.OS === 'web' ? 'webm' : 'm4a';
          const mime = Platform.OS === 'web' ? 'audio/webm' : 'audio/m4a';
          setPendingVoice({ uri, mime, name: `voice_${Date.now()}.${ext}` });
        }
      } catch (e: any) {
        console.warn('[voice]', e?.message);
        setRecording(null);
      }
      return;
    }
    // Start recording
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') { notify('Permission required', 'Please allow microphone access.'); return; }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(rec);
    } catch (e: any) {
      console.warn('[voice]', e?.message);
      notify('Recording failed', e?.message ?? 'Could not start recording');
    }
  }

  async function togglePlay(msgId: string, url: string) {
    if (playingId === msgId) {
      await soundRef.current?.unloadAsync();
      soundRef.current = null;
      setPlayingId(null);
      return;
    }
    if (soundRef.current) {
      await soundRef.current.unloadAsync();
      soundRef.current = null;
    }
    try {
      const { sound } = await Audio.Sound.createAsync({ uri: url }, { shouldPlay: true });
      soundRef.current = sound;
      setPlayingId(msgId);
      sound.setOnPlaybackStatusUpdate((st: any) => {
        if (st.didJustFinish) {
          setPlayingId(null);
          sound.unloadAsync();
          soundRef.current = null;
        }
      });
    } catch (e: any) {
      notify('Playback failed', e?.message ?? 'Could not play voice memo');
    }
  }

  const otherName = conversation
    ? (user?.id === conversation.client_id ? conversation.professional_name : conversation.client_name) ?? 'Chat'
    : 'Chat';

  // The other party only has a viewable profile page when they're the professional
  const otherIsProfessional = !!conversation && user?.id === conversation.client_id && !!conversation.professional_id;

  function openOtherProfile() {
    if (!conversation?.professional_id) return;
    router.push({ pathname: '/professional/[id]', params: { id: conversation.professional_id } } as any);
  }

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
        <TouchableOpacity onPress={goBack} hitSlop={12} style={s.backBtn}>
          <Text style={s.back}>←</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={s.headerIdentity}
          activeOpacity={otherIsProfessional ? 0.7 : 1}
          disabled={!otherIsProfessional}
          onPress={openOtherProfile}>
          <View style={s.headerAvatar}>
            <Text style={s.headerAvatarText}>{otherName[0]?.toUpperCase() ?? '?'}</Text>
          </View>
          <Text style={s.headerName} numberOfLines={1}>{otherName}</Text>
        </TouchableOpacity>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={s.center}><ActivityIndicator color="#111111" /></View>
      ) : (
        <FlatList
          ref={flatRef}
          data={visibleMessages}
          keyExtractor={(m) => m.id}
          inverted
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: m }) => {
            const mine = m.sender_id === user?.id;
            const att = parseAttachment(m.text);
            const inkColor = mine ? '#FFFFFF' : '#111111';
            return (
              <View style={[s.msgRow, mine ? s.msgRowMine : s.msgRowTheirs]}>
                <TouchableOpacity activeOpacity={0.92} onPress={() => handleBubbleTap(m)}>
                <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleTheirs, att?.kind === 'image' && s.bubbleImage]}>
                  {att?.kind === 'image' ? (
                    <TouchableOpacity activeOpacity={0.85} onPress={() => WebBrowser.openBrowserAsync(att.url)}>
                      <Image source={{ uri: att.url }} style={s.attachmentImage} resizeMode="cover" />
                    </TouchableOpacity>
                  ) : null}
                  {att?.kind === 'audio' ? (
                    <TouchableOpacity style={s.fileRow} activeOpacity={0.7} onPress={() => togglePlay(m.id, att.url)}>
                      {playingId === m.id ? <PauseIcon color={inkColor} /> : <PlayIcon color={inkColor} />}
                      <Text style={[s.audioLabel, mine ? s.bubbleTextMine : s.bubbleTextTheirs]}>Voice memo</Text>
                    </TouchableOpacity>
                  ) : null}
                  {att?.kind === 'file' ? (
                    <TouchableOpacity
                      style={s.fileRow}
                      activeOpacity={0.7}
                      onPress={() => WebBrowser.openBrowserAsync(att.url)}>
                      <FileIcon color={inkColor} />
                      <Text style={[s.fileName, mine ? s.bubbleTextMine : s.bubbleTextTheirs]} numberOfLines={2}>
                        {att.name || 'Attachment'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {!att && m.text ? (
                    <Text style={[s.bubbleText, mine ? s.bubbleTextMine : s.bubbleTextTheirs]}>
                      {m.text}
                    </Text>
                  ) : null}
                  <Text style={[s.bubbleTime, mine ? s.bubbleTimeMine : s.bubbleTimeTheirs, att?.kind === 'image' && s.bubbleTimeOnImage]}>
                    {formatTime(m.created_at)}
                  </Text>
                </View>
                {likes[m.id] && (
                  <View style={[s.likePill, mine ? s.likePillMine : s.likePillTheirs]}>
                    <Text style={s.likeHeart}>♥{likes[m.id].count > 1 ? ` ${likes[m.id].count}` : ''}</Text>
                  </View>
                )}
                </TouchableOpacity>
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

      {/* Voice memo preview — listen before sending */}
      {pendingVoice && (
        <View style={s.voicePreview}>
          <TouchableOpacity
            onPress={() => togglePlay('pending-voice', pendingVoice.uri)}
            hitSlop={8}
            activeOpacity={0.7}>
            {playingId === 'pending-voice' ? <PauseIcon color="#111111" size={20} /> : <PlayIcon color="#111111" size={20} />}
          </TouchableOpacity>
          <Text style={s.voicePreviewLabel}>Voice memo — tap play to listen</Text>
          <TouchableOpacity
            style={s.voiceSendBtn}
            activeOpacity={0.85}
            onPress={async () => {
              const pv = pendingVoice;
              setPendingVoice(null);
              if (soundRef.current) { await soundRef.current.unloadAsync(); soundRef.current = null; setPlayingId(null); }
              if (pv) await uploadAndSend(pv.uri, pv.name, pv.mime);
            }}>
            <Text style={s.voiceSendText}>Send</Text>
          </TouchableOpacity>
          <TouchableOpacity
            hitSlop={10}
            activeOpacity={0.7}
            onPress={async () => {
              if (soundRef.current) { await soundRef.current.unloadAsync(); soundRef.current = null; setPlayingId(null); }
              setPendingVoice(null);
            }}>
            <Text style={s.voiceDiscard}>✕</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Input */}
      <View style={s.inputRow}>
        <TouchableOpacity style={s.attachBtn} onPress={pickPhoto} disabled={uploading || !!recording} activeOpacity={0.7}>
          {uploading ? <ActivityIndicator size="small" color="#111111" /> : <CameraIcon />}
        </TouchableOpacity>
        <TouchableOpacity style={s.attachBtn} onPress={pickFile} disabled={uploading || !!recording} activeOpacity={0.7}>
          <PaperclipIcon />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.attachBtn, recording && s.attachBtnRecording]}
          onPress={toggleRecording}
          disabled={uploading}
          activeOpacity={0.7}>
          {recording ? <StopIcon /> : <MicIcon />}
        </TouchableOpacity>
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
  headerIdentity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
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

  bubble: { maxWidth: '88%', borderRadius: 18, paddingHorizontal: 13, paddingVertical: 8 },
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
    paddingHorizontal: 12, paddingVertical: 6, gap: 6,
  },
  input: {
    flex: 1, backgroundColor: '#F5F5F5', borderRadius: 15,
    paddingHorizontal: 13, paddingVertical: 5, minHeight: 30,
    fontSize: 13.5, color: '#111111', maxHeight: 90,
    borderWidth: 1, borderColor: '#EBEBEB',
  },
  sendBtn: {
    width: 30, height: 30, borderRadius: 15, marginBottom: 1,
    backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: '#CCCCCC' },
  sendBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginTop: -1 },

  attachBtn: { width: 30, height: 32, alignItems: 'center', justifyContent: 'center' },
  attachBtnText: { fontSize: 19 },
  attachBtnRecording: { backgroundColor: '#FEE2E2', borderRadius: 20 },
  audioLabel: { fontSize: 14, flexShrink: 1 },

  bubbleImage: { padding: 4, overflow: 'hidden' },
  attachmentImage: { width: 220, height: 220, borderRadius: 14, backgroundColor: '#EBEBEB' },
  bubbleTimeOnImage: { position: 'absolute', bottom: 10, right: 12, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },

  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2, maxWidth: 220 },
  fileIcon: { fontSize: 18 },
  fileName: { fontSize: 14, textDecorationLine: 'underline', flexShrink: 1 },

  likePill: {
    position: 'absolute', bottom: -7,
    backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2,
    borderWidth: 1, borderColor: '#EBEBEB',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 3, elevation: 2,
  },
  likePillMine: { left: -6 },
  likePillTheirs: { right: -6 },
  likeHeart: { fontSize: 10.5, color: '#E0245E', fontWeight: '700' },

  voicePreview: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#EBEBEB',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  voicePreviewLabel: { flex: 1, fontSize: 13, color: '#374151' },
  voiceSendBtn: { backgroundColor: '#101828', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 },
  voiceSendText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  voiceDiscard: { fontSize: 16, color: '#9CA3AF', paddingHorizontal: 2 },
});
