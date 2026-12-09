import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Image,Linking,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {privacyPolicyUrl} from '../config/releaseInfo';
import {useAppearance,type AppearanceMode} from '../../app-kit/theme/AppearanceProvider';
import {useTheme} from '../../app-kit/theme/useTheme';
import {StudioProgress} from '../../app-kit/components/StudioUI';
import {MODEL_INFO,isCancelled,modelProgress,type DownloadModelId,type ModelStatus} from '../../core/ai/modelPreparation';
import type {RootStackParamList} from '../navigation/types';
import type {StudioGlyphName} from '../navigation/studioTools';
import {StudioGlyph} from './components/StudioGlyph';
import NativeIVImageProcessor from '../../core/native/specs/NativeIVImageProcessor';

const BRAND=require('./assets/premium/brand.png');
const SETTINGS_HERO=require('./assets/settings/hero.jpg');
const MODEL_SURFACE=require('./assets/settings/models.jpg');
const STORAGE_SURFACE=require('./assets/settings/storage.jpg');
const modes:readonly AppearanceMode[]=['dark','light','system'];
const modeLabels={dark:'Dark',light:'Light',system:'System'};
const modelIcons:Record<DownloadModelId,StudioGlyphName>={'super-resolution':'enhance','background-removal':'background','object-removal':'eraser'};
const mb=(bytes:number)=>(bytes/1000000).toFixed(2)+' MB';
const message=(e:unknown)=>e instanceof Error?e.message:String(e);
type PendingAction='download'|'delete'|'cancel';
// Keep the art and outline independent of the padded content. This also
// avoids percentage sizing inside bordered containers on RN 0.88.
function SurfaceArt({source,radius,border,highlight,id}:{source:number;radius:number;border:string;highlight:string;id:string}){
 return <>
  <View testID={`${id}-art`} pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.surfaceFill}>
   <Image accessible={false} source={source} resizeMode="stretch" style={styles.surfaceImage}/>
  </View>
  <View testID={`${id}-outline`} pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.surfaceOutline,{borderRadius:radius,borderColor:border,borderTopColor:highlight,borderBottomColor:highlight}]}/>
 </>;
}


