import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, View, Pressable, useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {PhotoToolButton,PhotoComparison,PhotoStudioButton as StudioButton} from './components/PhotoStudioControls';
import {photoPanelHeight,usePhotoStudioTheme} from './components/photoStudioTheme';
import {PhotoGlyph} from './components/PhotoGlyph';
import {StudioStatus} from '../../app-kit/components/StudioStatus';
import {PhotoModelNotice} from './components/PhotoModelNotice';
import type {ModelId} from '../../core/ai/modelPreparation';
import {MediaDetails} from '../../core/media/MediaDetails';
import {photoShortcut,type PhotoAiTool} from '../../app/navigation/studioTools';
import type {RootStackParamList} from '../../app/navigation/types';
import {pickMedia} from '../media-picker/pickMedia';
import {ObjectRemovalModal} from './components/ObjectRemovalModal';
import {supportsObjectRemoval} from './domain/objectRemoval';
import {BACKGROUND_COLORS} from './domain/backgroundRemoval';
import {AI_MAX_SIDE} from './domain/aiUpscale';
import {integer} from './domain/photoOperations';
import {errorMessage, usePhotoEditor} from './hooks/usePhotoEditor';
import {VisualCropModal} from './components/VisualCropModal';
import {PhotoAdjustmentsModal} from './components/PhotoAdjustmentsModal';
import {PhotoFiltersModal} from './components/PhotoFiltersModal';
import type {ImageFormat} from './services/ImageProcessor';

