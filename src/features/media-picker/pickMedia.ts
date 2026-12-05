import { launchImageLibrary } from 'react-native-image-picker';
import type { MediaAsset, MediaKind } from '../../core/media/types';

export async function pickMedia(kind: MediaKind): Promise<MediaAsset | null> {
  const result = await launchImageLibrary({
    mediaType: kind,
    selectionLimit: 1,
    includeBase64: false,
    includeExtra: false,
    ...(kind === 'video' ? { videoQuality: 'high' as const } : {}),
  });
  if (result.didCancel) return null;
  if (result.errorCode) {
    throw new Error(result.errorMessage || `Media selection failed: ${result.errorCode}`);
  }
  const asset = result.assets?.[0];
  if (!asset?.uri) throw new Error('No readable media was returned.');
  return {
    kind,
    uri: asset.uri,
    fileName: asset.fileName,
    mimeType: asset.type,
    width: asset.width,
    height: asset.height,
    durationMs: typeof asset.duration === 'number' && Number.isFinite(asset.duration)
      ? Math.round(asset.duration * 1000) : undefined,
    fileSizeBytes: asset.fileSize,
  };
}
