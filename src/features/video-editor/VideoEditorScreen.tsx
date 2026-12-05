import React, { useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import Video from 'react-native-video';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../app-kit';
import { MediaDetails } from '../../core/media/MediaDetails';
import type { RootStackParamList } from '../../app/navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'VideoEditor'>;
export function VideoEditorScreen({ route }: Props) {
  const { asset } = route.params;
  const { colors, spacing } = useTheme();
  const focused = useIsFocused();
  const [durationMs, setDurationMs] = useState(asset.durationMs);
  const [failed, setFailed] = useState(false);
  return (
    <SafeAreaView edges={['bottom','left','right']} style={[styles.container, { padding: spacing.lg, backgroundColor: colors.background }]}>
      <Video source={{ uri: asset.uri }} style={styles.preview} controls resizeMode="contain"
        paused={!focused} playInBackground={false} playWhenInactive={false}
        onLoad={data => setDurationMs(Math.round(data.duration * 1000))}
        onError={() => setFailed(true)} />
      {failed && <Text style={{ color: colors.error }}>Unable to play this file. Try a supported MP4 video.</Text>}
      <MediaDetails asset={{ ...asset, durationMs }} />
      <Text style={{ color: colors.textSecondary }}>Original playback only. Timeline rendering and export are not implemented in Phase 1.</Text>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({ container: { flex: 1, gap: 12 }, preview: { flex: 1, width: '100%', backgroundColor: '#000' } });
