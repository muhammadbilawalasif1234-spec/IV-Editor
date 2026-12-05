import {validateRange,type TrimRange} from './trimRange';
export type FaceBlurSettings=Readonly<{range:TrimRange;strength:number;padding:number;cover:boolean;coverEmpty:boolean}>;
export const FACE_FPS=10, FACE_FRAME_MS=100, FACE_MAX_MS=5000;
export function initialFaceRange(durationMs:number):TrimRange{return {startMs:0,endMs:Math.min(durationMs,FACE_MAX_MS)};}
export function faceBlurPlan(s:FaceBlurSettings,durationMs:number){
 validateRange(s.range,durationMs);
 const length=s.range.endMs-s.range.startMs;
 if(length<1000||length>FACE_MAX_MS)throw new RangeError('Select a 1–5 second segment.');
 if(!Number.isInteger(s.strength)||s.strength<1||s.strength>100||!Number.isInteger(s.padding)||s.padding<0||s.padding>60||typeof s.cover!=='boolean'||typeof s.coverEmpty!=='boolean')throw new RangeError('Invalid face blur settings.');
 const frames=Math.floor(length/FACE_FRAME_MS);
 return {startMs:s.range.startMs,endMs:s.range.startMs+frames*FACE_FRAME_MS,frames,fps:FACE_FPS,strength:s.strength,padding:s.padding,cover:s.cover,coverEmpty:s.coverEmpty};
}
