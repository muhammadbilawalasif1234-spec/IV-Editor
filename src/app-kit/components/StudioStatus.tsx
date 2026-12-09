import React,{type ReactNode} from 'react';
import {ActivityIndicator,Pressable,StyleSheet,Text,View} from 'react-native';
import {useTheme} from '../theme/useTheme';
import {clampProgress} from '../theme/visualTokens';
import type {ColorThemeType} from '../theme/colors';

type Tone='loading'|'ai'|'success'|'error';
type Action={label:string;onPress:()=>void;disabled?:boolean};
/** Compact, accessible status; indeterminate operations never display fabricated progress. */
export function StudioStatus({title,detail,tone='loading',progress,action,secondary,children,colors:override,centered=false}:{title:string;detail?:string;tone?:Tone;progress?:number;action?:Action;secondary?:Action;children?:ReactNode;colors?:ColorThemeType;centered?:boolean}){
 const {colors:base,isDark}=useTheme();
 const c=override??(isDark?{...base,surface:'#0B2621',card:'#0B2D25',border:'#367C66',primary:'#8EF8D6',textPrimary:'#F5FAF8',textSecondary:'#D0E7DF',onPrimary:'#041411'}:base);
 const ink=tone==='error'?c.error:tone==='success'?c.success:tone==='ai'?c.ai:c.primary;
 const running=tone==='loading'||tone==='ai';
 const known=running&&typeof progress==='number'&&Number.isFinite(progress)&&progress>=0;
 const pct=known?Math.round(clampProgress(progress!)):0;
 const button=(item:Action,primary=false)=><Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{disabled:!!item.disabled}} disabled={item.disabled} onPress={item.onPress} style={[s.action,{backgroundColor:primary?c.primary:c.card,borderColor:primary?c.primary:c.border,opacity:item.disabled?.5:1}]}><Text style={{color:primary?c.onPrimary:c.textPrimary,fontWeight:'700',fontSize:12,textAlign:'center'}}>{item.label}</Text></Pressable>;
 return <View testID="studio-status" accessibilityLiveRegion="polite" style={[s.root,{backgroundColor:tone==='ai'?c.aiSurface:c.surface,borderColor:tone==='error'?c.error:c.border},centered&&s.centered]}>
  <View style={[s.row,centered&&{justifyContent:'center'}]}>
   <View accessible={false} style={[s.symbol,{backgroundColor:c.card,borderColor:ink}]}>{running?<ActivityIndicator size="small" color={ink}/>:<Text style={{color:ink,fontSize:19,fontWeight:'800'}}>{tone==='success'?'✓':'!'}</Text>}</View>
   <View style={{flex:1,minWidth:0,gap:2}}><Text accessibilityRole={tone==='error'?'alert':undefined} style={{color:tone==='error'?ink:c.textPrimary,fontWeight:'700',fontSize:13}}>{title}</Text>{detail?<Text style={{color:c.textSecondary,fontSize:12}}>{detail}</Text>:null}</View>
   {known&&<Text style={{color:ink,fontWeight:'800',fontSize:13}}>{pct}%</Text>}
  </View>
  {known&&<View accessible accessibilityRole="progressbar" accessibilityLabel={title} accessibilityValue={{min:0,max:100,now:pct}} style={[s.track,{backgroundColor:c.border}]}><View style={{height:5,width:`${pct}%`,backgroundColor:ink,borderRadius:5}}/></View>}
  {(action||secondary)&&<View style={s.actions}>{action&&button(action,tone==='success')}{secondary&&button(secondary)}</View>}
  {children}
 </View>;
}
const s=StyleSheet.create({root:{borderWidth:1,borderRadius:12,padding:7,gap:5},centered:{width:'90%',maxWidth:420,alignSelf:'center'},row:{flexDirection:'row',alignItems:'center',gap:7},symbol:{width:32,height:32,borderRadius:16,borderWidth:1,alignItems:'center',justifyContent:'center'},track:{height:5,borderRadius:5,overflow:'hidden'},actions:{flexDirection:'row',flexWrap:'wrap',gap:5},action:{flexGrow:1,minHeight:48,borderWidth:1,borderRadius:10,paddingHorizontal:9,paddingVertical:4,justifyContent:'center',alignItems:'center'}});
