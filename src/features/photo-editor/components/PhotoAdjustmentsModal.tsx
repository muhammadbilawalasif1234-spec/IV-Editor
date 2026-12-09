import {PhotoComparison} from './PhotoStudioControls';
import {PhotoGlyph} from './PhotoGlyph';
import {usePhotoStudioTheme} from './photoStudioTheme';
import React, {useEffect,useRef,useState} from 'react';
import {ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {ADJUSTMENT_TOOLS, enhancementPreset, isNeutral, neutralAdjustments, type AdjustmentKey, type AdjustmentValues} from '../domain/adjustments';
import type {PhotoOperation} from '../domain/photoOperations';
import {renderAdjustmentDraft, type ImageResult} from '../services/ImageProcessor';
import {AdjustmentSlider} from './AdjustmentSlider';

type Props={image:ImageResult; sessionId:string; onCancel:()=>void; onApply:(op:PhotoOperation)=>void};
export function PhotoAdjustmentsModal({image,sessionId,onCancel,onApply}:Props) {
  const c=usePhotoStudioTheme();
  const styles=makeStyles(c);
  const [values,setValues]=useState(neutralAdjustments);
  const current=useRef(values);
  const [selected,setSelected]=useState<AdjustmentKey>('brightness');
  const [draft,setDraft]=useState<ImageResult|null>(null);
  const [busy,setBusy]=useState(false);
  const [dragging,setDragging]=useState(false);
  const [before,setBefore]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const live=useRef(true);const pending=useRef(false);const applying=useRef(false);
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const update=(v:AdjustmentValues)=>{current.current=v;setValues(v);};
  const render=async(v:AdjustmentValues)=>{
    if(pending.current||applying.current)return;
    update(v); setError(null);setBefore(false);setDragging(false);
    if(isNeutral(v)){setDraft(null);return;}
    pending.current=true;setBusy(true);
    try{const result=await renderAdjustmentDraft(sessionId,v);if(live.current)setDraft(result);}
    catch(e){if(live.current)setError(e instanceof Error?e.message:String(e));}
    finally{pending.current=false;if(live.current)setBusy(false);}
  };
  const tool=ADJUSTMENT_TOOLS.find(t=>t.key===selected)!;
  const blocked=busy||dragging;
  const displayed=before||!draft?image:draft;
  const apply=()=>{
    if(pending.current||dragging||error||applying.current)return;
    applying.current=true;
    if(isNeutral(current.current)){onCancel();return;}
    onApply({type:'adjust',values:{...current.current}});
  };
  return <Modal visible animationType="fade" onRequestClose={onCancel} presentationStyle="fullScreen">
    <SafeAreaProvider><SafeAreaView style={styles.root} edges={['top','bottom','left','right']}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onCancel} style={styles.action}><Text style={styles.text}>Cancel</Text></Pressable>
        <Text style={styles.title}>Adjust photo</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Apply adjustments" accessibilityState={{disabled:blocked||!!error}} disabled={blocked||!!error} onPress={apply} style={[styles.apply,(blocked||!!error)&&styles.disabled]}><Text style={[styles.text,{color:c.onPrimary,fontWeight:'700'}]}>Apply</Text></Pressable>
      </View>
      <View testID="photo-draft-canvas" style={styles.preview}>
        <Image source={{uri:displayed.uri}} resizeMode="contain" style={styles.image} onError={()=>setError('Unable to display adjustment preview. Reset or retry.')}/>
        {busy&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.center]}><ActivityIndicator color={c.primary} size="large"/></View>}
        <View pointerEvents="none" style={styles.tag}><Text style={[styles.text,{color:'#FFFFFF'}]}>{before?'Before':draft?'Adjusted preview':'Before adjustments'}</Text></View>
        <View style={{position:'absolute',top:4,right:4}}><PhotoComparison before={before} disabled={blocked||!draft} onChange={setBefore} beforeLabel="Show before adjustments" afterLabel="Show after adjustments"/></View>
      </View>
      <ScrollView testID="photo-draft-controls" style={{flexGrow:0,maxHeight:'28%'}} contentContainerStyle={styles.footer} keyboardShouldPersistTaps="handled">
        <ScrollView style={{flexGrow:0}} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tools}>
          {ADJUSTMENT_TOOLS.map(t=><Pressable key={t.key} accessibilityRole="button" accessibilityState={{selected:selected===t.key,disabled:blocked}} disabled={blocked} onPress={()=>setSelected(t.key)} style={[styles.tool,t.key===selected&&styles.active]}><PhotoGlyph name={t.key} size={18} color={t.key===selected?c.primary:c.textPrimary}/><Text style={styles.text}>{t.label}{values[t.key]!==0?' •':''}</Text></Pressable>)}
        </ScrollView>
        <AdjustmentSlider compact key={selected} label={tool.label} min={tool.min} value={values[selected]} disabled={busy}
          onStart={()=>setDragging(true)} onChange={n=>update({...current.current,[selected]:n})}
          onEnd={n=>{setDragging(false);void render({...current.current,[selected]:n});}}/>
        <Text style={styles.hint}>{busy?'Processing preview…':dragging?'Release to preview':'Release slider to preview'}</Text>
        {error&&<><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pressable disabled={blocked} onPress={()=>void render({...current.current})} style={styles.secondary}><Text style={styles.text}>Retry preview</Text></Pressable></>}
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" disabled={blocked} onPress={()=>void render(neutralAdjustments())} style={styles.secondary}><Text style={styles.text}>Reset</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={blocked} style={styles.secondary} onPress={()=>void render(enhancementPreset())}><Text style={[styles.text,{color:c.primary}]}>Auto enhance</Text></Pressable>
        </View>
      </ScrollView>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}
const makeStyles=(c:ReturnType<typeof usePhotoStudioTheme>)=>StyleSheet.create({root:{flex:1,backgroundColor:c.background},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:5,paddingVertical:2,borderBottomWidth:1,borderBottomColor:c.border},action:{paddingHorizontal:8,minHeight:48,justifyContent:'center'},title:{color:c.textPrimary,fontSize:15,fontWeight:'700'},text:{color:c.textPrimary,fontSize:12},preview:{flex:1,minHeight:0,backgroundColor:'#090F0D',margin:5,borderRadius:12,borderWidth:1,borderColor:c.border,overflow:'hidden'},image:{width:'100%',height:'100%'},center:{alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,.24)'},tag:{position:'absolute',bottom:4,left:4,backgroundColor:'rgba(0,0,0,.75)',padding:4,borderRadius:8},footer:{padding:5,gap:4,backgroundColor:c.surface,borderTopWidth:1,borderColor:c.border,borderTopLeftRadius:12,borderTopRightRadius:12},actions:{flexDirection:'row',gap:5},secondary:{flex:1,minHeight:48,justifyContent:'center',backgroundColor:c.card,padding:4,borderRadius:10,alignItems:'center'},tools:{gap:4,paddingVertical:1},tool:{paddingHorizontal:7,paddingVertical:3,borderRadius:10,backgroundColor:c.card,borderWidth:1,borderColor:c.border,minWidth:68,minHeight:48,alignItems:'center',justifyContent:'center',gap:2},active:{backgroundColor:c.selectedSurface,borderColor:c.primary},hint:{color:c.textSecondary,fontSize:12,textAlign:'center'},error:{color:c.error},apply:{minHeight:48,minWidth:56,paddingHorizontal:9,justifyContent:'center',borderRadius:11,backgroundColor:c.primary,alignItems:'center'},disabled:{opacity:.45}});
