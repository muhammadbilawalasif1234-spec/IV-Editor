import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,StyleSheet,Text,View} from 'react-native';
import {AdjustmentSlider} from '../../photo-editor/components/AdjustmentSlider';
import {TrimTimeline} from './TrimTimeline';
import {audioPlan,setAudioRange,type AudioClip,type AudioMode,type AudioSettings} from '../domain/audioPlan';
import {pickAudio} from '../services/VideoProcessor';
import {formatTime,fullRange} from '../domain/trimRange';
type Props={durationMs:number;disabled:boolean;onImportBusy:(busy:boolean)=>void;onPreview:(clip:AudioClip)=>void;onOriginal:()=>void;onExport:(settings:AudioSettings,label:string)=>void};
export function VideoAudioPanel({durationMs,disabled,onImportBusy,onPreview,onOriginal,onExport}:Props){
 const [mode,setMode]=useState<AudioMode>('mute');
 const [originalVolume,setOriginal]=useState(60),[musicVolume,setMusicVolume]=useState(40);
 const [music,setMusic]=useState<AudioClip|null>(null),[loop,setLoop]=useState(true),[loading,setLoading]=useState(false),[error,setError]=useState<string|null>(null);
 const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;}},[]);
 const blocked=disabled||loading,usesMusic=mode==='replace'||mode==='mix';
 const settings:AudioSettings={mode,originalVolume,musicVolume,music,loop};
 let plan:ReturnType<typeof audioPlan>|null=null;
 try{plan=audioPlan(settings,durationMs);}catch{/* Missing audio is expected until selection. */}
 const choose=async()=>{if(blocked||lock.current)return;lock.current=true;setLoading(true);onImportBusy(true);setError(null);onOriginal();try{const clip=await pickAudio();if(alive.current&&clip)setMusic(clip);}catch(e){if(alive.current)setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;if(alive.current){setLoading(false);onImportBusy(false);}}};
 const action=(label:string,fn:()=>void,off=false,selected=false)=><Pressable key={label} accessibilityRole="button" accessibilityState={{disabled:blocked||off,selected}} disabled={blocked||off} onPress={fn} style={[styles.button,selected&&styles.active,(blocked||off)&&styles.disabled]}><Text style={styles.text}>{label}</Text></Pressable>;
 const slider=(label:string,value:number,set:(v:number)=>void)=><AdjustmentSlider label={label} min={0} value={value} disabled={blocked} onStart={()=>{}} onChange={set} onEnd={set}/>;
 const labels:Record<AudioMode,string>={mute:'Remove sound',volume:'Original volume',replace:'Replace audio',mix:'Background music'};
 return <View style={styles.root}>
 <Text style={styles.heading}>Audio editing</Text>
 <Text style={styles.hint}>Audio tools use the entire original video. To edit a previously trimmed or merged video, reopen that exported file.</Text>
 <View style={styles.row}>{(['mute','volume','replace','mix'] as const).map(m=>action(labels[m],()=>{setMode(m);setError(null);onOriginal();},false,mode===m))}</View>
 {mode==='mute'&&<Text style={styles.hint}>Export a video without an audio track.</Text>}
 {(mode==='volume'||mode==='mix')&&slider('Original audio (%)',originalVolume,setOriginal)}
 {usesMusic&&<>{action(music?'Choose another audio file':'Choose audio file',()=>{void choose();})}{loading&&<ActivityIndicator color="#fff"/>}
 {music&&<><Text style={styles.heading}>{music.label}</Text>
 <TrimTimeline durationMs={music.durationMs} range={music.range} disabled={blocked} onChange={r=>{setMusic(c=>c?setAudioRange(c,r):null);onOriginal();}}/>
 <Text style={styles.hint}>Audio selection: {formatTime(music.range.endMs-music.range.startMs)}</Text>
 <View style={styles.row}>{action('Listen to selection',()=>onPreview(music))}{action('Reset audio range',()=>{setMusic(c=>c?setAudioRange(c,fullRange(c.durationMs)):null);onOriginal();})}{action('Remove audio file',()=>{setMusic(null);onOriginal();})}</View>
 {slider('Music volume (%)',musicVolume,setMusicVolume)}
 {action(loop?'Loop audio: On':'Loop audio: Off',()=>setLoop(v=>!v),false,loop)}
 <Text style={styles.hint}>{loop?'Selected audio repeats until the video ends.':'Audio plays once; any remaining video has no added music.'} Longer audio is cut at the video end.</Text></>}
 </>}
 {plan&&<Text style={styles.hint}>Effective levels: original {Math.round(plan.originalGain*100)}% · music {Math.round(plan.musicGain*100)}%. Combined levels above 100% are proportionally reduced to reserve mixing headroom.</Text>}
 <Text style={styles.hint}>Listen to the source audio separately. Play the exported MP4 to hear the final mix.</Text>
 {error&&<Text selectable style={styles.error}>{error}</Text>}
 {action('Export audio-edited MP4',()=>onExport(settings,labels[mode]+' MP4'),!plan)}
 {action('Reset audio tool',()=>{setMode('mute');setMusic(null);setOriginal(60);setMusicVolume(40);setLoop(true);setError(null);onOriginal();})}
 </View>;
}
const styles=StyleSheet.create({root:{gap:10,backgroundColor:'#172620',padding:12,borderRadius:10},heading:{color:'#fff',fontWeight:'700',fontSize:15},text:{color:'#fff',fontWeight:'600',fontSize:13},hint:{color:'#B3C6BB',fontSize:12},row:{flexDirection:'row',flexWrap:'wrap',gap:6},button:{paddingHorizontal:10,paddingVertical:10,minHeight:44,justifyContent:'center',borderRadius:6,backgroundColor:'#30483C'},active:{borderWidth:2,borderColor:'#A7F3C9'},disabled:{opacity:.45},error:{color:'#ff9a9a'}});
