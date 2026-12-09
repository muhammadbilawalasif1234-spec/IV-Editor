import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {usePhotoStudioTheme} from './photoStudioTheme';
import {PhotoGlyph,type PhotoGlyphName} from './PhotoGlyph';

export function PhotoToolButton({title,icon,selected=false,disabled=false,onPress,compact=false,primary=false,shortLabel}:{title:string;icon:PhotoGlyphName;selected?:boolean;disabled?:boolean;onPress:()=>void;compact?:boolean;primary?:boolean;shortLabel?:string}) {
  const c=usePhotoStudioTheme();
  const filled=primary||selected;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>[styles.tool,compact?styles.compact:styles.tile,{backgroundColor:filled?c.primary:compact?'transparent':c.surface,borderColor:filled?c.primary:compact?'transparent':c.border,opacity:disabled?.45:pressed?.8:1}]}>
    <PhotoGlyph name={icon} color={filled?c.onPrimary:c.textPrimary} size={compact?20:18}/>
    {!compact&&<Text style={[styles.label,{color:filled?c.onPrimary:c.textPrimary}]}>{shortLabel??title}</Text>}
  </Pressable>;
}
export function PhotoStudioButton({title,onPress,disabled=false,selected=false,variant='secondary',icon}:{title:string;onPress:()=>void;disabled?:boolean;selected?:boolean;variant?:'primary'|'secondary';icon?:PhotoGlyphName}) {
  const c=usePhotoStudioTheme();const filled=variant==='primary'||selected;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.action,{backgroundColor:filled?c.primary:c.card,borderColor:filled?c.primary:c.border,opacity:disabled?.5:pressed?.8:1}]}>
    {icon&&<PhotoGlyph name={icon} color={filled?c.onPrimary:c.primary} size={18}/>}
    <Text style={{color:filled?c.onPrimary:c.textPrimary,fontSize:13,fontWeight:'700',textAlign:'center',flexShrink:1}}>{title}</Text>
  </Pressable>;
}
export function PhotoComparison({before,disabled,onChange,beforeLabel='Show original image',afterLabel='Show edited image'}:{before:boolean;disabled:boolean;onChange:(before:boolean)=>void;beforeLabel?:string;afterLabel?:string}) {
  const c=usePhotoStudioTheme();
  return <View style={[styles.compare,{backgroundColor:c.background,borderColor:c.border}]}>
    {([true,false] as const).map(value=><Pressable key={String(value)} accessibilityRole="button" accessibilityLabel={value?beforeLabel:afterLabel} accessibilityState={{selected:before===value,disabled}} disabled={disabled} onPress={()=>onChange(value)} style={[styles.segment,{opacity:disabled?.6:1}]}><Text style={[styles.segmentLabel,{backgroundColor:before===value?c.primary:c.background,color:before===value?c.onPrimary:c.textPrimary}]}>{value?'Before':'After'}</Text></Pressable>)}
  </View>;
}
const styles=StyleSheet.create({
  action:{minHeight:48,borderWidth:1,borderRadius:11,paddingHorizontal:10,paddingVertical:5,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:5},
  tool:{borderWidth:1,borderRadius:10,alignItems:'center',justifyContent:'center',gap:2,padding:3},
  compact:{width:48,minHeight:48},
  tile:{minWidth:62,minHeight:48,paddingHorizontal:5,paddingVertical:3},
  label:{fontWeight:'600',fontSize:11,textAlign:'center'},
  compare:{flexDirection:'row',borderWidth:1,borderRadius:16,paddingHorizontal:2,alignSelf:'flex-end'},
  segment:{minHeight:48,minWidth:48,alignItems:'center',justifyContent:'center'},
  segmentLabel:{fontWeight:'700',fontSize:11,textAlign:'center',paddingHorizontal:7,paddingVertical:5,borderRadius:12},
});
