import type { MediaAsset } from '../../core/media/types';

/** The native activity returns an empty string on ordinary Back/cancellation. */
export function parseArPhotoResult(raw: string): MediaAsset | null {
  if (raw === '') return null;
  if (typeof raw !== 'string' || raw.length > 8192) throw new Error('Invalid camera result.');
  const result = JSON.parse(raw);
  if (!result || typeof result.uri !== 'string' || !/^(content:\/\/media\/|file:\/\/\/)/.test(result.uri) ||
    typeof result.fileName !== 'string' || !/^IVEditor_AR_[a-f0-9-]+\.jpg$/i.test(result.fileName) ||
    result.mimeType !== 'image/jpeg' || !Number.isSafeInteger(result.width) || !Number.isSafeInteger(result.height) ||
    result.width < 1 || result.height < 1 || result.width > 8192 || result.height > 8192 || result.width * result.height > 12000000) {
    throw new Error('Invalid captured photograph metadata.');
  }
  return {kind: 'photo', uri: result.uri, fileName: result.fileName, mimeType: 'image/jpeg', width: result.width, height: result.height};
}
