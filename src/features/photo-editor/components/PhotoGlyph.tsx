import React from 'react';
import {Image,type ImageSourcePropType} from 'react-native';
const icons = {
  rotateLeft:require('./assets/rotateLeft.png') as ImageSourcePropType,
  rotateRight:require('./assets/rotateRight.png') as ImageSourcePropType,
  flipHorizontal:require('./assets/flipHorizontal.png') as ImageSourcePropType,
  flipVertical:require('./assets/flipVertical.png') as ImageSourcePropType,

  back:require('./assets/back.png') as ImageSourcePropType,
  undo:require('./assets/undo.png') as ImageSourcePropType,
  redo:require('./assets/redo.png') as ImageSourcePropType,
  export:require('./assets/export.png') as ImageSourcePropType,
  crop:require('./assets/crop.png') as ImageSourcePropType,
  adjust:require('./assets/adjust.png') as ImageSourcePropType,
  filters:require('./assets/filters.png') as ImageSourcePropType,
  ai:require('./assets/ai.png') as ImageSourcePropType,
  brightness:require('./assets/brightness.png') as ImageSourcePropType,
  contrast:require('./assets/contrast.png') as ImageSourcePropType,
  saturation:require('./assets/saturation.png') as ImageSourcePropType,
  exposure:require('./assets/exposure.png') as ImageSourcePropType,
  warmth:require('./assets/warmth.png') as ImageSourcePropType,
  sharpness:require('./assets/sharpness.png') as ImageSourcePropType,
  highlights:require('./assets/highlights.png') as ImageSourcePropType,
  shadows:require('./assets/shadows.png') as ImageSourcePropType,
  tint:require('./assets/tint.png') as ImageSourcePropType,
  vignette:require('./assets/vignette.png') as ImageSourcePropType,
};
export type PhotoGlyphName=keyof typeof icons;
export function PhotoGlyph({name,color,size=24}:{name:PhotoGlyphName;color:string;size?:number}) {
  return <Image accessible={false} source={icons[name]} resizeMode="contain" style={{width:size,height:size,tintColor:color}}/>;
}
