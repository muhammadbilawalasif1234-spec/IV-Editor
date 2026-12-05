/** Non-destructive single-track timeline. All times are integer milliseconds.
 * Source ranges are [inMs, outMs). Timeline positions are relative to the sequence.
 * Speed, effects, audio tracks and rendering are intentionally not handled here.
 */
export interface Clip {
  readonly assetId: string;
  readonly inMs: number;
  readonly outMs: number;
}
function validate(clip: Clip): void {
  if (!clip.assetId || !Number.isSafeInteger(clip.inMs) || !Number.isSafeInteger(clip.outMs) || clip.inMs < 0 || clip.outMs <= clip.inMs) {
    throw new RangeError('Invalid clip source range');
  }
}
export function duration(clips: readonly Clip[]): number {
  return clips.reduce((total, clip) => { validate(clip); const next = total + clip.outMs - clip.inMs; if (!Number.isSafeInteger(next)) throw new RangeError('Timeline too long'); return next; }, 0);
}
export function sliceTimeline(clips: readonly Clip[], startMs: number, endMs: number): Clip[] {
  const total = duration(clips);
  if (!Number.isSafeInteger(startMs) || !Number.isSafeInteger(endMs) || startMs < 0 || endMs < startMs || endMs > total) throw new RangeError('Invalid timeline range');
  let cursor = 0;
  const output: Clip[] = [];
  for (const clip of clips) {
    const length = clip.outMs - clip.inMs;
    const start = Math.max(startMs, cursor);
    const end = Math.min(endMs, cursor + length);
    if (start < end) output.push({ assetId: clip.assetId, inMs: clip.inMs + start - cursor, outMs: clip.inMs + end - cursor });
    cursor += length;
  }
  return output;
}
export function splitTimeline(clips: readonly Clip[], atMs: number): [Clip[], Clip[]] {
  return [sliceTimeline(clips, 0, atMs), sliceTimeline(clips, atMs, duration(clips))];
}
export function replaceRange(clips: readonly Clip[], startMs: number, endMs: number, replacement: readonly Clip[]): Clip[] {
  if (endMs < startMs) throw new RangeError('Invalid replacement range');
  duration(replacement);
  const output = [...sliceTimeline(clips, 0, startMs), ...replacement.map(clip => ({ ...clip })), ...sliceTimeline(clips, endMs, duration(clips))];
  duration(output);
  return output;
}
export function removeRange(clips: readonly Clip[], startMs: number, endMs: number): Clip[] {
  return replaceRange(clips, startMs, endMs, []);
}
