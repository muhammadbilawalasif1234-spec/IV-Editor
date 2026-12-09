import {useTheme} from '../../../app-kit/theme/useTheme';

/** Match the premium dashboard without recoloring the user's media. */
export function usePhotoStudioTheme() {
  const {colors,isDark}=useTheme();
  return isDark ? {...colors,background:'#041411',surface:'#0B2621',card:'#0B2D25',border:'#367C66',controlBorder:'#367C66',primary:'#8EF8D6',onPrimary:'#041411',textPrimary:'#F5FAF8',textSecondary:'#D0E7DF',selectedSurface:'#124C3D'} : colors;
}
/** Keep a useful canvas on small screens and avoid oversized previews in landscape. */
export function photoCanvasHeight(height:number,width:number,fontScale:number) {
  const fraction=fontScale>=1.35?.36:.46;
  return Math.round(Math.max(180,Math.min(480,height*fraction,width*1.24)));
}

/** Maximum height of the independently scrolling tool content, measured below the header.
 * The canvas receives the remaining space; collapsing tools removes this budget. */
export function photoPanelHeight(availableHeight:number,fontScale:number,compact=false) {
  const h=Math.max(0,availableHeight);
  const fraction=fontScale>=1.35?.30:.24;
  return Math.round(Math.min(compact?(fontScale>=1.35?104:72):176,h*fraction));
}
