import {usePhotoStudioTheme} from './photoStudioTheme';
import React, {useMemo, useRef, useState} from 'react';
import {PanResponder, StyleSheet, Text, View, Pressable} from 'react-native';
import {sliderValue} from '../domain/adjustments';

type Props = {compact?:boolean; label:string; min:number; value:number; disabled:boolean; onChange:(n:number)=>void; onStart:()=>void; onEnd:(n:number)=>void};
/** Drag changes the label immediately; the native preview is requested on release. */
export function AdjustmentSlider(props: Props) {
  const c=usePhotoStudioTheme();
  const styles=makeStyles(c,props.compact===true);
  const [width,setWidth]=useState(0);
  const latest=useRef({...props,width}); latest.current={...props,width};
  const start=useRef(0); const last=useRef(props.value); const dragging=useRef(false);
  const responder=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>!latest.current.disabled && latest.current.width>0,
    onMoveShouldSetPanResponder:()=>false,
    onPanResponderGrant:e=>{
      const p=latest.current; dragging.current=true; start.current=e.nativeEvent.locationX;
      last.current=sliderValue(start.current,p.width,p.min); p.onStart(); p.onChange(last.current);
    },
    onPanResponderMove:(_e,g)=>{
      if (!dragging.current) return;
      const p=latest.current; last.current=sliderValue(start.current+g.dx,p.width,p.min); p.onChange(last.current);
    },
    onPanResponderRelease:()=>{if(dragging.current){dragging.current=false;latest.current.onEnd(last.current);}},
    onPanResponderTerminate:()=>{if(dragging.current){dragging.current=false;latest.current.onEnd(last.current);}},
    onPanResponderTerminationRequest:()=>false,
  }),[]);
  const step=(delta:number)=>{
    if(props.disabled||dragging.current)return;
    props.onEnd(Math.max(props.min,Math.min(100,props.value+delta)));
  };
  const fraction=(props.value-props.min)/(100-props.min);
  return <View style={styles.root}>
    <View style={styles.labels}><Text style={styles.label}>{props.label}</Text><Text style={styles.label}>{props.value>0?'+':''}{props.value}</Text></View>
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${props.label}`} disabled={props.disabled} onPress={()=>step(-5)} style={styles.step}><Text style={styles.label}>−</Text></Pressable>
      <View style={[styles.touch,props.disabled&&styles.disabled]} onLayout={e=>setWidth(e.nativeEvent.layout.width)}
        accessible accessibilityRole="adjustable" accessibilityLabel={props.label} accessibilityState={{disabled:props.disabled}}
        accessibilityValue={{min:props.min,max:100,now:props.value}}
        accessibilityActions={[{name:'increment'},{name:'decrement'}]}
        onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='increment')step(5);if(e.nativeEvent.actionName==='decrement')step(-5);}}
        {...responder.panHandlers}>
        <View pointerEvents="none" style={styles.track}/>
        <View pointerEvents="none" style={[styles.fill,{width:width*fraction}]}/>
        <View pointerEvents="none" style={[styles.thumb,{left:width*fraction-9}]}/>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${props.label}`} disabled={props.disabled} onPress={()=>step(5)} style={styles.step}><Text style={styles.label}>+</Text></Pressable>
    </View>
  </View>;
}
const makeStyles=(c:ReturnType<typeof usePhotoStudioTheme>,compact:boolean)=>StyleSheet.create({root:{gap:compact?1:5},labels:{flexDirection:'row',justifyContent:'space-between'},label:{color:c.textPrimary,fontSize:compact?13:15,fontWeight:'600'},row:{flexDirection:'row',alignItems:'center',gap:compact?8:14},step:{padding:compact?4:10,minWidth:48,minHeight:48,justifyContent:'center',alignItems:'center',backgroundColor:c.card,borderRadius:compact?10:14},touch:{flex:1,height:compact?48:44,justifyContent:'center'},track:{height:4,backgroundColor:c.controlBorder,borderRadius:2},fill:{position:'absolute',left:0,height:4,backgroundColor:c.primary,borderRadius:2},thumb:{position:'absolute',width:18,height:18,borderRadius:9,backgroundColor:c.primary},disabled:{opacity:0.45}});
