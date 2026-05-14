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
          colors={['#22C55E', '#16A34A']}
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
    backgroundColor: '#1A1C35',
    borderWidth: 1,
    borderColor: '#1E2040',
  },
  textOn: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
    letterSpacing: 1,
  },
  textOff: {
    color: '#7B7E99',
    fontWeight: 'bold',
    fontSize: 14,
    letterSpacing: 1,
  },
});