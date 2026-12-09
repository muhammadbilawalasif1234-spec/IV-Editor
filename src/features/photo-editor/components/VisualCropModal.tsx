import {usePhotoStudioTheme} from './photoStudioTheme';
import React, {useRef, useState} from 'react';
import {ActivityIndicator, Image, Modal, PanResponder, Pressable, StyleSheet, Text, View} from 'react-native';
import type {LayoutChangeEvent, ViewStyle} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {containFrame, dragCrop, fullCrop, toCropOperation} from '../domain/cropGeometry';
import type {CropHandle, CropRect} from '../domain/cropGeometry';
import type {PhotoOperation, Size} from '../domain/photoOperations';
import type {ImageResult} from '../services/ImageProcessor';

type Props = {image: ImageResult; onCancel: () => void; onApply: (op: Extract<PhotoOperation, {type: 'crop'}>) => void};
type DragProps = {handle: CropHandle; style: ViewStyle; onStart: () => void; onMove: (handle: CropHandle, dx: number, dy: number) => void; onEnd: () => void};
const handles: Exclude<CropHandle, 'move'>[] = ['n','s','e','w','nw','ne','sw','se'];
const handleSize = 36;
const touchMargin = 20;

function DragTarget(props: DragProps) {
  const latest = useRef(props);
  latest.current = props;
  const [responder] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => latest.current.onStart(),
    onPanResponderMove: (_, gesture) => {
      if (gesture.numberActiveTouches === 1) latest.current.onMove(latest.current.handle, gesture.dx, gesture.dy);
    },
    onPanResponderRelease: () => latest.current.onEnd(),
    onPanResponderTerminate: () => latest.current.onEnd(),
    onPanResponderTerminationRequest: () => false,
  }));
  return <View collapsable={false} style={props.style} {...responder.panHandlers} />;
}

