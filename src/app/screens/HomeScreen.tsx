import React, { useRef, useState } from 'react';
import { Alert, Text, StyleSheet, View, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StudioCard, StudioButton, SectionTitle, useTheme } from '../../app-kit';
import { pickMedia } from '../../features/media-picker/pickMedia';
import NativeIVVideoProcessor from '../../core/native/specs/NativeIVVideoProcessor';
import { parseArMediaResult } from '../../features/media-picker/arMediaResult';
import type { MediaKind } from '../../core/media/types';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;
export function HomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState<MediaKind | null>(null);
  const picking = useRef(false);
  const cameraLaunching = useRef(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  async function openCamera() {
    if (cameraLaunching.current || picking.current) return;
    cameraLaunching.current = true;
    setCameraBusy(true);
    try {
      if (!NativeIVVideoProcessor || typeof NativeIVVideoProcessor.openLiveCamera !== 'function') {
        throw new Error('Live camera requires the updated Android native build.');
      }
      const asset = parseArMediaResult(await NativeIVVideoProcessor.openLiveCamera());
      if (asset?.kind === 'photo') navigation.navigate('PhotoEditor', { asset });
      else if (asset?.kind === 'video') navigation.navigate('VideoEditor', { asset });
    } catch (error) {
      Alert.alert('Camera unavailable', error instanceof Error ? error.message : 'Unable to open live camera.');
    } finally {
      cameraLaunching.current = false;
      setCameraBusy(false);
    }
  }
  async function open(kind: MediaKind) {
    if (picking.current || cameraLaunching.current) return;
    picking.current = true;
    setBusy(kind);
    try {
      const asset = await pickMedia(kind);
      if (asset) {
        if (kind === 'photo') navigation.navigate('PhotoEditor', { asset });
        else navigation.navigate('VideoEditor', { asset });
      }
    } catch (error) {
      Alert.alert('Import failed', error instanceof Error ? error.message : 'Unable to select media.');
    } finally {
      picking.current = false;
      setBusy(null);
    }
  }
  const locked=busy!==null||cameraBusy;
  const tile=(title:string,detail:string,symbol:string,action:()=>void,loading=false)=>(
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled:locked,busy:loading}} disabled={locked} onPress={action}
      style={({pressed})=>[styles.tile,{backgroundColor:colors.card,borderColor:colors.border,opacity:(pressed||(locked&&!loading))?0.65:1}]}>
      <View style={[styles.tileIcon,{backgroundColor:colors.surface}]}>{loading?<ActivityIndicator color={colors.primary}/>:<Text style={{color:colors.primary,fontSize:28,fontWeight:'700'}}>{symbol}</Text>}</View>
      <Text style={[styles.tileTitle,{color:colors.textPrimary}]}>{title}</Text><Text style={{color:colors.textSecondary,fontSize:12,lineHeight:18}}>{detail}</Text>
      <Text style={{color:colors.primary,fontWeight:'700',fontSize:14}}>Open →</Text>
    </Pressable>);
  return <SafeAreaView edges={['top','bottom','left','right']} style={{flex:1,backgroundColor:colors.background}}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}><View style={{flex:1,gap:2}}><Text style={{fontSize:12,fontWeight:'800',letterSpacing:2,color:colors.primary}}>IV / STUDIO</Text><Text accessibilityRole="header" style={{fontSize:28,fontWeight:'800',color:colors.textPrimary}}>Create.</Text></View><StudioButton title="Settings" onPress={()=>navigation.navigate('Settings')} disabled={locked}/></View>
      <View style={styles.hero}><View style={styles.heroArt} pointerEvents="none"><View style={styles.artBack}/><View style={styles.artFront}><Text style={{fontSize:35,color:'#A7F3C9',fontWeight:'900'}}>▶</Text></View></View><View style={{maxWidth:'66%',gap:8}}><Text style={styles.kicker}>YOUR CREATIVE WORKSPACE</Text><Text style={styles.heroTitle}>Make every frame count.</Text><Text style={styles.heroCopy}>Edit photos, tell stories with video and explore AI tools.</Text></View></View>
      <SectionTitle title="Start a project" subtitle="Choose media from your gallery."/>
      <View style={styles.row}>{tile('Open photo','Crop, enhance and retouch','▧',()=>{void open('photo');},busy==='photo')}{tile('Open video','Trim, mix audio and export','▶',()=>{void open('video');},busy==='video')}</View>
      <SectionTitle title="Creative tools" subtitle="Capture new moments or generate something new."/>
      <StudioCard><View style={styles.feature}><View style={[styles.tileIcon,{backgroundColor:colors.surface}]}><Text style={{color:colors.primary,fontSize:28}}>◎</Text></View><View style={{flex:1,gap:4}}><Text style={[styles.tileTitle,{color:colors.textPrimary}]}>Live AR camera</Text><Text style={{color:colors.textSecondary}}>10 accessories · Makeup · Photo & video capture</Text></View></View><StudioButton title="Open camera" variant="primary" loading={cameraBusy} disabled={locked} onPress={()=>{void openCamera();}}/></StudioCard>
      {__DEV__&&<StudioCard><View style={styles.feature}><View style={[styles.tileIcon,{backgroundColor:colors.surface}]}><Text style={{color:colors.primary,fontSize:28}}>✦</Text></View><View style={{flex:1,gap:4}}><Text style={[styles.tileTitle,{color:colors.textPrimary}]}>AI video generator</Text><Text style={{color:colors.textSecondary}}>Development preview · Local server required</Text></View></View><StudioButton title="Generate AI video" disabled={locked} onPress={()=>navigation.navigate('AiVideoGeneration')}/></StudioCard>}
      <StudioCard><SectionTitle title="New to IVEditor?" subtitle="Learn how imports, editing and exports work."/><StudioButton title="Getting started" disabled={locked} onPress={()=>navigation.navigate('Guide')}/></StudioCard>
      <Text style={{color:colors.textSecondary,fontSize:12,textAlign:'center'}}>Your local editing tools keep original media unchanged.</Text>
    </ScrollView>
  </SafeAreaView>;
}
const styles=StyleSheet.create({content:{padding:16,gap:18,paddingBottom:28},header:{flexDirection:'row',alignItems:'center',gap:12},hero:{backgroundColor:'#17382C',borderRadius:24,padding:20,minHeight:180,overflow:'hidden',justifyContent:'center'},heroArt:{position:'absolute',right:-36,bottom:12,width:150,height:160},artBack:{position:'absolute',top:14,right:12,width:105,height:130,borderRadius:18,backgroundColor:'#6EE7A8',transform:[{rotate:'18deg'}]},artFront:{position:'absolute',top:26,right:36,width:100,height:126,borderRadius:16,backgroundColor:'#294F40',borderWidth:2,borderColor:'#93E6B8',transform:[{rotate:'-14deg'}],alignItems:'center',justifyContent:'center'},kicker:{color:'#A7F3C9',fontSize:10,fontWeight:'800',letterSpacing:1.2},heroTitle:{fontSize:29,lineHeight:34,fontWeight:'800',color:'#FFFFFF'},heroCopy:{color:'#D0E8DB',fontSize:13,lineHeight:19},row:{flexDirection:'row',gap:12},tile:{flex:1,minWidth:0,borderRadius:20,padding:14,borderWidth:1,gap:10},tileIcon:{width:50,height:50,borderRadius:15,alignItems:'center',justifyContent:'center'},tileTitle:{fontSize:17,fontWeight:'800'},feature:{flexDirection:'row',alignItems:'center',gap:12}});
