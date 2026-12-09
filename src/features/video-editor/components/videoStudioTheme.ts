import {usePhotoStudioTheme} from '../../photo-editor/components/photoStudioTheme';

/** Match the approved premium photo and home surfaces. */
export const useVideoStudioTheme=usePhotoStudioTheme;
/** Budget includes the scrolling controls, not the fixed toolbar or preview. */
export function videoPanelHeight(available:number,fontScale:number,landscape=false,compactRange=false) {
  return Math.max(0,Math.round(Math.min(landscape?(fontScale>=1.35?260:224):compactRange?(fontScale>=1.35?224:176):(fontScale>=1.35?260:224),available*(landscape?.70:fontScale>=1.35?.36:.32))));
}
