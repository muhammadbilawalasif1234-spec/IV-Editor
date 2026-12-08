import {useModelPreparation} from '../../core/ai/useModelPreparation';
import {ModelPreparationNotice} from '../../core/ai/ModelPreparationNotice';
import {modelForVideo,isDownloadModel,type ModelId} from '../../core/ai/modelPreparation';
import {ObjectBlurPanel} from './components/ObjectBlurPanel';
import type {ObjectBlurSettings} from './domain/objectBlurPlan';
import {FaceBlurPanel} from './components/FaceBlurPanel';
import type {FaceBlurSettings} from './domain/faceBlurPlan';
import {AiVideoPanel} from './components/AiVideoPanel';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import Video from 'react-native-video';
import {useIsFocused,usePreventRemove} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {StudioChip,SectionTitle,useTheme} from '../../app-kit';
import {MediaDetails} from '../../core/media/MediaDetails';
import type {RootStackParamList} from '../../app/navigation/types';
import {TrimTimeline} from './components/TrimTimeline';
import {VideoBlurPanel} from './components/VideoBlurPanel';
import type {BlurSettings} from './domain/blurPlan';
import {Mp3Panel} from './components/Mp3Panel';
import type {Mp3Settings} from './domain/mp3Plan';
import {VideoAudioPanel} from './components/VideoAudioPanel';
import type {AudioSettings} from './domain/audioPlan';
import {ClipCompositionPanel} from './components/ClipCompositionPanel';
import {makeClip,type VideoClip,type OutputCanvas} from './domain/clipComposition';
import {SplitTimeline} from './components/SplitTimeline';
import {formatTime,fullRange,type TrimRange} from './domain/trimRange';
import {clampSplit,defaultCut,retainedRanges,splitRanges,totalRangeDuration} from './domain/cutSplit';
import {objectBlurToGallery,faceBlurToGallery,aiVideoToGallery,blurToGallery,audioToGallery,cancelExport,composeToGallery,cutToGallery,ensureVideoSavePermission,getExportProgress,mp3ToMusic,trimToGallery} from './services/VideoProcessor';

