import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useVideoStudioTheme} from './videoStudioTheme';
import {videoToolStyles} from './videoToolStyles';
import {TrimTimeline} from './TrimTimeline';
import {formatTime,type TrimRange} from '../domain/trimRange';
import {aiVideoPlan,initialAiRange} from '../domain/aiVideoPlan';
type Props={durationMs:number;disabled:boolean;onOriginal:()=>void;onPreview:(range:TrimRange)=>void;onExport:(range:TrimRange)=>void};
export function AiVideoPanel({durationMs,disabled,onOriginal,onPreview,onExport}:Props){
 const c=useVideoStudioTheme();
 const styles=videoToolStyles(c);
 const [range,setRange]=useState<TrimRange>(()=>initialAiRange(durationMs));
 let plan:ReturnType<typeof aiVideoPlan>|null=null;
 try{plan=aiVideoPlan(range,durationMs);}catch{/* invalid selection: disable export */}
 const btn=(label:string,fn:()=>void,blocked=false,primary=false,selected=false,caption=label)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:disabled||blocked,selected}} disabled={disabled||blocked} onPress={fn} style={[styles.button,(primary||selected)&&styles.active,(disabled||blocked)&&styles.disabled]}><Text style={[styles.text,(primary||selected)&&styles.activeText]}>{caption}</Text></Pressable>;
 return <View style={styles.root}>
  <View style={styles.row}><Text style={[styles.heading,{flex:1,minWidth:90}]}>AI enhance</Text>{btn('AI enhance & export MP4',()=>{if(plan)onExport(plan);},!plan,true,false,'Export MP4')}</View>
  <Text style={styles.hint}>Experimental · 1–3 seconds · 3× model · 10 fps</Text>
  <TrimTimeline compact selectionLabel="Range to process" durationMs={durationMs} range={range} disabled={disabled} onChange={r=>{setRange(r);onOriginal();}}/>
  {btn('Use first 3 seconds',()=>{setRange(initialAiRange(durationMs));onOriginal();})}
  {plan?<Text style={styles.hint}>Export: {formatTime(plan.startMs)} – {formatTime(plan.endMs)} · {plan.frames} AI frames · 10 fps. Duration rounded down to a 100 ms boundary.</Text>:<Text style={styles.error}>Select a range between 1 and 3 seconds.</Text>}
  {btn('Preview original range',()=>{if(plan)onPreview(plan);},!plan)}

  <Text style={styles.hint}>Frames are fitted to at most 320 px on the longest side before 3× enhancement. High-resolution videos may become smaller; motion may look less smooth.</Text>
  <Text style={styles.hint}>On-device CPU inference after one-time model setup. Original audio is retained if present. Play the exported video to inspect the AI result.</Text>
 </View>;
}
