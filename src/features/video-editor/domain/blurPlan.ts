import {validateRange, type TrimRange} from './trimRange';
export type BlurRegion = Readonly<{left:number;top:number;right:number;bottom:number}>;
export type BlurSettings = Readonly<{range:TrimRange;region:BlurRegion;strength:number}>;
export const fullRegion = ():BlurRegion => ({left:0,top:0,right:1,bottom:1});
export function validateBlur(s:BlurSettings,durationMs:number):void {
  validateRange(s.range,durationMs);
  const {left,top,right,bottom}=s.region;
  if (![left,top,right,bottom].every(Number.isFinite)||left<0||top<0||right>1||bottom>1||right<=left||bottom<=top) throw new RangeError('Invalid blur region.');
  if(!Number.isInteger(s.strength)||s.strength<1||s.strength>100) throw new RangeError('Blur strength must be 1–100.');
}
export function blurPayload(s:BlurSettings,durationMs:number):string {
  validateBlur(s,durationMs);return JSON.stringify({...s.range,region:s.region,strength:s.strength});
}
export function framePosition(range:TrimRange,durationMs:number):number {
  validateRange(range,durationMs);return range.startMs+Math.floor((range.endMs-range.startMs-1)/2);
}
export function isBlurred(s:BlurSettings,ms:number,x:number,y:number):boolean {
  const r=s.region;return ms>=s.range.startMs&&ms<s.range.endMs&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
}
