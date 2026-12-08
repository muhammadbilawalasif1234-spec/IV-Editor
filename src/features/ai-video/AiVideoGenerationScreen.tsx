import React,{useEffect,useRef,useState} from 'react';
import {Alert,Image,ScrollView,Text,TextInput,View,StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {usePreventRemove,useIsFocused} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Video from 'react-native-video';
import {launchImageLibrary} from 'react-native-image-picker';
import {PrimaryButton,StudioCard,StudioChip,SectionTitle,useTheme} from '../../app-kit';
import type {RootStackParamList} from '../../app/navigation/types';
import NativeVideoProcessor from '../../core/native/specs/NativeIVVideoProcessor';
import {ensureVideoSavePermission,inspectVideo} from '../video-editor/services/VideoProcessor';

const BASE='http://127.0.0.1:8787';
type Job={id:string;state:'running'|'ready'|'failed';error?:string;mode:'live'|'fixture'};
type RefImage={data:string;mime:'image/jpeg'|'image/png';uri:string};
type Props=NativeStackScreenProps<RootStackParamList,'AiVideoGeneration'>;
async function call(path:string,token:string,body?:object):Promise<{job:Job|null}> {
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
  try {
    const r=await fetch(BASE+path,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:controller.signal});
    const data=await r.json();
    if(!r.ok)throw new Error(data.error||`HTTP ${r.status}`);
    return data;
  }finally{clearTimeout(timer);}
}
const err=(e:unknown)=>e instanceof Error?e.message:'Unexpected error.';
export function AiVideoGenerationScreen({navigation}:Props){
  const {colors}=useTheme();const focused=useIsFocused();
  const [token,setToken]=useState('');const [prompt,setPrompt]=useState('');
  const [image,setImage]=useState<RefImage|null>(null);const [duration,setDuration]=useState(3);
  const [aspect,setAspect]=useState('16:9');const [resolution,setResolution]=useState('360p');
  const [job,setJob]=useState<Job|null>(null);const [saved,setSaved]=useState<{uri:string;durationMs:number}|null>(null);
  const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [paused,setPaused]=useState(true);
  const [uncertain,setUncertain]=useState(false);const lock=useRef(false);
  const validToken=/^[a-f0-9]{64}$/.test(token.trim());const running=job?.state==='running';
  usePreventRemove(busy,()=>Alert.alert('Operation in progress','Finish the current request before leaving.'));
  useEffect(()=>{
    if(!running||!job||!validToken)return;
    let stopped=false;let timer:ReturnType<typeof setTimeout>;
    async function poll(){try{const r=await call(`/jobs/${job!.id}`,token.trim());if(!stopped){setJob(r.job);setMessage('');}}catch(e){if(!stopped)setMessage(`Status unavailable: ${err(e)}. Use Recover latest job.`);}finally{if(!stopped)timer=setTimeout(poll,5000);}}
    timer=setTimeout(poll,1500);return()=>{stopped=true;clearTimeout(timer);};
  },[running,job?.id,validToken,token]);
  async function action(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(err(e));}finally{lock.current=false;setBusy(false);}}
  async function chooseImage(){await action(async()=>{
    const r=await launchImageLibrary({mediaType:'photo',selectionLimit:1,includeBase64:true,maxWidth:1280,maxHeight:1280,quality:0.8});
    if(r.didCancel)return;if(r.errorCode)throw Error(r.errorMessage||'Image selection failed.');
    const a=r.assets?.[0];if(!a?.uri||!a.base64||(a.type!=='image/jpeg'&&a.type!=='image/png')||a.base64.length>4*1024*1024)throw Error('Select a JPEG or PNG under 3 MiB after resizing.');
    setImage({data:a.base64,mime:a.type,uri:a.uri});
  });}
  function submit(){if(!validToken||busy||running||uncertain||prompt.trim().length<5)return;
    Alert.alert('Submit video generation?',`Live server requests are paid. Estimated video output $${(duration*(resolution==='360p'?0.023:0.07)).toFixed(2)}, plus input/other charges. Your prompt and reference image will be sent to Google in live mode.`,[{text:'Cancel',style:'cancel'},{text:'Submit',onPress:()=>{void action(async()=>{
      setPaused(true);setSaved(null);setUncertain(true);
      try{const r=await call('/jobs',token.trim(),{prompt,duration,aspect,resolution,image:image?{data:image.data,mime:image.mime}:undefined});setJob(r.job);setUncertain(false);}catch(e){throw Error(`${err(e)}. Recover latest job before submitting again.`);}
    });}}]);
  }
  async function recover(){await action(async()=>{const r=await call('/latest',token.trim());setJob(r.job);setSaved(null);setPaused(true);setUncertain(false);if(!r.job)setMessage('No job in this server session.');});}
  async function save(){await action(async()=>{
    if(!job||job.state!=='ready'||!NativeVideoProcessor)throw Error('Video not ready or native module unavailable.');
    setPaused(true);await ensureVideoSavePermission();
    const uri=await NativeVideoProcessor.saveGeneratedVideo(job.id,token.trim());
    const durationMs=await inspectVideo(uri);setSaved({uri,durationMs});setMessage('Saved to Movies/IVEditor.');
  });}
  const field=[styles.field,{color:colors.textPrimary,borderColor:colors.border,backgroundColor:colors.card}];
  const label={color:colors.textPrimary,fontWeight:'600' as const};const dim={color:colors.textSecondary};
  if(!__DEV__)return <View style={[styles.center,{backgroundColor:colors.background}]}><Text style={label}>AI generation is disabled in release builds.</Text></View>;
  return <SafeAreaView edges={['bottom','left','right']} style={{flex:1,backgroundColor:colors.background}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <SectionTitle title="Create an AI video" subtitle="Describe a scene, add a reference image, and choose your output."/>
    <StudioCard><SectionTitle title="Prompt & reference"/><Text style={label}>Describe your video</Text><TextInput style={[...field,styles.prompt]} value={prompt} onChangeText={setPrompt} multiline maxLength={1000} editable={!busy&&!running} placeholder="A paper boat floating along a stream, cinematic camera movement..." placeholderTextColor={colors.textSecondary}/>
    <Text style={label}>Optional reference photograph</Text>{image&&<Image source={{uri:image.uri}} style={styles.reference} resizeMode="contain"/>}
    <PrimaryButton title={image?'Change image':'Choose image'} disabled={busy||running} onPress={()=>{void chooseImage();}}/>
    {image&&<PrimaryButton title="Remove reference" disabled={busy||running} onPress={()=>setImage(null)}/>}
    <View style={styles.connection}>
      <SectionTitle title="Server access" subtitle="Use the local session token. Never enter a provider API key."/>
      <View style={styles.tokenRow}>
        <TextInput accessibilityLabel="Local server session token" style={[...field,styles.tokenField]} value={token} onChangeText={v=>{setToken(v);setJob(null);setSaved(null);setUncertain(false);setPaused(true);}} autoCapitalize="none" autoCorrect={false} secureTextEntry editable={!busy&&!running} placeholder="Session token" placeholderTextColor={colors.textSecondary}/>
        <PrimaryButton accessibilityLabel="Recover latest job" title="Recover" disabled={!validToken||busy} onPress={()=>{void recover();}} style={styles.recoverButton}/>
      </View>
    </View>
    </StudioCard><StudioCard><SectionTitle title="Video settings"/><Text style={label}>Duration</Text><View style={styles.row}>{[3,5,8].map(v=><View key={v} style={styles.option}><StudioChip title={`${v}s`} selected={duration===v} disabled={busy||running} onPress={()=>setDuration(v)}/></View>)}</View>
    <Text style={label}>Orientation</Text><View style={styles.row}>{['16:9','9:16'].map(v=><View key={v} style={styles.option}><StudioChip title={v} selected={aspect===v} disabled={busy||running} onPress={()=>setAspect(v)}/></View>)}</View>
    <Text style={label}>Resolution</Text><View style={styles.row}>{['360p','720p'].map(v=><View key={v} style={styles.option}><StudioChip title={v} selected={resolution===v} disabled={busy||running} onPress={()=>setResolution(v)}/></View>)}</View>
    </StudioCard><StudioCard><Text style={label}>Estimated video output</Text><Text style={dim}> ${(duration*(resolution==='360p'?0.023:0.07)).toFixed(2)} USD. Actual provider charges may differ. Test fixture mode makes no AI requests.</Text>
    <PrimaryButton title={running?'Generating on server…':'Generate video'} disabled={!validToken||busy||running||uncertain||prompt.trim().length<5} onPress={submit}/>
    </StudioCard>{job&&<Text style={label}>{job.mode==='fixture'?'TEST FIXTURE — not AI generated':'Live AI job'}: {job.state}{job.error?` — ${job.error}`:''}</Text>}
    {job?.state==='ready'&&<>
      <Video key={saved?.uri||job.id} source={saved?{uri:saved.uri}:{uri:`${BASE}/jobs/${job.id}/video`,headers:{Authorization:`Bearer ${token.trim()}`}}} style={styles.video} paused={paused||busy||!focused} controls resizeMode="contain" onError={()=>setMessage('Preview failed. Try saving the video first.')}/>
      <PrimaryButton title={paused?'Play preview':'Pause preview'} disabled={busy} onPress={()=>setPaused(v=>!v)}/>
      <PrimaryButton title={saved?'Saved to gallery':'Save MP4 to gallery'} disabled={busy||!!saved} loading={busy} onPress={()=>{void save();}}/>
      {saved&&<PrimaryButton title="Open in video editor" disabled={busy} onPress={()=>{setPaused(true);navigation.navigate('VideoEditor',{asset:{kind:'video',uri:saved.uri,mimeType:'video/mp4',durationMs:saved.durationMs}});}}/>}
    </>}
    {!!message&&<Text accessibilityRole="alert" style={{color:colors.textPrimary}}>{message}</Text>}
    <Text style={dim}>Leaving this screen does not cancel or refund a submitted request. Recover the latest job using the same token while the server remains running. Only the latest job is retained.</Text>
  </ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({content:{padding:16,gap:16,paddingBottom:32},field:{borderWidth:1,borderRadius:14,padding:14},prompt:{minHeight:120,textAlignVertical:'top'},row:{flexDirection:'row',gap:8},option:{flex:1},reference:{height:160,width:'100%'},connection:{borderTopWidth:1,borderTopColor:'#80808040',paddingTop:14,marginTop:4,gap:10},tokenRow:{flexDirection:'row',alignItems:'center',gap:8},tokenField:{flex:1,minWidth:0},recoverButton:{width:108},video:{height:240,width:'100%',backgroundColor:'#000'},center:{flex:1,justifyContent:'center',alignItems:'center'}});
