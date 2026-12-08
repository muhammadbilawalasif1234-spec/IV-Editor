import React from 'react';
import {ActivityIndicator,Text,View} from 'react-native';
import {StudioButton,useTheme} from '../../app-kit';
import {MODEL_INFO,isDownloadModel,modelProgress,type ModelId,type Preparation} from './modelPreparation';
export function ModelPreparationNotice({id,state,onCancel,onRetry}:{id:ModelId;state?:Preparation;onCancel:()=>void;onRetry?:()=>void}){
  const {colors}=useTheme();if(!state||state.phase==='ready')return null;
  const info=MODEL_INFO[id];const preparing=state.phase==='preparing';const percent=modelProgress(state.bytes,info.bytes);
  const size=info.bytes>=1000000?`${(info.bytes/1000000).toFixed(1)} MB`:`${Math.ceil(info.bytes/1000)} KB`;
  return <View accessibilityLiveRegion="polite" style={{gap:8,padding:12,borderRadius:12,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>{preparing&&<ActivityIndicator color={colors.primary}/>}<Text style={{flex:1,color:preparing?colors.textPrimary:colors.error,fontWeight:'700'}}>{preparing?(state.cancelling?'Stopping download…':`Preparing ${info.label}…`):`${info.label}: ${state.message||'Preparation stopped.'}`}</Text></View>
    {preparing&&isDownloadModel(id)&&<><Text style={{color:colors.textSecondary}}>One-time download · {size} · {percent}% · Works offline after setup. Mobile data may be used.</Text><View style={{height:6,borderRadius:3,backgroundColor:colors.border,overflow:'hidden'}}><View style={{height:6,backgroundColor:colors.primary,width:`${percent}%`}}/></View><StudioButton title={state.cancelling?'Stopping…':'Cancel download'} disabled={state.cancelling} onPress={onCancel}/></>}
    {preparing&&!isDownloadModel(id)&&<Text style={{color:colors.textSecondary}}>Google ML Kit is preparing the detector. You can continue choosing settings. Internet may be needed on first use.</Text>}
    {!preparing&&onRetry&&<StudioButton title="Retry" onPress={onRetry}/>}
  </View>;
}
