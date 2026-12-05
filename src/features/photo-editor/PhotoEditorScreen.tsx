import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, View, Button} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useTheme} from '../../app-kit';
import {MediaDetails} from '../../core/media/MediaDetails';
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
  const {asset} = route.params;
  const {colors, spacing} = useTheme();
  const editor = usePhotoEditor(asset.uri);
  const {preview, session, busy, history, saved} = editor;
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
  async function chooseBackground() {
    if(backgroundDisabled) return;
    setPickingBackground(true); editor.setError(null);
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
      <ScrollView contentContainerStyle={{padding:spacing.lg, gap:12}} keyboardShouldPersistTaps="handled">
        {shown ? <Image source={{uri:shown.uri}} resizeMode="contain" style={[styles.preview,{backgroundColor:colors.surface}]} onError={()=>setFailed(true)} /> : null}
        {busy && <ActivityIndicator color={colors.primary} />}
        {failed && <Text style={{color:colors.error}}>Could not display the processed preview.</Text>}
        {editor.error && <Text accessibilityRole="alert" style={{color:colors.error}}>{editor.error}</Text>}
        {preview && <MediaDetails asset={{kind:'photo', ...preview}} />}
        <Button title={original ? 'Show edited image' : 'Show original image'} disabled={disabled} onPress={()=>setOriginal(v=>!v)} />
        <Text style={{color:colors.textSecondary}}>Operations: {history.present.length} / 40.</Text>
        <View style={styles.row}>
          <Button title="Rotate left" disabled={disabled} onPress={()=>void editor.apply({type:'rotate',degrees:-90})}/>
          <Button title="Rotate right" disabled={disabled} onPress={()=>void editor.apply({type:'rotate',degrees:90})}/>
        </View>
        <View style={styles.row}>
          <Button title="Flip horizontal" disabled={disabled} onPress={()=>void editor.apply({type:'flip',axis:'horizontal'})}/>
          <Button title="Flip vertical" disabled={disabled} onPress={()=>void editor.apply({type:'flip',axis:'vertical'})}/>
        </View>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Crop image</Text>
        <Button title="Crop image" disabled={disabled || failed} onPress={()=>{setOriginal(false); setCropOpen(true);}}/>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Photo adjustments</Text>
        <Button title="Adjust / Enhance photo" disabled={disabled || !session || failed || history.present.length>=40} onPress={()=>{setOriginal(false);setAdjustOpen(true);}}/>
        <Button title="Photo filters" disabled={disabled || !session || failed || history.present.length>=40} onPress={()=>{setOriginal(false);setFilterOpen(true);}}/>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>AI super-resolution</Text>
        <Text style={{color:colors.textSecondary}}>On-device neural network · 3× resolution. Maximum input: 640 pixels per side. Use crop or resize first for larger images.</Text>
        {preview && Math.max(preview.width,preview.height)<=AI_MAX_SIDE && <Text style={{color:colors.textSecondary}}>Output: {preview.width*3} × {preview.height*3}</Text>}
        <Button title="AI upscale 3×" disabled={disabled || failed || !preview || Math.max(preview.width,preview.height)>AI_MAX_SIDE || history.present.length>=40} onPress={()=>{setOriginal(false);void editor.apply({type:'aiUpscale'});}}/>
        <Text style={{color:colors.textSecondary}}>AI processing can take time on slower devices. Undo or show original to compare.</Text>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>AI background removal</Text>
        <Text style={{color:colors.textSecondary}}>Detect the main subject offline. Choose transparency, a color or a photo. Undo before trying another background.</Text>
        <Button title="Remove background (PNG)" disabled={backgroundDisabled} onPress={()=>{setOriginal(false);setFormat('png');void editor.apply({type:'aiBackground',mode:'transparent'});}}/>
        <View style={styles.row}>{BACKGROUND_COLORS.map(color=><View key={color} style={{borderWidth:2,borderColor:backgroundColor===color?colors.primary:colors.border,borderRadius:6,padding:2}}><Button title={color} color={color==='#FFFFFF'?'#666666':color} disabled={backgroundDisabled} onPress={()=>setBackgroundColor(color)}/></View>)}</View>
        <Text style={{color:colors.textSecondary}}>Selected color: {backgroundColor}</Text>
        <Button title="Replace with selected color" disabled={backgroundDisabled} onPress={()=>{setOriginal(false);void editor.apply({type:'aiBackground',mode:'color',color:backgroundColor});}}/>
        <Button title="Choose background photo" disabled={backgroundDisabled} onPress={()=>void chooseBackground()}/>
        <Text style={{color:colors.textSecondary}}>PNG preserves transparency. Background photos are center-cropped to fit the subject image.</Text>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>AI object removal</Text>
        <Text style={{color:colors.textSecondary}}>Brush over an unwanted object. Input must be 64–1024 pixels per side; crop or resize larger photos first.</Text>
        <Button title="AI Magic Eraser" disabled={disabled || failed || !preview || !supportsObjectRemoval(preview) || history.present.length>=40} onPress={()=>{setOriginal(false);setObjectOpen(true);}}/>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Resize (exact dimensions; may stretch)</Text>
        <View style={styles.row}>{field('Resize width',rw,setRW)}{field('Resize height',rh,setRH)}</View>
        <Button title="Apply resize" disabled={disabled} onPress={()=>run(()=>void editor.apply({type:'resize',width:integer(rw,'Width',1),height:integer(rh,'Height',1)}))}/>
        <View style={styles.row}>
          <Button title="Undo" disabled={disabled||!history.past.length} onPress={()=>void editor.undo()}/>
          <Button title="Redo" disabled={disabled||!history.future.length} onPress={()=>void editor.redo()}/>
          <Button title="Reset" disabled={disabled||!history.present.length} onPress={()=>void editor.reset()}/>
        </View>
        <Text style={[styles.heading,{color:colors.textPrimary}]}>Export to gallery</Text>
        <View style={styles.row}>
          <Button title={format==='jpeg'?'JPEG (selected)':'JPEG'} disabled={busy || pickingBackground} onPress={()=>setFormat('jpeg')}/>
          <Button title={format==='png'?'PNG (selected)':'PNG'} disabled={busy || pickingBackground} onPress={()=>setFormat('png')}/>
        </View>
        {format==='jpeg' && field('JPEG quality (1–100)',quality,setQuality)}
        <Text style={{color:colors.textSecondary}}>JPEG uses a white background for transparent pixels. PNG preserves transparency.</Text>
        <Button title="Save to gallery" disabled={disabled} onPress={()=>run(()=>void editor.save(format,format==='jpeg'?integer(quality,'Quality',1):100))}/>
        {saved && <Text selectable style={{color:colors.success}}>Saved: {saved.fileName} ({saved.width} × {saved.height})\n{saved.uri}</Text>}
      </ScrollView>
      {objectOpen && preview && <ObjectRemovalModal key={preview.uri} image={preview}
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
const styles = StyleSheet.create({preview:{width:'100%',height:260},row:{flexDirection:'row',gap:8,flexWrap:'wrap'},field:{flex:1,minWidth:100,gap:4},input:{borderWidth:1,borderRadius:6,padding:8},heading:{fontWeight:'600',fontSize:16}});
