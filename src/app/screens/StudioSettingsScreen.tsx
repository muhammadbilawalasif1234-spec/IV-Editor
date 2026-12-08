import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Alert,Linking,ScrollView,Text,View} from 'react-native';
import {privacyPolicyUrl} from '../config/releaseInfo';
import {useIsFocused} from '@react-navigation/native';
import {MODEL_INFO,modelProgress,type DownloadModelId,type ModelStatus} from '../../core/ai/modelPreparation';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {StudioCard,StudioButton,StudioChip,SectionTitle,useAppearance,useTheme} from '../../app-kit';
import type {RootStackParamList} from '../navigation/types';
import NativeIVImageProcessor from '../../core/native/specs/NativeIVImageProcessor';
export function StudioSettingsScreen({navigation}:NativeStackScreenProps<RootStackParamList,'Settings'>){
 const {colors}=useTheme();const {mode,setMode}=useAppearance();const focused=useIsFocused();
 const [models,setModels]=useState<ModelStatus[]>([]);
 const [deleting,setDeleting]=useState<string|null>(null);
 const [modelError,setModelError]=useState('');
 const live=useRef(true),reading=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const refreshModels=useCallback(async()=>{
   if(reading.current||!NativeIVImageProcessor)return;reading.current=true;
   try{const raw=await NativeIVImageProcessor.getAiModelStatus();if(live.current)setModels(JSON.parse(raw));}
   catch(e){if(live.current)setModelError(e instanceof Error?e.message:String(e));}finally{reading.current=false;}
 },[]);
 useEffect(()=>{if(!focused)return;void refreshModels();const timer=setInterval(()=>void refreshModels(),900);return()=>clearInterval(timer);},[focused,refreshModels]);
 async function downloadModel(id:string){
   setModelError('');try{if(!NativeIVImageProcessor)throw new Error('AI model manager unavailable.');const pending=NativeIVImageProcessor.downloadAiModel(id);void refreshModels();await pending;}
   catch(e){if(live.current)setModelError(e instanceof Error?e.message:String(e));}finally{void refreshModels();}
 }
 async function cancelModel(id:string){try{if(NativeIVImageProcessor)await NativeIVImageProcessor.cancelAiModelDownload(id);}catch(e){if(live.current)setModelError(e instanceof Error?e.message:String(e));}finally{void refreshModels();}}
 async function deleteModel(id:string){setDeleting(id);setModelError('');try{if(!NativeIVImageProcessor)throw new Error('AI model manager unavailable.');if(!await NativeIVImageProcessor.deleteAiModel(id))throw new Error('Model is currently in use or downloading. Try again later.');}catch(e){if(live.current)setModelError(e instanceof Error?e.message:String(e));}finally{if(live.current)setDeleting(null);void refreshModels();}}
 return <SafeAreaView edges={['bottom','left','right']} style={{flex:1,backgroundColor:colors.background}}><ScrollView contentContainerStyle={{padding:16,gap:16}}>
 <SectionTitle title="Make it yours" subtitle="Customize your editing workspace."/>
 <StudioCard><SectionTitle title="Appearance" subtitle="Applies to the React Native workspace for this session. The native AR camera remains dark."/><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['dark','light','system'] as const).map(m=><StudioChip key={m} title={m==='dark'?'Dark':m==='light'?'Light':'System'} selected={mode===m} onPress={()=>setMode(m)}/>)}</View></StudioCard>
 <StudioCard><SectionTitle title="Storage & privacy"/><Text style={{color:colors.textSecondary,lineHeight:22}}>Photo exports: Pictures/IVEditor
Video exports: Movies/IVEditor
Audio exports: Music/IVEditor
Local editing and AR use on-device processing. Exported files remain on your device until you delete or share them.</Text></StudioCard>
 <StudioCard><SectionTitle title="AI model management" subtitle="Models prepare automatically when you choose an AI tool. You can also manage their storage here."/>
 <Text style={{color:colors.textSecondary}}>Downloaded models: {(models.filter(m=>m.downloaded).reduce((sum,m)=>sum+m.sizeBytes,0)/1000000).toFixed(2)} MB. Downloads may use mobile data; use Wi-Fi for larger models.</Text>
 {models.map(model=><View key={model.id} style={{gap:6,paddingVertical:8,borderTopWidth:1,borderTopColor:colors.border}}><Text style={{color:colors.textPrimary,fontWeight:'700'}}>{MODEL_INFO[model.id as DownloadModelId]?.label??model.name}</Text><Text style={{color:colors.textSecondary}}>{(model.sizeBytes/1000000).toFixed(2)} MB · {model.cancelling?'Stopping…':model.downloading?`Downloading ${modelProgress(model.downloadedBytes??0,model.sizeBytes)}%`:model.downloaded?'Ready offline':'Not downloaded'}</Text>
 {model.downloading&&<View style={{height:6,borderRadius:3,backgroundColor:colors.border,overflow:'hidden'}}><View style={{height:6,backgroundColor:colors.primary,width:`${modelProgress(model.downloadedBytes??0,model.sizeBytes)}%`}}/></View>}
 <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{model.downloading?<StudioButton title="Cancel download" disabled={!!model.cancelling} onPress={()=>{void cancelModel(model.id);}}/>:model.downloaded?<StudioButton title="Delete model" disabled={deleting!==null} onPress={()=>Alert.alert('Remove downloaded model?','Your photos and videos will not be deleted. The model will download again when you use this AI tool.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{void deleteModel(model.id);}}])}/>:<StudioButton title="Download model" disabled={deleting!==null} onPress={()=>{void downloadModel(model.id);}}/>}</View></View>)}
 {!!modelError&&<Text accessibilityRole="alert" style={{color:colors.error}}>{modelError}</Text>}</StudioCard>
 <StudioCard><SectionTitle title="Privacy information"/><Text style={{color:colors.textSecondary,lineHeight:22}}>IVEditor accesses only media you select or capture for editing. Camera and microphone access are requested for capture; microphone audio is optional. Facial landmarks position effects and are not used to identify people. Editing can create temporary private files; Android app storage settings can clear cached data. Gallery exports are managed separately in your gallery or file manager. AI models are downloaded over HTTPS automatically when their AI feature is selected, verified by SHA-256, and stored privately for offline use; deleting a model does not delete your media. Face detection may use Google Play Services to prepare its model; after preparation it remains available offline. This build has no advertising, purchases or user accounts.</Text>{privacyPolicyUrl.startsWith('https://')&&<StudioButton title="Privacy policy" onPress={()=>{void Linking.openURL(privacyPolicyUrl).catch(()=>Alert.alert('Unable to open privacy policy','Please try again later.'));}}/>}{__DEV__&&<Text style={{color:colors.textSecondary,lineHeight:22}}>Development only: live AI video generation sends your prompt and optional reference image to the configured provider through the local server. Test fixture mode does not send AI requests.</Text>}</StudioCard>
 <StudioCard><SectionTitle title="Help & information" subtitle="IVEditor · Editing studio"/><StudioButton title="Getting started" onPress={()=>navigation.navigate('Guide')}/><Text style={{color:colors.textSecondary}}>Appearance resets to dark when the app process restarts. No account or payment settings are implemented in this phase.</Text></StudioCard>
 </ScrollView></SafeAreaView>;
}
