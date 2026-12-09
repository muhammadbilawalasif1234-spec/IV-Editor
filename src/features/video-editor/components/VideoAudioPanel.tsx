import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,Text,View} from 'react-native';
import {AdjustmentSlider} from '../../photo-editor/components/AdjustmentSlider';
import {useVideoStudioTheme} from './videoStudioTheme';
import {videoToolStyles} from './videoToolStyles';
import {TrimTimeline} from './TrimTimeline';
import {audioPlan,setAudioRange,type AudioClip,type AudioMode,type AudioSettings} from '../domain/audioPlan';
import {pickAudio} from '../services/VideoProcessor';
import {formatTime,fullRange} from '../domain/trimRange';
type Props={durationMs:number;disabled:boolean;onImportBusy:(busy:boolean)=>void;onPreview:(clip:AudioClip)=>void;onOriginal:()=>void;onExport:(settings:AudioSettings,label:string)=>void};
export function VideoAudioPanel({durationMs,disabled,onImportBusy,onPreview,onOriginal,onExport}:Props){
 const c=useVideoStudioTheme();
 const styles=videoToolStyles(c);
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
 const action=(label:string,fn:()=>void,off=false,selected=false,primary=false,caption=label)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:blocked||off,selected}} disabled={blocked||off} onPress={fn} style={[styles.button,(selected||primary)&&styles.active,(blocked||off)&&styles.disabled]}><Text style={[styles.text,(selected||primary)&&styles.activeText]}>{caption}</Text></Pressable>;
 const slider=(label:string,value:number,set:(v:number)=>void)=><AdjustmentSlider compact label={label} min={0} value={value} disabled={blocked} onStart={()=>{}} onChange={set} onEnd={set}/>;
 const labels:Record<AudioMode,string>={mute:'Remove sound',volume:'Original volume',replace:'Replace audio',mix:'Background music'};
 return <View style={styles.root}>
 <View style={styles.row}><Text style={[styles.heading,{flex:1,minWidth:90}]}>Audio mixer</Text>{action('Export audio-edited MP4',()=>onExport(settings,labels[mode]+' MP4'),!plan,false,true,'Export MP4')}</View>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{(['mute','volume','replace','mix'] as const).map(m=>action(labels[m],()=>{setMode(m);setError(null);onOriginal();},false,mode===m,false,({mute:'Mute',volume:'Volume',replace:'Replace',mix:'Mix'} as const)[m]))}</ScrollView>
 <Text style={styles.hint}>Applies to the entire original video. Reopen a saved edit to mix its audio.</Text>
 {mode==='mute'&&<Text style={styles.hint}>Export a video without an audio track.</Text>}
 {(mode==='volume'||mode==='mix')&&slider('Original audio (%)',originalVolume,setOriginal)}
 {usesMusic&&<View style={styles.section}>{action(music?'Choose another audio file':'Choose audio file',()=>{void choose();})}{loading&&<ActivityIndicator color={c.primary}/>}
 {music&&<><Text style={styles.heading}>{music.label}</Text>
 <TrimTimeline compact selectionLabel="Selected audio range" durationMs={music.durationMs} range={music.range} disabled={blocked} onChange={r=>{setMusic(c=>c?setAudioRange(c,r):null);onOriginal();}}/>
 <Text style={styles.hint}>Audio selection: {formatTime(music.range.endMs-music.range.startMs)}</Text>
 <View style={styles.row}>{action('Listen to selection',()=>onPreview(music))}{action('Reset audio range',()=>{setMusic(c=>c?setAudioRange(c,fullRange(c.durationMs)):null);onOriginal();})}{action('Remove audio file',()=>{setMusic(null);onOriginal();})}</View>
 {slider('Music volume (%)',musicVolume,setMusicVolume)}
 {action(loop?'Loop audio: On':'Loop audio: Off',()=>setLoop(v=>!v),false,loop)}
 <Text style={styles.hint}>{loop?'Selected audio repeats until the video ends.':'Audio plays once; any remaining video has no added music.'} Longer audio is cut at the video end.</Text></>}
 </View>}
 {plan&&<Text style={styles.hint}>Effective levels: original {Math.round(plan.originalGain*100)}% · music {Math.round(plan.musicGain*100)}%. Combined levels above 100% are proportionally reduced to reserve mixing headroom.</Text>}
 <Text style={styles.hint}>Listen to the source audio separately. Play the exported MP4 to hear the final mix.</Text>
 {error&&<Text selectable style={styles.error}>{error}</Text>}

 {action('Reset audio tool',()=>{setMode('mute');setMusic(null);setOriginal(60);setMusicVolume(40);setLoop(true);setError(null);onOriginal();})}
 </View>;
}
