import React, {type ReactNode} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle} from 'react-native';
import {useTheme} from '../theme/useTheme';

export function StudioButton({title,onPress,disabled=false,loading=false,selected=false,variant='secondary',style}: {title:string;onPress:()=>void;disabled?:boolean;loading?:boolean;selected?:boolean;variant?:'primary'|'secondary';style?:StyleProp<ViewStyle>}) {
  const {colors}=useTheme(); const filled=variant==='primary'||selected;
  return <Pressable accessibilityRole="button" accessibilityState={{disabled:disabled||loading,selected,busy:loading}} onPress={onPress} disabled={disabled||loading}
    style={({pressed})=>[styles.button,{backgroundColor:filled?colors.primary:colors.card,borderColor:filled?colors.primary:colors.border,opacity:(disabled||loading)?0.5:pressed?0.78:1},style]}>
    {loading?<ActivityIndicator color={filled?colors.background:colors.primary}/>:<Text style={[styles.buttonText,{color:filled?colors.background:colors.textPrimary}]}>{title}</Text>}
  </Pressable>;
}
export function StudioCard({children,style}:{children:ReactNode;style?:StyleProp<ViewStyle>}) {
  const {colors}=useTheme();return <View style={[styles.card,{backgroundColor:colors.card,borderColor:colors.border},style]}>{children}</View>;
}
export function SectionTitle({title,subtitle}:{title:string;subtitle?:string}) {
  const {colors}=useTheme();return <View style={{gap:4}}><Text accessibilityRole="header" style={{fontSize:19,fontWeight:'700',color:colors.textPrimary}}>{title}</Text>{subtitle?<Text style={{color:colors.textSecondary,lineHeight:20,fontSize:13}}>{subtitle}</Text>:null}</View>;
}
export function StudioChip({title,selected,onPress,disabled=false}:{title:string;selected:boolean;onPress:()=>void;disabled?:boolean}) {
  return <StudioButton title={title} selected={selected} onPress={onPress} disabled={disabled} style={{minHeight:44,paddingHorizontal:15,paddingVertical:9}}/>;
}
const styles=StyleSheet.create({button:{borderWidth:1,minHeight:48,borderRadius:14,paddingHorizontal:14,paddingVertical:11,alignItems:'center',justifyContent:'center'},buttonText:{fontSize:14,fontWeight:'700',textAlign:'center'},card:{borderWidth:1,borderRadius:20,padding:16,gap:12}});
