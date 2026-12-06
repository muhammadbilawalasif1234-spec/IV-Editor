import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {FILTERS, isIdentityFilter, type FilterId, type FilterOperation} from '../domain/filters';
import {renderFilterDraft, type ImageResult} from '../services/ImageProcessor';
import {AdjustmentSlider} from './AdjustmentSlider';

type Props = {image:ImageResult; sessionId:string; onCancel:()=>void; onApply:(op:FilterOperation)=>void};
const initial = ():FilterOperation => ({type:'filter',preset:'original',intensity:100});
export function PhotoFiltersModal({image,sessionId,onCancel,onApply}:Props) {
  const [op,setOp] = useState(initial);
  const current = useRef(op);
  const [draft,setDraft] = useState<ImageResult|null>(null);
  const [busy,setBusy] = useState(false);
  const [dragging,setDragging] = useState(false);
  const [before,setBefore] = useState(false);
  const [error,setError] = useState<string|null>(null);
  const live=useRef(true), pending=useRef(false), drag=useRef(false), closing=useRef(false);
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  function update(next:FilterOperation) {current.current=next;setOp(next);}
  async function preview(next:FilterOperation) {
    if(pending.current||closing.current)return;
    update(next);setError(null);setBefore(false);setDragging(false);drag.current=false;
    if(isIdentityFilter(next)){setDraft(null);return;}
    pending.current=true;setBusy(true);
    try {
      const result=await renderFilterDraft(sessionId,next);
      if(live.current&&!closing.current)setDraft(result);
    } catch(e) {
      if(live.current&&!closing.current){setDraft(null);setError(e instanceof Error?e.message:String(e));}
    } finally {
      pending.current=false;if(live.current&&!closing.current)setBusy(false);
    }
  }
  const blocked=busy||dragging;
  const shown=before||!draft?image:draft;
  const choose=(preset:FilterId)=>{if(!drag.current&&!pending.current)void preview({type:'filter',preset,intensity:current.current.intensity});};
  const cancel=()=>{if(!closing.current){closing.current=true;onCancel();}};
  const apply=()=>{
    if(closing.current||pending.current||drag.current||error)return;
    const value={...current.current};closing.current=true;
    if(isIdentityFilter(value))onCancel();else onApply(value);
  };
  return <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={cancel}>
    <SafeAreaProvider><SafeAreaView style={styles.root} edges={['top','bottom','left','right']}>
      <View style={styles.header}>
        <Pressable onPress={cancel} accessibilityRole="button" style={styles.action}><Text style={styles.text}>Cancel</Text></Pressable>
        <Text style={styles.title}>Photo filters</Text>
        <Pressable onPress={()=>void preview(initial())} disabled={blocked} accessibilityRole="button" style={styles.action}><Text style={[styles.text,blocked&&styles.disabled]}>Reset</Text></Pressable>
      </View>
      <View style={styles.preview}>
        <Image source={{uri:shown.uri}} resizeMode="contain" style={styles.image} onError={()=>setError('Could not display the filter preview. Retry or reset.')}/>
        {busy&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.center]}><ActivityIndicator size="large" color="#fff"/></View>}
        <View pointerEvents="none" style={styles.tag}><Text style={styles.text}>{before?'Before filter':draft?FILTERS.find(f=>f.id===op.preset)?.label:'Current image'}</Text></View>
      </View>
      <View style={styles.footer}>
        <Text style={styles.hint}>Select a filter to preview the actual processed photo.</Text>
        <ScrollView horizontal style={{flexGrow:0}} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
          {FILTERS.map(f=><Pressable key={f.id} accessibilityRole="button" accessibilityState={{selected:op.preset===f.id,disabled:blocked}} disabled={blocked} onPress={()=>choose(f.id)} style={[styles.option,op.preset===f.id&&styles.selected]}><Text style={styles.text}>{f.label}</Text></Pressable>)}
        </ScrollView>
        <AdjustmentSlider label="Filter intensity" min={0} value={op.intensity} disabled={busy||op.preset==='original'}
          onStart={()=>{drag.current=true;setDragging(true);}} onChange={n=>update({...current.current,intensity:n})}
          onEnd={n=>{drag.current=false;setDragging(false);void preview({...current.current,intensity:n});}}/>
        <Text style={styles.hint}>{busy?'Processing preview…':dragging?'Release to update preview':'Intensity 0 = no effect · 100 = full filter'}</Text>
        <Pressable accessibilityRole="button" disabled={blocked||!draft} onPress={()=>setBefore(v=>!v)} style={[styles.secondary,(blocked||!draft)&&styles.disabled]}><Text style={styles.text}>{before?'Show after':'Show before'}</Text></Pressable>
        {error&&<><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pressable disabled={blocked} onPress={()=>void preview({...current.current})} style={styles.secondary}><Text style={styles.text}>Retry preview</Text></Pressable></>}
        <Pressable accessibilityRole="button" disabled={blocked||!!error} onPress={apply} style={[styles.apply,(blocked||!!error)&&styles.disabled]}><Text style={styles.title}>Apply filter</Text></Pressable>
      </View>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}
const styles=StyleSheet.create({root:{flex:1,backgroundColor:'#101615'},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:8},action:{padding:10},title:{color:'#fff',fontSize:17,fontWeight:'600'},text:{color:'#fff',fontSize:14},preview:{flex:1,minHeight:80,backgroundColor:'#090F0D'},image:{width:'100%',height:'100%'},center:{alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,.24)'},tag:{position:'absolute',top:8,left:8,backgroundColor:'rgba(0,0,0,.65)',padding:6,borderRadius:4},footer:{padding:12,gap:10},options:{gap:8,paddingVertical:4},option:{paddingHorizontal:14,paddingVertical:12,borderRadius:8,backgroundColor:'#273C32'},selected:{backgroundColor:'#17683e'},hint:{color:'#B3C6BB',fontSize:12,textAlign:'center'},secondary:{padding:11,borderRadius:8,alignItems:'center',backgroundColor:'#273C32'},error:{color:'#ff9a9a'},apply:{padding:13,borderRadius:8,backgroundColor:'#17683E',alignItems:'center'},disabled:{opacity:.45}});
