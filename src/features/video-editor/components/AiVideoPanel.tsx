import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {TrimTimeline} from './TrimTimeline';
import {formatTime,type TrimRange} from '../domain/trimRange';
import {aiVideoPlan,initialAiRange} from '../domain/aiVideoPlan';
type Props={durationMs:number;disabled:boolean;onOriginal:()=>void;onPreview:(range:TrimRange)=>void;onExport:(range:TrimRange)=>void};
export function AiVideoPanel({durationMs,disabled,onOriginal,onPreview,onExport}:Props){
 const [range,setRange]=useState<TrimRange>(()=>initialAiRange(durationMs));
 let plan:ReturnType<typeof aiVideoPlan>|null=null;
 try{plan=aiVideoPlan(range,durationMs);}catch{/* invalid selection: disable export */}
 const btn=(label:string,fn:()=>void,blocked=false)=><Pressable accessibilityRole="button" disabled={disabled||blocked} onPress={fn} style={[styles.button,(disabled||blocked)&&{opacity:.45}]}><Text style={styles.heading}>{label}</Text></Pressable>;
 return <View style={styles.root}>
  <Text style={styles.heading}>AI video super-resolution (experimental)</Text>
  <Text style={styles.hint}>Select 1–3 seconds. Frames are sampled at 10 fps, fitted to at most 320 pixels on the longest side, then enhanced 3× by our trained model. High-resolution videos may become smaller; motion may look less smooth.</Text>
  <TrimTimeline durationMs={durationMs} range={range} disabled={disabled} onChange={r=>{setRange(r);onOriginal();}}/>
  {btn('Use first 3 seconds',()=>{setRange(initialAiRange(durationMs));onOriginal();})}
  {plan?<Text style={styles.hint}>Export: {formatTime(plan.startMs)} – {formatTime(plan.endMs)} · {plan.frames} AI frames · 10 fps. Duration rounded down to a 100 ms boundary.</Text>:<Text style={{color:'#fca5a5'}}>Select a range between 1 and 3 seconds.</Text>}
  {btn('Preview original range',()=>{if(plan)onPreview(plan);},!plan)}
  {btn('AI enhance & export MP4',()=>{if(plan)onExport(plan);},!plan)}
  <Text style={styles.hint}>On-device CPU inference after one-time model setup. Original audio is retained if present. Play the exported video to inspect the AI result.</Text>
 </View>;
}
const styles=StyleSheet.create({root:{gap:10,backgroundColor:'#172620',padding:12,borderRadius:10},heading:{color:'#fff',fontWeight:'700',fontSize:14},hint:{color:'#B3C6BB',fontSize:12},button:{padding:12,borderRadius:6,backgroundColor:'#30483C',minHeight:44,justifyContent:'center'}});
