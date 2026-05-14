import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Message } from '@/types';

export function ChatBubble({ message, isMe }: { message: Message; isMe: boolean }) {
  return (
    <View style={[styles.container, isMe ? styles.rightContainer : styles.leftContainer]}>
      {!isMe && <Text style={styles.senderLabel}>User</Text>}
      <View style={[styles.bubble, isMe ? styles.rightBubble : styles.leftBubble]}>
        <Text style={[styles.text, isMe ? styles.rightText : styles.leftText]}>{message.body}</Text>
      </View>
      <Text style={styles.time}>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
    maxWidth: '80%',
  },
  leftContainer: {
    alignSelf: 'flex-start',
  },
  rightContainer: {
    alignSelf: 'flex-end',
  },
  senderLabel: {
    color: '#7B7E99',
    fontSize: 10,
    marginBottom: 2,
    marginLeft: 4,
  },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
  },
  leftBubble: {
    backgroundColor: '#1A1C35',
    borderTopLeftRadius: 4,
  },
  rightBubble: {
    backgroundColor: '#6C6FF5',
    borderTopRightRadius: 4,
  },
  text: {
    fontSize: 15,
  },
  leftText: {
    color: '#F0F0FA',
  },
  rightText: {
    color: '#FFFFFF',
  },
  time: {
    color: '#7B7E99',
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
});