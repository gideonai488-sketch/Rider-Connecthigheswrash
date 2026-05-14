import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, TextInput, Pressable, FlatList, Keyboard } from 'react-native';
import { useLocalSearchParams } from 'react-native-router-flux';
import { useLocalSearchParams as useExpoParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Message } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { ChatBubble } from '@/components/ChatBubble';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ChatScreen() {
  const { orderId } = useExpoParams<{ orderId: string }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!orderId) return;
    const fetchMsgs = async () => {
      const { data } = await supabase.from('messages').select('*').eq('order_id', orderId).order('created_at', { ascending: false });
      if (data) setMessages(data);
    };
    fetchMsgs();
    const sub = supabase.channel(`chat_${orderId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `order_id=eq.${orderId}` }, (payload) => {
        setMessages(prev => [payload.new as Message, ...prev]);
      }).subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [orderId]);

  const handleSend = async () => {
    if (!input.trim() || !user || !orderId) return;
    const body = input.trim();
    setInput('');
    Keyboard.dismiss();
    await supabase.from('messages').insert({ order_id: orderId, sender_id: user.id, body });
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding" keyboardVerticalOffset={90}>
      <FlatList
        data={messages}
        inverted
        keyExtractor={item => item.id}
        renderItem={({ item }) => <ChatBubble message={item} isMe={item.sender_id === user?.id} />}
        contentContainerStyle={styles.list}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      />
      <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder="Type a message..."
          placeholderTextColor="#7B7E99"
          value={input}
          onChangeText={setInput}
          multiline
        />
        <Pressable style={styles.sendBtn} onPress={handleSend} disabled={!input.trim()}>
          <Feather name="send" size={20} color={input.trim() ? '#FFF' : '#7B7E99'} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0E1A' },
  list: { padding: 16 },
  inputContainer: { flexDirection: 'row', padding: 16, backgroundColor: '#141525', borderTopWidth: 1, borderTopColor: '#1E2040', alignItems: 'flex-end', gap: 12 },
  input: { flex: 1, backgroundColor: '#1A1C35', borderRadius: 20, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, color: '#F0F0FA', fontSize: 16, maxHeight: 100 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6C6FF5', alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
});