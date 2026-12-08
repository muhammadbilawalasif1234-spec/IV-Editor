import React, {type ReactNode} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle} from 'react-native';
import {useTheme} from '../theme/useTheme';
import {Typography, Radii, TouchTarget, clampProgress} from '../theme/visualTokens';

type ButtonProps = {
  title: string; onPress: () => void; disabled?: boolean; loading?: boolean;
  selected?: boolean; variant?: 'primary' | 'secondary'; style?: StyleProp<ViewStyle>;
  leading?: ReactNode; accessibilityHint?: string;
};
export function StudioButton({title,onPress,disabled=false,loading=false,selected=false,variant='secondary',style,leading,accessibilityHint}:ButtonProps) {
  const {colors}=useTheme();
  const filled=variant==='primary'||selected;
  const unavailable=disabled||loading;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={accessibilityHint}
    accessibilityState={{disabled:unavailable,selected,busy:loading}} onPress={onPress} disabled={unavailable}
    style={({pressed})=>[styles.button,{
      backgroundColor:filled?colors.primary:colors.card,
      borderColor:filled?colors.primary:colors.controlBorder,
      opacity:unavailable?0.55:pressed?0.8:1,
    },style]}>
    {loading?<ActivityIndicator color={filled?colors.onPrimary:colors.primary}/>:leading}
    <Text style={[styles.buttonText,{color:filled?colors.onPrimary:colors.textPrimary}]}>{title}</Text>
  </Pressable>;
}
export function StudioCard({children,style}:{children:ReactNode;style?:StyleProp<ViewStyle>}) {
  const {colors}=useTheme();return <View style={[styles.card,{backgroundColor:colors.card,borderColor:colors.border},style]}>{children}</View>;
}
export function SectionTitle({title,subtitle}:{title:string;subtitle?:string}) {
  const {colors}=useTheme();return <View style={styles.section}><Text accessibilityRole="header" style={[Typography.heading,{color:colors.textPrimary}]}>{title}</Text>{subtitle?<Text style={[Typography.caption,{color:colors.textSecondary}]}>{subtitle}</Text>:null}</View>;
}
export function StudioChip({title,selected,onPress,disabled=false}:{title:string;selected:boolean;onPress:()=>void;disabled?:boolean}) {
  return <StudioButton title={title} selected={selected} onPress={onPress} disabled={disabled} style={styles.chip}/>;
}
export function StudioProgress({value,label='Progress',tone='primary'}:{value:number;label?:string;tone?:'primary'|'ai'}) {
  const {colors}=useTheme();const progress=clampProgress(value);
  const width: `${number}%` = `${progress}%`;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{min:0,max:100,now:Math.round(progress)}}
    style={[styles.progressTrack,{backgroundColor:colors.border}]}>
    <View style={[styles.progressFill,{width,backgroundColor:tone==='ai'?colors.ai:colors.primary}]}/>
  </View>;
}
export function StudioIconTile({children,tone='primary',style}:{children:ReactNode;tone?:'primary'|'ai';style?:StyleProp<ViewStyle>}) {
  const {colors}=useTheme();return <View style={[styles.iconTile,{backgroundColor:tone==='ai'?colors.aiSurface:colors.selectedSurface},style]}>{children}</View>;
}
const styles=StyleSheet.create({
  button:{borderWidth:1,minHeight:TouchTarget,borderRadius:Radii.control,paddingHorizontal:14,paddingVertical:11,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},
  buttonText:{...Typography.label,textAlign:'center',flexShrink:1},
  card:{borderWidth:1,borderRadius:Radii.card,padding:16,gap:12},
  section:{gap:4},
  chip:{minHeight:TouchTarget,borderRadius:Radii.pill,paddingHorizontal:15,paddingVertical:9},
  progressTrack:{height:8,borderRadius:Radii.pill,overflow:'hidden'},
  progressFill:{height:8,borderRadius:Radii.pill},
  iconTile:{width:48,height:48,borderRadius:Radii.control,alignItems:'center',justifyContent:'center'},
});
