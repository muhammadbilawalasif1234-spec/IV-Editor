export interface TrimRange { readonly startMs: number; readonly endMs: number }
export type TrimHandle = 'start' | 'end';
export const MAX_DURATION_MS = 86400000;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
export function fullRange(durationMs: number): TrimRange {
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0 || durationMs > MAX_DURATION_MS) throw new RangeError('Unsupported video duration');
  return {startMs: 0, endMs: durationMs};
}
export function validateRange(range: TrimRange, durationMs: number): void {
  fullRange(durationMs);
  if (!Number.isSafeInteger(range.startMs) || !Number.isSafeInteger(range.endMs) || range.startMs < 0 || range.endMs > durationMs || range.endMs <= range.startMs) throw new RangeError('Invalid trim range');
}
export function moveHandle(range: TrimRange, handle: TrimHandle, targetMs: number, durationMs: number): TrimRange {
  validateRange(range, durationMs);
  if (!Number.isFinite(targetMs)) throw new RangeError('Invalid position');
  const minimum = Math.min(250, durationMs, range.endMs - range.startMs);
  return handle === 'start'
    ? {...range, startMs: clamp(Math.round(targetMs), 0, range.endMs - minimum)}
    : {...range, endMs: clamp(Math.round(targetMs), range.startMs + minimum, durationMs)};
}
export function timeAtPosition(x: number, width: number, durationMs: number): number {
  fullRange(durationMs);
  if (!Number.isFinite(x) || !Number.isFinite(width) || width <= 0) throw new RangeError('Invalid timeline geometry');
  return Math.round(clamp(x / width, 0, 1) * durationMs);
}
export function formatTime(ms: number): string {
  const n = Math.max(0, Math.round(ms));
  return `${Math.floor(n / 60000)}:${String(Math.floor(n / 1000) % 60).padStart(2,'0')}.${String(n % 1000).padStart(3,'0')}`;
}
