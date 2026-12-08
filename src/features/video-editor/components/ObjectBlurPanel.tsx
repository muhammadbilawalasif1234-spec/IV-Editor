import React,{useState} from 'react';
import {Pressable,StyleSheet,Switch,Text,View} from 'react-native';
import {TrimTimeline} from './TrimTimeline';
import {AdjustmentSlider} from '../../photo-editor/components/AdjustmentSlider';
import {formatTime,type TrimRange} from '../domain/trimRange';
import {objectBlurPlan,initialObjectRange,OBJECT_CATEGORIES,type ObjectBlurSettings,type ObjectCategory} from '../domain/objectBlurPlan';
type Props={durationMs:number;disabled:boolean;onOriginal:()=>void;onPreview:(r:TrimRange)=>void;onExport:(s:ObjectBlurSettings)=>void};
export function ObjectBlurPanel({durationMs,disabled,onOriginal,onPreview,onExport}:Props){
 const [range,setRange]=useState(()=>initialObjectRange(durationMs));
 const [strength,setStrength]=useState(85),[padding,setPadding]=useState(25);
 const [cover,setCover]=useState(false),[coverEmpty,setCoverEmpty]=useState(false);
 const [category,setCategory]=useState<ObjectCategory>('all'),[confidence,setConfidence]=useState(60);
 const labels:Record<ObjectCategory,string>={all:'All objects',fashion:'Fashion',home:'Home goods',food:'Food',places:'Places',plants:'Plants'};
 const settings={range,strength,padding,cover,coverEmpty,category,confidence};
 let plan:ReturnType<typeof objectBlurPlan>|null=null;try{plan=objectBlurPlan(settings,durationMs);}catch{/* invalid selection */}
 const btn=(label:string,fn:()=>void,blocked=false)=><Pressable accessibilityRole="button" disabled={disabled||blocked} onPress={fn} style={[styles.button,(disabled||blocked)&&{opacity:.45}]}><Text style={styles.heading}>{label}</Text></Pressable>;
 return <View style={styles.root}>
  <Text style={styles.heading}>Automatic object blur (experimental)</Text>
  <Text style={styles.hint}>Detect and cover objects in each exported frame. Exports only the selected 1–5 seconds, at 10 fps and at most 960 px on the longest side.</Text>
  <TrimTimeline durationMs={durationMs} range={range} disabled={disabled} onChange={r=>{setRange(r);onOriginal();}}/>
  {btn('Use first 5 seconds',()=>{setRange(initialObjectRange(durationMs));onOriginal();})}
  <Text style={styles.hint}>The detector prepares automatically. If model setup requires internet access, wait for preparation to finish. Detection runs locally.</Text>
  <Text style={styles.heading}>Target category</Text>
  <View style={styles.row}>{OBJECT_CATEGORIES.map(c=><Pressable key={c} disabled={disabled} accessibilityRole="button" accessibilityState={{selected:category===c,disabled}} onPress={()=>setCategory(c)} style={[styles.button,c===category&&{backgroundColor:'#17683E'}]}><Text style={styles.heading}>{labels[c]}</Text></Pressable>)}</View>
  {category!=='all'&&<AdjustmentSlider label="Classification confidence" min={0} value={confidence} disabled={disabled} onStart={()=>{}} onChange={setConfidence} onEnd={setConfidence}/>}
  <View style={styles.row}><Text style={styles.hint}>Solid black object cover instead of blur</Text><Switch value={cover} disabled={disabled} onValueChange={setCover}/></View>
  {!cover&&<AdjustmentSlider label="Blur strength" min={1} value={strength} disabled={disabled} onStart={()=>{}} onChange={setStrength} onEnd={setStrength}/>}
  <Text style={styles.hint}>Object margin: {padding}% on each side</Text>
  <View style={styles.row}>{[0,15,25,40,60].map(p=><Pressable key={p} disabled={disabled} onPress={()=>setPadding(p)} style={[styles.button,p===padding&&{backgroundColor:'#17683E'}]}><Text style={styles.heading}>{p}%</Text></Pressable>)}</View>
  <View style={styles.row}><Text style={[styles.hint,{flex:1}]}>Cover entire frame when no matching object is detected</Text><Switch disabled={disabled} value={coverEmpty} onValueChange={setCoverEmpty}/></View>
  {coverEmpty&&<Text style={styles.hint}>Frames with no matching object will be black. If the entire segment has no matches, export fails.</Text>}
  {plan?<Text style={styles.hint}>{formatTime(plan.startMs)} – {formatTime(plan.endMs)} · {plan.frames} frames · 10 fps</Text>:<Text style={{color:'#fca5a5'}}>Select a 1–5 second range.</Text>}
  {btn('Preview original range',()=>{if(plan)onPreview(plan);},!plan)}
  {btn('Detect objects & export MP4',()=>{if(plan)onExport(settings);},!plan)}
  <Text style={{color:'#fbbf24',fontSize:12}}>Detection can miss objects. Categories are broad and classification can be wrong. Review every exported frame before sharing. Blur is not guaranteed anonymization; audio remains audible.</Text>
 </View>;
}
const styles=StyleSheet.create({root:{gap:10,backgroundColor:'#172620',padding:12,borderRadius:10},heading:{color:'#fff',fontWeight:'700',fontSize:14},hint:{color:'#B3C6BB',fontSize:12},button:{padding:12,borderRadius:6,backgroundColor:'#30483C',minHeight:44,justifyContent:'center'},row:{flexDirection:'row',gap:6,alignItems:'center',flexWrap:'wrap'}});
