import React,{useState} from 'react';
import {Pressable,StyleSheet,Switch,Text,View} from 'react-native';
import {TrimTimeline} from './TrimTimeline';
import {AdjustmentSlider} from '../../photo-editor/components/AdjustmentSlider';
import {formatTime,type TrimRange} from '../domain/trimRange';
import {faceBlurPlan,initialFaceRange,type FaceBlurSettings} from '../domain/faceBlurPlan';
type Props={durationMs:number;disabled:boolean;onOriginal:()=>void;onPreview:(r:TrimRange)=>void;onExport:(s:FaceBlurSettings)=>void};
export function FaceBlurPanel({durationMs,disabled,onOriginal,onPreview,onExport}:Props){
 const [range,setRange]=useState(()=>initialFaceRange(durationMs));
 const [strength,setStrength]=useState(85),[padding,setPadding]=useState(25);
 const [cover,setCover]=useState(false),[coverEmpty,setCoverEmpty]=useState(false);
 const settings={range,strength,padding,cover,coverEmpty};
 let plan:ReturnType<typeof faceBlurPlan>|null=null;try{plan=faceBlurPlan(settings,durationMs);}catch{/* invalid selection */}
 const btn=(label:string,fn:()=>void,blocked=false)=><Pressable accessibilityRole="button" disabled={disabled||blocked} onPress={fn} style={[styles.button,(disabled||blocked)&&{opacity:.45}]}><Text style={styles.heading}>{label}</Text></Pressable>;
 return <View style={styles.root}>
  <Text style={styles.heading}>Automatic face blur (experimental)</Text>
  <Text style={styles.hint}>Detect and cover faces in each exported frame. Exports only the selected 1–5 seconds, at 10 fps and at most 960 px on the longest side.</Text>
  <TrimTimeline durationMs={durationMs} range={range} disabled={disabled} onChange={r=>{setRange(r);onOriginal();}}/>
  {btn('Use first 5 seconds',()=>{setRange(initialFaceRange(durationMs));onOriginal();})}
  <View style={styles.row}><Text style={styles.hint}>Solid black face cover instead of blur</Text><Switch value={cover} disabled={disabled} onValueChange={setCover}/></View>
  {!cover&&<AdjustmentSlider label="Blur strength" min={1} value={strength} disabled={disabled} onStart={()=>{}} onChange={setStrength} onEnd={setStrength}/>}
  <Text style={styles.hint}>Face margin: {padding}% on each side</Text>
  <View style={styles.row}>{[0,15,25,40,60].map(p=><Pressable key={p} disabled={disabled} onPress={()=>setPadding(p)} style={[styles.button,p===padding&&{backgroundColor:'#17683E'}]}><Text style={styles.heading}>{p}%</Text></Pressable>)}</View>
  <View style={styles.row}><Text style={[styles.hint,{flex:1}]}>Cover entire frame when no face is detected</Text><Switch disabled={disabled} value={coverEmpty} onValueChange={setCoverEmpty}/></View>
  {plan?<Text style={styles.hint}>{formatTime(plan.startMs)} – {formatTime(plan.endMs)} · {plan.frames} frames · 10 fps</Text>:<Text style={{color:'#fca5a5'}}>Select a 1–5 second range.</Text>}
  {btn('Preview original range',()=>{if(plan)onPreview(plan);},!plan)}
  {btn('Detect faces & export MP4',()=>{if(plan)onExport(settings);},!plan)}
  <Text style={{color:'#fbbf24',fontSize:12}}>Detection can miss faces, including small, turned or obstructed faces. Review every exported frame before sharing. Blur is not guaranteed anonymization; voices remain audible.</Text>
 </View>;
}
const styles=StyleSheet.create({root:{gap:10,backgroundColor:'#172620',padding:12,borderRadius:10},heading:{color:'#fff',fontWeight:'700',fontSize:14},hint:{color:'#B3C6BB',fontSize:12},button:{padding:12,borderRadius:6,backgroundColor:'#30483C',minHeight:44,justifyContent:'center'},row:{flexDirection:'row',gap:6,alignItems:'center',flexWrap:'wrap'}});
