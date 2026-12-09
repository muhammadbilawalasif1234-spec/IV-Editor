import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {AdjustmentSlider} from '../../photo-editor/components/AdjustmentSlider';
import {useVideoStudioTheme} from './videoStudioTheme';
import {videoToolStyles} from './videoToolStyles';
import {TrimTimeline} from './TrimTimeline';
import {BlurRegionModal} from './BlurRegionModal';
import {fullRange,formatTime,type TrimRange} from '../domain/trimRange';
import {fullRegion,framePosition,type BlurRegion,type BlurSettings} from '../domain/blurPlan';
import {blurFrame} from '../services/VideoProcessor';
type Frame={uri:string;width:number;height:number};
type Props={uri:string;durationMs:number;disabled:boolean;onOriginal:()=>void;onPreview:(range:TrimRange)=>void;onExport:(s:BlurSettings)=>void;onRegionBusy:(busy:boolean)=>void};
export function VideoBlurPanel({uri,durationMs,disabled,onOriginal,onPreview,onExport,onRegionBusy}:Props){
 const c=useVideoStudioTheme();
 const styles=videoToolStyles(c);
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
  const action=(label:string,fn:()=>void,primary=false,selected=false,caption=label)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:blocked,selected}} disabled={blocked} onPress={fn} style={[styles.button,(primary||selected)&&styles.active,blocked&&styles.disabled]}><Text style={[styles.text,(primary||selected)&&styles.activeText]}>{caption}</Text></Pressable>;
  const whole=region.left===0&&region.top===0&&region.right===1&&region.bottom===1;
  return <View style={styles.root}>
    <View style={styles.row}><Text style={[styles.heading,{flex:1,minWidth:90}]}>Selective blur</Text>{action('Export blurred MP4',()=>onExport({range,region,strength}),true,false,'Export MP4')}</View>
    <Text style={styles.hint}>Full video output · Original sound retained.</Text>
    <TrimTimeline compact selectionLabel="Range to blur" durationMs={durationMs} range={range} disabled={blocked} onChange={r=>{setRange(r);onOriginal();}}/>
    <Text style={styles.hint}>Blur: {formatTime(range.startMs)} – {formatTime(range.endMs)} · Reference frame: {formatTime(framePosition(range,durationMs))}</Text>
    <View style={styles.row}>{action('Preview original range',()=>onPreview(range))}{action('Full duration',()=>{setRange(fullRange(durationMs));onOriginal();})}</View>
    <View style={styles.section}><Text style={styles.heading}>Blur region</Text>
    <View style={styles.row}>{action('Select region',()=>{void selectRegion();})}{action('Entire frame',()=>setRegion(fullRegion()),false,whole)}</View>
    {loading&&<ActivityIndicator color={c.primary}/>}
    <Text style={styles.hint}>{whole?'Entire frame selected':`Selected area: ${Math.round((region.right-region.left)*100)}% width × ${Math.round((region.bottom-region.top)*100)}% height`}</Text>
    <AdjustmentSlider compact label="Blur strength" min={1} value={strength} disabled={blocked} onStart={()=>{}} onChange={setStrength} onEnd={setStrength}/></View>
    <Text style={styles.hint}>The box stays fixed in the video. It does not follow moving subjects. The actual blur is visible in the exported MP4; the pre-export preview is the original video.</Text>

    {error&&<Text selectable style={styles.error}>{error}</Text>}
    {frame&&<BlurRegionModal image={frame} initial={region} onCancel={close} onApply={r=>{setRegion(r);close();}}/>}
  </View>;
}
