import type {PhotoOperation, Size} from './photoOperations';

// All crop edges are normalized to the visible image, not the screen.
export type CropRect = {left: number; top: number; right: number; bottom: number};
export type CropHandle = 'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';
export type Frame = Size & {x: number; y: number};
export const fullCrop = (): CropRect => ({left: 0, top: 0, right: 1, bottom: 1});
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function containFrame(view: Size, image: Size, padding = 20): Frame {
  const w = view.width - 2 * padding;
  const h = view.height - 2 * padding;
  if (w <= 0 || h <= 0 || image.width <= 0 || image.height <= 0) return {x: 0, y: 0, width: 0, height: 0};
  const scale = Math.min(w / image.width, h / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return {x: (view.width - width) / 2, y: (view.height - height) / 2, width, height};
}

export function dragCrop(start: CropRect, handle: CropHandle, dx: number, dy: number, frame: Size, minPoints = 48): CropRect {
  if (frame.width <= 0 || frame.height <= 0 || !Number.isFinite(dx) || !Number.isFinite(dy)) return start;
  const x = dx / frame.width;
  const y = dy / frame.height;
  const width = start.right - start.left;
  const height = start.bottom - start.top;
  if (handle === 'move') {
    const left = clamp(start.left + x, 0, 1 - width);
    const top = clamp(start.top + y, 0, 1 - height);
    return {left, top, right: Math.min(1, left + width), bottom: Math.min(1, top + height)};
  }
  // If a layout change makes an existing selection smaller than the touch
  // minimum, do not expand it unexpectedly when a new drag begins.
  const minW = Math.min(width, minPoints / frame.width);
  const minH = Math.min(height, minPoints / frame.height);
  const next = {...start};
  if (handle.includes('w')) next.left = clamp(start.left + x, 0, start.right - minW);
  if (handle.includes('e')) next.right = clamp(start.right + x, start.left + minW, 1);
  if (handle.includes('n')) next.top = clamp(start.top + y, 0, start.bottom - minH);
  if (handle.includes('s')) next.bottom = clamp(start.bottom + y, start.top + minH, 1);
  return next;
}

export function toCropOperation(rect: CropRect, image: Size): Extract<PhotoOperation, {type: 'crop'}> {
  if (![image.width, image.height].every(n => Number.isSafeInteger(n) && n > 0) ||
      ![rect.left, rect.top, rect.right, rect.bottom].every(Number.isFinite) ||
      rect.left < 0 || rect.top < 0 || rect.right > 1 || rect.bottom > 1 || rect.right <= rect.left || rect.bottom <= rect.top) {
    throw new Error('Invalid crop selection. Reset the crop and try again.');
  }
  const x = clamp(Math.round(rect.left * image.width), 0, image.width - 1);
  const y = clamp(Math.round(rect.top * image.height), 0, image.height - 1);
  const right = clamp(Math.round(rect.right * image.width), x + 1, image.width);
  const bottom = clamp(Math.round(rect.bottom * image.height), y + 1, image.height);
  return {type: 'crop', x, y, width: right - x, height: bottom - y};
}
