import {validateFilter, type FilterOperation} from '../domain/filters';
import { PermissionsAndroid, Platform } from 'react-native';
import NativeProcessor from '../../../core/native/specs/NativeIVImageProcessor';
import {validateAdjustments, type AdjustmentValues} from '../domain/adjustments';
import type { PhotoOperation, Size } from '../domain/photoOperations';
export type ImageResult = Size & { uri: string; fileName: string; mimeType: string; fileSizeBytes: number };
export type ImageSession = ImageResult & { sessionId: string };
export type ImageFormat = 'jpeg' | 'png';

function processor() {
  if (Platform.OS !== 'android') throw new Error('Native photo editing is Android-only in this phase.');
  if (!NativeProcessor) throw new Error('NativeIVImageProcessor is not registered. Check MainApplication.kt and rebuild Android.');
  return NativeProcessor;
}
export async function openSession(uri: string): Promise<ImageSession> {
  return JSON.parse(await processor().openSession(uri)) as ImageSession;
}
export async function renderPreview(id: string, ops: readonly PhotoOperation[]): Promise<ImageResult> {
  return JSON.parse(await processor().renderPreview(id, JSON.stringify(ops))) as ImageResult;
}
export async function stageBackground(id: string, uri: string): Promise<string> {
  const result=JSON.parse(await processor().renderPreview(id,JSON.stringify({stageBackground:uri})));
  if(typeof result.backgroundId !== 'string') throw new Error('Background import failed.');
  return result.backgroundId;
}
export async function exportImage(id: string, ops: readonly PhotoOperation[], format: ImageFormat, quality: number): Promise<ImageResult> {
  if (!Number.isInteger(quality) || quality < 1 || quality > 100) throw new Error('JPEG quality must be 1–100.');
  if (Platform.OS === 'android' && Number(Platform.Version) < 29) {
    const storage = PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE;
    const permission = await PermissionsAndroid.check(storage) ? PermissionsAndroid.RESULTS.GRANTED : await PermissionsAndroid.request(storage);
    if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Storage permission was not granted. The edited image was not saved.');
  }
  return JSON.parse(await processor().exportImage(id, JSON.stringify(ops), format, quality)) as ImageResult;
}
export async function closeSession(id: string): Promise<void> {
  await processor().closeSession(id);
}

/** Temporary low-resolution preview, separate from committed history and gallery exports. */
export async function renderAdjustmentDraft(id: string, values: AdjustmentValues): Promise<ImageResult> {
  validateAdjustments(values);
  return JSON.parse(await processor().renderPreview(id, JSON.stringify({draft: {type:'adjust', values}}))) as ImageResult;
}

/** Temporary native filter preview. The committed operation is still rendered at full resolution. */
export async function renderFilterDraft(id: string, op: FilterOperation): Promise<ImageResult> {
  validateFilter(op);
  return JSON.parse(await processor().renderPreview(id, JSON.stringify({draft: op}))) as ImageResult;
}
