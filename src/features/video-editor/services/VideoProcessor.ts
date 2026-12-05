import {validateMp3, type Mp3Settings} from '../domain/mp3Plan';
import {makeAudioClip,audioPayload,type AudioClip,type AudioSettings} from '../domain/audioPlan';
import {PermissionsAndroid, Platform} from 'react-native';
import NativeVideoProcessor from '../../../core/native/specs/NativeIVVideoProcessor';
import {compositionPayload, type VideoClip, type OutputCanvas} from '../domain/clipComposition';
import {retainedRanges} from '../domain/cutSplit';
import {validateRange, type TrimRange} from '../domain/trimRange';

function native() {
  if (Platform.OS !== 'android') throw new Error('Native video editing is currently Android-only.');
  if (!NativeVideoProcessor) throw new Error('NativeIVVideoProcessor is not registered. Check MainApplication.kt and rebuild Android.');
  return NativeVideoProcessor;
}
export async function ensureVideoSavePermission(): Promise<void> {
  native();
  if (Number(Platform.Version) < 29) {
    const permission = PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE;
    if (!(await PermissionsAndroid.check(permission))) {
      const result = await PermissionsAndroid.request(permission);
      if (result !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Storage permission is needed to save videos on Android 7–9.');
    }
  }
}
export async function trimToGallery(uri: string, range: TrimRange, durationMs: number): Promise<string> {
  validateRange(range,durationMs);
  return native().trimToGallery(uri,range.startMs,range.endMs);
}
export async function getExportProgress(): Promise<number> { return native().getExportProgress(); }
export async function cancelExport(): Promise<boolean> { return native().cancelExport(); }

export async function cutToGallery(uri: string, range: TrimRange, durationMs: number): Promise<string> {
  retainedRanges(range,durationMs);
  return native().cutToGallery(uri,range.startMs,range.endMs,durationMs);
}

export async function inspectVideo(uri:string):Promise<number> {
  const duration=await native().inspectVideo(uri);
  validateRange({startMs:0,endMs:duration},duration);
  return duration;
}
export async function composeToGallery(clips:readonly VideoClip[],canvas:OutputCanvas):Promise<string> {
  return native().composeToGallery(compositionPayload(clips),canvas);
}

export async function pickAudio():Promise<AudioClip|null> {
  const result=await native().pickAudio();if(!result)return null;
  const item=JSON.parse(result) as {uri:string;label:string;durationMs:number};
  return makeAudioClip(item.uri,item.label,item.durationMs);
}
export async function audioToGallery(uri:string,durationMs:number,settings:AudioSettings):Promise<string> {
  return native().audioToGallery(uri,durationMs,audioPayload(settings,durationMs));
}

export async function mp3ToMusic(uri: string, durationMs: number, settings: Mp3Settings): Promise<string> {
  validateMp3(settings, durationMs);
  if (!/^(content|file):\/\//.test(uri)) throw new Error('Select a local video.');
  return native().mp3ToMusic(uri, settings.range.startMs, settings.range.endMs, settings.bitrate, settings.channels);
}