type Props = NativeStackScreenProps<RootStackParamList, 'PhotoEditor'>;
export function PhotoEditorScreen({route,navigation}: Props) {
  const {asset,initialAiTool} = route.params;
  const colors = usePhotoStudioTheme();
  const {height,width,fontScale}=useWindowDimensions();
  const scroll=useRef<ScrollView>(null);
  const [bodyHeight,setBodyHeight]=useState(0);
  const [controlsOpen,setControlsOpen]=useState(true);
  const [resizeOpen,setResizeOpen]=useState(false);
  const [enhanceMode,setEnhanceMode]=useState<'adjust'|'filters'>('adjust');
  const editor = usePhotoEditor(asset.uri);
  const {preview, session, busy, history, saved} = editor;
  const [tool,setTool]=useState<'transform'|'enhance'|'ai'|'export'>(initialAiTool?'ai':'transform');
  const [aiTool,setAiTool]=useState<PhotoAiTool>(initialAiTool??'enhance');
  const [original, setOriginal] = useState(false);
  const [objectOpen,setObjectOpen]=useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [rw, setRW] = useState(''); const [rh, setRH] = useState('');
  const [quality, setQuality] = useState('90');
  const [format, setFormat] = useState<ImageFormat>('jpeg');
  const [pickingBackground,setPickingBackground]=useState(false);
  const [backgroundColor,setBackgroundColor]=useState<string>('#FFFFFF');
  const [failed, setFailed] = useState(false);
  const shown = original ? session : preview;
  useEffect(() => {
    if (!preview) return;
    setOriginal(false); setCropOpen(false); setAdjustOpen(false); setFilterOpen(false); setObjectOpen(false);
    setRW(String(preview.width)); setRH(String(preview.height));
  }, [preview]);
  useEffect(() => setFailed(false), [shown?.uri]);
  const disabled = busy || pickingBackground || !preview;
  const draftDisabled=disabled || !session || failed || history.present.length>=40;
  const backgroundDisabled=disabled || failed || history.present.length>=40;
  const initialShortcut=photoShortcut(initialAiTool);
  const preparedShortcut=useRef(false);
  const prefetch=editor.modelPreparation.prefetch;
  useEffect(()=>{
    if(!initialShortcut||!preview||busy||preparedShortcut.current||tool!=='ai')return;
    preparedShortcut.current=true;
    prefetch(initialShortcut.model);
  },[initialShortcut,preview,busy,tool,prefetch]);
  async function chooseBackground() {
    if(backgroundDisabled) return;
    setPickingBackground(true); editor.setError(null);
    editor.modelPreparation.prefetch('background-removal');
    try {
      const chosen=await pickMedia('photo');
      if(chosen){setOriginal(false);await editor.applyBackgroundImage(chosen.uri);}
    } catch(e){editor.setError(errorMessage(e));}
    finally{setPickingBackground(false);}
  }
  const run = (fn: () => void) => { try { fn(); } catch (e) { editor.setError(errorMessage(e)); } };
  const field = (label: string, value: string, change: (v: string) => void) => (
    <View style={styles.field}>
      <Text style={{color: colors.textSecondary}}>{label}</Text>
      <TextInput value={value} onChangeText={change} keyboardType="number-pad" editable={!busy && !pickingBackground}
        accessibilityLabel={label} style={[styles.input, {color: colors.textPrimary, borderColor: colors.border,backgroundColor:colors.card}]} />
    </View>
  );
  const openPanel=(next:typeof tool)=>{setTool(next);setControlsOpen(true);setResizeOpen(false);};
  const openExport=()=>openPanel('export');
  const preparing=Object.values(editor.modelPreparation.states).some(item=>item?.phase==='preparing');
  const needsAttention=busy||failed||!!editor.error||editor.canRetry||!!saved||preparing||Object.values(editor.modelPreparation.states).some(item=>item&&item.phase!=='ready');
  const selectAiTool=(next:PhotoAiTool)=>{setAiTool(next);const shortcut=photoShortcut(next);if(shortcut&&!disabled)prefetch(shortcut.model);};
  const panelTitle=tool==='transform'?'Transform':tool==='enhance'?'Adjust & filters':tool==='ai'?'AI tools':'Export';
  useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});},[tool,resizeOpen,controlsOpen,aiTool]);
  // Surface progress and results even when the user was inspecting another part of the panel.
  useEffect(()=>{if(needsAttention){setControlsOpen(true);scroll.current?.scrollTo({y:0,animated:false});}},[needsAttention,editor.error,saved,preparing]);
  const openAdjustment=(mode:'adjust'|'filters')=>{openPanel('enhance');setEnhanceMode(mode);setOriginal(false);if(mode==='adjust')setAdjustOpen(true);else setFilterOpen(true);};
  return (
    <SafeAreaView edges={['top','bottom','left','right']} style={{flex:1, backgroundColor:colors.background}}>
      <View style={[styles.header,{borderBottomColor:colors.border}]}>
        <PhotoToolButton title="Back" icon="back" compact onPress={()=>navigation.goBack()}/>
        <View style={{flex:1,minWidth:0}}><Text accessibilityRole="header" accessibilityLabel="Photo Editor" numberOfLines={1} style={[styles.headerTitle,{color:colors.textPrimary}]}>{width<350&&fontScale>=1.35?'Photo':'Photo Editor'}</Text></View>
        <PhotoToolButton title="Undo" icon="undo" compact disabled={disabled||!history.past.length} onPress={()=>void editor.undo()}/>
        <PhotoToolButton title="Redo" icon="redo" compact disabled={disabled||!history.future.length} onPress={()=>void editor.redo()}/>
        <Pressable accessibilityRole="button" accessibilityLabel="Export" accessibilityState={{disabled}} disabled={disabled} onPress={openExport} style={[styles.export,{backgroundColor:colors.primary,opacity:disabled?.5:1}]}><PhotoGlyph name="export" color={colors.onPrimary} size={17}/>{width>=360&&fontScale<1.35&&<Text style={{color:colors.onPrimary,fontWeight:'800',fontSize:12}}>Export</Text>}</Pressable>
      </View>
      <View style={styles.workspace} onLayout={e=>{const h=e.nativeEvent.layout.height;setBodyHeight(old=>old===h?old:h);}}>
        <View testID="photo-fixed-canvas" style={[styles.canvas,{borderColor:colors.border}]}>
          {shown ? <Image source={{uri:shown.uri}} resizeMode="contain" style={styles.preview} onError={()=>setFailed(true)} /> : <View style={styles.placeholder}><StudioStatus centered colors={colors} tone={busy?'loading':'error'} title={busy?'Preparing image…':'Could not open photo'} detail={busy?'Loading your image for editing.':'Try again or choose another photo.'} action={!busy?(editor.canRetry?{label:'Retry opening photo',onPress:editor.retry}:{label:'Go back',onPress:()=>navigation.goBack()}):undefined}/></View>}
          {busy&&shown&&<View pointerEvents="none" style={[styles.processingBadge,{backgroundColor:colors.surface,borderColor:colors.border}]}><ActivityIndicator size="small" color={colors.primary}/><Text style={{color:colors.textPrimary,fontSize:12,fontWeight:'600'}}>{preparing?'Preparing AI model…':editor.saving?'Saving photo…':'Processing image…'}</Text></View>}
          {shown&&<View style={styles.compareOverlay}><PhotoComparison before={original} disabled={disabled} onChange={setOriginal}/></View>}
        </View>
        <View style={styles.canvasMeta}><Text style={{color:colors.textSecondary,fontSize:11}}>{shown?`${shown.width} × ${shown.height} px`:'Loading photo'}</Text><Text style={{color:colors.textSecondary,fontSize:11}}>{history.present.length} / 40 edits</Text></View>
        <View testID="photo-compact-toolbar" style={[styles.toolbar,{borderColor:colors.border,backgroundColor:colors.surface}]}>
          <ScrollView horizontal style={{flex:1}} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolRow}>
            <PhotoToolButton title="Transform" icon="crop" selected={tool==='transform'} onPress={()=>openPanel('transform')}/>
            <PhotoToolButton title="Adjust" icon="adjust" selected={tool==='enhance'&&enhanceMode==='adjust'} disabled={draftDisabled} onPress={()=>openAdjustment('adjust')}/>
            <PhotoToolButton title="Filters" icon="filters" selected={tool==='enhance'&&enhanceMode==='filters'} disabled={draftDisabled} onPress={()=>openAdjustment('filters')}/>
            <PhotoToolButton title="AI tools" icon="ai" selected={tool==='ai'} onPress={()=>{openPanel('ai');selectAiTool(aiTool);}}/>
          </ScrollView>
          <Pressable accessibilityRole="button" accessibilityLabel={controlsOpen?'Hide editing controls':'Show editing controls'} accessibilityHint="Expand or collapse the lower editing panel" accessibilityState={{expanded:controlsOpen}} onPress={()=>setControlsOpen(v=>!v)} style={[styles.collapse,{borderLeftColor:colors.border}]}>
            <Text style={{color:colors.primary,fontWeight:'700',fontSize:17,lineHeight:20}}>{controlsOpen?'⌄':'⌃'}</Text>
            <Text style={{color:colors.textSecondary,fontSize:10,fontWeight:'600'}}>{controlsOpen?'Hide':'Show'}</Text>
          </Pressable>
        </View>
        {controlsOpen&&<View style={[styles.dock,{backgroundColor:colors.surface,borderColor:colors.border}]}>
          <ScrollView testID="photo-controls-scroll" ref={scroll} style={{flexGrow:0,maxHeight:photoPanelHeight(bodyHeight||Math.max(0,height-64),fontScale,tool==='transform'&&!resizeOpen&&!needsAttention)}} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator>
        {((tool!=='transform'&&tool!=='ai')||needsAttention)&&<Text accessibilityRole="header" style={[styles.panelTitle,{color:colors.textPrimary}]}>{panelTitle}{needsAttention?' · Status':''}</Text>}
        {saved && <StudioStatus colors={colors} tone="success" title="Photo saved" detail={`${saved.fileName} · ${saved.width} × ${saved.height} px · Pictures/IVEditor`} action={{label:"Continue editing",onPress:()=>editor.clearSaved()}}><Text selectable style={{color:colors.textSecondary,fontSize:11}}>{saved.uri}</Text></StudioStatus>}
        {busy && <View style={{flexDirection:'row',gap:10,alignItems:'center'}}><ActivityIndicator color={colors.primary}/><Text style={{color:colors.textSecondary}}>{preparing?'Preparing AI model…':editor.saving?'Saving photo…':'Processing image…'}</Text></View>}
        {failed && <StudioStatus colors={colors} tone="error" title="Preview unavailable" detail="The image could not be displayed. Try the original image or reopen the photo."/>}
        {editor.error && <StudioStatus colors={colors} tone="error" title="Editing interrupted" detail={editor.error}/>}
        {editor.canRetry&&!busy&&<StudioButton title="Retry last operation" onPress={editor.retry}/>}
        {!objectOpen&&Object.entries(editor.modelPreparation.states).map(([key,state])=><PhotoModelNotice key={key} id={key as ModelId} state={state} onCancel={()=>{void editor.modelPreparation.cancel(key as ModelId);}} onRetry={!editor.canRetry&&!busy?()=>editor.modelPreparation.prefetch(key as ModelId):undefined}/>)}
        <View style={styles.panel}>
          {tool==='transform'&&<>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={styles.transformRow}>
          <PhotoToolButton title="Crop image" shortLabel="Crop" icon="crop" disabled={disabled || failed} onPress={()=>{setOriginal(false);setCropOpen(true);}}/>
          <PhotoToolButton title="Rotate left" shortLabel="Rotate L" icon="rotateLeft" disabled={disabled} onPress={()=>void editor.apply({type:'rotate',degrees:-90})}/>
          <PhotoToolButton title="Rotate right" shortLabel="Rotate R" icon="rotateRight" disabled={disabled} onPress={()=>void editor.apply({type:'rotate',degrees:90})}/>
          <PhotoToolButton title="Flip horizontal" shortLabel="Flip H" icon="flipHorizontal" disabled={disabled} onPress={()=>void editor.apply({type:'flip',axis:'horizontal'})}/>
          <PhotoToolButton title="Flip vertical" shortLabel="Flip V" icon="flipVertical" disabled={disabled} onPress={()=>void editor.apply({type:'flip',axis:'vertical'})}/>
          <StudioButton title="Resize image" selected={resizeOpen} disabled={disabled} onPress={()=>setResizeOpen(v=>!v)}/>
          <StudioButton title="Reset" disabled={disabled||!history.present.length} onPress={()=>void editor.reset()}/>
        </ScrollView>
        {resizeOpen&&<><Text style={{color:colors.textSecondary}}>Exact dimensions · may stretch</Text>
        <View style={styles.row}>{field('Resize width',rw,setRW)}{field('Resize height',rh,setRH)}</View>
        <StudioButton title="Apply resize" disabled={disabled} onPress={()=>run(()=>void editor.apply({type:'resize',width:integer(rw,'Width',1),height:integer(rh,'Height',1)}))}/></>}
</>}
          {tool==='enhance'&&<>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Photo adjustments</Text>
        <StudioButton title="Adjust / Enhance photo" icon="adjust" disabled={disabled || !session || failed || history.present.length>=40} onPress={()=>openAdjustment('adjust')}/>
        <StudioButton title="Photo filters" icon="filters" disabled={disabled || !session || failed || history.present.length>=40} onPress={()=>openAdjustment('filters')}/>
</>}
          {tool==='ai'&&<>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={styles.aiTabs}>
          {([{id:'enhance',label:'Enhance',full:'AI enhancement'},{id:'background',label:'Remove BG',full:'Remove background'},{id:'replace',label:'Replace BG',full:'Replace background'},{id:'eraser',label:'Eraser',full:'Magic Eraser'}] as const).map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.full} accessibilityState={{selected:aiTool===item.id,disabled}} disabled={disabled} onPress={()=>selectAiTool(item.id)} style={[styles.aiTab,{flex:fontScale<1.35?1:0,minWidth:fontScale<1.35?58:92,backgroundColor:aiTool===item.id?colors.primary:colors.card,borderColor:aiTool===item.id?colors.primary:colors.border,opacity:disabled?.5:1}]}><Text style={{fontSize:11,fontWeight:'700',textAlign:'center',color:aiTool===item.id?colors.onPrimary:colors.textPrimary}}>{item.label}</Text></Pressable>)}
        </ScrollView>
        {aiTool==='enhance'&&<>
          <Text style={[styles.aiHint,{color:colors.textSecondary}]}>{preview&&Math.max(preview.width,preview.height)<=AI_MAX_SIDE?`3× resolution · ${preview.width*3} × ${preview.height*3} px`:'Resize or crop to 640 px or less per side first.'}</Text>
          <StudioButton title="AI upscale 3×" icon="ai" variant="primary" disabled={disabled || failed || !preview || Math.max(preview.width,preview.height)>AI_MAX_SIDE || history.present.length>=40} onPress={()=>{setOriginal(false);void editor.apply({type:'aiUpscale'});}}/>
        </>}
        {aiTool==='background'&&<>
          <Text style={[styles.aiHint,{color:colors.textSecondary}]}>Isolate the main subject · Transparent PNG</Text>
          <StudioButton title="Remove background (PNG)" variant="primary" disabled={backgroundDisabled} onPress={()=>{setOriginal(false);setFormat('png');void editor.apply({type:'aiBackground',mode:'transparent'});}}/>
        </>}
        {aiTool==='replace'&&<>
          <Text style={[styles.aiHint,{color:colors.textSecondary}]}>Choose a color or photo. Undo before trying another background.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={styles.transformRow}>{BACKGROUND_COLORS.map(color=><Pressable key={color} accessibilityRole="button" accessibilityLabel={`Background color ${color}`} accessibilityState={{selected:backgroundColor===color,disabled:backgroundDisabled}} disabled={backgroundDisabled} onPress={()=>setBackgroundColor(color)} style={{width:48,height:48,borderWidth:2,borderColor:backgroundColor===color?colors.primary:colors.border,borderRadius:12,padding:4,opacity:backgroundDisabled?0.5:1}}><View style={{flex:1,borderRadius:7,backgroundColor:color}}/></Pressable>)}</ScrollView>
          <View style={styles.row}><View style={{flex:1,minWidth:136}}><StudioButton title="Replace with selected color" variant="primary" disabled={backgroundDisabled} onPress={()=>{setOriginal(false);void editor.apply({type:'aiBackground',mode:'color',color:backgroundColor});}}/></View><View style={{flex:1,minWidth:136}}><StudioButton title="Choose background photo" disabled={backgroundDisabled} onPress={()=>void chooseBackground()}/></View></View>
          <Text style={[styles.aiHint,{color:colors.textSecondary}]}>Background photos are center-cropped to fit.</Text>
        </>}
        {aiTool==='eraser'&&<>
          <Text style={[styles.aiHint,{color:colors.textSecondary}]}>{preview&&supportsObjectRemoval(preview)?'Brush over unwanted objects and their shadows.':'Crop or resize to 64–1024 px per side first.'}</Text>
          <StudioButton title="AI Magic Eraser" variant="primary" disabled={disabled || failed || !preview || !supportsObjectRemoval(preview) || history.present.length>=40} onPress={()=>{setOriginal(false);editor.modelPreparation.prefetch('object-removal');setObjectOpen(true);}}/>
        </>}
          </>}
          {tool==='export'&&<>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Export to gallery</Text>
        <View style={styles.row}>
          <StudioButton title="JPEG" selected={format==='jpeg'} disabled={busy || pickingBackground} onPress={()=>setFormat('jpeg')}/>
          <StudioButton title="PNG" selected={format==='png'} disabled={busy || pickingBackground} onPress={()=>setFormat('png')}/>
        </View>
        {format==='jpeg' && field('JPEG quality (1–100)',quality,setQuality)}
        <Text style={{color:colors.textSecondary}}>JPEG uses a white background for transparent pixels. PNG preserves transparency.</Text>
        <StudioButton title="Save to gallery" icon="export" variant="primary" disabled={disabled} onPress={()=>run(()=>void editor.save(format,format==='jpeg'?integer(quality,'Quality',1):100))}/>
</>}
        </View>
        {tool!=='transform'&&<StudioButton title="Reset" disabled={disabled||!history.present.length} onPress={()=>void editor.reset()}/>}
        {preview && tool==='export' && <MediaDetails asset={{kind:'photo', ...preview}} />}
          </ScrollView>
        </View>}
      </View>
      {objectOpen && preview && <ObjectRemovalModal key={preview.uri} image={preview}
        preparationNotice={<PhotoModelNotice id="object-removal" state={editor.modelPreparation.states['object-removal']} onCancel={()=>{void editor.modelPreparation.cancel('object-removal');}} onRetry={()=>editor.modelPreparation.prefetch('object-removal')}/>}
        onCancel={()=>setObjectOpen(false)} onApply={operation=>{setObjectOpen(false);void editor.apply(operation);}}/>}
      {adjustOpen && preview && session && <PhotoAdjustmentsModal key={preview.uri} image={preview} sessionId={session.sessionId}
        onCancel={()=>setAdjustOpen(false)} onApply={operation=>{setAdjustOpen(false);void editor.apply(operation);}}/>}
      {filterOpen && preview && session && <PhotoFiltersModal key={preview.uri} image={preview} sessionId={session.sessionId}
        onCancel={()=>setFilterOpen(false)} onApply={operation=>{setFilterOpen(false);void editor.apply(operation);}}/>}
      {cropOpen && preview && <VisualCropModal key={preview.uri} image={preview}
        onCancel={()=>setCropOpen(false)}
        onApply={operation=>{
          setCropOpen(false);
          if (operation.x===0 && operation.y===0 && operation.width===preview.width && operation.height===preview.height) return;
          void editor.apply(operation);
        }}/>}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  header:{flexDirection:'row',alignItems:'center',paddingHorizontal:4,paddingVertical:2,gap:2,borderBottomWidth:1},
  headerTitle:{fontWeight:'700',fontSize:16},
  export:{minHeight:48,minWidth:48,flexDirection:'row',alignItems:'center',justifyContent:'center',paddingHorizontal:7,gap:4,borderRadius:11},
  workspace:{flex:1,minHeight:0,paddingHorizontal:5,paddingTop:3,paddingBottom:2,gap:3},
  content:{paddingHorizontal:5,paddingVertical:4,gap:5},canvas:{flex:1,minHeight:0,borderRadius:12,overflow:'hidden',backgroundColor:'#090F0D',borderWidth:1},
  dock:{borderWidth:1,borderRadius:12,overflow:'hidden',flexShrink:0},panelTitle:{fontWeight:'700',fontSize:13},transformRow:{gap:3,paddingRight:2,alignItems:'center'},
  preview:{width:'100%',height:'100%'},placeholder:{flex:1,alignItems:'center',justifyContent:'center',gap:6},compareOverlay:{position:'absolute',top:4,right:4},
  canvasMeta:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:4,flexWrap:'wrap',paddingHorizontal:3},
  toolbar:{borderWidth:1,borderRadius:12,padding:2,flexShrink:0,flexDirection:'row',alignItems:'center',gap:2},toolRow:{gap:3,flexGrow:1,justifyContent:'space-between'},
  collapse:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center',borderLeftWidth:1,paddingHorizontal:4},
  aiTabs:{flexGrow:1,gap:4,alignItems:'stretch'},aiTab:{minHeight:48,borderWidth:1,borderRadius:10,paddingHorizontal:4,paddingVertical:3,justifyContent:'center',alignItems:'center'},
  processingBadge:{position:'absolute',bottom:6,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:5,borderWidth:1,borderRadius:10,padding:6,maxWidth:'95%'},aiHint:{fontSize:12,lineHeight:16},
  panel:{gap:5},row:{flexDirection:'row',gap:6,flexWrap:'wrap'},field:{flex:1,minWidth:100,gap:3},input:{borderWidth:1,borderRadius:10,padding:8,minHeight:48},heading:{fontWeight:'700',fontSize:15}});
