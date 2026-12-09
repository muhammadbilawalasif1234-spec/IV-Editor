import React from 'react';
import {ActivityIndicator,Text,View,StyleSheet} from 'react-native';
import {MODEL_INFO,modelProgress,isDownloadModel,type ModelId,type Preparation} from '../../../core/ai/modelPreparation';
import {usePhotoStudioTheme} from './photoStudioTheme';
import {PhotoStudioButton} from './PhotoStudioControls';

/** Compact photo-only status. The shared video/settings notice is unchanged. */
export function PhotoModelNotice({id,state,onCancel,onRetry}:{id:ModelId;state?:Preparation;onCancel:()=>void;onRetry?:()=>void}) {
  const c=usePhotoStudioTheme();
  if(!state||state.phase==='ready')return null;
  const info=MODEL_INFO[id],preparing=state.phase==='preparing',download=isDownloadModel(id);
  const percent=modelProgress(state.bytes,info.bytes);
  const size=info.bytes>=1e6?`${(info.bytes/1e6).toFixed(1)} MB`:`${Math.ceil(info.bytes/1000)} KB`;
  return <View testID="photo-model-notice" accessibilityLiveRegion="polite" style={[s.root,{backgroundColor:c.aiSurface,borderColor:c.border}]}>
    <View style={s.row}>
      {preparing&&<ActivityIndicator size="small" color={c.ai}/>}
      <View style={{flex:1,minWidth:0,gap:2}}>
        <Text style={{fontSize:12,fontWeight:'700',color:preparing?c.textPrimary:c.error}}>{preparing?(state.cancelling?'Stopping download…':`Preparing ${info.label}…`):`${info.label}: ${state.message||'Preparation stopped.'}`}</Text>
        {preparing&&<Text style={{fontSize:11,color:c.textSecondary}}>{download?`${percent}% · ${size} · One-time setup`:'Preparing detector…'}</Text>}
      </View>
      {preparing&&download&&<PhotoStudioButton title={state.cancelling?'Stopping…':'Cancel download'} disabled={state.cancelling} onPress={onCancel}/>}
      {!preparing&&onRetry&&<PhotoStudioButton title="Retry download" onPress={onRetry}/>}
    </View>
    {preparing&&download&&<><View accessibilityRole="progressbar" accessibilityLabel={`${info.label} download`} accessibilityValue={{min:0,max:100,now:percent}} style={[s.track,{backgroundColor:c.border}]}><View style={{height:4,width:`${percent}%`,backgroundColor:c.ai,borderRadius:4}}/></View><Text style={{fontSize:11,color:c.textSecondary}}>May use mobile data. Works offline after setup.</Text></>}
    {preparing&&state.message&&<Text style={{fontSize:11,color:c.error}}>{state.message}</Text>}
  </View>;
}
const s=StyleSheet.create({root:{padding:5,gap:4,borderWidth:1,borderRadius:10},row:{flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'},track:{height:4,borderRadius:4,overflow:'hidden'}});
