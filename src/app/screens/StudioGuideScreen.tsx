import React,{useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useTheme} from '../../app-kit/theme/useTheme';
import {StudioGlyph} from './components/StudioGlyph';
import type {RootStackParamList} from '../navigation/types';
import type {StudioGlyphName} from '../navigation/studioTools';
const steps=[
 {title:'Start with your media',tag:'IMPORT & EDIT',icon:'photo',art:require('./assets/premium/photo.png'),body:'Open a photo or video from the dashboard. Crop, adjust, trim or combine your media. Your original file stays unchanged.'},
 {title:'Make it extraordinary',tag:'AI & AR',icon:'sparkles',art:require('./assets/premium/ai.png'),body:'Enhance photos, remove backgrounds or erase objects. Try live AR filters and makeup. AI models prepare automatically; internet may be needed the first time.'},
 {title:'Save your creation',tag:'EXPORT',icon:'video',art:require('./assets/premium/video.png'),body:'Save photos as JPEG or PNG, videos as MP4 and extracted audio as MP3. Find your exports in the Pictures, Movies or Music IVEditor folders.'},
] as const;
const surface=require('./assets/premium/surface.png');
export function StudioGuideScreen({navigation}:NativeStackScreenProps<RootStackParamList,'Guide'>){
 const {colors,isDark}=useTheme();const [step,setStep]=useState(0);const item=steps[step];const c=isDark?{...colors,background:'#041411',surface:'#0B2621',card:'#0B2D25',border:'#367C66',primary:'#8EF8D6',onPrimary:'#041411',textPrimary:'#F5FAF8',textSecondary:'#D0E7DF'}:colors;
 const button=(label:string,onPress:()=>void,primary=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[s.button,{backgroundColor:primary?c.primary:c.card,borderColor:primary?c.primary:c.border}]}><Text style={{fontWeight:'700',color:primary?c.onPrimary:c.textPrimary,textAlign:'center'}}>{label}</Text></Pressable>;
 return <SafeAreaView edges={['bottom','left','right']} style={{flex:1,backgroundColor:c.background}}><ScrollView contentContainerStyle={s.content}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{color:c.primary,fontWeight:'800',fontSize:12,letterSpacing:1.3}}>GETTING STARTED</Text><Text style={{color:c.textSecondary,fontSize:12}}>{step+1} / {steps.length}</Text></View>
  <View style={[s.hero,{borderColor:c.border,backgroundColor:'#07372B'}]}><Image accessible={false} source={surface} resizeMode="stretch" style={s.decorativeImage}/><Image accessible={false} source={item.art} resizeMode="contain" style={s.art}/><View style={s.heroIcon}><StudioGlyph name={item.icon as StudioGlyphName} color="#8EF8D6" size={30}/></View></View>
  <View style={{gap:7}}><Text style={{color:c.primary,fontSize:12,fontWeight:'800',letterSpacing:1.2}}>{item.tag}</Text><Text accessibilityRole="header" style={{color:c.textPrimary,fontSize:27,fontWeight:'800'}}>{item.title}</Text><Text style={{color:c.textSecondary,fontSize:15,lineHeight:23}}>{item.body}</Text></View>
  <View style={{flexDirection:'row',gap:5}}>{steps.map((_,i)=><View key={i} style={{height:5,flex:1,borderRadius:4,backgroundColor:i<=step?c.primary:c.border}}/>)}</View>
  <View style={{gap:6}}>{button(step===steps.length-1?'Start creating':'Continue',()=>step===steps.length-1?navigation.popToTop():setStep(s=>Math.min(s+1,steps.length-1)),true)}{button(step===0?'Skip guide':'Previous',()=>step===0?navigation.goBack():setStep(s=>Math.max(0,s-1)))}</View>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 decorativeImage:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},content:{padding:16,gap:16,flexGrow:1,justifyContent:'center'},hero:{height:180,borderWidth:1,borderRadius:22,overflow:'hidden',justifyContent:'center',alignItems:'center'},art:{position:'absolute',width:'84%',height:'95%',right:0},heroIcon:{position:'absolute',left:16,top:16,width:52,height:52,borderRadius:15,backgroundColor:'#0B2D25',borderWidth:1,borderColor:'#367C66',justifyContent:'center',alignItems:'center'},button:{minHeight:48,borderWidth:1,borderRadius:12,padding:9,justifyContent:'center'}});
