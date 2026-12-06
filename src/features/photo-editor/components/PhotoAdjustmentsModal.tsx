import React, {useEffect,useRef,useState} from 'react';
import {ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {ADJUSTMENT_TOOLS, enhancementPreset, isNeutral, neutralAdjustments, type AdjustmentKey, type AdjustmentValues} from '../domain/adjustments';
import type {PhotoOperation} from '../domain/photoOperations';
import {renderAdjustmentDraft, type ImageResult} from '../services/ImageProcessor';
import {AdjustmentSlider} from './AdjustmentSlider';

type Props={image:ImageResult; sessionId:string; onCancel:()=>void; onApply:(op:PhotoOperation)=>void};
export function PhotoAdjustmentsModal({image,sessionId,onCancel,onApply}:Props) {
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
        <Pressable accessibilityRole="button" disabled={blocked} onPress={()=>void render(neutralAdjustments())} style={styles.action}><Text style={[styles.text,blocked&&styles.disabled]}>Reset</Text></Pressable>
      </View>
      <View style={styles.preview}>
        <Image source={{uri:displayed.uri}} resizeMode="contain" style={styles.image} onError={()=>setError('Unable to display adjustment preview. Reset or retry.')}/>
        {busy&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.center]}><ActivityIndicator color="#fff" size="large"/></View>}
        <View pointerEvents="none" style={styles.tag}><Text style={styles.text}>{before?'Before':draft?'Adjusted preview':'Before adjustments'}</Text></View>
      </View>
      <View style={styles.footer}>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" disabled={blocked} style={styles.secondary} onPress={()=>void render(enhancementPreset())}><Text style={styles.text}>Auto enhance</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={blocked||!draft} style={styles.secondary} onPress={()=>setBefore(v=>!v)}><Text style={[styles.text,!draft&&styles.disabled]}>{before?'Show after':'Show before'}</Text></Pressable>
        </View>
        <Text style={styles.hint}>One-tap preset · no AI or internet required</Text>
        <ScrollView style={{flexGrow:0}} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tools}>
          {ADJUSTMENT_TOOLS.map(t=><Pressable key={t.key} accessibilityRole="button" accessibilityState={{selected:selected===t.key,disabled:blocked}} disabled={blocked} onPress={()=>setSelected(t.key)} style={[styles.tool,t.key===selected&&styles.active]}><Text style={styles.text}>{t.label}{values[t.key]!==0?' •':''}</Text></Pressable>)}
        </ScrollView>
        <AdjustmentSlider key={selected} label={tool.label} min={tool.min} value={values[selected]} disabled={busy}
          onStart={()=>setDragging(true)} onChange={n=>update({...current.current,[selected]:n})}
          onEnd={n=>{setDragging(false);void render({...current.current,[selected]:n});}}/>
        <Text style={styles.hint}>{busy?'Processing preview…':dragging?'Release to preview':'Drag slider to adjust · release to refresh preview'}</Text>
        {error&&<><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pressable disabled={blocked} onPress={()=>void render({...current.current})} style={styles.secondary}><Text style={styles.text}>Retry preview</Text></Pressable></>}
        <Pressable accessibilityRole="button" accessibilityState={{disabled:blocked||!!error}} disabled={blocked||!!error} onPress={apply} style={[styles.apply,(blocked||!!error)&&styles.disabled]}><Text style={styles.title}>Apply adjustments</Text></Pressable>
      </View>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}
const styles=StyleSheet.create({root:{flex:1,backgroundColor:'#101615'},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:8},action:{padding:10},title:{color:'#fff',fontSize:17,fontWeight:'600'},text:{color:'#fff',fontSize:14},preview:{flex:1,minHeight:80,backgroundColor:'#090F0D'},image:{width:'100%',height:'100%'},center:{alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,.24)'},tag:{position:'absolute',top:8,left:8,backgroundColor:'rgba(0,0,0,.65)',padding:6,borderRadius:4},footer:{padding:12,gap:10},actions:{flexDirection:'row',gap:8},secondary:{flex:1,backgroundColor:'#273C32',padding:12,borderRadius:8,alignItems:'center'},tools:{gap:8,paddingVertical:4},tool:{paddingHorizontal:12,paddingVertical:10,borderRadius:8,backgroundColor:'#273C32'},active:{backgroundColor:'#17683e'},hint:{color:'#B3C6BB',fontSize:12,textAlign:'center'},error:{color:'#ff9a9a'},apply:{padding:13,borderRadius:8,backgroundColor:'#17683E',alignItems:'center'},disabled:{opacity:.45}});
