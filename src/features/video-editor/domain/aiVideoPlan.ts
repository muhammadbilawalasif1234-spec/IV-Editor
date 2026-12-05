import {validateRange,type TrimRange} from './trimRange';
export const AI_FRAME_MS=100, AI_MAX_MS=3000, AI_MIN_MS=1000, AI_FPS=10;
export function aiVideoPlan(range:TrimRange,durationMs:number){
  validateRange(range,durationMs);
  const selected=range.endMs-range.startMs;
  if(selected<AI_MIN_MS||selected>AI_MAX_MS)throw new RangeError('Select a 1–3 second segment.');
  const frames=Math.floor(selected/AI_FRAME_MS);
  return {startMs:range.startMs,endMs:range.startMs+frames*AI_FRAME_MS,frames,fps:AI_FPS};
}
export function initialAiRange(durationMs:number):TrimRange{return {startMs:0,endMs:Math.min(durationMs,AI_MAX_MS)};}
