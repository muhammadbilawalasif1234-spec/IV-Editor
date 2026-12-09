import React from 'react';
import {ActivityIndicator,Text,View} from 'react-native';
import {StudioButton,StudioProgress,useTheme,Typography,Radii} from '../../app-kit';
import {MODEL_INFO,isDownloadModel,modelProgress,type ModelId,type Preparation} from './modelPreparation';
export function ModelPreparationNotice({id,state,onCancel,onRetry}:{id:ModelId;state?:Preparation;onCancel:()=>void;onRetry?:()=>void}){
 const {colors}=useTheme();if(!state||state.phase==='ready')return null;
 const info=MODEL_INFO[id],preparing=state.phase==='preparing',download=isDownloadModel(id),percent=modelProgress(state.bytes,info.bytes);
 const size=info.bytes>=1e6?`${(info.bytes/1e6).toFixed(1)} MB`:`${Math.ceil(info.bytes/1000)} KB`;
 return <View testID="model-preparation-notice" accessibilityLiveRegion="polite" style={{gap:5,padding:7,borderRadius:Radii.control,borderWidth:1,borderColor:colors.border,backgroundColor:colors.aiSurface}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:6,flexWrap:'wrap'}}>{preparing&&<ActivityIndicator size="small" color={colors.ai}/>}<View style={{flex:1,minWidth:110,gap:2}}><Text style={{color:preparing?colors.textPrimary:colors.error,...Typography.label,fontSize:12}}>{preparing?(state.cancelling?'Stopping download…':`Preparing ${info.label}…`):`${info.label}: ${state.message||'Preparation stopped.'}`}</Text>{preparing&&<Text style={{color:colors.textSecondary,fontSize:11}}>{download?`${size} · ${percent}% · One-time setup`:'Preparing Google ML Kit detector…'}</Text>}</View>
  {preparing&&download&&<StudioButton title={state.cancelling?'Stopping…':'Cancel download'} disabled={state.cancelling} onPress={onCancel} style={{paddingVertical:4,paddingHorizontal:7}}/>}
  {!preparing&&onRetry&&<StudioButton title="Retry" onPress={onRetry} style={{paddingVertical:4,paddingHorizontal:7}}/>}</View>
  {preparing&&download&&<><StudioProgress value={percent} label={`${info.label} download`} tone="ai"/><Text style={{color:colors.textSecondary,fontSize:11}}>May use mobile data. Works offline after setup.</Text></>}
  {preparing&&!download&&<Text style={{color:colors.textSecondary,fontSize:11}}>Internet may be needed on first use. You can continue choosing settings.</Text>}
 </View>;
}