export function StudioSettingsScreen({navigation}:NativeStackScreenProps<RootStackParamList,'Settings'>){
 const {colors,isDark}=useTheme();const {mode,setMode}=useAppearance();const focused=useIsFocused();
 const c=isDark?{bg:'#041411',card:'#0B2621',sub:'#0B2D25',border:'#367C66',text:'#F5FAF8',muted:'#D0E7DF',mint:'#8EF8D6',on:'#041411'}:{bg:colors.background,card:colors.card,sub:colors.surface,border:colors.controlBorder,text:colors.textPrimary,muted:colors.textSecondary,mint:colors.primary,on:colors.onPrimary};
 const [models,setModels]=useState<ModelStatus[]|null>(null);
 const [statusError,setStatusError]=useState('');const [actionError,setActionError]=useState('');
 const [pending,setPending]=useState<Record<string,PendingAction>>({});
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 const live=useRef(true),reading=useRef(false),actions=useRef(new Map<string,PendingAction>()),downloads=useRef(new Set<string>());
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const refreshModels=useCallback(async()=>{
   if(reading.current)return;reading.current=true;
   try{if(!NativeIVImageProcessor)throw new Error('AI model manager is unavailable in this build.');
     const list:unknown=JSON.parse(await NativeIVImageProcessor.getAiModelStatus());
     if(!Array.isArray(list)||!list.every(m=>m&&typeof m.id==='string'&&typeof m.name==='string'&&Number.isFinite(m.sizeBytes)&&m.sizeBytes>=0&&typeof m.downloaded==='boolean'&&typeof m.downloading==='boolean'))throw new Error('Unable to read AI model status.');
     if(live.current){setModels(list as ModelStatus[]);setStatusError('');}
   }catch(e){if(live.current)setStatusError(message(e));}finally{reading.current=false;}
 },[]);
 useEffect(()=>{if(!focused)return;void refreshModels();const timer=setInterval(()=>void refreshModels(),900);return()=>clearInterval(timer);},[focused,refreshModels]);
 const syncPending=()=>{if(live.current)setPending(Object.fromEntries(actions.current));};
 async function run(id:string,action:PendingAction){
   const previous=actions.current.get(id);
   if(previous&&!(action==='cancel'&&previous==='download'))return;
   actions.current.set(id,action);if(action==='download')downloads.current.add(id);syncPending();setActionError('');
   try{if(!NativeIVImageProcessor)throw new Error('AI model manager unavailable.');
     if(action==='download'){const job=NativeIVImageProcessor.downloadAiModel(id);void refreshModels();await job;}
     else if(action==='cancel'){if(!await NativeIVImageProcessor.cancelAiModelDownload(id))throw new Error('The download is no longer active.');}
     else if(!await NativeIVImageProcessor.deleteAiModel(id))throw new Error('Model is currently in use or downloading. Try again later.');
   }catch(e){if(live.current&&!isCancelled(e))setActionError(message(e));}
   finally{
     if(action==='download')downloads.current.delete(id);
     if(actions.current.get(id)===action){
       if(action==='cancel'&&downloads.current.has(id))actions.current.set(id,'download');
       else actions.current.delete(id);
       syncPending();
     }
     void refreshModels();
   }
 }
 const total=models?.reduce((sum,m)=>sum+m.sizeBytes,0)??0;
 const used=models?.filter(m=>m.downloaded).reduce((sum,m)=>sum+m.sizeBytes,0)??0;
 const ready=models?.filter(m=>m.downloaded).length??0;
 const toggle=(id:string)=>setExpanded(old=>({...old,[id]:!old[id]}));
 const glyph=(name:StudioGlyphName,color=c.mint,size=22)=><StudioGlyph name={name} color={color} size={size}/>;
 const button=(label:string,onPress:()=>void,disabled=false,primary=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.action,{backgroundColor:primary?c.mint:c.sub,borderColor:primary?c.mint:c.border,opacity:disabled ? 0.5 : pressed ? 0.75 : 1}]}><Text style={[styles.actionText,{color:primary?c.on:c.text}]}>{label}</Text></Pressable>;
 const panel=[styles.panel,{backgroundColor:c.card,borderColor:c.border}];
 const text=[styles.body,{color:c.muted}];
 const disclosure=(id:string,title:string,subtitle:string,icon:StudioGlyphName,body:React.ReactNode)=><View style={panel}>
   <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{expanded:!!expanded[id]}} onPress={()=>toggle(id)} style={styles.row}><View style={[styles.tile,{backgroundColor:c.sub}]}>{glyph(icon)}</View><View style={styles.copy}><Text style={[styles.title,{color:c.text}]}>{title}</Text><Text style={text}>{subtitle}</Text></View><View style={{transform:[{rotate:expanded[id]?'90deg':'0deg'}]}}>{glyph('chevron',c.muted,16)}</View></Pressable>
   {expanded[id]&&<View style={[styles.detail,{borderTopColor:c.border}]}>{body}</View>}
 </View>;
 return <SafeAreaView edges={['bottom','left','right']} style={{flex:1,backgroundColor:c.bg}}><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
  <View testID="settings-hero" style={styles.hero}><SurfaceArt source={SETTINGS_HERO} radius={20} border="#367C66" highlight="#68B9A1" id="settings-hero"/><View style={styles.heroRow}><Image accessible={false} source={BRAND} resizeMode="contain" style={styles.brand}/><View style={styles.copy}><Text style={styles.eyebrow}>CREATIVE STUDIO</Text><Text style={styles.brandTitle}>IVEditor</Text><Text style={styles.heroText}>Make it yours.</Text></View></View></View>
  <View style={panel}><View style={styles.row}>{glyph('settings')}<Text accessibilityRole="header" style={[styles.heading,{color:c.text}]}>Appearance</Text></View>
   <View style={[styles.segment,{backgroundColor:c.sub,borderColor:c.border}]}>{modes.map(m=><Pressable key={m} accessibilityRole="button" accessibilityLabel={`${modeLabels[m]} appearance`} accessibilityState={{selected:mode===m}} onPress={()=>setMode(m)} style={({pressed})=>[styles.segmentItem,{backgroundColor:mode===m?c.mint:'transparent',opacity:pressed ? 0.75 : 1}]}><Text style={[styles.actionText,{color:mode===m?c.on:c.text}]}>{modeLabels[m]}</Text></Pressable>)}</View>
   <Text style={text}>Applies to this session. The native AR camera stays dark.</Text>
  </View>
  <View testID="settings-model-panel" style={[styles.modelSurface,{backgroundColor:c.card}]}>{isDark?<SurfaceArt source={MODEL_SURFACE} radius={16} border={c.border} highlight="#539D87" id="settings-model-panel"/>:<View pointerEvents="none" style={[styles.surfaceOutline,{borderColor:c.border,borderRadius:16}]}/>}<View style={styles.modelContent}><View style={styles.row}>{glyph('sparkles')}<View style={styles.copy}><Text accessibilityRole="header" style={[styles.heading,{color:c.text}]}>AI model management</Text><Text style={text}>Automatically prepared when needed.</Text></View></View>
   {models!==null&&<View testID="settings-storage" style={[styles.summary,{backgroundColor:c.sub}]}>{isDark?<SurfaceArt source={STORAGE_SURFACE} radius={14} border={c.border} highlight="#66B9A0" id="settings-storage"/>:<View pointerEvents="none" style={[styles.surfaceOutline,{borderColor:c.border,borderRadius:14}]}/>}<View style={styles.summaryContent}><View style={styles.row}><View style={styles.copy}><Text style={text}>Downloaded model storage</Text><Text style={[styles.storage,{color:c.text}]}>{mb(used)}</Text></View><Text style={[styles.actionText,{color:c.mint}]}>{ready}/{models.length} ready</Text></View><StudioProgress value={modelProgress(used,total)} label="Downloaded model storage compared with available model catalog"/><Text style={text}>{mb(total)} total model catalog · not device free space</Text></View></View>}
   {models===null&&!statusError&&<View style={styles.row}><ActivityIndicator color={c.mint}/><Text style={text}>Checking installed models…</Text></View>}
   {models?.length===0&&<Text style={text}>No downloadable models reported.</Text>}
   {!!statusError&&<View style={styles.detail}><Text accessibilityRole="alert" style={{color:colors.error}}>{statusError}{models!==null?' · Showing last available status.':''}</Text>{button('Refresh model status',()=>{void refreshModels();})}</View>}
   {models?.map(model=>{const action=pending[model.id];const active=model.downloading||action==='download'||action==='cancel';const stopping=model.cancelling||action==='cancel';const percent=modelProgress(model.downloadedBytes??0,model.sizeBytes);const label=MODEL_INFO[model.id as DownloadModelId]?.label??model.name;return <View key={model.id} style={[styles.model,{borderTopColor:c.border}]}><View style={styles.row}><View style={[styles.tile,{backgroundColor:c.sub}]}>{glyph(modelIcons[model.id as DownloadModelId]??'sparkles')}</View><View style={styles.copy}><Text style={[styles.title,{color:c.text}]}>{label}</Text><Text style={text}>{mb(model.sizeBytes)} · {stopping?'Stopping…':action==='delete'?'Removing…':active?`Downloading ${percent}%`:model.downloaded?'Ready offline':'Not downloaded'}</Text></View>{model.downloaded&&!active&&<Text accessible accessibilityLabel="Ready offline" style={[styles.check,{color:c.mint}]}>✓</Text>}</View>
    {active&&<StudioProgress value={percent} label={`${label} download`} tone="ai"/>}
    {active?button('Cancel download',()=>{void run(model.id,'cancel');},!!stopping):model.downloaded?button('Delete model',()=>Alert.alert('Remove downloaded model?','Your photos and videos will not be deleted. The model will download again when you use this AI tool.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{void run(model.id,'delete');}}]),!!action):button('Download model',()=>{void run(model.id,'download');},!!action,true)}
   </View>;})}
   {!!actionError&&<Text accessibilityRole="alert" style={{color:colors.error}}>{actionError}</Text>}
   <Text style={text}>Use Wi-Fi for larger downloads. Face and object detection are prepared separately through their AI tools; their storage is not included above.</Text>
  </View></View>
  {disclosure('storage','Storage & media','Export locations and temporary files','photo',<><Text style={text}>Photos: Pictures/IVEditor{'\n'}Videos: Movies/IVEditor{'\n'}Audio: Music/IVEditor</Text><Text style={text}>Exports remain on your device until you delete or share them. Manage temporary app files through Android app storage settings.</Text></>)}
  <Pressable accessibilityRole="button" accessibilityLabel="Getting started" onPress={()=>navigation.navigate('Guide')} style={({pressed})=>[panel,styles.row,{opacity:pressed ? 0.75 : 1}]}><View style={[styles.tile,{backgroundColor:c.sub}]}>{glyph('guide')}</View><View style={styles.copy}><Text style={[styles.title,{color:c.text}]}>Getting started</Text><Text style={text}>Learn how to use IVEditor</Text></View>{glyph('chevron',c.muted,16)}</Pressable>
  {disclosure('privacy','Privacy information','Permissions and on-device processing','face',<><Text style={text}>IVEditor accesses only media you select or capture. Camera and microphone permissions are requested for capture; microphone audio is optional. Facial landmarks position effects and are not used to identify people. AI models download over HTTPS, are verified by SHA-256 and stored privately for offline use. Deleting a model does not delete your media. Face detection may use Google Play Services to prepare its model. This build has no advertising, purchases or user accounts.</Text>{privacyPolicyUrl.startsWith('https://')&&button('Privacy policy',()=>{void Linking.openURL(privacyPolicyUrl).catch(()=>Alert.alert('Unable to open privacy policy','Please try again later.'));})}{__DEV__&&<Text style={text}>Development only: live AI video generation sends your prompt and optional reference image to the configured provider through the local server. Test fixture mode does not send AI requests.</Text>}</>)}
  {disclosure('about','About IVEditor','Photo, video and AI creative studio','settings',<Text style={text}>Appearance resets to dark when the app process restarts. No account or payment settings are implemented in this phase.</Text>)}
  <Text style={[styles.footer,{color:c.muted}]}>IVEditor · Creative Studio</Text>
 </ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({
 surfaceFill:{position:'absolute',top:0,left:0,right:0,bottom:0},surfaceImage:{width:'100%',height:'100%'},surfaceOutline:{position:'absolute',top:0,left:0,right:0,bottom:0,borderWidth:1,zIndex:2},content:{padding:14,gap:12,paddingBottom:24},hero:{borderRadius:20,overflow:'hidden',backgroundColor:'#0B2D25'},heroRow:{flexDirection:'row',alignItems:'center',gap:12,padding:16},brand:{width:56,height:56},copy:{flex:1,minWidth:0,gap:3},eyebrow:{color:'#8EF8D6',fontWeight:'700',fontSize:10,letterSpacing:1.5},brandTitle:{fontSize:26,fontWeight:'800',color:'#F5FAF8'},heroText:{color:'#D0E7DF',fontSize:13},panel:{padding:12,gap:10,borderRadius:16,borderWidth:1},row:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48},heading:{fontSize:17,fontWeight:'700',flexShrink:1},title:{fontSize:15,fontWeight:'700'},body:{fontSize:13,lineHeight:19},segment:{flexDirection:'row',flexWrap:'wrap',gap:3,padding:3,borderRadius:14,borderWidth:1},segmentItem:{flexGrow:1,flexBasis:76,minHeight:48,alignItems:'center',justifyContent:'center',paddingHorizontal:8,paddingVertical:8,borderRadius:11},action:{minHeight:48,borderWidth:1,borderRadius:12,alignItems:'center',justifyContent:'center',paddingHorizontal:12,paddingVertical:8},actionText:{fontSize:13,fontWeight:'700',textAlign:'center'},tile:{width:42,height:42,borderRadius:12,alignItems:'center',justifyContent:'center'},modelSurface:{borderRadius:16,overflow:'hidden'},modelContent:{padding:12,gap:10},summary:{borderRadius:14,overflow:'hidden'},summaryContent:{padding:12,gap:8},storage:{fontSize:24,fontWeight:'800'},model:{borderTopWidth:1,paddingTop:10,gap:8},check:{fontSize:24,fontWeight:'800'},detail:{borderTopWidth:1,paddingTop:10,gap:10},footer:{textAlign:'center',fontSize:12,padding:8}});
