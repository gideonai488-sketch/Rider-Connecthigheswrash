import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams as useExpoParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Keyboard,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatBubble } from '@/components/ChatBubble';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Message, Order, Profile } from '@/types';

interface ParticipantCardProps {
  profile: Profile | null;
  role: 'Customer' | 'Merchant';
}

function AvatarCircle({ profile, size = 44 }: { profile: Profile | null; size?: number }) {
  const initials = profile?.full_name
    ? profile.full_name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';
  if (profile?.avatar_url) {
    return (
      <Image
        source={{ uri: profile.avatar_url }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return (
    <View style={[avatarStyles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[avatarStyles.initials, { fontSize: size * 0.38 }]}>{initials}</Text>
    </View>
  );
}

const avatarStyles = StyleSheet.create({
  circle: { backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#005CE6', fontWeight: '700' },
});

function ParticipantCard({ profile, role }: ParticipantCardProps) {
  const roleColor = role === 'Customer' ? '#00875A' : '#F59E0B';

  const handleCall = () => {
    if (!profile?.phone) return;
    Linking.openURL(`tel:${profile.phone}`);
  };

  return (
    <View style={cardStyles.card}>
      <AvatarCircle profile={profile} size={46} />
      <View style={cardStyles.info}>
        <View style={[cardStyles.roleBadge, { backgroundColor: roleColor + '18' }]}>
          <Text style={[cardStyles.roleText, { color: roleColor }]}>{role}</Text>
        </View>
        <Text style={cardStyles.name} numberOfLines={1}>
          {profile?.full_name ?? 'Loading…'}
        </Text>
        {profile?.phone ? (
          <Text style={cardStyles.phone}>{profile.phone}</Text>
        ) : null}
      </View>
      <Pressable
        style={[cardStyles.callBtn, !profile?.phone && cardStyles.callBtnDisabled]}
        onPress={handleCall}
        disabled={!profile?.phone}
      >
        <Feather name="phone" size={18} color={profile?.phone ? '#005CE6' : '#C5D9F5'} />
      </Pressable>
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
    elevation: 2,
  },
  info: { flex: 1, gap: 2 },
  roleBadge: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 2,
  },
  roleText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  name: { color: '#071929', fontSize: 15, fontWeight: '700' },
  phone: { color: '#4A6B8A', fontSize: 12 },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EDF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callBtnDisabled: { backgroundColor: '#F4F9FF' },
});

export default function ChatScreen() {
  const { orderId } = useExpoParams<{ orderId: string }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const inputRef = useRef<TextInput>(null);
  const [customerProfile, setCustomerProfile] = useState<Profile | null>(null);
  const [merchantProfile, setMerchantProfile] = useState<Profile | null>(null);
  const [showProfiles, setShowProfiles] = useState(true);

  // Fetch order to get customer_id and merchant_id, then fetch their profiles
  useEffect(() => {
    if (!orderId) return;
    const fetchParticipants = async () => {
      const { data: order } = await supabase
        .from('hw_orders')
        .select('customer_id, merchant_id')
        .eq('id', orderId)
        .maybeSingle() as { data: Pick<Order, 'customer_id' | 'merchant_id'> | null };

      if (!order) return;

      const ids = [order.customer_id, order.merchant_id].filter(Boolean) as string[];
      if (ids.length === 0) return;

      const { data: profiles } = await supabase
        .from('profiles')
        .select('*')
        .in('id', ids);

      if (profiles) {
        const cust = profiles.find(p => p.id === order.customer_id) ?? null;
        const merch = profiles.find(p => p.id === order.merchant_id) ?? null;
        setCustomerProfile(cust);
        setMerchantProfile(merch);
      }
    };
    fetchParticipants();
  }, [orderId]);

  // Fetch messages + real-time subscription
  useEffect(() => {
    if (!orderId) return;
    const fetchMsgs = async () => {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .eq('order_id', orderId)
        .order('created_at', { ascending: false });
      if (data) setMessages(data);
    };
    fetchMsgs();
    const sub = supabase
      .channel(`chat_${orderId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `order_id=eq.${orderId}`,
      }, (payload) => {
        setMessages(prev => [payload.new as Message, ...prev]);
      })
      .subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [orderId]);

  const handleSend = async () => {
    if (!input.trim() || !user || !orderId) return;
    const body = input.trim();
    setInput('');
    Keyboard.dismiss();
    await supabase.from('messages').insert({ order_id: orderId, sender_id: user.id, body });
  };

  const hasProfiles = customerProfile || merchantProfile;

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding" keyboardVerticalOffset={90}>
      {/* Participants header */}
      {hasProfiles && (
        <View style={styles.participantsBar}>
          <Pressable style={styles.participantsToggle} onPress={() => setShowProfiles(v => !v)}>
            <Text style={styles.participantsTitle}>People in this chat</Text>
            <Feather name={showProfiles ? 'chevron-up' : 'chevron-down'} size={16} color="#4A6B8A" />
          </Pressable>
          {showProfiles && (
            <View style={styles.cards}>
              {customerProfile !== undefined && (
                <ParticipantCard profile={customerProfile} role="Customer" />
              )}
              {merchantProfile !== undefined && (
                <ParticipantCard profile={merchantProfile} role="Merchant" />
              )}
            </View>
          )}
        </View>
      )}

      <FlatList
        data={messages}
        inverted
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <ChatBubble message={item} isMe={item.sender_id === user?.id} />
        )}
        contentContainerStyle={styles.list}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      />

      <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder="Type a message…"
          placeholderTextColor="#4A6B8A"
          value={input}
          onChangeText={setInput}
          multiline
        />
        <Pressable style={styles.sendBtn} onPress={handleSend} disabled={!input.trim()}>
          <Feather name="send" size={20} color={input.trim() ? '#FFF' : '#4A6B8A'} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },

  participantsBar: {
    backgroundColor: '#F4F9FF',
    borderBottomWidth: 1,
    borderBottomColor: '#C5D9F5',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  participantsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  participantsTitle: { color: '#4A6B8A', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  cards: { gap: 8 },

  list: { padding: 16 },
  inputContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#F4F9FF',
    borderTopWidth: 1,
    borderTopColor: '#C5D9F5',
    alignItems: 'flex-end',
    gap: 12,
  },
  input: {
    flex: 1,
    backgroundColor: '#EDF3FF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    color: '#071929',
    fontSize: 16,
    maxHeight: 100,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#005CE6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
});
