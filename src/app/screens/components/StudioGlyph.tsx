import React from 'react';
import {Image,type ImageSourcePropType} from 'react-native';
import type {StudioGlyphName} from '../../navigation/studioTools';
const icons:Record<StudioGlyphName,ImageSourcePropType>={
  home:require('../assets/home.png'),photo:require('../assets/photo.png'),video:require('../assets/video.png'),camera:require('../assets/camera.png'),sparkles:require('../assets/sparkles.png'),settings:require('../assets/settings.png'),enhance:require('../assets/enhance.png'),background:require('../assets/background.png'),replace:require('../assets/replace.png'),eraser:require('../assets/eraser.png'),face:require('../assets/face.png'),object:require('../assets/object.png'),arrow:require('../assets/arrow.png'),guide:require('../assets/guide.png'),chevron:require('../assets/chevron.png'),
};
export function StudioGlyph({name,color,size=24}:{name:StudioGlyphName;color:string;size?:number}) {
  return <Image accessible={false} source={icons[name]} resizeMode="contain" style={{width:size,height:size,tintColor:color}}/>;
}
