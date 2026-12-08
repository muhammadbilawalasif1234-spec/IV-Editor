import {useCallback,useEffect,useRef,useState} from 'react';
import ImageNative from '../native/specs/NativeIVImageProcessor';
import VideoNative from '../native/specs/NativeIVVideoProcessor';
import {createPreparationCoordinator,isCancelled,isDownloadModel,verifyDownloadResult,type ModelId,type ModelStatus,type Preparation} from './modelPreparation';

const prepareShared = createPreparationCoordinator(async id => {
  if (isDownloadModel(id)) {
    if (!ImageNative) throw new Error('AI model manager is unavailable. Update the application.');
    verifyDownloadResult(await ImageNative.downloadAiModel(id),id);
  } else {
    if (!VideoNative || typeof VideoNative.prepareDetectionModel !== 'function') throw new Error('Detection model manager is unavailable. Update the application.');
    if (!await VideoNative.prepareDetectionModel(id)) throw new Error('Detection model could not be prepared.');
  }
});
export function useModelPreparation() {
  const [states,setStates]=useState<Partial<Record<ModelId,Preparation>>>({});
  const live=useRef(true);
  const pending=useRef(new Map<ModelId,Promise<void>>());
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const put=useCallback((id:ModelId,state:Preparation)=>{if(live.current)setStates(old=>({...old,[id]:state}));},[]);
  const prepare=useCallback((id:ModelId):Promise<void>=>{
    const existing=pending.current.get(id);if(existing)return existing;
    put(id,{phase:'preparing',bytes:0});
    const job=prepareShared(id).then(()=>put(id,{phase:'ready',bytes:0})).catch(error=>{
      put(id,{phase:isCancelled(error)?'cancelled':'error',bytes:0,message:isCancelled(error)?'Download cancelled.':error instanceof Error?error.message:String(error)});
      throw error;
    }).finally(()=>{if(pending.current.get(id)===job)pending.current.delete(id);});
    pending.current.set(id,job);return job;
  },[put]);
  const prefetch=useCallback((id:ModelId)=>{void prepare(id).catch(()=>{/* visible in state; do not produce unhandled rejection */});},[prepare]);
  const polling=Object.entries(states).some(([id,state])=>state?.phase==='preparing'&&isDownloadModel(id as ModelId));
  useEffect(()=>{
    if(!polling||!ImageNative)return;
    const native=ImageNative;let disposed=false,reading=false;
    async function poll(){
      if(disposed||reading)return;reading=true;
      try{
        const rows:ModelStatus[]=JSON.parse(await native.getAiModelStatus());
        if(!disposed)setStates(old=>{
          const next={...old};
          for(const row of rows){const id=row.id as ModelId;const state=next[id];if(state?.phase==='preparing')next[id]={...state,bytes:row.downloadedBytes??0,cancelling:state.cancelling||row.cancelling};}
          return next;
        });
      }catch{/* the preparation promise reports the actionable failure */}finally{reading=false;}
    }
    void poll();const timer=setInterval(()=>void poll(),650);return()=>{disposed=true;clearInterval(timer);};
  },[polling]);
  const cancel=useCallback(async(id:ModelId)=>{
    if(!isDownloadModel(id)||!ImageNative||!pending.current.has(id))return;
    if(live.current)setStates(old=>({...old,[id]:{phase:'preparing',bytes:old[id]?.bytes??0,cancelling:true}}));
    try{if(!await ImageNative.cancelAiModelDownload(id)&&live.current)setStates(old=>old[id]?.phase==='preparing'?({...old,[id]:{...old[id]!,cancelling:false}}):old);}catch(error){if(live.current)setStates(old=>old[id]?.phase==='preparing'?({...old,[id]:{...old[id]!,cancelling:false,message:error instanceof Error?error.message:'Unable to cancel download.'}}):old);}
  },[]);
  return {states,prepare,prefetch,cancel};
}
