import type {PhotoAiTool, VideoAiTool} from './studioTools';
import type { MediaAsset } from '../../core/media/types';

export type RootStackParamList = {
  Home: undefined;
  Settings: undefined;
  AiTools: undefined;
  Guide: undefined;
  AiVideoGeneration: undefined;
  PhotoEditor: { asset: MediaAsset; initialAiTool?: PhotoAiTool };
  VideoEditor: { asset: MediaAsset; initialAiTool?: VideoAiTool };
};
