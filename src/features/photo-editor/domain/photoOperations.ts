import {validateObjectRemoval, type ObjectRemovalOperation} from './objectRemoval';
import {validateBackground, type BackgroundOperation} from './backgroundRemoval';
import {aiUpscaleSize} from './aiUpscale';
import {validateFilter, type FilterOperation} from './filters';
import {validateAdjustments, type AdjustmentValues} from './adjustments';
export type Size = { width: number; height: number };
export type PhotoOperation =
  | { type: 'rotate'; degrees: 90 | -90 }
  | { type: 'flip'; axis: 'horizontal' | 'vertical' }
  | { type: 'crop'; x: number; y: number; width: number; height: number }
  | { type: 'resize'; width: number; height: number }
  | { type: 'adjust'; values: AdjustmentValues }
  | { type: 'aiUpscale' }
  | ObjectRemovalOperation
  | BackgroundOperation
  | FilterOperation;
export const MAX_PIXELS = 12_000_000;
export const MAX_SIDE = 8192;
export const MAX_OPERATIONS = 40;
export type History = { past: PhotoOperation[][]; present: PhotoOperation[]; future: PhotoOperation[][] };
export const initialHistory = (): History => ({ past: [], present: [], future: [] });

export function integer(text: string, label: string, min = 0): number {
  if (!/^\d+$/.test(text.trim())) throw new Error(`${label} must be a whole number.`);
  const n = Number(text.trim());
  if (!Number.isSafeInteger(n) || n < min) throw new Error(`${label} must be at least ${min}.`);
  return n;
}
export function validateSize(size: Size): Size {
  const {width, height} = size;
  if (![width, height].every(n => Number.isSafeInteger(n) && n >= 1 && n <= MAX_SIDE) || width * height > MAX_PIXELS) {
    throw new Error('Image exceeds the supported size: 12 megapixels / 8192 pixels per side.');
  }
  return size;
}
export function outputSize(size: Size, operations: readonly PhotoOperation[]): Size {
  let current = validateSize(size);
  if (operations.length > MAX_OPERATIONS) throw new Error('Maximum 40 operations per editing session.');
  for (const op of operations) {
    switch (op.type) {
      case 'rotate':
        if (op.degrees !== 90 && op.degrees !== -90) throw new Error('Invalid rotation.');
        current = {width: current.height, height: current.width};
        break;
      case 'flip':
        if (op.axis !== 'horizontal' && op.axis !== 'vertical') throw new Error('Invalid flip.');
        break;
      case 'crop':
        if (![op.x, op.y, op.width, op.height].every(Number.isSafeInteger) || op.x < 0 || op.y < 0 || op.width < 1 || op.height < 1 || op.x + op.width > current.width || op.y + op.height > current.height) throw new Error('Crop rectangle must be inside the current image.');
        current = {width: op.width, height: op.height};
        break;
      case 'adjust': validateAdjustments(op.values); break;
      case 'filter': validateFilter(op); break;
      case 'aiObjectRemoval': validateObjectRemoval(op,current); break;
      case 'aiBackground': validateBackground(op); break;
      case 'aiUpscale': current = validateSize(aiUpscaleSize(current)); break;
      case 'resize': current = validateSize({width: op.width, height: op.height}); break;
      default: throw new Error('Unsupported operation.');
    }
  }
  return current;
}
export function append(history: History, op: PhotoOperation, original: Size): History {
  const present = [...history.present, op];
  outputSize(original, present);
  return {past: [...history.past, history.present].slice(-MAX_OPERATIONS), present, future: []};
}
export function undo(history: History): History {
  if (!history.past.length) return history;
  return {past: history.past.slice(0, -1), present: history.past[history.past.length - 1], future: [history.present, ...history.future]};
}
export function redo(history: History): History {
  if (!history.future.length) return history;
  return {past: [...history.past, history.present].slice(-MAX_OPERATIONS), present: history.future[0], future: history.future.slice(1)};
}
export function reset(history: History): History {
  if (!history.present.length) return history;
  return {past: [...history.past, history.present].slice(-MAX_OPERATIONS), present: [], future: []};
}
