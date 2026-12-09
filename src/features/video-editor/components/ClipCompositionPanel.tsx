import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,StyleSheet,Text,View} from 'react-native';
import {pickMedia} from '../../media-picker/pickMedia';
import {inspectVideo} from '../services/VideoProcessor';
import {useVideoStudioTheme} from './videoStudioTheme';
import {TrimTimeline} from './TrimTimeline';
import {defaultCut} from '../domain/cutSplit';
import {formatTime,fullRange,type TrimRange} from '../domain/trimRange';
import {makeClip,moveClip,replaceSegment,setClipRange,totalClipDuration,validateComposition,MAX_CLIPS,type VideoClip,type OutputCanvas} from '../domain/clipComposition';

type Props={mode:'merge'|'replace'; original:VideoClip; disabled:boolean; onPreview:(clip:VideoClip)=>void; onExport:(clips:readonly VideoClip[],canvas:OutputCanvas,label:string)=>void; onImportBusy:(busy:boolean)=>void};
export function ClipCompositionPanel({mode,original,disabled,onPreview,onExport,onImportBusy}:Props){
  const c=useVideoStudioTheme();
  const styles=compositionStyles(c);
  const [clips,setClips]=useState<VideoClip[]>([original]);
  const [selected,setSelected]=useState(original.id);
  const [removed,setRemoved]=useState<TrimRange>(()=>original.durationMs>=2?defaultCut(original.durationMs):fullRange(original.durationMs));
  const [replacement,setReplacement]=useState<VideoClip|null>(null);
  const [canvas,setCanvas]=useState<OutputCanvas>('landscape');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const counter=useRef(0),alive=useRef(true),importLock=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;}},[]);
  const blocked=disabled||loading;
  const current=clips.find(c=>c.id===selected);
  let plan:VideoClip[]=[],planError:string|null=null;
  try{if(mode==='merge'){plan=clips;validateComposition(plan);}else if(replacement)plan=replaceSegment(original,removed,replacement);}catch(e){planError=e instanceof Error?e.message:String(e);}
  const importClip=async()=>{
    if(blocked||importLock.current||(mode==='merge'&&clips.length>=MAX_CLIPS))return;
    importLock.current=true;setLoading(true);onImportBusy(true);setError(null);
    try{
      const asset=await pickMedia('video');if(!asset||!alive.current)return;
      const duration=await inspectVideo(asset.uri);if(!alive.current)return;
      const id=`clip-${++counter.current}`;
      const clip=makeClip(id,asset.uri,asset.fileName||`Video ${counter.current}`,duration);
      if(mode==='merge'){setClips(old=>[...old,clip]);setSelected(id);}else setReplacement(clip);
    }catch(e){if(alive.current)setError(e instanceof Error?e.message:String(e));}
    finally{importLock.current=false;if(alive.current){setLoading(false);onImportBusy(false);}}
  };
  const action=(label:string,fn:()=>void,off=false,active=false)=>{
    const filled=active||label.startsWith('Export');
    return <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:blocked||off,selected:active}} disabled={blocked||off} onPress={fn} style={[styles.button,filled&&{backgroundColor:c.primary,borderColor:c.primary},(blocked||off)&&styles.disabled]}><Text style={[styles.text,filled&&{color:c.onPrimary}]}>{label}</Text></Pressable>;
  };
  const reset=()=>{setError(null);if(mode==='merge'){setClips([original]);setSelected(original.id);}else{setReplacement(null);setRemoved(original.durationMs>=2?defaultCut(original.durationMs):fullRange(original.durationMs));}};
  return <View style={styles.root}>
    <Text style={styles.heading}>{mode==='merge'?'Merge video clips':'Replace a selected portion'}</Text>
    <Text style={styles.hint}>{mode==='merge'?'Add up to 12 videos, select a clip to trim it, and reorder the list.':'Select the portion of the original to remove, then import and trim the replacement video.'}</Text>
    {mode==='merge'?<>
      {action('Add video from gallery',()=>{void importClip();},clips.length>=MAX_CLIPS)}
      {clips.map((clip,i)=><View key={clip.id} style={[styles.clip,selected===clip.id&&styles.active]}>
        <Text style={styles.text}>{i+1}. {clip.label}</Text><Text style={styles.hint}>{formatTime(clip.range.startMs)} – {formatTime(clip.range.endMs)} · {formatTime(clip.range.endMs-clip.range.startMs)}</Text>
        <View style={styles.row}>
          {action('Select',()=>setSelected(clip.id),false,selected===clip.id)}
          {action('Preview',()=>onPreview(clip))}
          {action('↑ Move',()=>setClips(old=>moveClip(old,i,-1)),i===0)}
          {action('↓ Move',()=>setClips(old=>moveClip(old,i,1)),i===clips.length-1)}
          {action('Remove',()=>{const next=clips.filter(c=>c.id!==clip.id);setClips(next);if(selected===clip.id)setSelected(next[0]?.id??'');},clips.length===1)}
        </View>
      </View>)}
      {current&&<><Text style={styles.heading}>Trim selected clip: {current.label}</Text>
        <TrimTimeline compact durationMs={current.durationMs} range={current.range} disabled={blocked} onChange={r=>setClips(old=>old.map(c=>c.id===current.id?setClipRange(c,r):c))}/>
        {action('Reset clip range',()=>setClips(old=>old.map(c=>c.id===current.id?setClipRange(c,fullRange(c.durationMs)):c)))}</>}
    </>:<>
      <Text style={styles.heading}>Original range to replace</Text>
      <TrimTimeline compact mode="cut" durationMs={original.durationMs} range={removed} disabled={blocked} onChange={setRemoved}/>
      {action('Preview removed portion',()=>onPreview(setClipRange(original,removed)))}
      {action(replacement?'Choose another replacement':'Choose replacement video',()=>{void importClip();})}
      {replacement&&<><Text style={styles.heading}>{replacement.label}</Text>
        <TrimTimeline compact durationMs={replacement.durationMs} range={replacement.range} disabled={blocked} onChange={r=>setReplacement(c=>c?setClipRange(c,r):null)}/>
        {action('Preview replacement',()=>onPreview(replacement))}
        {action('Remove replacement',()=>setReplacement(null))}
        <Text style={styles.hint}>Removed {formatTime(removed.endMs-removed.startMs)} · Inserted {formatTime(replacement.range.endMs-replacement.range.startMs)}. The output length changes if these differ.</Text></>}
    </>}
    {loading&&<ActivityIndicator color={c.primary}/>}
    <Text style={styles.heading}>Output canvas</Text>
    <View style={styles.row}>{(['landscape','portrait','square'] as const).map(c=>action(c==='landscape'?'16:9 · 720p':c==='portrait'?'9:16 · 720p':'1:1 · 720p',()=>setCanvas(c),false,canvas===c))}</View>
    <Text style={styles.hint}>Fit entire frames, with black bars if needed. No stretching or cropping.</Text>
    {plan.length>0&&!planError&&<><Text style={styles.heading}>Output sequence · {formatTime(totalClipDuration(plan))}</Text>
      <View style={styles.track}>{plan.map((clip,i)=><View key={`${clip.id}-${i}`} style={[styles.segment,{flex:clip.range.endMs-clip.range.startMs,backgroundColor:['#4b729f','#428365','#9a673c','#805b9b'][i%4]}]}/>)}</View>
      {plan.map((clip,i)=><View key={`${clip.id}-${i}`} style={styles.sequence}><Text style={[styles.text,{flex:1}]}>{i+1}. {clip.label} · {formatTime(clip.range.endMs-clip.range.startMs)}</Text>{action('Play',()=>onPreview(clip))}</View>)}
    </>}
    <Text style={styles.hint}>Preview clips individually. Play the saved MP4 to check the complete joined result.</Text>
    {error||planError?<Text selectable style={styles.error}>{error||planError}</Text>:null}
    {action(mode==='merge'?'Export merged MP4':'Export replaced MP4',()=>onExport(plan,canvas,mode==='merge'?'Merged MP4':'Replaced MP4'),!!planError||(mode==='merge'?plan.length<2:!replacement))}
    {action('Reset this tool',reset)}
  </View>;
}
function compositionStyles(c:ReturnType<typeof useVideoStudioTheme>){return StyleSheet.create({
  root:{gap:6,backgroundColor:c.surface,padding:6,borderRadius:10,borderWidth:1,borderColor:c.border},heading:{color:c.textPrimary,fontWeight:'700',fontSize:14},text:{color:c.textPrimary,fontWeight:'600',fontSize:12},hint:{color:c.textSecondary,fontSize:11},row:{flexDirection:'row',flexWrap:'wrap',gap:4},button:{paddingHorizontal:8,paddingVertical:4,minHeight:48,justifyContent:'center',borderRadius:8,backgroundColor:c.card,borderWidth:1,borderColor:c.border},active:{borderColor:c.primary,backgroundColor:c.selectedSurface},disabled:{opacity:.45},clip:{gap:4,padding:6,borderRadius:9,borderWidth:1,borderColor:c.border,backgroundColor:c.card},error:{color:c.error},track:{height:24,flexDirection:'row',gap:1,overflow:'hidden',borderRadius:5},segment:{minWidth:1},sequence:{flexDirection:'row',alignItems:'center',gap:4},
});}