export function VisualCropModal({image, onCancel, onApply}: Props) {
  const c=usePhotoStudioTheme();
  const styles=makeStyles(c);
  const [viewport, setViewport] = useState<Size>({width: 0, height: 0});
  const [rect, setRect] = useState<CropRect>(fullCrop);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const selection = useRef(rect);
  const dragStart = useRef<{rect: CropRect; frame: Size} | null>(null);
  const applying = useRef(false);
  const frame = containFrame(viewport, image, touchMargin);
  const ready = loaded && !failed && frame.width > 0 && frame.height > 0;
  const operation = toCropOperation(rect, image);
  const update = (next: CropRect) => {selection.current = next; setRect(next);};
  const layout = (event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    dragStart.current = null;
    setViewport({width, height});
  };
  const onStart = () => {dragStart.current = {rect: {...selection.current}, frame};};
  const onMove = (handle: CropHandle, dx: number, dy: number) => {
    const start = dragStart.current;
    if (start) update(dragCrop(start.rect, handle, dx, dy, start.frame));
  };
  const onEnd = () => {dragStart.current = null;};
  const apply = () => {
    if (!ready || applying.current) return;
    applying.current = true;
    onApply(toCropOperation(selection.current, image));
  };
  const l = rect.left * frame.width, r = rect.right * frame.width;
  const t = rect.top * frame.height, b = rect.bottom * frame.height;
  const w = r - l, h = b - t;
  const box = (left: number, top: number, width: number, height: number) => ({position:'absolute' as const, left, top, width: Math.max(0, width), height: Math.max(0, height)});
  const position = (handle: CropHandle) => ({x: handle.includes('w') ? l : handle.includes('e') ? r : (l+r)/2, y: handle.includes('n') ? t : handle.includes('s') ? b : (t+b)/2});
  const handleMark = (handle: CropHandle): ViewStyle => {
    const corner = handle.length === 2;
    if (corner) return {width: 16, height: 16,
      borderColor: '#fff', borderTopWidth: handle.includes('n') ? 3 : 0,
      borderBottomWidth: handle.includes('s') ? 3 : 0,
      borderLeftWidth: handle.includes('w') ? 3 : 0,
      borderRightWidth: handle.includes('e') ? 3 : 0,
      position:'absolute', left: handle.includes('w') ? 0 : undefined, right: handle.includes('e') ? 0 : undefined,
      top: handle.includes('n') ? 0 : undefined, bottom: handle.includes('s') ? 0 : undefined};
    return {width: handle === 'n' || handle === 's' ? 20 : 3, height: handle === 'n' || handle === 's' ? 3 : 20, backgroundColor: '#fff'};
  };
  return (
    <Modal visible animationType="fade" onRequestClose={onCancel} presentationStyle="fullScreen">
      <SafeAreaProvider>
        <SafeAreaView style={styles.root} edges={['top','bottom','left','right']}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" onPress={onCancel} style={styles.action}><Text style={styles.text}>Cancel</Text></Pressable>
            <Text style={styles.title}>Crop image</Text>
            <Pressable accessibilityRole="button" onPress={()=>{dragStart.current=null; update(fullCrop());}} style={styles.action}><Text style={styles.text}>Reset</Text></Pressable>
          </View>
          <View style={styles.viewport} onLayout={layout}>
            {frame.width > 0 && frame.height > 0 && <View style={box(frame.x-touchMargin, frame.y-touchMargin, frame.width+2*touchMargin, frame.height+2*touchMargin)}>
              <Image source={{uri:image.uri}} resizeMode="contain" style={box(touchMargin,touchMargin,frame.width,frame.height)} onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)} />
              {ready && <>
                <View pointerEvents="none" style={box(touchMargin,touchMargin,frame.width,frame.height)}>
                  <View style={[box(0,0,frame.width,t),styles.shade]}/>
                  <View style={[box(0,b,frame.width,frame.height-b),styles.shade]}/>
                  <View style={[box(0,t,l,h),styles.shade]}/>
                  <View style={[box(r,t,frame.width-r,h),styles.shade]}/>
                  <View style={[box(l,t,w,h),styles.outline]}/>
                  {[1,2].map(i=><React.Fragment key={i}>
                    <View style={[box(l+w*i/3,t,1,h),styles.grid]}/>
                    <View style={[box(l,t+h*i/3,w,1),styles.grid]}/>
                  </React.Fragment>)}
                  {handles.map(handle=>{const p=position(handle); return <View key={handle} style={[box(p.x-(handle.length===2?(handle.includes('e')?16:0):10), p.y-(handle.length===2?(handle.includes('s')?16:0):10), handle.length===2?16:20, handle.length===2?16:20),styles.center]}><View style={handleMark(handle)}/></View>;})}
                </View>
                <DragTarget handle="move" style={box(l+touchMargin,t+touchMargin,w,h)} onStart={onStart} onMove={onMove} onEnd={onEnd}/>
                {handles.map(handle=>{const p=position(handle); return <DragTarget key={handle} handle={handle} style={box(p.x+touchMargin-handleSize/2,p.y+touchMargin-handleSize/2,handleSize,handleSize)} onStart={onStart} onMove={onMove} onEnd={onEnd}/>;})}
              </>}
            </View>}
            {!loaded && !failed && <View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.center]}><ActivityIndicator color={c.primary}/></View>}
            {failed && <View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.center]}><Text style={styles.text}>Unable to load image. Cancel and try again.</Text></View>}
          </View>
          <View style={styles.footer}>
            <Text style={styles.dimensions}>{operation.width} × {operation.height} px</Text>
            <Text style={styles.hint}>Drag the corners or edges to resize. Drag inside to move.</Text>
            <Pressable accessibilityRole="button" accessibilityState={{disabled:!ready}} disabled={!ready} onPress={apply} style={[styles.apply,!ready && styles.disabled]}><Text style={[styles.title,{color:c.onPrimary}]}>Apply crop</Text></Pressable>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
const makeStyles=(c:ReturnType<typeof usePhotoStudioTheme>)=>StyleSheet.create({
  root:{flex:1,backgroundColor:c.background}, header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:5,paddingVertical:2},
  action:{paddingHorizontal:8,minHeight:48,justifyContent:'center'}, text:{color:c.textPrimary,fontSize:14}, title:{color:c.textPrimary,fontSize:15,fontWeight:'700'},
  viewport:{flex:1,position:'relative',backgroundColor:'#090F0D'}, center:{alignItems:'center',justifyContent:'center'},
  shade:{backgroundColor:'rgba(0,0,0,0.65)'}, outline:{borderWidth:1,borderColor:'#fff'}, grid:{backgroundColor:'rgba(255,255,255,0.65)'},
  footer:{padding:6,gap:4,backgroundColor:c.surface,borderTopWidth:1,borderColor:c.border,borderTopLeftRadius:12,borderTopRightRadius:12}, dimensions:{color:c.textPrimary,textAlign:'center',fontWeight:'600'}, hint:{color:c.textSecondary,textAlign:'center',fontSize:11},
  apply:{minHeight:48,backgroundColor:c.primary,borderRadius:11,padding:5,alignItems:'center',justifyContent:'center'}, disabled:{opacity:0.45},
});
