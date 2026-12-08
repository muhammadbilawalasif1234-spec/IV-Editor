import React,{useRef,useState,useMemo} from 'react';
import {Button,Image,Modal,PanResponder,StyleSheet,Text,View} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {containFrame} from '../domain/cropGeometry';
import {blankMask,maskGrid,maskRuns,paintSegment,objectRemovalOperation,type Point,type ObjectRemovalOperation} from '../domain/objectRemoval';
import type {ImageResult} from '../services/ImageProcessor';
import type {Size} from '../domain/photoOperations';

type Props={image:ImageResult;preparationNotice?:React.ReactNode;onCancel:()=>void;onApply:(op:ObjectRemovalOperation)=>void};
export function ObjectRemovalModal({image,preparationNotice,onCancel,onApply}:Props){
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
      <View style={styles.row}><Button color="#17683E" title="Cancel" onPress={onCancel}/><Text style={styles.title}>AI Object Removal</Text><Button color="#17683E" title="Clear" disabled={drawing||!count} onPress={()=>{checkpoint();update(blankMask(image));setError('');}}/></View>
      {preparationNotice}
      <Text style={styles.text}>Brush over the unwanted object and its shadow. Red areas will be reconstructed.</Text>
      <View style={styles.viewport} onLayout={e=>{drag.current=null;setDrawing(false);setViewport(e.nativeEvent.layout);}}>
        {frame.width>0&&frame.height>0&&<View style={{position:'absolute',left:frame.x,top:frame.y,width:frame.width,height:frame.height,overflow:'hidden'}}>
          <Image source={{uri:image.uri}} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)}/>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>{runs.map(run=><View key={`${run.y}:${run.x}`} style={{position:'absolute',left:run.x/grid.width*frame.width,top:run.y/grid.height*frame.height,width:run.length/grid.width*frame.width,height:frame.height/grid.height,backgroundColor:'rgba(255,55,65,0.48)'}}/>)}</View>
          <View collapsable={false} style={StyleSheet.absoluteFill} {...responder.panHandlers}/>
        </View>}
      </View>
      {failed&&<Text style={styles.error}>Image preview could not be loaded.</Text>}
      <Text style={styles.text}>Brush mode: {erase?'Restore selection':'Select object'} · {Math.round(count/mask.length*100)}% selected</Text>
      <View style={styles.row}><Button color="#17683E" title={erase?'Select object':'Select object ✓'} disabled={drawing} onPress={()=>setErase(false)}/><Button color="#17683E" title={erase?'Restore ✓':'Restore'} disabled={drawing} onPress={()=>setErase(true)}/><Button color="#17683E" title="Undo stroke" disabled={drawing||!history.length} onPress={undo}/></View>
      <View style={styles.row}>{[2,4,7].map((r,i)=><Button color="#17683E" key={r} title={['Small','Medium','Large'][i]+(r===radius?' ✓':'')} disabled={drawing} onPress={()=>setRadius(r)}/>)}</View>
      {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Button color="#17683E" title="Remove selected object (AI)" disabled={!ready||drawing||!count||count>mask.length*.85} onPress={apply}/>
      <Text style={styles.text}>AI processing runs offline after model setup. Leave surrounding context unselected.</Text>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}
const styles=StyleSheet.create({root:{flex:1,backgroundColor:'#101615',padding:12,gap:12},viewport:{flex:1,minHeight:100,backgroundColor:'#090F0D'},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:5},title:{color:'#fff',fontWeight:'600',fontSize:17},text:{color:'#d6d8dd',fontSize:13},error:{color:'#ff9292'}});
