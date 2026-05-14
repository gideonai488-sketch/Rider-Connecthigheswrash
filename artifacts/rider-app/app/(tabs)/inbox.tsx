import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, RefreshControl } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Notification } from '@/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NotificationItem } from '@/components/NotificationItem';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

export default function InboxScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifs = async () => {
    if (!user) return;
    const { data } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    if (data) setNotifications(data);
  };

  useEffect(() => {
    fetchNotifs();
    if (user) {
      const sub = supabase.channel('notifs_inbox')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, (payload) => {
          if (payload.new && (payload.new as Record<string, unknown>)['type'] === 'order') {
            triggerRingtone();
          }
          fetchNotifs();
        }).subscribe();
      return () => { supabase.removeChannel(sub); };
    }
  }, [user]);

  const triggerRingtone = () => {
    let count = 0;
    const interval = setInterval(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      count++;
      if (count > 6) clearInterval(interval);
    }, 500);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchNotifs();
    setRefreshing(false);
  };

  const handleRead = async (id: string, read: boolean) => {
    if (read) return;
    await supabase.from('notifications').update({ read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Inbox</Text>
      </View>

      <FlatList
        data={notifications}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <NotificationItem notification={item} onPress={() => handleRead(item.id, item.read)} />}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#005CE6" />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="bell-off" size={48} color="#C5D9F5" style={styles.emptyIcon} />
            <Text style={styles.emptyTitle}>All caught up</Text>
            <Text style={styles.emptyText}>You don't have any new notifications.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { padding: 24, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#071929' },
  emptyState: { alignItems: 'center', justifyContent: 'center', padding: 40, marginTop: 40 },
  emptyIcon: { marginBottom: 16 },
  emptyTitle: { color: '#071929', fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  emptyText: { color: '#4A6B8A', textAlign: 'center' },
});