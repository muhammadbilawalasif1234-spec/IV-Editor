import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../app-kit';
import type { MediaAsset } from './types';

export function MediaDetails({ asset }: { asset: MediaAsset }) {
  const { colors, spacing } = useTheme();
  const fields = [
    ['File', asset.fileName || 'Unknown'],
    ['Format', asset.mimeType || 'Unknown'],
    ['Dimensions', asset.width && asset.height ? `${asset.width} × ${asset.height}` : 'Unknown'],
    ['Size', typeof asset.fileSizeBytes === 'number' ? `${(asset.fileSizeBytes / 1048576).toFixed(2)} MB` : 'Unknown'],
    ...(asset.kind === 'video' ? [['Duration', typeof asset.durationMs === 'number' ? `${(asset.durationMs / 1000).toFixed(2)} s` : 'Unknown']] : []),
  ];
  return <View style={{ gap: spacing.xs }}>{fields.map(([key, value]) => (
    <Text key={key} selectable style={{ color: colors.textSecondary }}>{key}: {value}</Text>
  ))}</View>;
}
