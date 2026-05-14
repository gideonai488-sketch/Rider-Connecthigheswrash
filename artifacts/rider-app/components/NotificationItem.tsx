import React from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Notification } from '@/types';

export function NotificationItem({ notification, onPress }: { notification: Notification; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.container, !notification.read && styles.unread]}>
      <View style={styles.iconContainer}>
        <Feather name={notification.type === 'order' ? 'package' : 'bell'} size={20} color={notification.read ? '#4A6B8A' : '#005CE6'} />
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
    backgroundColor: '#F4F9FF',
    borderBottomWidth: 1,
    borderBottomColor: '#C5D9F5',
  },
  unread: {
    backgroundColor: '#EDF3FF',
    borderLeftWidth: 3,
    borderLeftColor: '#005CE6',
  },
  iconContainer: {
    marginRight: 16,
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  title: {
    color: '#3A7FBD',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  unreadText: {
    color: '#071929',
    fontWeight: 'bold',
  },
  body: {
    color: '#4A6B8A',
    fontSize: 14,
    marginBottom: 8,
  },
  time: {
    color: '#4A6B8A',
    fontSize: 12,
  },
});