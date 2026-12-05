import {validateRange, type TrimRange} from './trimRange';
export const MP3_BITRATES = [128, 192, 256, 320] as const;
export type Mp3Bitrate = typeof MP3_BITRATES[number];
export type Mp3Channels = 1 | 2;
export type Mp3Settings = Readonly<{range: TrimRange; bitrate: Mp3Bitrate; channels: Mp3Channels}>;
export function validateMp3(settings: Mp3Settings, durationMs: number): void {
  validateRange(settings.range, durationMs);
  if (!MP3_BITRATES.includes(settings.bitrate)) throw new RangeError('Choose a supported MP3 bitrate.');
  if (settings.channels !== 1 && settings.channels !== 2) throw new RangeError('Choose mono or stereo.');
}
/** Approximate payload size at constant bitrate; metadata and encoder padding are excluded. */
export function estimateMp3Bytes(settings: Mp3Settings, durationMs: number): number {
  validateMp3(settings, durationMs);
  return Math.ceil((settings.range.endMs - settings.range.startMs) * settings.bitrate / 8);
}
