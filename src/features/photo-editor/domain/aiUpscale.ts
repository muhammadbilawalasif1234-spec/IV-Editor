export const AI_MAX_SIDE = 640;
export const AI_SCALE = 3;
export function aiUpscaleSize(size: {width:number;height:number}) {
  const {width,height}=size;
  if (![width,height].every(n=>Number.isSafeInteger(n)&&n>=1&&n<=AI_MAX_SIDE)) {
    throw new Error('AI 3× requires an image no larger than 640 pixels per side. Crop or resize first.');
  }
  return {width:width*AI_SCALE,height:height*AI_SCALE};
}
