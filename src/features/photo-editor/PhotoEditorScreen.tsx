import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, View, Pressable} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {StudioButton,StudioCard,StudioChip,useTheme} from '../../app-kit';
import {ModelPreparationNotice} from '../../core/ai/ModelPreparationNotice';
import type {ModelId} from '../../core/ai/modelPreparation';
import {MediaDetails} from '../../core/media/MediaDetails';
import {photoShortcut,photoAiSection} from '../../app/navigation/studioTools';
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
export function PhotoEditorScreen({route}: Props) {
  const {asset,initialAiTool} = route.params;
  const {colors, spacing} = useTheme();
  const editor = usePhotoEditor(asset.uri);
  const {preview, session, busy, history, saved} = editor;
  const [tool,setTool]=useState<'transform'|'enhance'|'ai'|'export'>(initialAiTool?'ai':'transform');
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
        accessibilityLabel={label} style={[styles.input, {color: colors.textPrimary, borderColor: colors.border}]} />
    </View>
  );
  return (
    <SafeAreaView edges={['bottom','left','right']} style={{flex:1, backgroundColor:colors.background}}>
      <ScrollView contentContainerStyle={{padding:spacing.lg, gap:14,paddingBottom:28}} keyboardShouldPersistTaps="handled">
        <View style={{borderRadius:20,overflow:'hidden',backgroundColor:'#090F0D',minHeight:120}}>{shown ? <Image source={{uri:shown.uri}} resizeMode="contain" style={[styles.preview,{backgroundColor:'#090F0D'}]} onError={()=>setFailed(true)} /> : <Text style={{padding:20,color:'#B3C6BB'}}>Preparing image…</Text>}</View>
        {busy && <View style={{flexDirection:'row',gap:10,alignItems:'center'}}><ActivityIndicator color={colors.primary}/><Text style={{color:colors.textSecondary}}>{Object.values(editor.modelPreparation.states).some(item=>item?.phase==='preparing')?'Preparing AI model…':'Processing image…'}</Text></View>}
        {failed && <Text style={{color:colors.error}}>Could not display the processed preview.</Text>}
        {editor.error && <Text accessibilityRole="alert" style={{color:colors.error}}>{editor.error}</Text>}
        {editor.canRetry&&!busy&&<StudioButton title="Retry last operation" onPress={editor.retry}/>}
        {!objectOpen&&Object.entries(editor.modelPreparation.states).map(([key,state])=><ModelPreparationNotice key={key} id={key as ModelId} state={state} onCancel={()=>{void editor.modelPreparation.cancel(key as ModelId);}} onRetry={!editor.canRetry&&!busy?()=>editor.modelPreparation.prefetch(key as ModelId):undefined}/>)}
        {preview && <MediaDetails asset={{kind:'photo', ...preview}} />}
        <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><StudioButton title={original ? 'Show edited image' : 'Show original image'} disabled={disabled} onPress={()=>setOriginal(v=>!v)} /><StudioButton title="Export" variant="primary" disabled={disabled} onPress={()=>setTool('export')}/></View>
        <Text style={{color:colors.textSecondary}}>Operations: {history.present.length} / 40.</Text>
        <View style={styles.row}>
          <StudioButton title="Undo" disabled={disabled||!history.past.length} onPress={()=>void editor.undo()}/>
          <StudioButton title="Redo" disabled={disabled||!history.future.length} onPress={()=>void editor.redo()}/>
          <StudioButton title="Reset" disabled={disabled||!history.present.length} onPress={()=>void editor.reset()}/>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{([{id:'transform',label:'Transform'},{id:'enhance',label:'Enhance'},{id:'ai',label:'AI tools'},{id:'export',label:'Export'}] as const).map(t=><StudioChip key={t.id} title={t.label} selected={tool===t.id} onPress={()=>setTool(t.id)}/>)}</ScrollView>
        <StudioCard>
          {tool==='transform'&&<>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Transform image</Text>
        <View style={styles.row}>
          <StudioButton title="Rotate left" disabled={disabled} onPress={()=>void editor.apply({type:'rotate',degrees:-90})}/>
          <StudioButton title="Rotate right" disabled={disabled} onPress={()=>void editor.apply({type:'rotate',degrees:90})}/>
        </View>
        <View style={styles.row}>
          <StudioButton title="Flip horizontal" disabled={disabled} onPress={()=>void editor.apply({type:'flip',axis:'horizontal'})}/>
          <StudioButton title="Flip vertical" disabled={disabled} onPress={()=>void editor.apply({type:'flip',axis:'vertical'})}/>
        </View>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Crop image</Text>
        <StudioButton title="Crop image" disabled={disabled || failed} onPress={()=>{setOriginal(false); setCropOpen(true);}}/>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Resize (exact dimensions; may stretch)</Text>
        <View style={styles.row}>{field('Resize width',rw,setRW)}{field('Resize height',rh,setRH)}</View>
        <StudioButton title="Apply resize" disabled={disabled} onPress={()=>run(()=>void editor.apply({type:'resize',width:integer(rw,'Width',1),height:integer(rh,'Height',1)}))}/>
</>}
          {tool==='enhance'&&<>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Photo adjustments</Text>
        <StudioButton title="Adjust / Enhance photo" disabled={disabled || !session || failed || history.present.length>=40} onPress={()=>{setOriginal(false);setAdjustOpen(true);}}/>
        <StudioButton title="Photo filters" disabled={disabled || !session || failed || history.present.length>=40} onPress={()=>{setOriginal(false);setFilterOpen(true);}}/>
</>}
          {tool==='ai'&&<>
        {initialShortcut&&<Text style={{color:colors.ai,fontWeight:'700'}}>Opened from: {initialShortcut.title}</Text>}
        {([photoAiSection(initialAiTool),...(['enhance','background','eraser'] as const).filter(section=>section!==photoAiSection(initialAiTool))]).map(section=><React.Fragment key={section}>
        {section==='enhance'&&<>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>AI super-resolution</Text>
        <Text style={{color:colors.textSecondary}}>On-device neural network · 3× resolution. Maximum input: 640 pixels per side. Use crop or resize first for larger images.</Text>
        {preview && Math.max(preview.width,preview.height)<=AI_MAX_SIDE && <Text style={{color:colors.textSecondary}}>Output: {preview.width*3} × {preview.height*3}</Text>}
        <StudioButton title="AI upscale 3×" disabled={disabled || failed || !preview || Math.max(preview.width,preview.height)>AI_MAX_SIDE || history.present.length>=40} onPress={()=>{setOriginal(false);void editor.apply({type:'aiUpscale'});}}/>
        <Text style={{color:colors.textSecondary}}>AI processing can take time on slower devices. Undo or show original to compare.</Text>
        </>}
        {section==='background'&&<>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>AI background removal</Text>
        <Text style={{color:colors.textSecondary}}>Detect the main subject on-device after one-time model setup. Choose transparency, a color or a photo. Undo before trying another background.</Text>
        <StudioButton title="Remove background (PNG)" disabled={backgroundDisabled} onPress={()=>{setOriginal(false);setFormat('png');void editor.apply({type:'aiBackground',mode:'transparent'});}}/>
        <View style={styles.row}>{BACKGROUND_COLORS.map(color=><Pressable key={color} accessibilityRole="button" accessibilityLabel={`Background color ${color}`} accessibilityState={{selected:backgroundColor===color,disabled:backgroundDisabled}} disabled={backgroundDisabled} onPress={()=>setBackgroundColor(color)} style={{width:44,height:44,borderWidth:3,borderColor:backgroundColor===color?colors.primary:colors.border,borderRadius:12,padding:3,opacity:backgroundDisabled?0.5:1}}><View style={{flex:1,borderRadius:7,backgroundColor:color}}/></Pressable>)}</View>
        <Text style={{color:colors.textSecondary}}>Selected color: {backgroundColor}</Text>
        <StudioButton title="Replace with selected color" disabled={backgroundDisabled} onPress={()=>{setOriginal(false);void editor.apply({type:'aiBackground',mode:'color',color:backgroundColor});}}/>
        <StudioButton title="Choose background photo" disabled={backgroundDisabled} onPress={()=>void chooseBackground()}/>
        <Text style={{color:colors.textSecondary}}>PNG preserves transparency. Background photos are center-cropped to fit the subject image.</Text>
        </>}
        {section==='eraser'&&<>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>AI object removal</Text>
        <Text style={{color:colors.textSecondary}}>Brush over an unwanted object. Input must be 64–1024 pixels per side; crop or resize larger photos first.</Text>
        <StudioButton title="AI Magic Eraser" disabled={disabled || failed || !preview || !supportsObjectRemoval(preview) || history.present.length>=40} onPress={()=>{setOriginal(false);editor.modelPreparation.prefetch('object-removal');setObjectOpen(true);}}/>
        </>}
        </React.Fragment>)}
          </>}
          {tool==='export'&&<>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Export to gallery</Text>
        <View style={styles.row}>
          <StudioButton title="JPEG" selected={format==='jpeg'} disabled={busy || pickingBackground} onPress={()=>setFormat('jpeg')}/>
          <StudioButton title="PNG" selected={format==='png'} disabled={busy || pickingBackground} onPress={()=>setFormat('png')}/>
        </View>
        {format==='jpeg' && field('JPEG quality (1–100)',quality,setQuality)}
        <Text style={{color:colors.textSecondary}}>JPEG uses a white background for transparent pixels. PNG preserves transparency.</Text>
        <StudioButton title="Save to gallery" variant="primary" disabled={disabled} onPress={()=>run(()=>void editor.save(format,format==='jpeg'?integer(quality,'Quality',1):100))}/>
</>}
        </StudioCard>
        {saved && <Text selectable style={{color:colors.success}}>Saved: {saved.fileName} ({saved.width} × {saved.height})\n{saved.uri}</Text>}
      </ScrollView>
      {objectOpen && preview && <ObjectRemovalModal key={preview.uri} image={preview}
        preparationNotice={<ModelPreparationNotice id="object-removal" state={editor.modelPreparation.states['object-removal']} onCancel={()=>{void editor.modelPreparation.cancel('object-removal');}} onRetry={()=>editor.modelPreparation.prefetch('object-removal')}/>}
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
const styles = StyleSheet.create({preview:{width:'100%',height:280},row:{flexDirection:'row',gap:8,flexWrap:'wrap'},field:{flex:1,minWidth:100,gap:4},input:{borderWidth:1,borderRadius:12,padding:12,minHeight:48},heading:{fontWeight:'700',fontSize:17}});
