import React from 'react';
import {Image,type ImageSourcePropType} from 'react-native';
import {StudioGlyph} from '../../../app/screens/components/StudioGlyph';
const assets={trim:require('./assets/trim.png'),cut:require('./assets/cut.png'),split:require('./assets/split.png'),merge:require('./assets/merge.png'),audio:require('./assets/audio.png'),mp3:require('./assets/mp3.png'),blur:require('./assets/blur.png')};
export type VideoGlyphName=keyof typeof assets|'replace'|'ai'|'face'|'object';
export function VideoGlyph({name,color}:{name:VideoGlyphName;color:string}){
  if(name==='replace'||name==='ai'||name==='face'||name==='object')return <StudioGlyph name={name==='ai'?'sparkles':name} color={color} size={18}/>;
  return <Image accessible={false} source={assets[name] as ImageSourcePropType} resizeMode="contain" style={{width:18,height:18,tintColor:color}}/>;
}
