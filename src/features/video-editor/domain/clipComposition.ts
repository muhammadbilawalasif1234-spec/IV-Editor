import {fullRange, validateRange, MAX_DURATION_MS, type TrimRange} from './trimRange';
export type VideoClip = Readonly<{id:string;uri:string;label:string;durationMs:number;range:TrimRange}>;
export type OutputCanvas = 'landscape'|'portrait'|'square';
export const MAX_CLIPS = 12;
export function makeClip(id:string,uri:string,label:string,durationMs:number):VideoClip {
  if(!id||!/^((content|file):\/\/)/.test(uri)) throw new Error('Select a readable local video.');
  return {id,uri,label,durationMs,range:fullRange(durationMs)};
}
export function setClipRange(clip:VideoClip,range:TrimRange):VideoClip {
  validateRange(range,clip.durationMs);return {...clip,range:{...range}};
}
export function moveClip(clips:readonly VideoClip[],index:number,delta:-1|1):VideoClip[]{
  const next=[...clips],dest=index+delta;
  if(!Number.isInteger(index)||index<0||index>=next.length||dest<0||dest>=next.length)return next;
  [next[index],next[dest]]=[next[dest],next[index]];return next;
}
export function totalClipDuration(clips:readonly VideoClip[]):number {
  return clips.reduce((sum,c)=>sum+c.range.endMs-c.range.startMs,0);
}
export function validateComposition(clips:readonly VideoClip[]):void {
  if(clips.length<1||clips.length>MAX_CLIPS)throw new Error(`Use 1–${MAX_CLIPS} clips.`);
  for(const c of clips){if(!/^((content|file):\/\/)/.test(c.uri))throw new Error('Only local videos are supported.');validateRange(c.range,c.durationMs);}
  if(totalClipDuration(clips)>MAX_DURATION_MS)throw new Error('Combined duration must not exceed 24 hours.');
}
export function replaceSegment(original:VideoClip,removed:TrimRange,replacement:VideoClip):VideoClip[] {
  validateRange(removed,original.durationMs);validateRange(replacement.range,replacement.durationMs);
  const clips:VideoClip[]=[];
  if(removed.startMs>0)clips.push({...setClipRange(original,{startMs:0,endMs:removed.startMs}),id:`${original.id}:before`,label:'Original before'});
  clips.push({...replacement,id:`${replacement.id}:insert`,label:'Replacement'});
  if(removed.endMs<original.durationMs)clips.push({...setClipRange(original,{startMs:removed.endMs,endMs:original.durationMs}),id:`${original.id}:after`,label:'Original after'});
  validateComposition(clips);return clips;
}
export function compositionPayload(clips:readonly VideoClip[]):string {
  validateComposition(clips);
  return JSON.stringify(clips.map(c=>({uri:c.uri,startMs:c.range.startMs,endMs:c.range.endMs})));
}
