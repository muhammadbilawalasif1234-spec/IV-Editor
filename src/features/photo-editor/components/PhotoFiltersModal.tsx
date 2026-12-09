import {PhotoComparison} from './PhotoStudioControls';
import {usePhotoStudioTheme} from './photoStudioTheme';
import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {FILTERS, isIdentityFilter, type FilterId, type FilterOperation} from '../domain/filters';
import {renderFilterDraft, type ImageResult} from '../services/ImageProcessor';
import {AdjustmentSlider} from './AdjustmentSlider';

const SWATCHES:Record<FilterId,string>={original:'#759A89',grayscale:'#9B9B9B',sepia:'#AF845A',vintage:'#AD936F',cinematic:'#447F87',vivid:'#36A374',warm:'#D89B54',cool:'#6394C3',fade:'#B7B6AC',retro:'#CB8461',noir:'#3D4148',matte:'#8E8F9A',rose:'#D58FA1',golden:'#D6AB5D'};

type Props = {image:ImageResult; sessionId:string; onCancel:()=>void; onApply:(op:FilterOperation)=>void};
const initial = ():FilterOperation => ({type:'filter',preset:'original',intensity:100});
export function PhotoFiltersModal({image,sessionId,onCancel,onApply}:Props) {
  const c=usePhotoStudioTheme();
  const styles=makeStyles(c);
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
        <Pressable accessibilityRole="button" accessibilityLabel="Apply filter" accessibilityState={{disabled:blocked||!!error}} disabled={blocked||!!error} onPress={apply} style={[styles.apply,(blocked||!!error)&&styles.disabled]}><Text style={[styles.text,{color:c.onPrimary,fontWeight:'700'}]}>Apply</Text></Pressable>
      </View>
      <View testID="photo-draft-canvas" style={styles.preview}>
        <Image source={{uri:shown.uri}} resizeMode="contain" style={styles.image} onError={()=>setError('Could not display the filter preview. Retry or reset.')}/>
        {busy&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.center]}><ActivityIndicator size="large" color={c.primary}/></View>}
        <View pointerEvents="none" style={styles.tag}><Text style={[styles.text,{color:'#FFFFFF'}]}>{before?'Before filter':draft?FILTERS.find(f=>f.id===op.preset)?.label:'Current image'}</Text></View>
        <View style={{position:'absolute',top:4,right:4}}><PhotoComparison before={before} disabled={blocked||!draft} onChange={setBefore} beforeLabel="Show before filter" afterLabel="Show after filter"/></View>
      </View>
      <ScrollView testID="photo-draft-controls" style={{flexGrow:0,maxHeight:'28%'}} contentContainerStyle={styles.footer} keyboardShouldPersistTaps="handled">
        <ScrollView horizontal style={{flexGrow:0}} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
          {FILTERS.map(f=><Pressable key={f.id} accessibilityRole="button" accessibilityState={{selected:op.preset===f.id,disabled:blocked}} disabled={blocked} onPress={()=>choose(f.id)} style={[styles.option,op.preset===f.id&&styles.selected]}><View accessible={false} style={[styles.swatch,{backgroundColor:SWATCHES[f.id]}]}/><Text style={styles.text}>{f.label}</Text></Pressable>)}
        </ScrollView>
        <AdjustmentSlider compact label="Filter intensity" min={0} value={op.intensity} disabled={busy||op.preset==='original'}
          onStart={()=>{drag.current=true;setDragging(true);}} onChange={n=>update({...current.current,intensity:n})}
          onEnd={n=>{drag.current=false;setDragging(false);void preview({...current.current,intensity:n});}}/>
        <Text style={styles.hint}>{busy?'Processing preview…':dragging?'Release to update preview':'Slide to set intensity'}</Text>

        {error&&<><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pressable disabled={blocked} onPress={()=>void preview({...current.current})} style={styles.secondary}><Text style={styles.text}>Retry preview</Text></Pressable></>}
        <Pressable onPress={()=>void preview(initial())} disabled={blocked} accessibilityRole="button" style={styles.secondary}><Text style={[styles.text,blocked&&styles.disabled]}>Reset filter</Text></Pressable>
      </ScrollView>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}
const makeStyles=(c:ReturnType<typeof usePhotoStudioTheme>)=>StyleSheet.create({root:{flex:1,backgroundColor:c.background},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:5,paddingVertical:2,borderBottomWidth:1,borderBottomColor:c.border},action:{paddingHorizontal:8,minHeight:48,justifyContent:'center'},title:{color:c.textPrimary,fontSize:15,fontWeight:'700'},text:{color:c.textPrimary,fontSize:12},preview:{flex:1,minHeight:0,backgroundColor:'#090F0D',margin:5,borderRadius:12,borderWidth:1,borderColor:c.border,overflow:'hidden'},image:{width:'100%',height:'100%'},center:{alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,.24)'},tag:{position:'absolute',bottom:4,left:4,backgroundColor:'rgba(0,0,0,.75)',padding:4,borderRadius:8},footer:{padding:5,gap:4,backgroundColor:c.surface,borderTopWidth:1,borderColor:c.border,borderTopLeftRadius:12,borderTopRightRadius:12},options:{gap:4,paddingVertical:1},option:{paddingHorizontal:6,paddingVertical:3,borderRadius:10,backgroundColor:c.card,borderWidth:1,borderColor:c.border,alignItems:'center',gap:2,minWidth:64,minHeight:48},swatch:{width:48,height:24,borderRadius:6,borderWidth:1,borderColor:c.controlBorder},selected:{backgroundColor:c.selectedSurface,borderColor:c.primary},hint:{color:c.textSecondary,fontSize:12,textAlign:'center'},secondary:{minHeight:48,justifyContent:'center',padding:4,borderRadius:10,alignItems:'center',backgroundColor:c.card},error:{color:c.error},apply:{minHeight:48,minWidth:56,paddingHorizontal:9,justifyContent:'center',borderRadius:11,backgroundColor:c.primary,alignItems:'center'},disabled:{opacity:.45}});
