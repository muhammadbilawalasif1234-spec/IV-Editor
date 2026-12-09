import React,{useRef,useState,useMemo} from 'react';
import {Image,Modal,PanResponder,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {usePhotoStudioTheme} from './photoStudioTheme';
import {PhotoStudioButton,PhotoToolButton} from './PhotoStudioControls';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {containFrame} from '../domain/cropGeometry';
import {blankMask,maskGrid,maskRuns,paintSegment,objectRemovalOperation,type Point,type ObjectRemovalOperation} from '../domain/objectRemoval';
import type {ImageResult} from '../services/ImageProcessor';
import type {Size} from '../domain/photoOperations';

type Props={image:ImageResult;preparationNotice?:React.ReactNode;onCancel:()=>void;onApply:(op:ObjectRemovalOperation)=>void};
export function ObjectRemovalModal({image,preparationNotice,onCancel,onApply}:Props){
  const c=usePhotoStudioTheme();const styles=makeStyles(c);
  const grid=useMemo(()=>maskGrid(image),[image]);
  const [viewport,setViewport]=useState<Size>({width:0,height:0});
  const [mask,setMask]=useState(()=>blankMask(image));const current=useRef(mask);
  const [history,setHistory]=useState<Uint8Array[]>([]);const past=useRef<Uint8Array[]>([]);
  const [radius,setRadius]=useState(4);const [erase,setErase]=useState(false);
  const [loaded,setLoaded]=useState(false);const [failed,setFailed]=useState(false);const [error,setError]=useState('');
  const [drawing,setDrawing]=useState(false);const applying=useRef(false);
  const frame=containFrame(viewport,image,8);const ready=loaded&&!failed&&frame.width>0&&frame.height>0;
  const drag=useRef<{start:Point;last:Point;w:number;h:number;radius:number;erase:boolean}|null>(null);
  const latest=useRef({frame,grid,radius,erase,ready});latest.current={frame,grid,radius,erase,ready};
  const update=(next:Uint8Array)=>{current.current=next;setMask(next);};
  const checkpoint=()=>{past.current=[...past.current,current.current].slice(-30);setHistory(past.current);};
  const [responder]=useState(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>latest.current.ready&&!applying.current,
    onMoveShouldSetPanResponder:()=>false,
    onPanResponderGrant:e=>{
      const q=latest.current;if(!q.ready)return;
      const p={x:e.nativeEvent.locationX/q.frame.width*q.grid.width,y:e.nativeEvent.locationY/q.frame.height*q.grid.height};
      checkpoint();drag.current={start:p,last:p,w:q.frame.width,h:q.frame.height,radius:q.radius,erase:q.erase};
      setDrawing(true);setError('');update(paintSegment(current.current,q.grid,p,p,q.radius,q.erase));
    },
    onPanResponderMove:(_,gesture)=>{
      const d=drag.current;const q=latest.current;if(!d||gesture.numberActiveTouches!==1)return;
      const p={x:d.start.x+gesture.dx/d.w*q.grid.width,y:d.start.y+gesture.dy/d.h*q.grid.height};
      update(paintSegment(current.current,q.grid,d.last,p,d.radius,d.erase));d.last=p;
    },
    onPanResponderRelease:()=>{drag.current=null;setDrawing(false);},
    onPanResponderTerminate:()=>{drag.current=null;setDrawing(false);},
    onPanResponderTerminationRequest:()=>false,
  }));
  const runs=useMemo(()=>maskRuns(mask,grid),[mask,grid]);const count=mask.reduce((s,n)=>s+n,0);
  function undo(){if(!past.current.length)return;const prev=past.current[past.current.length-1];past.current=past.current.slice(0,-1);setHistory(past.current);update(prev);setError('');}
  function apply(){if(!ready||drawing||applying.current)return;try{const op=objectRemovalOperation(image,current.current);applying.current=true;onApply(op);}catch(e){setError(e instanceof Error?e.message:String(e));}}
  return <Modal visible animationType="fade" onRequestClose={onCancel} presentationStyle="fullScreen">
    <SafeAreaProvider><SafeAreaView style={styles.root} edges={['top','bottom','left','right']}>
      <View style={styles.header}><PhotoToolButton title="Cancel" icon="back" compact onPress={onCancel}/><Text style={styles.title} accessibilityRole="header">Magic Eraser</Text><Pressable accessibilityRole="button" accessibilityLabel="Remove selected object (AI)" accessibilityState={{disabled:!ready||drawing||!count||count>mask.length*.85}} disabled={!ready||drawing||!count||count>mask.length*.85} onPress={apply} style={[styles.apply,(!ready||drawing||!count||count>mask.length*.85)&&{opacity:.45}]}><Text style={{color:c.onPrimary,fontWeight:'700',fontSize:12}}>Remove</Text></Pressable></View>
      <View testID="magic-eraser-canvas" style={styles.viewport} onLayout={e=>{drag.current=null;setDrawing(false);setViewport(e.nativeEvent.layout);}}>
        {frame.width>0&&frame.height>0&&<View style={{position:'absolute',left:frame.x,top:frame.y,width:frame.width,height:frame.height,overflow:'hidden'}}>
          <Image source={{uri:image.uri}} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)}/>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>{runs.map(run=><View key={`${run.y}:${run.x}`} style={{position:'absolute',left:run.x/grid.width*frame.width,top:run.y/grid.height*frame.height,width:run.length/grid.width*frame.width,height:frame.height/grid.height,backgroundColor:'rgba(255,55,65,0.48)'}}/>)}</View>
          <View collapsable={false} style={StyleSheet.absoluteFill} {...responder.panHandlers}/>
        </View>}
      </View>
      <View style={styles.meta}><Text style={styles.text}>{erase?'Restore selection':'Select object'} · {Math.round(count/mask.length*100)}% selected</Text><Text style={styles.text}>Brush: {radius===2?'Small':radius===4?'Medium':'Large'}</Text></View>
      <ScrollView testID="magic-eraser-controls" style={{flexGrow:0,maxHeight:'28%'}} contentContainerStyle={styles.dock} keyboardShouldPersistTaps="handled">
        {preparationNotice}
        {failed&&<Text accessibilityRole="alert" style={styles.error}>Image preview could not be loaded.</Text>}
        {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={styles.row}>
          <PhotoStudioButton title="Select object" selected={!erase} disabled={drawing} onPress={()=>setErase(false)}/>
          <PhotoStudioButton title="Restore" selected={erase} disabled={drawing} onPress={()=>setErase(true)}/>
          <PhotoToolButton title="Undo stroke" shortLabel="Undo" icon="undo" disabled={drawing||!history.length} onPress={undo}/>
          <PhotoStudioButton title="Clear" disabled={drawing||!count} onPress={()=>{checkpoint();update(blankMask(image));setError('');}}/>
        </ScrollView>
        <View style={styles.row}><Text style={styles.text}>Brush size</Text>{[2,4,7].map((r,i)=><View style={{flex:1,minWidth:58}} key={r}><PhotoStudioButton title={['Small','Medium','Large'][i]} selected={r===radius} disabled={drawing} onPress={()=>setRadius(r)}/></View>)}</View>
        <Text style={styles.text}>Brush over the object and its shadow. Red marks show the selected area. Leave surrounding context unselected.</Text>
      </ScrollView>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}
const makeStyles=(c:ReturnType<typeof usePhotoStudioTheme>)=>StyleSheet.create({root:{flex:1,backgroundColor:c.background,padding:5,gap:3},header:{flexDirection:'row',alignItems:'center',gap:4,borderBottomColor:c.border,borderBottomWidth:1},viewport:{flex:1,minHeight:0,backgroundColor:'#090F0D',borderRadius:12,borderWidth:1,borderColor:c.border,overflow:'hidden'},row:{flexDirection:'row',alignItems:'center',gap:4},title:{color:c.textPrimary,fontWeight:'700',fontSize:16,flex:1},text:{color:c.textSecondary,fontSize:12},error:{color:c.error,fontSize:12},apply:{minHeight:48,minWidth:64,paddingHorizontal:8,backgroundColor:c.primary,borderRadius:11,alignItems:'center',justifyContent:'center'},meta:{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:4,paddingHorizontal:3},dock:{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:12,padding:5,gap:4}});
