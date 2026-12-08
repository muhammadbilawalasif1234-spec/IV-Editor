import React,{useRef,useState} from 'react';
import {ActivityIndicator,Alert,Image,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation,usePreventRemove} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Radii,TouchTarget,Typography} from '../../app-kit/theme/visualTokens';
import {SectionTitle,StudioIconTile} from '../../app-kit/components/StudioUI';
import {useTheme} from '../../app-kit/theme/useTheme';
import {pickMedia} from '../../features/media-picker/pickMedia';
import NativeIVVideoProcessor from '../../core/native/specs/NativeIVVideoProcessor';
import {parseArMediaResult} from '../../features/media-picker/arMediaResult';
import type {MediaKind} from '../../core/media/types';
import type {RootStackParamList} from '../navigation/types';
import {AI_SHORTCUTS,QUICK_IDS,createLaunchGate,type AiShortcut,type StudioGlyphName} from '../navigation/studioTools';
import {StudioGlyph} from './components/StudioGlyph';

type Page='home'|'ai';
const ART = {
  hero: require('./assets/premium/hero.png'),
  photo: require('./assets/premium/photo.png'),
  video: require('./assets/premium/video.png'),
  camera: require('./assets/premium/camera.png'),
  ai: require('./assets/premium/ai.png'),
  guide: require('./assets/premium/guide.png'),
  quick: require('./assets/premium/quick.png'),
  selected: require('./assets/premium/selected.png'),
  brand: require('./assets/premium/brand.png'),
};
const MINT='#8EF8D6', WHITE='#F5FAF8', MUTED='#D0E7DF', EDGE='#367C66';
const QUICK_COPY: Record<string,{title:string;detail:string}> = {
  'photo-enhance':{title:'AI enhance',detail:'Upscale quality'},
  'remove-background':{title:'Remove background',detail:'Auto cutout'},
  'magic-eraser':{title:'Magic Eraser',detail:'Remove objects'},
  'face-blur':{title:'Face blur',detail:'Blur faces (AI)'},
  'object-blur':{title:'Object blur',detail:'Blur objects (AI)'},
};
function Art({name}:{name:Exclude<keyof typeof ART,'brand'>}) {
  return <Image accessible={false} source={ART[name]} resizeMode="stretch" style={styles.artFill}/>;
}
export function HomeScreen(){return <Workspace page="home"/>;}
export function AiToolsScreen(){return <Workspace page="ai"/>;}
function Workspace({page}:{page:Page}) {
  const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {colors,isDark}=useTheme();
  const {width,fontScale}=useWindowDimensions();
  const compact=width<340||fontScale>=1.35;
  // Five shortcuts on a normal phone, scroll horizontally on narrow screens or large fonts.
  const quickWidth=Math.max(fontScale>=1.35?112:60,Math.floor((width-32-32)/5));
  const darkHome=page==='home'&&isDark;
  const [busy,setBusy]=useState<string|null>(null);
  const gate=useRef(createLaunchGate());
  const locked=busy!==null;
  // External picker/camera must settle before navigating away from this workspace.
  usePreventRemove(locked,()=>{});
  async function open(kind:MediaKind,shortcut?:AiShortcut) {
    if(!gate.current.enter())return;
    setBusy(shortcut?.id??kind);
    try {
      const asset=await pickMedia(kind);
      if(!asset||!navigation.isFocused())return;
      if(kind==='photo')navigation.push('PhotoEditor',{asset,...(shortcut?.kind==='photo'?{initialAiTool:shortcut.tool}:{})});
      else navigation.push('VideoEditor',{asset,...(shortcut?.kind==='video'?{initialAiTool:shortcut.tool}:{})});
    }catch(e){if(navigation.isFocused())Alert.alert('Import failed',e instanceof Error?e.message:'Unable to select media.');}
    finally{gate.current.leave();setBusy(null);}
  }
  async function openCamera(){
    if(!gate.current.enter())return;
    setBusy('camera');
    try{
      if(!NativeIVVideoProcessor||typeof NativeIVVideoProcessor.openLiveCamera!=='function')throw new Error('Live camera requires the updated Android build.');
      const asset=parseArMediaResult(await NativeIVVideoProcessor.openLiveCamera());
      if(!navigation.isFocused())return;
      if(asset?.kind==='photo')navigation.push('PhotoEditor',{asset});
      else if(asset?.kind==='video')navigation.push('VideoEditor',{asset});
    }catch(e){if(navigation.isFocused())Alert.alert('Camera unavailable',e instanceof Error?e.message:'Unable to open live camera.');}
    finally{gate.current.leave();setBusy(null);}
  }
  const goAi=()=>{if(!locked&&page==='home'&&navigation.isFocused())navigation.navigate('AiTools');};
  const goHome=()=>{if(!locked&&page==='ai'&&navigation.isFocused())navigation.goBack();};
  const icon=(name:StudioGlyphName,color=colors.primary,size=24)=><StudioGlyph name={name} color={color} size={size}/>;
  const feature=(key:'photo'|'video'|'camera'|'ai',title:string,detail:string,name:StudioGlyphName,action:()=>void)=>(
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={detail} accessibilityState={{disabled:locked,busy:busy===key}} disabled={locked} onPress={action}
      style={({pressed})=>[styles.feature,{opacity:pressed||(locked&&busy!==key)?0.68:1}]}>
      <Art name={key}/>
      <View style={styles.featureIcon}>{busy===key?<ActivityIndicator color={MINT}/>:icon(name,MINT,30)}</View>
      <Text style={styles.featureTitle}>{title}</Text>
      <View style={styles.featureBottom}><Text style={styles.featureDetail}>{detail}</Text><View style={styles.circleArrow}>{icon('chevron',WHITE,17)}</View></View>
    </Pressable>);
  const toolRow=(item:AiShortcut)=>(<Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title} accessibilityHint={`${item.kind==='photo'?'Choose a photo':'Choose a video'}. ${item.detail}`} accessibilityState={{disabled:locked,busy:busy===item.id}} disabled={locked} onPress={()=>{void open(item.kind,item);}}
    style={({pressed})=>[styles.toolRow,{backgroundColor:colors.card,borderColor:colors.border,opacity:pressed||(locked&&busy!==item.id) ? 0.65 : 1}]}>
    <StudioIconTile tone="ai">{busy===item.id?<ActivityIndicator color={colors.ai}/>:icon(item.icon,colors.ai)}</StudioIconTile><View style={styles.flex}><Text style={[Typography.title,{color:colors.textPrimary}]}>{item.title}</Text><Text style={[Typography.caption,{color:colors.textSecondary}]}>{item.detail}</Text></View>{icon('chevron',colors.textSecondary,20)}
  </Pressable>);
  const dock=[{id:'home',title:'Home',name:'home',action:goHome,selected:page==='home'},{id:'photo',title:'Photo',name:'photo',action:()=>{void open('photo');}},{id:'video',title:'Video',name:'video',action:()=>{void open('video');}},{id:'camera',title:'AR',name:'camera',action:()=>{void openCamera();}},{id:'ai',title:'AI tools',name:'sparkles',action:goAi,selected:page==='ai'}] as const;
  return <SafeAreaView edges={['top','bottom','left','right']} style={[styles.root,{backgroundColor:darkHome?'#041411':colors.background}]}>
    <View style={styles.header}>
      {page==='home'?<Image source={ART.brand} accessible={false} resizeMode="contain" style={styles.logo}/>:<View style={[styles.brand,{backgroundColor:colors.selectedSurface}]}>{icon('sparkles',colors.primary,28)}</View>}
      <View style={styles.flex}>
        {page==='home'?<><Text accessibilityRole="header" style={[styles.brandTitle,{color:colors.textPrimary}]}>IV<Text style={{color:darkHome?MINT:colors.primary}}>Editor</Text></Text><Text style={[styles.wordmarkSub,{color:darkHome?MINT:colors.primary}]}>CREATIVE STUDIO</Text></>:<><Text style={[Typography.eyebrow,{color:colors.primary}]}>CREATIVE STUDIO</Text><Text accessibilityRole="header" style={[styles.brandTitle,{color:colors.textPrimary}]}>AI tools</Text></>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Settings" disabled={locked} accessibilityState={{disabled:locked}} onPress={()=>navigation.navigate('Settings')} style={({pressed})=>[styles.headerButton,{backgroundColor:darkHome?'#10372F':colors.card,borderColor:darkHome?EDGE:colors.border,opacity:pressed||locked?0.55:1}]}>{icon('settings',darkHome?WHITE:colors.textPrimary,27)}</Pressable>
    </View>
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {page==='home'?<>
        <View style={[styles.hero,compact&&styles.heroCompact]}>
          <Art name="hero"/>
          <View style={[styles.heroCopy,compact&&styles.heroCopyCompact]}><View style={styles.heroHeading}><View style={styles.heroAccent}/><Text style={styles.heroTitle}>Create, edit &amp; enhance.</Text></View><Text style={styles.heroDescription}>A complete creative studio for photos, videos and AI.</Text></View>
        </View>
        <View style={[styles.row,compact&&styles.column]}>{feature('photo','Photo editor','Edit, crop and enhance photos','photo',()=>{void open('photo');})}{feature('video','Video editor','Trim, mix and compose videos','video',()=>{void open('video');})}</View>
        <View style={[styles.row,compact&&styles.column]}>{feature('camera','Live AR camera','Filters, makeup and capture','camera',()=>{void openCamera();})}{feature('ai','AI tools','Intelligent editing with AI','sparkles',goAi)}</View>
        <View style={styles.sectionRow}><View style={styles.sectionAccent}/><Text accessibilityRole="header" style={[styles.sectionHeading,{color:colors.textPrimary}]}>Quick AI tools</Text><Pressable accessibilityRole="button" accessibilityLabel="See all AI tools" disabled={locked} onPress={goAi} style={styles.link}><Text style={[Typography.label,{color:darkHome?MINT:colors.primary}]}>See all</Text>{icon('chevron',darkHome?MINT:colors.primary,16)}</Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
          {QUICK_IDS.map(id=>{const item=AI_SHORTCUTS.find(x=>x.id===id)!;const copy=QUICK_COPY[id];return <Pressable key={id} accessibilityRole="button" accessibilityLabel={item.title} accessibilityHint={item.detail} accessibilityState={{disabled:locked,busy:busy===id}} disabled={locked} onPress={()=>{void open(item.kind,item);}} style={({pressed})=>[styles.quick,{width:quickWidth,opacity:pressed||(locked&&busy!==id)?0.65:1}]}><Art name="quick"/>{busy===id?<ActivityIndicator color={MINT}/>:icon(item.icon,MINT,27)}<Text style={styles.quickTitle}>{copy.title}</Text><Text style={styles.quickDetail}>{copy.detail}</Text></Pressable>;})}
        </ScrollView>
      </>:<>
        <View style={[styles.aiIntro,{backgroundColor:colors.aiSurface,borderColor:colors.border}]}><StudioIconTile tone="ai">{icon('sparkles',colors.ai,28)}</StudioIconTile><Text style={[Typography.heading,{color:colors.textPrimary}]}>Intelligent editing, simplified.</Text><Text style={[Typography.body,{color:colors.textSecondary}]}>Select a tool and choose your media. Required models prepare automatically and can be reused offline after setup.</Text></View>
        <SectionTitle title="AI photo tools" subtitle="Enhance and retouch your images."/>{AI_SHORTCUTS.filter(x=>x.kind==='photo').map(toolRow)}
        <SectionTitle title="AI video tools" subtitle="Enhance footage and protect privacy."/>{AI_SHORTCUTS.filter(x=>x.kind==='video').map(toolRow)}
      </>}
      {__DEV__&&page==='ai'&&<Pressable accessibilityRole="button" disabled={locked} onPress={()=>navigation.navigate('AiVideoGeneration')} style={[styles.toolRow,{backgroundColor:colors.card,borderColor:colors.border}]}><StudioIconTile tone="ai">{icon('sparkles',colors.ai)}</StudioIconTile><View style={styles.flex}><Text style={[Typography.title,{color:colors.textPrimary}]}>AI video generator</Text><Text style={[Typography.caption,{color:colors.textSecondary}]}>Development preview · Local server required</Text></View>{icon('chevron',colors.textSecondary,20)}</Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel="Getting started guide" disabled={locked} onPress={()=>navigation.navigate('Guide')} style={({pressed})=>[styles.guide,{opacity:pressed||locked?0.65:1}]}><Art name="guide"/><View style={styles.guideIcon}>{icon('guide',MINT,28)}</View><View style={styles.flex}><Text style={styles.guideTitle}>Getting started</Text><Text style={styles.guideDetail}>Learn how the studio works</Text></View>{icon('chevron',WHITE,21)}</Pressable>
      {page==='ai'&&<Text style={[Typography.caption,{color:colors.textSecondary,textAlign:'center'}]}>Your original photos and videos stay unchanged.</Text>}
    </ScrollView>
    <View style={[styles.dock,{backgroundColor:darkHome?'#0B2621':colors.surface,borderColor:darkHome?EDGE:colors.border},compact&&styles.dockCompact]}>
      {dock.map(tab=>{const selected='selected' in tab&&tab.selected;const ink=selected?'#03251C':darkHome?WHITE:colors.textSecondary;return <Pressable key={tab.id} accessibilityRole="button" accessibilityLabel={tab.title} accessibilityState={{selected:!!selected,disabled:locked,busy:busy===tab.id}} disabled={locked} onPress={tab.action} style={({pressed})=>[styles.dockItem,compact&&styles.dockCompactItem,{backgroundColor:selected?'#6DEBC2':'transparent',opacity:pressed||(locked&&busy!==tab.id)?0.6:1}]}>{selected&&<Art name="selected"/>}{busy===tab.id?<ActivityIndicator color={ink}/>:icon(tab.name,ink,24)}<Text style={[styles.dockLabel,{color:ink,fontWeight:selected?'700':'500'}]}>{tab.title}</Text></Pressable>;})}
    </View>
  </SafeAreaView>;
}
const styles=StyleSheet.create({
  root:{flex:1},flex:{flex:1,minWidth:0},
  header:{flexDirection:'row',alignItems:'center',paddingHorizontal:20,paddingTop:9,paddingBottom:10,gap:10},
  logo:{width:48,height:48,borderRadius:13},
  brand:{width:48,height:48,borderRadius:15,alignItems:'center',justifyContent:'center'},
  brandTitle:{fontSize:28,fontWeight:'800',letterSpacing:-0.8},
  wordmarkSub:{fontSize:10,fontWeight:'700',letterSpacing:2.2,marginTop:0},
  headerButton:{width:TouchTarget,height:TouchTarget,borderRadius:Radii.control,borderWidth:1,alignItems:'center',justifyContent:'center'},
  content:{paddingHorizontal:16,paddingTop:3,gap:11,paddingBottom:12},
  artFill:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},
  hero:{borderRadius:19,padding:15,minHeight:142,overflow:'hidden',justifyContent:'center',backgroundColor:'#07372B',borderWidth:1,borderColor:EDGE},
  heroCompact:{minHeight:180,justifyContent:'flex-end'},
  heroCopy:{maxWidth:'59%',gap:8},heroCopyCompact:{maxWidth:'100%',backgroundColor:'#082B24',padding:9,borderRadius:9},
  heroHeading:{flexDirection:'row',alignItems:'stretch',gap:9},heroAccent:{width:4,borderRadius:3,backgroundColor:MINT},
  heroTitle:{flex:1,fontSize:25,lineHeight:27,fontWeight:'800',letterSpacing:-0.5,color:WHITE},
  heroDescription:{fontSize:12,lineHeight:17,color:MUTED,marginLeft:13},
  row:{flexDirection:'row',gap:10},column:{flexDirection:'column'},
  feature:{flex:1,minWidth:0,minHeight:108,borderRadius:15,borderWidth:1,borderColor:EDGE,backgroundColor:'#0B2D25',padding:11,gap:3,overflow:'hidden'},
  featureIcon:{alignSelf:'flex-start',minHeight:31,justifyContent:'center'},
  featureTitle:{fontSize:16,lineHeight:20,fontWeight:'800',color:WHITE,textShadowColor:'#021510',textShadowRadius:4,textShadowOffset:{width:0,height:1}},
  featureBottom:{flexDirection:'row',alignItems:'flex-end',gap:5},
  featureDetail:{flex:1,fontSize:12,lineHeight:15,color:MUTED,textShadowColor:'#021510',textShadowRadius:3,textShadowOffset:{width:0,height:1}},
  circleArrow:{width:25,height:25,borderWidth:1,borderColor:EDGE,borderRadius:13,justifyContent:'center',alignItems:'center',backgroundColor:'#0B3229'},
  sectionRow:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44},sectionAccent:{width:4,height:20,borderRadius:3,backgroundColor:'#43EBC0'},
  sectionHeading:{fontSize:19,fontWeight:'800',flex:1},
  link:{minHeight:TouchTarget,flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:3},
  quickRow:{gap:8,alignItems:'stretch'},quick:{minHeight:98,alignItems:'center',justifyContent:'flex-start',paddingHorizontal:4,paddingVertical:9,borderWidth:1,borderColor:EDGE,borderRadius:14,backgroundColor:'#0D2D25',gap:5,overflow:'hidden'},
  quickTitle:{fontSize:11,lineHeight:14,fontWeight:'700',color:WHITE,textAlign:'center'},quickDetail:{fontSize:10,lineHeight:13,color:MUTED,textAlign:'center'},
  toolRow:{flexDirection:'row',alignItems:'center',borderWidth:1,borderRadius:Radii.card,padding:12,gap:12,minHeight:72},
  aiIntro:{borderRadius:Radii.hero,borderWidth:1,padding:18,gap:10},
  guide:{flexDirection:'row',alignItems:'center',borderRadius:15,borderWidth:1,borderColor:EDGE,padding:11,gap:11,minHeight:64,overflow:'hidden',backgroundColor:'#0B2D25'},
  guideIcon:{width:43,height:43,borderRadius:12,backgroundColor:'#10634C',borderWidth:1,borderColor:EDGE,alignItems:'center',justifyContent:'center'},
  guideTitle:{fontSize:16,fontWeight:'800',color:WHITE},guideDetail:{fontSize:12,lineHeight:17,color:MUTED},
  dock:{flexDirection:'row',marginHorizontal:12,marginTop:4,marginBottom:5,padding:5,gap:3,borderWidth:1,borderRadius:21},
  dockItem:{flex:1,minHeight:56,minWidth:0,borderRadius:15,alignItems:'center',justifyContent:'center',paddingVertical:6,paddingHorizontal:2,gap:4,overflow:'hidden'},
  dockLabel:{fontSize:11,textAlign:'center'},dockCompact:{flexWrap:'wrap'},dockCompactItem:{flexBasis:'30%',flexGrow:1},
});
