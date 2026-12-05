import {fullRange, validateRange, type TrimRange} from './trimRange';
import {removeRange, splitTimeline, type Clip} from './timeline';
const original = (durationMs: number): Clip[] => {
  fullRange(durationMs);
  return [{assetId:'original', inMs:0, outMs:durationMs}];
};
const toRange = (clip: Clip): TrimRange => ({startMs:clip.inMs,endMs:clip.outMs});
export function retainedRanges(range: TrimRange,durationMs: number): TrimRange[] {
  validateRange(range,durationMs);
  const clips = removeRange(original(durationMs),range.startMs,range.endMs);
  if(!clips.length) throw new RangeError('Cannot remove the entire video.');
  return clips.map(toRange);
}
export function splitRanges(atMs: number,durationMs: number): [TrimRange,TrimRange] {
  fullRange(durationMs);
  if(!Number.isSafeInteger(atMs)||atMs<=0||atMs>=durationMs) throw new RangeError('Split point must be inside the video.');
  const [a,b]=splitTimeline(original(durationMs),atMs);
  return [toRange(a[0]),toRange(b[0])];
}
export function clampSplit(atMs: number,durationMs: number): number {
  fullRange(durationMs);
  if(durationMs<2||!Number.isFinite(atMs)) throw new RangeError('Invalid split position.');
  const margin=Math.min(250,Math.floor(durationMs/2));
  return Math.max(margin,Math.min(durationMs-margin,Math.round(atMs)));
}
export function defaultCut(durationMs: number): TrimRange {
  fullRange(durationMs);
  if(durationMs<2) throw new RangeError('Video too short to cut.');
  const startMs=Math.floor(durationMs/3);
  const endMs=Math.max(startMs+1,Math.floor(durationMs*2/3));
  return {startMs,endMs};
}
export function totalRangeDuration(ranges: readonly TrimRange[]): number {
  return ranges.reduce((sum,r)=>sum+r.endMs-r.startMs,0);
}
