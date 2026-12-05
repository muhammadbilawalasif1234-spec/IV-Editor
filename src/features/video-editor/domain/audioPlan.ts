import {fullRange, validateRange, type TrimRange} from './trimRange';
export type AudioMode = 'mute'|'volume'|'replace'|'mix';
export type AudioClip = Readonly<{uri:string;label:string;durationMs:number;range:TrimRange}>;
export type AudioSettings = Readonly<{mode:AudioMode;originalVolume:number;musicVolume:number;music:AudioClip|null;loop:boolean}>;
const local=(uri:string)=>typeof uri==='string'&&/^(content|file):\/\//.test(uri);
export function makeAudioClip(uri:string,label:string,durationMs:number):AudioClip {
  if(!local(uri))throw new Error('Select a local audio file.');
  return {uri,label,durationMs,range:fullRange(durationMs)};
}
export function setAudioRange(clip:AudioClip,range:TrimRange):AudioClip {validateRange(range,clip.durationMs);return {...clip,range:{...range}};}
export function audioPlan(settings:AudioSettings,videoDurationMs:number){
  fullRange(videoDurationMs);
  const {mode,originalVolume,musicVolume,music,loop}=settings;
  if(!['mute','volume','replace','mix'].includes(mode)||typeof loop!=='boolean')throw new Error('Invalid audio mode.');
  for(const value of [originalVolume,musicVolume])if(!Number.isFinite(value)||value<0||value>100)throw new Error('Volume must be 0–100%.');
  const usesMusic=mode==='replace'||mode==='mix';
  if(usesMusic){if(!music||!local(music.uri))throw new Error('Choose an audio file first.');validateRange(music.range,music.durationMs);}
  const original=mode==='volume'||mode==='mix'?originalVolume:0;
  const background=usesMusic?musicVolume:0;
  const divisor=Math.max(100,original+background);
  const originalGain=original/divisor,musicGain=background/divisor;
  const track=usesMusic&&music&&musicGain>0?{uri:music.uri,startMs:music.range.startMs,endMs:Math.min(music.range.endMs,music.range.startMs+videoDurationMs)}:null;
  return {originalGain,musicGain,music:track,loop:!!track&&loop};
}
export function audioPayload(settings:AudioSettings,videoDurationMs:number){return JSON.stringify(audioPlan(settings,videoDurationMs));}
