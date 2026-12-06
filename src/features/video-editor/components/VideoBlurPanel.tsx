import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,StyleSheet,Text,View} from 'react-native';
import {AdjustmentSlider} from '../../photo-editor/components/AdjustmentSlider';
import {TrimTimeline} from './TrimTimeline';
import {BlurRegionModal} from './BlurRegionModal';
import {fullRange,formatTime,type TrimRange} from '../domain/trimRange';
import {fullRegion,framePosition,type BlurRegion,type BlurSettings} from '../domain/blurPlan';
import {blurFrame} from '../services/VideoProcessor';
type Frame={uri:string;width:number;height:number};
type Props={uri:string;durationMs:number;disabled:boolean;onOriginal:()=>void;onPreview:(range:TrimRange)=>void;onExport:(s:BlurSettings)=>void;onRegionBusy:(busy:boolean)=>void};
export function VideoBlurPanel({uri,durationMs,disabled,onOriginal,onPreview,onExport,onRegionBusy}:Props){
  const [range,setRange]=useState(()=>fullRange(durationMs));
  const [region,setRegion]=useState<BlurRegion>(fullRegion);
  const [strength,setStrength]=useState(65);
  const [frame,setFrame]=useState<Frame|null>(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const lock=useRef(false),mounted=useRef(true),busyCallback=useRef(onRegionBusy);
  busyCallback.current=onRegionBusy;
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(lock.current)busyCallback.current(false);};},[]);
  const close=()=>{setFrame(null);lock.current=false;onRegionBusy(false);};
  const selectRegion=async()=>{
    if(disabled||lock.current)return;
    lock.current=true;onRegionBusy(true);setLoading(true);setError(null);onOriginal();
    try {const result=await blurFrame(uri,framePosition(range,durationMs));if(mounted.current)setFrame(result);}
    catch(e){if(mounted.current){setError(e instanceof Error?e.message:String(e));lock.current=false;onRegionBusy(false);}}
    finally{if(mounted.current)setLoading(false);}
  };
  const blocked=disabled||loading||!!frame;
  const action=(label:string,fn:()=>void)=><Pressable accessibilityRole="button" disabled={blocked} onPress={fn} style={[styles.button,blocked&&{opacity:.45}]}><Text style={styles.buttonText}>{label}</Text></Pressable>;
  const whole=region.left===0&&region.top===0&&region.right===1&&region.bottom===1;
  return <View style={styles.root}>
    <Text style={styles.heading}>Selective video blur</Text>
    <Text style={styles.hint}>Choose when blur starts and ends. The entire original video is exported, with its original sound.</Text>
    <TrimTimeline durationMs={durationMs} range={range} disabled={blocked} onChange={r=>{setRange(r);onOriginal();}}/>
    <Text style={styles.hint}>Blur: {formatTime(range.startMs)} – {formatTime(range.endMs)} · Reference frame: {formatTime(framePosition(range,durationMs))}</Text>
    <View style={styles.row}>{action('Preview original range',()=>onPreview(range))}{action('Full duration',()=>{setRange(fullRange(durationMs));onOriginal();})}</View>
    <Text style={styles.heading}>Blur region</Text>
    <View style={styles.row}>{action('Select region',()=>{void selectRegion();})}{action('Entire frame',()=>setRegion(fullRegion()))}</View>
    {loading&&<ActivityIndicator color="#fff"/>}
    <Text style={styles.hint}>{whole?'Entire frame selected':`Selected area: ${Math.round((region.right-region.left)*100)}% width × ${Math.round((region.bottom-region.top)*100)}% height`}</Text>
    <AdjustmentSlider label="Blur strength" min={1} value={strength} disabled={blocked} onStart={()=>{}} onChange={setStrength} onEnd={setStrength}/>
    <Text style={styles.hint}>The box stays fixed in the video. It does not follow moving subjects. The actual blur is visible in the exported MP4; the pre-export preview is the original video.</Text>
    {action('Export blurred MP4',()=>onExport({range,region,strength}))}
    {error&&<Text selectable style={{color:'#ff9898'}}>{error}</Text>}
    {frame&&<BlurRegionModal image={frame} initial={region} onCancel={close} onApply={r=>{setRegion(r);close();}}/>}
  </View>;
}
const styles=StyleSheet.create({root:{gap:10,backgroundColor:'#172620',padding:12,borderRadius:10},heading:{color:'#fff',fontWeight:'700',fontSize:15},hint:{color:'#B3C6BB',fontSize:12},row:{flexDirection:'row',flexWrap:'wrap',gap:6},button:{padding:12,minHeight:44,justifyContent:'center',borderRadius:6,backgroundColor:'#30483C'},buttonText:{color:'#fff',fontWeight:'600',fontSize:13}});
