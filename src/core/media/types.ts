export type MediaKind = 'photo' | 'video';

// A selection is a session-scoped reference, not a persistent project asset.
export interface MediaAsset {
  kind: MediaKind;
  uri: string;
  fileName?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  durationMs?: number;
  fileSizeBytes?: number;
}
