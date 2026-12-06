import type { MediaAsset } from '../../core/media/types';

export type RootStackParamList = {
  Home: undefined;
  AiVideoGeneration: undefined;
  PhotoEditor: { asset: MediaAsset };
  VideoEditor: { asset: MediaAsset };
};
