import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { COLORS } from '../theme';

const isWeb = Platform.OS === 'web';
let Audio;
if (!isWeb) {
  ({ Audio } = require('expo-av'));
}

export default function MediaCard({ item, onDelete }) {
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(null);
  const [loading, setLoading] = useState(false);

  const capturedAt = item.capturedAt?.toDate?.() || new Date();

  async function togglePlayback() {
    if (isWeb) {
      Alert.alert('Mobile only', 'Voice playback is available in the Expo Go mobile app.');
      return;
    }
    if (loading) return;

    if (playing && sound) {
      await sound.stopAsync();
      await sound.unloadAsync();
      setSound(null);
      setPlaying(false);
      return;
    }

    setLoading(true);
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: item.url },
        { shouldPlay: true }
      );
      setSound(newSound);
      setPlaying(true);
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          newSound.unloadAsync();
          setSound(null);
          setPlaying(false);
        }
      });
    } catch {
      Alert.alert('Error', 'Could not play voice note.');
    } finally {
      setLoading(false);
    }
  }

  function confirmDelete() {
    Alert.alert('Delete', 'Remove this item from the job?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete?.(item) },
    ]);
  }

  if (item.type === 'photo') {
    return (
      <View style={styles.card}>
        <Image source={{ uri: item.url }} style={styles.photo} resizeMode="cover" />
        {item.note ? (
          <Text style={styles.note} numberOfLines={2}>
            {item.note}
          </Text>
        ) : null}
        <View style={styles.footer}>
          <Ionicons name="camera-outline" size={13} color={COLORS.textMuted} />
          <Text style={styles.time}>{format(capturedAt, 'dd MMM, HH:mm')}</Text>
          <TouchableOpacity onPress={confirmDelete} style={styles.deleteBtn}>
            <Ionicons name="trash-outline" size={16} color={COLORS.red} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <TouchableOpacity style={styles.voiceRow} onPress={togglePlayback} activeOpacity={0.8}>
        <View style={[styles.playBtn, playing && styles.playBtnActive]}>
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Ionicons name={playing ? 'stop' : 'play'} size={22} color={COLORS.white} />
          )}
        </View>
        <View style={styles.voiceInfo}>
          <Text style={styles.voiceLabel}>Voice Note</Text>
          {item.duration ? (
            <Text style={styles.duration}>{Math.round(item.duration)}s</Text>
          ) : null}
          <View style={styles.waveform}>
            {[...Array(12)].map((_, i) => (
              <View
                key={i}
                style={[
                  styles.waveBar,
                  { height: 6 + Math.sin(i * 1.2) * 10 + 10 },
                  playing && styles.waveBarActive,
                ]}
              />
            ))}
          </View>
        </View>
      </TouchableOpacity>
      {item.note ? (
        <Text style={styles.note} numberOfLines={2}>
          {item.note}
        </Text>
      ) : null}
      <View style={styles.footer}>
        <Ionicons name="mic-outline" size={13} color={COLORS.textMuted} />
        <Text style={styles.time}>{format(capturedAt, 'dd MMM, HH:mm')}</Text>
        <TouchableOpacity onPress={confirmDelete} style={styles.deleteBtn}>
          <Ionicons name="trash-outline" size={16} color={COLORS.red} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: 200,
    backgroundColor: COLORS.surface,
  },
  voiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 14,
  },
  playBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playBtnActive: {
    backgroundColor: COLORS.primary,
  },
  voiceInfo: {
    flex: 1,
  },
  voiceLabel: {
    color: COLORS.text,
    fontWeight: '600',
    fontSize: 14,
    marginBottom: 4,
  },
  duration: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginBottom: 6,
  },
  waveform: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 28,
  },
  waveBar: {
    width: 3,
    backgroundColor: COLORS.textMuted,
    borderRadius: 2,
  },
  waveBarActive: {
    backgroundColor: COLORS.secondary,
  },
  note: {
    color: COLORS.textSecondary,
    fontSize: 13,
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    gap: 5,
  },
  time: {
    fontSize: 12,
    color: COLORS.textMuted,
    flex: 1,
  },
  deleteBtn: {
    padding: 4,
  },
});
