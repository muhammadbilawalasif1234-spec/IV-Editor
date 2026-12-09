import React,{useState} from 'react';
import {Pressable,ScrollView,Switch,Text,View} from 'react-native';
import {useVideoStudioTheme} from './videoStudioTheme';
import {videoToolStyles} from './videoToolStyles';
import {TrimTimeline} from './TrimTimeline';
import {AdjustmentSlider} from '../../photo-editor/components/AdjustmentSlider';
import {formatTime,type TrimRange} from '../domain/trimRange';
import {faceBlurPlan,initialFaceRange,type FaceBlurSettings} from '../domain/faceBlurPlan';
type Props={durationMs:number;disabled:boolean;onOriginal:()=>void;onPreview:(r:TrimRange)=>void;onExport:(s:FaceBlurSettings)=>void};
export function FaceBlurPanel({durationMs,disabled,onOriginal,onPreview,onExport}:Props){
 const c=useVideoStudioTheme();
 const styles=videoToolStyles(c);
 const [range,setRange]=useState(()=>initialFaceRange(durationMs));
 const [strength,setStrength]=useState(85),[padding,setPadding]=useState(25);
 const [cover,setCover]=useState(false),[coverEmpty,setCoverEmpty]=useState(false);
 const settings={range,strength,padding,cover,coverEmpty};
 let plan:ReturnType<typeof faceBlurPlan>|null=null;try{plan=faceBlurPlan(settings,durationMs);}catch{/* invalid selection */}
 const btn=(label:string,fn:()=>void,blocked=false,primary=false,selected=false,caption=label)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:disabled||blocked,selected}} disabled={disabled||blocked} onPress={fn} style={[styles.button,(primary||selected)&&styles.active,(disabled||blocked)&&styles.disabled]}><Text style={[styles.text,(primary||selected)&&styles.activeText]}>{caption}</Text></Pressable>;
 return <View style={styles.root}>
  <Text style={styles.warning}>Detection can miss faces, including small, turned or obstructed faces. Review every exported frame before sharing. Blur is not guaranteed anonymization; voices remain audible.</Text>
  <View style={styles.row}><Text style={[styles.heading,{flex:1,minWidth:90}]}>AI face blur</Text>{btn('Detect faces & export MP4',()=>{if(plan)onExport(settings);},!plan,true,false,'Export MP4')}</View>
  <Text style={styles.hint}>Experimental · Selected 1–5 seconds · 10 fps · Max 960 px</Text>
  <TrimTimeline compact selectionLabel="Range to process" durationMs={durationMs} range={range} disabled={disabled} onChange={r=>{setRange(r);onOriginal();}}/>
  {btn('Use first 5 seconds',()=>{setRange(initialFaceRange(durationMs));onOriginal();})}
  <View style={styles.toggle}><Text style={styles.toggleLabel}>Solid black face cover instead of blur</Text><Switch accessibilityLabel="Solid black face cover instead of blur" trackColor={{false:c.controlBorder,true:c.primary}} thumbColor={c.card} value={cover} disabled={disabled} onValueChange={setCover}/></View>
  {!cover&&<AdjustmentSlider compact label="Blur strength" min={1} value={strength} disabled={disabled} onStart={()=>{}} onChange={setStrength} onEnd={setStrength}/>}
  <Text style={styles.hint}>Face margin: {padding}% on each side</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{[0,15,25,40,60].map(p=>btn(`${p}%`,()=>setPadding(p),false,false,p===padding))}</ScrollView>
  <View style={styles.toggle}><Text style={styles.toggleLabel}>Cover entire frame when no face is detected</Text><Switch accessibilityLabel="Cover entire frame when no match is detected" trackColor={{false:c.controlBorder,true:c.primary}} thumbColor={c.card} disabled={disabled} value={coverEmpty} onValueChange={setCoverEmpty}/></View>
  {plan?<Text style={styles.hint}>{formatTime(plan.startMs)} – {formatTime(plan.endMs)} · {plan.frames} frames · 10 fps</Text>:<Text style={styles.error}>Select a 1–5 second range.</Text>}
  {btn('Preview original range',()=>{if(plan)onPreview(plan);},!plan)}


 </View>;
}
