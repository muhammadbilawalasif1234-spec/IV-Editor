/** Values are signed percentages except sharpness and vignette (0–100). */
export const ADJUSTMENT_TOOLS = [
  {key:'brightness', label:'Brightness', min:-100},
  {key:'contrast', label:'Contrast', min:-100},
  {key:'saturation', label:'Saturation', min:-100},
  {key:'exposure', label:'Exposure', min:-100},
  {key:'warmth', label:'Warmth', min:-100},
  {key:'sharpness', label:'Sharpness', min:0},
  {key:'highlights', label:'Highlights', min:-100},
  {key:'shadows', label:'Shadows', min:-100},
  {key:'tint', label:'Tint', min:-100},
  {key:'vignette', label:'Vignette', min:0},
] as const;
export type AdjustmentKey = typeof ADJUSTMENT_TOOLS[number]['key'];
export type AdjustmentValues = Record<AdjustmentKey, number>;
export const neutralAdjustments = (): AdjustmentValues => ({brightness:0,contrast:0,saturation:0,exposure:0,warmth:0,sharpness:0,highlights:0,shadows:0,tint:0,vignette:0});
export const enhancementPreset = (): AdjustmentValues => ({...neutralAdjustments(),brightness:4,contrast:12,saturation:10,shadows:15,highlights:-10,sharpness:12});
export const isNeutral = (values: AdjustmentValues) => ADJUSTMENT_TOOLS.every(({key})=>values[key]===0);
export function validateAdjustments(values: AdjustmentValues): void {
  if (!values || typeof values !== 'object') throw new Error('Adjustment values required.');
  for (const {key,min} of ADJUSTMENT_TOOLS) {
    const n=values[key];
    if (!Number.isSafeInteger(n) || n<min || n>100) throw new Error(`Invalid ${key}: expected ${min} to 100.`);
  }
}
export function sliderValue(x: number, width: number, min: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(width) || width<=0) return min;
  return Math.round(min+(100-min)*Math.max(0,Math.min(1,x/width)));
}
