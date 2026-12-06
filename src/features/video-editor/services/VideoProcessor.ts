import {objectBlurPlan,type ObjectBlurSettings} from '../domain/objectBlurPlan';
import {faceBlurPlan,type FaceBlurSettings} from '../domain/faceBlurPlan';
import {aiVideoPlan} from '../domain/aiVideoPlan';
import {blurPayload,type BlurSettings} from "../domain/blurPlan";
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

export async function blurFrame(uri:string,positionMs:number):Promise<{uri:string;width:number;height:number}> {
  const raw=JSON.parse(await native().blurFrame(uri,positionMs));
  if(typeof raw.uri!=='string'||!raw.uri.startsWith('data:image/jpeg;base64,')||!Number.isSafeInteger(raw.width)||!Number.isSafeInteger(raw.height)||raw.width<1||raw.height<1)throw new Error('Invalid video frame.');
  return raw;
}
export async function blurToGallery(uri:string,durationMs:number,settings:BlurSettings):Promise<string> {
  return native().blurToGallery(uri,durationMs,blurPayload(settings,durationMs));
}

export async function aiVideoToGallery(uri:string,range:TrimRange,durationMs:number):Promise<string>{
 const plan=aiVideoPlan(range,durationMs);
 if(!/^(content|file):\/\//.test(uri))throw new Error('Select a local video.');
 return native().aiVideoToGallery(uri,plan.startMs,plan.endMs);
}

export async function faceBlurToGallery(uri:string,durationMs:number,settings:FaceBlurSettings):Promise<string>{
 const p=faceBlurPlan(settings,durationMs);
 if(!/^(content|file):\/\//.test(uri))throw new Error('Select a local video.');
 return native().faceBlurToGallery(uri,p.startMs,p.endMs,p.strength,p.padding,p.cover,p.coverEmpty);
}

export async function objectBlurToGallery(uri:string,durationMs:number,settings:ObjectBlurSettings):Promise<string>{
 const p=objectBlurPlan(settings,durationMs);
 if(!/^(content|file):\/\//.test(uri))throw new Error('Select a local video.');
 return native().objectBlurToGallery(uri,p.startMs,p.endMs,p.strength,p.padding,p.cover,p.coverEmpty,p.category,p.confidence);
}
