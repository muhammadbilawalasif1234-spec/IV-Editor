import {faceBlurPlan,initialFaceRange,type FaceBlurSettings} from './faceBlurPlan';
export const OBJECT_CATEGORIES = ['all','fashion','home','food','places','plants'] as const;
export type ObjectCategory = typeof OBJECT_CATEGORIES[number];
export type ObjectBlurSettings = FaceBlurSettings & Readonly<{category:ObjectCategory;confidence:number}>;
export const initialObjectRange=initialFaceRange;
export function objectBlurPlan(s:ObjectBlurSettings,durationMs:number){
 if(!OBJECT_CATEGORIES.includes(s.category)||!Number.isInteger(s.confidence)||s.confidence<0||s.confidence>100)throw new RangeError('Invalid object category or classification confidence.');
 const p=faceBlurPlan(s,durationMs);
 return {...p,category:s.category,confidence:s.confidence};
}
