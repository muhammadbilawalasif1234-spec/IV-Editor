import {StudioStatus} from '../../app-kit/components/StudioStatus';
import {useModelPreparation} from '../../core/ai/useModelPreparation';
import {ModelPreparationNotice} from '../../core/ai/ModelPreparationNotice';
import {modelForVideo,isDownloadModel,modelProgress,MODEL_INFO,type ModelId} from '../../core/ai/modelPreparation';
import {ObjectBlurPanel} from './components/ObjectBlurPanel';
import type {ObjectBlurSettings} from './domain/objectBlurPlan';
import {FaceBlurPanel} from './components/FaceBlurPanel';
import type {FaceBlurSettings} from './domain/faceBlurPlan';
import {AiVideoPanel} from './components/AiVideoPanel';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import Video from 'react-native-video';
import {useIsFocused,usePreventRemove} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {PhotoGlyph} from '../photo-editor/components/PhotoGlyph';
import {VideoGlyph} from './components/VideoGlyph';
import {useVideoStudioTheme,videoPanelHeight} from './components/videoStudioTheme';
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
export function VideoEditorScreen({route,navigation}:Props){
  const {asset,initialAiTool}=route.params;
  const colors=useVideoStudioTheme();
  const {height,width,fontScale}=useWindowDimensions();
  const landscape=width>=600&&width>height;
  const [bodyHeight,setBodyHeight]=useState(0);
  const [controlsOpen,setControlsOpen]=useState(true);
  const [filesOpen,setFilesOpen]=useState(false);
  const panel=useRef<ScrollView>(null);
  const toolbar=useRef<ScrollView>(null);
  const firstToolbarLayout=useRef(false);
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
  const [completed,setCompleted]=useState<Saved|null>(null);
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
  const selectMode=(next:Mode)=>{if(busy||importBusy)return;setMode(next);setControlsOpen(true);setFilesOpen(false);panel.current?.scrollTo({y:0,animated:false});original();setError(null);const id=modelForVideo(next);if(id)modelPreparation.prefetch(id);};
  const changeRange=(r:TrimRange)=>{if(mode==='cut')setCutRange(r);else setTrimRange(r);original();setError(null);};
  const changeSplit=(ms:number)=>{setSplitAt(ms);original();setError(null);};
  const reset=()=>{if(!duration)return;if(mode==='trim')setTrimRange(fullRange(duration));else if(mode==='cut'&&duration>=2)setCutRange(defaultCut(duration));else if(mode==='split'&&duration>=2)setSplitAt(clampSplit(duration/2,duration));original();setError(null);};
  const runExport=async(label:string,process:()=>Promise<string>,kind:'video'|'audio'='video',model?:ModelId)=>{
    if(lock.current||importBusy)return;
    lock.current=true;setCompleted(null);setBusy(true);setError(null);setProgress(-1);original();
    try{
      if(model){
        setPreparingExport(true);
        const cancelled=new Promise<never>((_,reject)=>{waitingExport.current={id:model,cancel:()=>reject(Object.assign(new Error('Export cancelled.'),{code:'E_CANCELLED'}))};});
        await Promise.race([modelPreparation.prepare(model),cancelled]);
        waitingExport.current=null;setPreparingExport(false);
      }
      await ensureVideoSavePermission();if(!alive.current)return;
      const output=await process();
      if(alive.current){const item={uri:output,label,kind};setSaved(old=>[item,...old.filter(x=>x.label!==label)].slice(0,4));setCompleted(item);}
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
  const ready=!!duration&&!busy&&!importBusy&&!playbackError;
  const kept=useMemo(()=>{if(!cutRange||!duration)return [];try{return retainedRanges(cutRange,duration);}catch{return [];}},[cutRange,duration]);
  const parts=useMemo(()=>duration&&duration>=2&&splitAt>0&&splitAt<duration?splitRanges(splitAt,duration):null,[duration,splitAt]);
  const action=(label:string,onPress:()=>void,disabled=false,selected=false)=>{
    const filled=selected||/export|save/i.test(label)&&!/^cancel/i.test(label);
    return <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled,selected}} onPress={onPress} disabled={disabled} style={[styles.button,{backgroundColor:filled?colors.primary:colors.card,borderColor:filled?colors.primary:colors.border},disabled&&{opacity:.45}]}><Text style={{color:filled?colors.onPrimary:colors.textPrimary,fontSize:12,fontWeight:'700',textAlign:'center'}}>{label}</Text></Pressable>;
  };
  const blocked=busy||importBusy;
  const preparingModel=preparingExport&&activeModel?modelPreparation.states[activeModel]:undefined;
  const downloadPercent=activeModel&&isDownloadModel(activeModel)&&preparingModel?.phase==='preparing'?modelProgress(preparingModel.bytes,MODEL_INFO[activeModel].bytes):undefined;
  const panelBudget=videoPanelHeight(bodyHeight||height-100,fontScale,landscape,!filesOpen&&(mode==='trim'||mode==='cut'));
  const toolNames:Record<Mode,string>={trim:'Trim',cut:'Cut',split:'Split',merge:'Merge',replace:'Replace',audio:'Audio',mp3:'MP3',blur:'Blur',ai:'Enhance',face:'Face blur',object:'Object blur'};
  const modes:Mode[]=['trim','cut','split','merge','replace','audio','mp3','blur','ai','face','object'];
  const showFiles=()=>{setFilesOpen(v=>!v);setControlsOpen(true);panel.current?.scrollTo({y:0,animated:false});};
  return <SafeAreaView edges={['top','bottom','left','right']} style={[styles.root,{backgroundColor:colors.background}]}>
    <View style={[styles.header,{borderBottomColor:colors.border}]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={blocked} onPress={()=>navigation.goBack()} style={[styles.iconButton,blocked&&{opacity:.45}]}><PhotoGlyph name="back" color={colors.textPrimary} size={20}/></Pressable>
      <Text numberOfLines={1} style={[styles.title,{color:colors.textPrimary}]}>Video Editor</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Media details and latest exports" accessibilityState={{selected:filesOpen,disabled:blocked}} disabled={blocked} onPress={showFiles} style={[styles.button,{borderColor:colors.border,backgroundColor:filesOpen?colors.primary:colors.card},blocked&&{opacity:.45}]}><Text style={{fontWeight:'700',fontSize:12,color:filesOpen?colors.onPrimary:colors.textPrimary}}>Files{saved.length?` (${saved.length})`:''}</Text></Pressable>
    </View>
    <View style={[styles.body,landscape&&{flexDirection:'row',gap:8}]} onLayout={e=>setBodyHeight(e.nativeEvent.layout.height)}>
      <View style={styles.previewColumn}>
      <View testID="video-fixed-canvas" style={[styles.canvas,{borderColor:colors.border}]}>
        {busy?<View style={styles.processing}>
          <StudioStatus centered colors={colors} tone={preparingExport?'ai':'loading'} title={preparingExport?'Preparing AI model…':progress===-2?'Saving completed file…':progress<0?'Processing media…':'Exporting media…'} detail={preparingExport?'One-time setup. Cancel export to stop waiting; model setup may continue.':progress===-2?'Writing to your device.':'Playback is paused while processing.'} progress={preparingExport?downloadPercent:progress>=0?progress:undefined}/>
          {action('Cancel export',()=>{void cancel();},!preparingExport&&progress===-2)}
        </View>:<Video key={key} source={source} style={styles.preview} controls resizeMode="contain" paused={!focused||importBusy} playInBackground={false} playWhenInactive={false} onLoad={data=>{
          if(!preview&&!viewOutput){try{const ms=Math.round(data.duration*1000);fullRange(ms);if(knownDuration.current!==ms){knownDuration.current=ms;setDuration(ms);setTrimRange(fullRange(ms));setCutRange(ms>=2?defaultCut(ms):null);setSplitAt(ms>=2?clampSplit(ms/2,ms):0);}}catch(e){setError(e instanceof Error?e.message:String(e));knownDuration.current=null;setDuration(null);setTrimRange(null);setCutRange(null);}}
          setPlaybackError(false);
        }} onError={()=>{setPlaybackError(true);setError('Unable to play this source or selected range. Try Original or a supported local MP4.');}}/>}
      </View>
      <View style={styles.metadata}>
        <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{color:colors.textPrimary,fontSize:12,fontWeight:'700'}}>{viewOutput?`Export: ${viewOutput.label}`:preview?preview.label:'Original video'}</Text><Text numberOfLines={1} style={{color:colors.textSecondary,fontSize:11}}>{viewOutput?(viewOutput.kind==='audio'?'MP3 playback':'Saved video'):preview?formatTime(preview.range.endMs-preview.range.startMs):duration?formatTime(duration):'Loading duration…'}{!viewOutput&&!preview&&asset.width&&asset.height?` · ${asset.width} × ${asset.height}`:''}</Text></View>
        {action('Original',original,blocked)}
      </View>
      {!busy&&!error&&completed&&<StudioStatus colors={colors} tone="success" title={completed.kind==='audio'?'MP3 saved':'Video saved'} detail={`${completed.label} · ${completed.kind==='audio'?'Music':'Movies'}/IVEditor`} action={{label:'Play saved file',disabled:blocked,onPress:()=>{setViewOutput(completed);setPreview(null);setPlaybackError(false);setCompleted(null);}}} secondary={{label:'Dismiss',onPress:()=>setCompleted(null)}}/>}
      {error&&<Pressable accessibilityRole="button" accessibilityLabel="View editing error" onPress={()=>Alert.alert('Video editor',error,[{text:'Dismiss',onPress:()=>setError(null)},{text:'OK'}])} style={[styles.error,{borderColor:colors.error,backgroundColor:colors.surface}]}><Text numberOfLines={2} style={{color:colors.error,fontSize:12,flex:1}}>{error}</Text><Text style={{color:colors.error,fontSize:12,fontWeight:'700'}}>Details</Text></Pressable>}
      </View>
      <View style={[styles.controlColumn,landscape&&{flex:1,minWidth:0,flexShrink:1}]}>
      <View testID="video-tool-dock" style={[styles.dock,{backgroundColor:colors.surface,borderColor:colors.border}]}>
        <ScrollView ref={toolbar} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:4}} onContentSizeChange={()=>{if(!firstToolbarLayout.current){firstToolbarLayout.current=true;if(initialAiTool)toolbar.current?.scrollToEnd({animated:false});}}}>
          {modes.map(m=>{const selected=mode===m&&!filesOpen,disabled=blocked||!duration||((m==='cut'||m==='split')&&duration<2);const ink=selected?colors.onPrimary:colors.primary;return <Pressable key={m} accessibilityRole="button" accessibilityLabel={toolNames[m]} accessibilityState={{selected,disabled}} disabled={disabled} onPress={()=>selectMode(m)} style={[styles.tile,{backgroundColor:selected?colors.primary:colors.card,borderColor:selected?colors.primary:colors.border,opacity:disabled?.45:1}]}>
            <VideoGlyph name={m} color={ink}/>
            <Text style={{color:selected?colors.onPrimary:colors.textPrimary,fontSize:11,fontWeight:'600',textAlign:'center'}}>{toolNames[m]}</Text>
          </Pressable>;})}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel={controlsOpen?'Hide editing controls':'Show editing controls'} accessibilityState={{expanded:controlsOpen,disabled:blocked}} disabled={blocked} onPress={()=>setControlsOpen(v=>!v)} style={[styles.iconButton,{opacity:blocked?.45:1}]}><Text style={{color:colors.primary,fontSize:18,fontWeight:'700'}}>{controlsOpen?'⌄':'⌃'}</Text></Pressable>
      </View>
      <View style={{display:controlsOpen&&!busy?'flex':'none',flexShrink:1,minHeight:0}}>
        <ScrollView testID="video-controls-scroll" ref={panel} style={{maxHeight:panelBudget,flexGrow:0}} contentContainerStyle={{gap:6,padding:2,paddingBottom:6}} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          <View style={{display:filesOpen?'flex':'none',gap:6}}>
            <MediaDetails asset={{...asset,durationMs:duration??asset.durationMs}}/>
            <Text style={{color:colors.textPrimary,fontSize:13,fontWeight:'700'}}>Latest exports</Text>
            {saved.length===0&&<Text style={{color:colors.textSecondary,fontSize:12}}>Export a clip to preview it here.</Text>}
            {saved.map(item=><View key={item.uri} style={{gap:4}}>{action(`Play ${item.label}`,()=>{setViewOutput(item);setPreview(null);setPlaybackError(false);setError(null);},blocked)}<Text selectable style={{color:colors.textSecondary,fontSize:11}}>{item.uri}</Text></View>)}
          </View>
          <View style={{display:filesOpen?'none':'flex',gap:6}}>
      {duration&&mode==='trim'&&trimRange?<>
        <TrimTimeline compact durationMs={duration} range={trimRange} disabled={blocked} onChange={changeRange}/>
        <Text style={{color:colors.textPrimary}}>Keep: {formatTime(trimRange.endMs-trimRange.startMs)}</Text>

      </>:null}
      {duration&&mode==='cut'&&cutRange?<>
        <TrimTimeline compact mode="cut" durationMs={duration} range={cutRange} disabled={blocked} onChange={changeRange}/>
        <Text style={{color:colors.textPrimary}}>Remove: {formatTime(cutRange.endMs-cutRange.startMs)} · Output: {formatTime(totalRangeDuration(kept))}</Text>
        {!kept.length?<Text style={{color:colors.error}}>Cannot remove the entire video. Adjust the handles.</Text>:null}
        {action('Preview area to remove',()=>showRange(cutRange,'Area to be removed'),!ready)}
        {kept.map((r,i)=>action(`Preview retained ${kept.length===1?'clip':i===0?'part A':'part B'} (${formatTime(r.endMs-r.startMs)})`,()=>showRange(r,'Retained clip preview'),!ready))}
        <Text style={{color:colors.textSecondary}}>Retained clips are previewed separately. Play the exported MP4 to verify the joined result.</Text>

      </>:null}
      {duration&&mode==='split'&&parts?<>
        <SplitTimeline compact durationMs={duration} atMs={splitAt} disabled={blocked} onChange={changeSplit}/>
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
      {duration?(mode==='trim'||mode==='cut'||mode==='split')?action('Reset selection',reset,blocked):null:<Text style={{color:colors.textSecondary}}>Loading video duration…</Text>}
          </View>
        </ScrollView>
        {!filesOpen&&mode==='trim'&&trimRange&&<View style={styles.footer}>{action('Preview selection',()=>showRange(trimRange,'Selected trim preview'),!ready)}{action('Export trimmed MP4',()=>{void exportFile('trim',trimRange,'Trimmed MP4');},!ready)}</View>}
        {!filesOpen&&mode==='cut'&&cutRange&&<View style={styles.footer}>{action('Remove selection & export MP4',()=>{void exportFile('cut',cutRange,'Cut MP4');},!ready||!kept.length)}</View>}
      </View>
      </View>
    </View>
  </SafeAreaView>;
}
const styles=StyleSheet.create({
  root:{flex:1},header:{flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:8,paddingVertical:2,borderBottomWidth:1},title:{flex:1,minWidth:0,fontSize:17,fontWeight:'700'},iconButton:{width:48,minHeight:48,alignItems:'center',justifyContent:'center'},
  body:{flex:1,minHeight:0,paddingHorizontal:8,paddingVertical:4,gap:4},previewColumn:{flex:1,minHeight:0,minWidth:0,gap:4},controlColumn:{minHeight:0,flexShrink:0,gap:4},canvas:{flex:1,minHeight:0,backgroundColor:'#090F0D',borderRadius:12,borderWidth:1,overflow:'hidden'},preview:{flex:1,width:'100%'},processing:{flex:1,alignItems:'center',justifyContent:'center',gap:8,padding:12},
  metadata:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:2},dock:{flexDirection:'row',alignItems:'center',borderWidth:1,borderRadius:12,padding:3,gap:2},tile:{minHeight:48,minWidth:62,borderWidth:1,borderRadius:9,justifyContent:'center',alignItems:'center',paddingHorizontal:5,paddingVertical:3,gap:2},
  row:{flexDirection:'row',gap:6,flexWrap:'wrap'},footer:{flexDirection:'row',flexWrap:'wrap',gap:4,justifyContent:'flex-end'},button:{paddingHorizontal:10,paddingVertical:5,borderRadius:10,borderWidth:1,minHeight:48,justifyContent:'center'},error:{flexDirection:'row',alignItems:'center',gap:6,borderWidth:1,borderRadius:8,padding:6,minHeight:48},
});
