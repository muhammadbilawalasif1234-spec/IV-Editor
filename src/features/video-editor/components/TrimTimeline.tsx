import React, {useMemo, useRef, useState} from 'react';
import {PanResponder, Pressable, StyleSheet, Text, View} from 'react-native';
import {useVideoStudioTheme} from './videoStudioTheme';
import {formatTime, moveHandle, timeAtPosition, type TrimHandle, type TrimRange} from '../domain/trimRange';

type Props = {durationMs: number; range: TrimRange; disabled: boolean; mode?: 'trim' | 'cut'; compact?:boolean; selectionLabel?:string; onChange: (range: TrimRange) => void};
const PAD = 12;
export function TrimTimeline(props: Props) {
  const [width,setWidth] = useState(0);
  const [precision,setPrecision]=useState(false);
  const c=useVideoStudioTheme();
  const latest = useRef({...props,width}); latest.current = {...props,width};
  const drag = useRef<{handle: TrimHandle; initial: TrimRange; time: number; width: number} | null>(null);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !latest.current.disabled && latest.current.width > 2 * PAD,
    onMoveShouldSetPanResponder: () => false,
    onPanResponderGrant: e => {
      const p = latest.current, w = p.width - 2 * PAD;
      if (p.disabled || w <= 0) return;
      const touched = timeAtPosition(e.nativeEvent.locationX - PAD, w, p.durationMs);
      const handle = Math.abs(touched-p.range.startMs) <= Math.abs(touched-p.range.endMs) ? 'start' : 'end';
      drag.current = {handle,initial:p.range,time:handle==='start'?p.range.startMs:p.range.endMs,width:w};
    },
    onPanResponderMove: (_e,g) => {
      const d=drag.current,p=latest.current;
      if (!d || p.disabled) return;
      p.onChange(moveHandle(d.initial,d.handle,d.time + g.dx / d.width * p.durationMs,p.durationMs));
    },
    onPanResponderRelease: () => {drag.current=null;},
    onPanResponderTerminate: () => {drag.current=null;},
    onPanResponderTerminationRequest: () => false,
  }),[]);
  const usable = Math.max(0,width-2*PAD);
  const x1 = PAD + usable * props.range.startMs / props.durationMs;
  const x2 = PAD + usable * props.range.endMs / props.durationMs;
  function step(handle: TrimHandle, delta: number) {
    const start = handle==='start'?props.range.startMs:props.range.endMs;
    props.onChange(moveHandle(props.range,handle,start+delta,props.durationMs));
  }
  if(props.compact)return <View testID="compact-trim-timeline" style={[styles.compactRoot,{backgroundColor:c.surface,borderColor:c.border}]}>
    <View style={styles.labels}><Text style={[styles.label,{color:c.textPrimary}]}>{props.mode==='cut'?'Cut start':'Start'} {formatTime(props.range.startMs)}</Text><Text style={[styles.label,{color:c.textPrimary}]}>{props.mode==='cut'?'Cut end':'End'} {formatTime(props.range.endMs)}</Text></View>
    <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={[styles.compactTouch,props.disabled&&{opacity:.5}]} {...responder.panHandlers}>
      <View pointerEvents="none" style={[styles.rail,{backgroundColor:c.card,borderWidth:1,borderColor:c.border}]}/>
      <View pointerEvents="none" style={[styles.selection,{left:x1,width:Math.max(0,x2-x1),borderColor:props.mode==='cut'?'#F87171':c.primary,backgroundColor:props.mode==='cut'?'#742D36':c.selectedSurface}]}/>
      {[x1,x2].map((x,i)=><View key={i} pointerEvents="none" style={[styles.handle,{left:x-PAD,backgroundColor:props.mode==='cut'?'#F87171':c.primary}]}><View style={[styles.grip,{backgroundColor:props.mode==='cut'?'#742D36':c.onPrimary}]}/></View>)}
    </View>
    <View style={[styles.labels,{gap:6}]}><Text style={{flex:1,color:c.textSecondary,fontSize:11}}>{props.selectionLabel??(props.mode==='cut'?'Red range is removed.':'Mint range is retained.')}</Text><Pressable accessibilityRole="button" accessibilityLabel="Fine tune trim range" accessibilityState={{expanded:precision,disabled:props.disabled}} disabled={props.disabled} onPress={()=>setPrecision(v=>!v)} style={[styles.precision,{borderColor:c.border,backgroundColor:c.card}]}><Text style={{fontSize:12,fontWeight:'700',color:c.primary}}>{precision?'Done':'Fine tune'}</Text></Pressable></View>
    {precision&&(['start','end'] as const).map(handle=><View key={handle} style={styles.labels}><Text style={[styles.label,{color:c.textPrimary}]}>{handle==='start'?'Start':'End'}</Text><View style={styles.buttons}>{[-100,100].map(delta=><Pressable key={delta} accessibilityRole="button" accessibilityLabel={`${delta<0?'Decrease':'Increase'} ${handle} by 0.1 seconds`} disabled={props.disabled} onPress={()=>step(handle,delta)} style={[styles.precision,{backgroundColor:c.card,borderColor:c.border}]}><Text style={[styles.label,{color:c.textPrimary}]}>{delta<0?'−':'+'}0.1s</Text></Pressable>)}</View></View>)}
  </View>;
  return <View style={styles.root}>
    <View style={styles.labels}><Text style={styles.label}>{props.mode==='cut'?'Cut start':'Start'} {formatTime(props.range.startMs)}</Text><Text style={styles.label}>{props.mode==='cut'?'Cut end':'End'} {formatTime(props.range.endMs)}</Text></View>
    <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={[styles.touch,props.disabled&&{opacity:.5}]} {...responder.panHandlers}>
      <View pointerEvents="none" style={styles.rail}/>
      <View pointerEvents="none" style={[styles.selection,props.mode==='cut'&&styles.cutSelection,{left:x1,width:Math.max(0,x2-x1)}]}/>
      {[x1,x2].map((x,i)=><View key={i} pointerEvents="none" style={[styles.handle,props.mode==='cut'&&styles.cutHandle,{left:x-PAD}]}><View style={styles.grip}/></View>)}
    </View>
    <Text style={styles.hint}>{props.mode==='cut'?'Red selection will be removed.':'Mint selection will be retained.'} Drag handles or use 0.1-second adjustments.</Text>
    {(['start','end'] as const).map(handle=><View key={handle} style={styles.labels}>
      <Text style={styles.label}>{handle==='start'?'Start':'End'}</Text>
      <View style={styles.buttons}>{[-100,100].map(delta=><Pressable key={delta} accessibilityRole="button" accessibilityLabel={`${delta<0?'Decrease':'Increase'} ${handle} by 0.1 seconds`} disabled={props.disabled} onPress={()=>step(handle,delta)} style={styles.button}><Text style={styles.label}>{delta<0?'−': '+'}0.1s</Text></Pressable>)}</View>
    </View>)}
  </View>;
}
const styles=StyleSheet.create({compactRoot:{gap:3,padding:6,borderRadius:10,borderWidth:1},compactTouch:{height:48,justifyContent:'center'},precision:{minHeight:48,minWidth:48,paddingHorizontal:8,borderWidth:1,borderRadius:8,alignItems:'center',justifyContent:'center'},root:{gap:8,backgroundColor:'#172620',padding:12,borderRadius:10},labels:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},label:{color:'#fff',fontWeight:'600',fontSize:13},hint:{color:'#B3C6BB',fontSize:12},touch:{height:56,justifyContent:'center'},rail:{position:'absolute',left:PAD,right:PAD,height:36,borderRadius:4,backgroundColor:'#3C5047'},selection:{position:'absolute',height:36,borderWidth:2,borderColor:'#A7F3C9',backgroundColor:'#315B44'},handle:{position:'absolute',width:PAD*2,height:48,borderRadius:5,backgroundColor:'#A7F3C9',alignItems:'center',justifyContent:'center'},cutSelection:{borderColor:'#f87171',backgroundColor:'#742d36'},cutHandle:{backgroundColor:'#f87171'},grip:{width:3,height:18,backgroundColor:'#17402C',borderRadius:2},buttons:{flexDirection:'row',gap:8},button:{paddingHorizontal:12,paddingVertical:9,borderRadius:6,backgroundColor:'#30483C'}});
