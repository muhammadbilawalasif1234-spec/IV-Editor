import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import Video from 'react-native-video';
import {useIsFocused, usePreventRemove} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useTheme} from '../../app-kit';
import {MediaDetails} from '../../core/media/MediaDetails';
import type {RootStackParamList} from '../../app/navigation/types';
import {TrimTimeline} from './components/TrimTimeline';
import {formatTime, fullRange, type TrimRange} from './domain/trimRange';
import {cancelExport, ensureVideoSavePermission, getExportProgress, trimToGallery} from './services/VideoProcessor';

type Props = NativeStackScreenProps<RootStackParamList,'VideoEditor'>;
export function VideoEditorScreen({route}: Props) {
  const {asset}=route.params;
  const {colors,spacing}=useTheme();
  const focused=useIsFocused();
  const [duration,setDuration]=useState<number|null>(null);
  const [range,setRange]=useState<TrimRange|null>(null);
  const [previewRange,setPreviewRange]=useState(false);
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState(-1);
  const [error,setError]=useState<string|null>(null);
  const [playbackError,setPlaybackError]=useState(false);
  const [output,setOutput]=useState<string|null>(null);
  const [showOutput,setShowOutput]=useState(false);
  const lock=useRef(false);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;}},[]);
  usePreventRemove(busy,()=>Alert.alert('Export in progress','Cancel the export or allow it to finish before leaving.'));
  const uri=showOutput&&output?output:asset.uri;
  const cropStart=previewRange&&!showOutput?range?.startMs:undefined;
  const cropEnd=previewRange&&!showOutput?range?.endMs:undefined;
  const source=useMemo(()=>({uri,...(cropStart!==undefined&&cropEnd!==undefined?{cropStart,cropEnd}:{})}),[uri,cropStart,cropEnd]);
  const sourceKey=showOutput&&output?`export:${output}`:previewRange&&range?`range:${range.startMs}:${range.endMs}`:'original';
  useEffect(()=>{
    if (!busy) return;
    let disposed=false, polling=false;
    const id=setInterval(async()=>{
      if(polling)return;
      polling=true;
      try {const p=await getExportProgress();if(!disposed)setProgress(p);} catch {/* export promise reports native errors */} finally {polling=false;}
    },400);
    return()=>{disposed=true;clearInterval(id);};
  },[busy]);
  const change=(r:TrimRange)=>{setRange(r);setPreviewRange(false);setShowOutput(false);setPlaybackError(false);setError(null);};
  const reset=()=>{if(duration)change(fullRange(duration));};
  const startExport=async()=>{
    if(lock.current||!range||!duration||playbackError)return;
    lock.current=true;setError(null);setOutput(null);setShowOutput(false);setBusy(true);setProgress(-1);
    try {
      await ensureVideoSavePermission();
      if(!alive.current)return;
      const uri=await trimToGallery(asset.uri,range,duration);
      if(alive.current){setOutput(uri);setPreviewRange(false);Alert.alert('Video saved','The trimmed MP4 was saved to Movies/IVEditor.');}
    } catch(e) {
      if(alive.current){const err=e as {code?:string;message?:string};setError(err.code==='E_CANCELLED'?'Export cancelled.':err.message||String(e));}
    } finally {lock.current=false;if(alive.current){setBusy(false);setProgress(-1);}}
  };
  const cancel=async()=>{try{const cancelled=await cancelExport();if(!cancelled)Alert.alert('Cannot cancel now','Export has not started or the completed file is being saved.');}catch(e){setError(e instanceof Error?e.message:String(e));}};
  const ready=!!duration&&!!range&&!busy&&!playbackError;
  const action=(label:string,onPress:()=>void,disabled=false)=> <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[styles.button,{backgroundColor:colors.primary},disabled&&{opacity:.45}]}><Text style={{color:colors.background,fontWeight:'600',textAlign:'center'}}>{label}</Text></Pressable>;
  return <SafeAreaView edges={['bottom','left','right']} style={[styles.root,{backgroundColor:colors.background}]}>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:12}}>
      <Text style={{color:colors.textPrimary,fontWeight:'600'}}>{showOutput?'Exported MP4':previewRange?'Selected range preview':'Original video'}</Text>
      {busy ? <View style={[styles.preview,styles.processing]}><ActivityIndicator color="#fff"/><Text style={{color:'#fff'}}>Video playback released during export</Text></View> :
      <Video key={sourceKey} source={source} style={styles.preview} controls resizeMode="contain" paused={!focused} playInBackground={false} playWhenInactive={false}
        onLoad={data=>{
          if(!previewRange&&!showOutput){try {const ms=Math.round(data.duration*1000);const initial=fullRange(ms);setDuration(ms);setRange(old=>old&&old.endMs<=ms?old:initial);}catch(e){setError(e instanceof Error?e.message:String(e));setDuration(null);setRange(null);}}
          setPlaybackError(false);
        }} onError={()=>{setPlaybackError(true);setError('Unable to play this video or selected range. Try the original preview or a supported local MP4.');}} />}
      <MediaDetails asset={{...asset,durationMs:duration??asset.durationMs}}/>
      {duration&&range?<>
        <TrimTimeline durationMs={duration} range={range} disabled={busy} onChange={change}/>
        <Text style={{color:colors.textPrimary,fontWeight:'600'}}>Selected duration: {formatTime(range.endMs-range.startMs)}</Text>
        <View style={styles.row}>{action('Preview selection',()=>{setShowOutput(false);setPreviewRange(true);setPlaybackError(false);},!ready)}{action('Original',()=>{setPreviewRange(false);setShowOutput(false);setPlaybackError(false);},busy)}</View>
        {action('Reset trim',reset,busy)}
        {action('Export trimmed MP4',()=>{void startExport();},!ready)}
      </>:<Text style={{color:colors.textSecondary}}>Loading video duration…</Text>}
      {busy&&<View style={{gap:8}}><ActivityIndicator color={colors.primary}/><Text style={{color:colors.textPrimary}}>{progress===-2?'Saving completed MP4…':progress<0?'Preparing / processing video…':`Exporting: ${Math.round(progress)}%`}</Text>{progress>=0&&<View style={styles.progressTrack}><View style={{height:6,width:`${Math.max(0,Math.min(100,progress))}%`,backgroundColor:colors.primary}}/></View>}{action('Cancel export',()=>{void cancel();},progress===-2)}</View>}
      {output&&!busy&&<>{action('Play exported MP4',()=>{setShowOutput(true);setPreviewRange(false);setPlaybackError(false);})}<Text selectable style={{color:colors.textSecondary}}>Saved: {output}</Text></>}
      {error&&<Text selectable style={{color:colors.error}}>{error}</Text>}
    </ScrollView>
  </SafeAreaView>;
}
const styles=StyleSheet.create({root:{flex:1},preview:{height:240,width:'100%',backgroundColor:'#000'},processing:{alignItems:'center',justifyContent:'center',gap:12},row:{flexDirection:'row',gap:8,flexWrap:'wrap'},button:{padding:12,borderRadius:8,minHeight:44,justifyContent:'center'},progressTrack:{height:6,backgroundColor:'#88888844',borderRadius:3,overflow:'hidden'}});
