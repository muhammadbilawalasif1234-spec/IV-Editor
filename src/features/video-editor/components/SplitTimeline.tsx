import React,{useMemo,useRef,useState} from 'react';
import {PanResponder,Pressable,StyleSheet,Text,View} from 'react-native';
import {useVideoStudioTheme} from './videoStudioTheme';
import {clampSplit} from '../domain/cutSplit';
import {formatTime,timeAtPosition} from '../domain/trimRange';
type Props={durationMs:number;atMs:number;disabled:boolean;compact?:boolean;onChange:(ms:number)=>void};
const PAD=12;
export function SplitTimeline(props:Props){
  const [width,setWidth]=useState(0);
  const c=useVideoStudioTheme();
  const latest=useRef({...props,width});latest.current={...props,width};
  const drag=useRef<{start:number;width:number}|null>(null);
  const responder=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>!latest.current.disabled&&latest.current.width>PAD*2,
    onPanResponderGrant:e=>{const p=latest.current,w=p.width-PAD*2;if(p.disabled||w<=0)return;const start=clampSplit(timeAtPosition(e.nativeEvent.locationX-PAD,w,p.durationMs),p.durationMs);drag.current={start,width:w};p.onChange(start);},
    onPanResponderMove:(_e,g)=>{const d=drag.current,p=latest.current;if(d&&!p.disabled)p.onChange(clampSplit(d.start+g.dx/d.width*p.durationMs,p.durationMs));},
    onPanResponderRelease:()=>{drag.current=null;},onPanResponderTerminate:()=>{drag.current=null;},onPanResponderTerminationRequest:()=>false,
  }),[]);
  const usable=Math.max(0,width-PAD*2),x=PAD+usable*props.atMs/props.durationMs;
  return <View testID={props.compact?"compact-split-timeline":undefined} style={[styles.root,props.compact&&{padding:6,gap:4,backgroundColor:c.surface,borderColor:c.border,borderWidth:1}]}>
    <View style={styles.row}><Text style={[styles.label,props.compact&&{color:c.textPrimary}]}>Part A: {formatTime(props.atMs)}</Text><Text style={[styles.label,props.compact&&{color:c.textPrimary}]}>Part B: {formatTime(props.durationMs-props.atMs)}</Text></View>
    <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={[styles.touch,props.compact&&{height:48},props.disabled&&{opacity:.5}]} {...responder.panHandlers}>
      <View pointerEvents="none" style={[styles.segment,{left:PAD,width:Math.max(0,x-PAD),backgroundColor:'#315a88'}]}/>
      <View pointerEvents="none" style={[styles.segment,{left:x,width:Math.max(0,PAD+usable-x),backgroundColor:'#347b63'}]}/>
      <View pointerEvents="none" style={[styles.marker,{left:x-PAD}]}><View style={styles.line}/></View>
    </View>
    <Text style={[styles.label,props.compact&&{color:c.textPrimary}]}>Split at {formatTime(props.atMs)} — tap or drag the white marker.</Text>
    <View style={styles.row}>{[-100,100].map(delta=><Pressable key={delta} accessibilityRole="button" accessibilityLabel={`${delta<0?'Earlier':'Later'} split by 0.1 seconds`} disabled={props.disabled} onPress={()=>props.onChange(clampSplit(props.atMs+delta,props.durationMs))} style={[styles.button,props.compact&&{minHeight:48,padding:6,backgroundColor:c.card,borderColor:c.border,borderWidth:1,justifyContent:'center'}]}><Text style={[styles.label,props.compact&&{color:c.textPrimary}]}>{delta<0?'−':'+'}0.1s</Text></Pressable>)}</View>
  </View>;
}
const styles=StyleSheet.create({root:{gap:8,padding:12,borderRadius:10,backgroundColor:'#172620'},row:{flexDirection:'row',justifyContent:'space-between',gap:8},label:{color:'#fff',fontSize:13,fontWeight:'600'},touch:{height:56,justifyContent:'center'},segment:{position:'absolute',height:36,borderRadius:3},marker:{position:'absolute',width:24,height:48,alignItems:'center',justifyContent:'center',backgroundColor:'#f1f5f9',borderRadius:4},line:{height:24,width:3,backgroundColor:'#334155'},button:{padding:12,borderRadius:6,backgroundColor:'#30483C'}});
