import type { MediaAsset } from '../../core/media/types';
import { parseArPhotoResult } from './arPhotoResult';

/** The native camera returns saved media only when Open in editor is selected. */
export function parseArMediaResult(raw: string): MediaAsset | null {
  if (raw === '') return null;
  if (typeof raw !== 'string' || raw.length > 8192) throw new Error('Invalid camera result.');
  const result = JSON.parse(raw);
  if (result?.mimeType === 'image/jpeg') return parseArPhotoResult(raw);
  if (!result || result.mimeType !== 'video/mp4' || typeof result.uri !== 'string' ||
      !/^(content:\/\/media\/|file:\/\/\/)/.test(result.uri) ||
      typeof result.fileName !== 'string' || !/^IVEditor_AR_[a-f0-9-]+\.mp4$/i.test(result.fileName) ||
      !Number.isSafeInteger(result.width) || !Number.isSafeInteger(result.height) ||
      result.width < 32 || result.height < 32 || result.width > 960 || result.height > 960 ||
      !Number.isSafeInteger(result.durationMs) || result.durationMs < 900 || result.durationMs > 5500) {
    throw new Error('Invalid recorded video metadata.');
  }
  return {kind:'video',uri:result.uri,fileName:result.fileName,mimeType:'video/mp4',width:result.width,height:result.height,durationMs:result.durationMs};
}