type Props=NativeStackScreenProps<RootStackParamList,'VideoEditor'>;
type Mode='trim'|'cut'|'split'|'merge'|'replace'|'audio'|'mp3'|'blur'|'ai'|'face'|'object';
type Saved={uri:string;label:string;kind:'video'|'audio'};
type Preview={range:TrimRange;label:string;uri?:string};
export function VideoEditorScreen({route}:Props){
  const {asset,initialAiTool}=route.params;
  const {colors,spacing}=useTheme();
  const focused=useIsFocused();
  const modelPreparation=useModelPreparation();
  const waitingExport=useRef<{id:ModelId;cancel:()=>void}|null>(null);
  const [preparingExport,setPreparingExport]=useState(false);
  const [duration,setDuration]=useState<number|null>(null);
  const [mode,setMode]=useState<Mode>(initialAiTool??'trim');
  const [trimRange,setTrimRange]=useState<TrimRange|null>(null);
  const [cutRange,setCutRange]=useState<TrimRange|null>(null);
  const [splitAt,setSplitAt]=useState(0);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [viewOutput,setViewOutput]=useState<Saved|null>(null);
  const [saved,setSaved]=useState<Saved[]>([]);
  const [busy,setBusy]=useState(false);
  const [importBusy,setImportBusy]=useState(false);
  const [progress,setProgress]=useState(-1);
  const [error,setError]=useState<string|null>(null);
  const [playbackError,setPlaybackError]=useState(false);
  const lock=useRef(false),alive=useRef(true),knownDuration=useRef<number|null>(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;}},[]);
  usePreventRemove(busy||importBusy,()=>Alert.alert('Export in progress','Cancel the export or allow it to finish before leaving.'));
  const original=()=>{setPreview(null);setViewOutput(null);setPlaybackError(false);};
  const showRange=(range:TrimRange,label:string,uri?:string)=>{setViewOutput(null);setPreview({range,label,uri});setPlaybackError(false);setError(null);};
  const uri=viewOutput?.uri??preview?.uri??asset.uri;
  const cropStart=!viewOutput?preview?.range.startMs:undefined,cropEnd=!viewOutput?preview?.range.endMs:undefined;
  const source=useMemo(()=>({uri,...(cropStart!==undefined&&cropEnd!==undefined?{cropStart,cropEnd}:{})}),[uri,cropStart,cropEnd]);
  const key=viewOutput?`export:${viewOutput.uri}`:preview?`range:${uri}:${cropStart}:${cropEnd}`:'original';
  useEffect(()=>{if(!busy)return;let disposed=false,polling=false;const timer=setInterval(async()=>{if(polling)return;polling=true;try{const p=await getExportProgress();if(!disposed)setProgress(p);}catch{/* export promise handles errors */}finally{polling=false;}},400);return()=>{disposed=true;clearInterval(timer);};},[busy]);
  const selectMode=(next:Mode)=>{if(busy||importBusy)return;setMode(next);original();setError(null);const id=modelForVideo(next);if(id)modelPreparation.prefetch(id);};
  const changeRange=(r:TrimRange)=>{if(mode==='cut')setCutRange(r);else setTrimRange(r);original();setError(null);};
  const changeSplit=(ms:number)=>{setSplitAt(ms);original();setError(null);};
  const reset=()=>{if(!duration)return;if(mode==='trim')setTrimRange(fullRange(duration));else if(mode==='cut'&&duration>=2)setCutRange(defaultCut(duration));else if(mode==='split'&&duration>=2)setSplitAt(clampSplit(duration/2,duration));original();setError(null);};
  const runExport=async(label:string,process:()=>Promise<string>,kind:'video'|'audio'='video',model?:ModelId)=>{
    if(lock.current||importBusy)return;
    lock.current=true;setBusy(true);setError(null);setProgress(-1);original();
    try{
      if(model){
        setPreparingExport(true);
        const cancelled=new Promise<never>((_,reject)=>{waitingExport.current={id:model,cancel:()=>reject(Object.assign(new Error('Export cancelled.'),{code:'E_CANCELLED'}))};});
        await Promise.race([modelPreparation.prepare(model),cancelled]);
        waitingExport.current=null;setPreparingExport(false);
      }
      await ensureVideoSavePermission();if(!alive.current)return;
      const output=await process();
      if(alive.current){setSaved(old=>[{uri:output,label,kind},...old.filter(x=>x.label!==label)].slice(0,4));Alert.alert(kind==='audio'?'MP3 saved':'Video saved',`${label} was saved to ${kind==='audio'?'Music':'Movies'}/IVEditor.`);}
    }catch(e){if(alive.current){const err=e as {code?:string;message?:string};setError(err.code==='E_CANCELLED'?'Export cancelled.':err.message||String(e));}}
    finally{waitingExport.current=null;lock.current=false;if(alive.current){setPreparingExport(false);setBusy(false);setProgress(-1);}}
  };
  const exportFile=(kind:'trim'|'cut',range:TrimRange,label:string)=>{
    if(!duration)return;
    return runExport(label,()=>kind==='cut'?cutToGallery(asset.uri,range,duration):trimToGallery(asset.uri,range,duration));
  };
  const exportComposition=(clips:readonly VideoClip[],canvas:OutputCanvas,label:string)=>{
    void runExport(label,()=>composeToGallery(clips,canvas));
  };
  const exportAudio=(settings:AudioSettings,label:string)=>{if(duration)void runExport(label,()=>audioToGallery(asset.uri,duration,settings));};
  const exportMp3=(settings:Mp3Settings)=>{if(duration)void runExport(`MP3 ${settings.bitrate} kbps`,()=>mp3ToMusic(asset.uri,duration,settings),'audio');};
  const exportObject=(settings:ObjectBlurSettings)=>{if(duration)void runExport('Object-blurred MP4',()=>objectBlurToGallery(asset.uri,duration,settings),'video','object');};
  const exportFace=(settings:FaceBlurSettings)=>{if(duration)void runExport('Face-blurred MP4',()=>faceBlurToGallery(asset.uri,duration,settings),'video','face');};
  const exportAi=(range:TrimRange)=>{if(duration)void runExport('AI enhanced MP4',()=>aiVideoToGallery(asset.uri,range,duration),'video','super-resolution');};
  const exportBlur=(settings:BlurSettings)=>{if(duration)void runExport('Blurred MP4',()=>blurToGallery(asset.uri,duration,settings));};
  const originalClip=useMemo(()=>duration?makeClip('original',asset.uri,asset.fileName||'Original video',duration):null,[duration,asset.uri,asset.fileName]);
  const cancel=async()=>{const waiting=waitingExport.current;if(waiting){waiting.cancel();return;}try{if(!await cancelExport())Alert.alert('Cannot cancel now','Export has not started or the completed file is being saved.');}catch(e){setError(e instanceof Error?e.message:String(e));}};
  const activeModel=modelForVideo(mode);
  const preparedShortcut=useRef(false);
  const prefetch=modelPreparation.prefetch;
  useEffect(()=>{
    if(!initialAiTool||!duration||mode!==initialAiTool||!activeModel||preparedShortcut.current||!focused)return;
    preparedShortcut.current=true;prefetch(activeModel);
  },[initialAiTool,duration,mode,activeModel,focused,prefetch]);
  const ready=!!duration&&!busy&&!playbackError;
  const kept=useMemo(()=>{if(!cutRange||!duration)return [];try{return retainedRanges(cutRange,duration);}catch{return [];}},[cutRange,duration]);
  const parts=useMemo(()=>duration&&duration>=2&&splitAt>0&&splitAt<duration?splitRanges(splitAt,duration):null,[duration,splitAt]);
  const action=(label:string,onPress:()=>void,disabled=false,selected=false)=><Pressable key={label} accessibilityRole="button" accessibilityState={{disabled,selected}} onPress={onPress} disabled={disabled} style={[styles.button,{backgroundColor:selected||/export|save/i.test(label)?colors.primary:colors.card,borderColor:selected?colors.primary:colors.border,borderWidth:1},disabled&&{opacity:.45}]}><Text style={{color:selected||/export|save/i.test(label)?colors.background:colors.textPrimary,fontWeight:'700',textAlign:'center'}}>{label}</Text></Pressable>;
  return <SafeAreaView edges={['bottom','left','right']} style={[styles.root,{backgroundColor:colors.background}]}>
    <ScrollView contentContainerStyle={{padding:spacing.lg,gap:14,paddingBottom:28}}>
      <SectionTitle title={viewOutput?'Export preview':preview?'Selection preview':'Video workspace'} subtitle="Select a tool to edit your clip."/><Text style={{color:colors.textPrimary,fontWeight:'600'}}>{viewOutput?`Export: ${viewOutput.label}`:preview?preview.label:'Original video'}</Text>
      {viewOutput?.kind==='audio'&&!busy&&<Text style={{color:colors.textSecondary}}>MP3 playback — use the player controls below.</Text>}
      {busy?<View style={[styles.preview,styles.processing]}><ActivityIndicator color="#fff"/><Text style={{color:'#fff'}}>Playback released during export</Text></View>:<Video key={key} source={source} style={styles.preview} controls resizeMode="contain" paused={!focused||importBusy} playInBackground={false} playWhenInactive={false} onLoad={data=>{
        if(!preview&&!viewOutput){try{const ms=Math.round(data.duration*1000);fullRange(ms);if(knownDuration.current!==ms){knownDuration.current=ms;setDuration(ms);setTrimRange(fullRange(ms));setCutRange(ms>=2?defaultCut(ms):null);setSplitAt(ms>=2?clampSplit(ms/2,ms):0);}}catch(e){setError(e instanceof Error?e.message:String(e));knownDuration.current=null;setDuration(null);setTrimRange(null);setCutRange(null);}}
        setPlaybackError(false);
      }} onError={()=>{setPlaybackError(true);setError('Unable to play this source or selected range. Try Original or a supported local MP4.');}}/>}
      <MediaDetails asset={{...asset,durationMs:duration??asset.durationMs}}/>
      <View style={styles.row}>{action('Original',original,busy||importBusy)}</View>
      <SectionTitle title="Editing tools" subtitle="Swipe across the tools or scroll down to the active panel."/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{(['trim','cut','split','merge','replace','audio','mp3','blur','ai','face','object'] as const).map(m=><StudioChip key={m} title={m==='trim'?'Trim':m==='cut'?'Cut / remove':m==='split'?'Split':m==='merge'?'Merge':m==='replace'?'Replace':m==='audio'?'Audio':m==='mp3'?'MP3':m==='blur'?'Blur':m==='ai'?'AI enhance':m==='face'?'Face blur':'Object blur'} selected={mode===m} onPress={()=>selectMode(m)} disabled={busy||importBusy||!duration||((m==='cut'||m==='split')&&duration<2)}/>)}</ScrollView>
      {duration&&mode==='trim'&&trimRange?<>
        <TrimTimeline durationMs={duration} range={trimRange} disabled={busy} onChange={changeRange}/>
        <Text style={{color:colors.textPrimary}}>Keep: {formatTime(trimRange.endMs-trimRange.startMs)}</Text>
        {action('Preview selection',()=>showRange(trimRange,'Selected trim preview'),!ready)}
        {action('Export trimmed MP4',()=>{void exportFile('trim',trimRange,'Trimmed MP4');},!ready)}
      </>:null}
      {duration&&mode==='cut'&&cutRange?<>
        <TrimTimeline mode="cut" durationMs={duration} range={cutRange} disabled={busy} onChange={changeRange}/>
        <Text style={{color:colors.textPrimary}}>Remove: {formatTime(cutRange.endMs-cutRange.startMs)} · Output: {formatTime(totalRangeDuration(kept))}</Text>
        {!kept.length?<Text style={{color:colors.error}}>Cannot remove the entire video. Adjust the handles.</Text>:null}
        {action('Preview area to remove',()=>showRange(cutRange,'Area to be removed'),!ready)}
        {kept.map((r,i)=>action(`Preview retained ${kept.length===1?'clip':i===0?'part A':'part B'} (${formatTime(r.endMs-r.startMs)})`,()=>showRange(r,'Retained clip preview'),!ready))}
        <Text style={{color:colors.textSecondary}}>Retained clips are previewed separately. Play the exported MP4 to verify the joined result.</Text>
        {action('Remove selection & export MP4',()=>{void exportFile('cut',cutRange,'Cut MP4');},!ready||!kept.length)}
      </>:null}
      {duration&&mode==='split'&&parts?<>
        <SplitTimeline durationMs={duration} atMs={splitAt} disabled={busy} onChange={changeSplit}/>
        <Text style={{color:colors.textSecondary}}>Split produces two independent MP4 files. Export each part separately.</Text>
        {parts.map((r,i)=><View key={i} style={{gap:8}}><Text style={{color:colors.textPrimary,fontWeight:'600'}}>Part {i===0?'A':'B'}: {formatTime(r.startMs)} – {formatTime(r.endMs)}</Text><View style={styles.row}>{action(`Preview ${i===0?'A':'B'}`,()=>showRange(r,`Part ${i===0?'A':'B'} preview`),!ready)}{action(`Export part ${i===0?'A':'B'}`,()=>{void exportFile('trim',r,`Split part ${i===0?'A':'B'}`);},!ready)}</View></View>)}
      </>:null}
      {originalClip&&<View style={{display:mode==='merge'||mode==='replace'?'flex':'none'}}>
        <ClipCompositionPanel key={originalClip.durationMs} mode={mode==='replace'?'replace':'merge'} original={originalClip} disabled={busy} onPreview={c=>showRange(c.range,c.label,c.uri)} onExport={exportComposition} onImportBusy={setImportBusy}/>
      </View>}
      {duration&&<View style={{display:mode==='audio'?'flex':'none'}}><VideoAudioPanel key={duration} durationMs={duration} disabled={busy} onImportBusy={setImportBusy} onOriginal={original} onPreview={c=>showRange(c.range,c.label,c.uri)} onExport={exportAudio}/></View>}
      {duration&&mode==='mp3'&&<Mp3Panel key={duration} durationMs={duration} disabled={busy||importBusy} onOriginal={original} onPreview={range=>showRange(range,'MP3 selection preview')} onExport={exportMp3}/>}
      {duration&&mode==='blur'&&<VideoBlurPanel key={duration} uri={asset.uri} durationMs={duration} disabled={busy} onRegionBusy={setImportBusy} onOriginal={original} onPreview={range=>showRange(range,'Original blur range preview')} onExport={exportBlur}/>}
      {activeModel&&<ModelPreparationNotice id={activeModel} state={modelPreparation.states[activeModel]} onCancel={()=>{const waiting=waitingExport.current;if(waiting?.id===activeModel)waiting.cancel();if(isDownloadModel(activeModel))void modelPreparation.cancel(activeModel);}} onRetry={!busy?()=>modelPreparation.prefetch(activeModel):undefined}/>}
      {duration&&mode==='ai'&&<AiVideoPanel key={duration} durationMs={duration} disabled={busy||importBusy} onOriginal={original} onPreview={range=>showRange(range,'Original AI range preview')} onExport={exportAi}/>}
      {duration&&mode==='face'&&<FaceBlurPanel key={duration} durationMs={duration} disabled={busy||importBusy} onOriginal={original} onPreview={range=>showRange(range,'Original face blur range preview')} onExport={exportFace}/>}
      {duration&&mode==='object'&&<ObjectBlurPanel key={duration} durationMs={duration} disabled={busy||importBusy} onOriginal={original} onPreview={range=>showRange(range,'Original object blur range preview')} onExport={exportObject}/>}
      {duration?(mode==='trim'||mode==='cut'||mode==='split')?action('Reset selection',reset,busy):null:<Text style={{color:colors.textSecondary}}>Loading video duration…</Text>}
      {busy&&<View style={{gap:8}}><ActivityIndicator color={colors.primary}/><Text style={{color:colors.textPrimary}}>{preparingExport?'Waiting for AI model…':progress===-2?'Saving completed file…':progress<0?'Preparing / processing media…':`Exporting: ${Math.round(progress)}%`}</Text>{progress>=0&&<View style={styles.progressTrack}><View style={{height:6,width:`${Math.max(0,Math.min(100,progress))}%`,backgroundColor:colors.primary}}/></View>}{action('Cancel export',()=>{void cancel();},!preparingExport&&progress===-2)}</View>}
      {!busy&&!importBusy&&saved.length>0&&<><Text style={{color:colors.textPrimary,fontWeight:'600'}}>Latest exports</Text>{saved.map(item=><View key={item.uri} style={{gap:4}}>{action(`Play ${item.label}`,()=>{setViewOutput(item);setPreview(null);setPlaybackError(false);setError(null);})}<Text selectable style={{color:colors.textSecondary}}>{item.uri}</Text></View>)}</>}
      {error&&<Text selectable style={{color:colors.error}}>{error}</Text>}
    </ScrollView>
  </SafeAreaView>;
}
const styles=StyleSheet.create({root:{flex:1},preview:{height:260,width:'100%',backgroundColor:'#090F0D',borderRadius:18,overflow:'hidden'},processing:{alignItems:'center',justifyContent:'center',gap:12},row:{flexDirection:'row',gap:8,flexWrap:'wrap'},button:{padding:12,borderRadius:14,minHeight:48,justifyContent:'center'},progressTrack:{height:6,backgroundColor:'#88888844',borderRadius:3,overflow:'hidden'}});
