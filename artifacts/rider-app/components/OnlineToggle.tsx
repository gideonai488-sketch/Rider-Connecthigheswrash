import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

interface Props {
  isOnline: boolean;
  onToggle: () => Promise<void>;
}

export function OnlineToggle({ isOnline, onToggle }: Props) {
  const [loading, setLoading] = useState(false);

  const handlePress = async () => {
    if (loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    await onToggle();
    setLoading(false);
  };

  return (
    <Pressable onPress={handlePress} style={styles.container}>
      {isOnline ? (
        <LinearGradient
          colors={['#00875A', '#007A50']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.pill}
        >
          {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.textOn}>ONLINE</Text>}
        </LinearGradient>
      ) : (
        <View style={styles.pillOff}>
          {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.textOff}>OFFLINE</Text>}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  pill: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOff: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EDF3FF',
    borderWidth: 1,
    borderColor: '#C5D9F5',
  },
  textOn: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
    letterSpacing: 1,
  },
  textOff: {
    color: '#4A6B8A',
    fontWeight: 'bold',
    fontSize: 14,
    letterSpacing: 1,
  },
});