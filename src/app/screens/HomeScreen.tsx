import React, { useRef, useState } from 'react';
import { Alert, Text, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { PrimaryButton, useTheme } from '../../app-kit';
import { pickMedia } from '../../features/media-picker/pickMedia';
import type { MediaKind } from '../../core/media/types';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;
export function HomeScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const [busy, setBusy] = useState<MediaKind | null>(null);
  const picking = useRef(false);
  async function open(kind: MediaKind) {
    if (picking.current) return;
    picking.current = true;
    setBusy(kind);
    try {
      const asset = await pickMedia(kind);
      if (asset) {
        if (kind === 'photo') navigation.navigate('PhotoEditor', { asset });
        else navigation.navigate('VideoEditor', { asset });
      }
    } catch (error) {
      Alert.alert('Import failed', error instanceof Error ? error.message : 'Unable to select media.');
    } finally {
      picking.current = false;
      setBusy(null);
    }
  }
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.container, { backgroundColor: colors.background, padding: spacing.xl }]}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>Create a project</Text>
      <Text style={{ color: colors.textSecondary }}>Import media or generate a new video.</Text>
      <View style={{ gap: spacing.md }}>
        <PrimaryButton title="Open photo" onPress={() => { void open('photo'); }} loading={busy === 'photo'} disabled={busy !== null} />
        <PrimaryButton title="Open video" onPress={() => { void open('video'); }} loading={busy === 'video'} disabled={busy !== null} />
        {__DEV__ && <PrimaryButton title="Generate AI video" onPress={() => navigation.navigate('AiVideoGeneration')} disabled={busy !== null} />}
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({ container: { flex: 1, gap: 20 }, title: { fontSize: 24, fontWeight: '600' } });
