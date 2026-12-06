import type { MediaAsset } from '../../core/media/types';

export type RootStackParamList = {
  Home: undefined;
  Settings: undefined;
  Guide: undefined;
  AiVideoGeneration: undefined;
  PhotoEditor: { asset: MediaAsset };
  VideoEditor: { asset: MediaAsset };
};
