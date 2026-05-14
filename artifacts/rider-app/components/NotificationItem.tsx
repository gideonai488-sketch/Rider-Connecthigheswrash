import React from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Notification } from '@/types';

export function NotificationItem({ notification, onPress }: { notification: Notification; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.container, !notification.read && styles.unread]}>
      <View style={styles.iconContainer}>
        <Feather name={notification.type === 'order' ? 'package' : 'bell'} size={20} color={notification.read ? '#4A8AAA' : '#00BFFF'} />
      </View>
      <View style={styles.content}>
        <Text style={[styles.title, !notification.read && styles.unreadText]}>{notification.title}</Text>
        <Text style={styles.body} numberOfLines={2}>{notification.body}</Text>
        <Text style={styles.time}>{new Date(notification.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#051828',
    borderBottomWidth: 1,
    borderBottomColor: '#0D3362',
  },
  unread: {
    backgroundColor: '#071E3A',
    borderLeftWidth: 3,
    borderLeftColor: '#00BFFF',
  },
  iconContainer: {
    marginRight: 16,
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  title: {
    color: '#A0C8E0',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  unreadText: {
    color: '#EEF5FF',
    fontWeight: 'bold',
  },
  body: {
    color: '#4A8AAA',
    fontSize: 14,
    marginBottom: 8,
  },
  time: {
    color: '#4A8AAA',
    fontSize: 12,
  },
});