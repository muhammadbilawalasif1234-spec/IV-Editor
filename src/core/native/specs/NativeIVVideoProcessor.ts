import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export interface Spec extends TurboModule {
  trimToGallery(uri: string, startMs: number, endMs: number): Promise<string>;
  cutToGallery(uri: string, startMs: number, endMs: number, durationMs: number): Promise<string>;
  inspectVideo(uri: string): Promise<number>;
  composeToGallery(clipsJson: string, canvas: string): Promise<string>;
  pickAudio(): Promise<string>;
  audioToGallery(uri: string, durationMs: number, settingsJson: string): Promise<string>;
  mp3ToMusic(uri: string, startMs: number, endMs: number, bitrate: number, channels: number): Promise<string>;
  blurFrame(uri: string, positionMs: number): Promise<string>;
  blurToGallery(uri: string, durationMs: number, settingsJson: string): Promise<string>;
  aiVideoToGallery(uri: string, startMs: number, endMs: number): Promise<string>;
  faceBlurToGallery(uri: string, startMs: number, endMs: number, strength: number, padding: number, cover: boolean, coverEmpty: boolean): Promise<string>;
  objectBlurToGallery(uri: string, startMs: number, endMs: number, strength: number, padding: number, cover: boolean, coverEmpty: boolean, category: string, confidence: number): Promise<string>;
  saveGeneratedVideo(jobId: string, token: string): Promise<string>;
  prepareDetectionModel(kind: string): Promise<boolean>;
  openLiveCamera(): Promise<string>;
  getExportProgress(): Promise<number>;
  cancelExport(): Promise<boolean>;
}

export default TurboModuleRegistry.get<Spec>('NativeIVVideoProcessor');
