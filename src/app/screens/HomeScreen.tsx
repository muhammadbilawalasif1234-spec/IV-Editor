import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Image,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation,usePreventRemove} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Radii,TouchTarget,Typography} from '../../app-kit/theme/visualTokens';
import {StudioIconTile} from '../../app-kit/components/StudioUI';
import {useTheme} from '../../app-kit/theme/useTheme';
import {pickMedia} from '../../features/media-picker/pickMedia';
import NativeIVVideoProcessor from '../../core/native/specs/NativeIVVideoProcessor';
import {parseArMediaResult} from '../../features/media-picker/arMediaResult';
import type {MediaKind} from '../../core/media/types';
import type {RootStackParamList} from '../navigation/types';
import {AI_SHORTCUTS,QUICK_IDS,createLaunchGate,type AiShortcut,type StudioGlyphName} from '../navigation/studioTools';
import {StudioGlyph} from './components/StudioGlyph';
import {SmallNativeAdCard} from '../../app-kit/ads/SmallNativeAdCard';
import {interstitialManager} from '../../app-kit/ads/InterstitialManager';

type Page='home'|'ai';
const ART = {
  hero: require('./assets/premium/hero.png'),
  heroArt: require('./assets/premium/hero-art.png'),
  surface: require('./assets/premium/surface.png'),
  dock: require('./assets/premium/dock.png'),
  photo: require('./assets/premium/photo.png'),
  video: require('./assets/premium/video.png'),
  camera: require('./assets/premium/camera.png'),
  ai: require('./assets/premium/ai.png'),
  guide: require('./assets/premium/guide.png'),
  quick: require('./assets/premium/quick.png'),
  selected: require('./assets/premium/selected.png'),
  brand: require('./assets/premium/brand.png'),
};
// Individual visual previews from the approved AI Tools concept. The source
// images are decorative; the existing catalogue remains the only routing source.
const AI_ART = {
  'photo-enhance':require('./assets/ai-studio/photo-enhance.png'),
  'remove-background':require('./assets/ai-studio/remove-background.png'),
  'replace-background':require('./assets/ai-studio/replace-background.png'),
  'magic-eraser':require('./assets/ai-studio/magic-eraser.png'),
  'video-enhance':require('./assets/ai-studio/video-enhance.png'),
  'face-blur':require('./assets/ai-studio/face-blur.png'),
  'object-blur':require('./assets/ai-studio/object-blur.png'),
} as const;
const AI_LIGHT = {
  hero:require('./assets/ai-studio/hero.png'),
  chip:require('./assets/ai-studio/chip.png'),
  card:require('./assets/ai-studio/card.png'),
  intro:require('./assets/ai-studio/intro.png'),
  camera:require('./assets/ai-studio/camera-orb.png'),
};
const MINT='#8EF8D6', WHITE='#F5FAF8', MUTED='#D0E7DF', EDGE='#4B9D84';
const QUICK_COPY: Record<string,{title:string;detail:string}> = {
  'photo-enhance':{title:'AI enhance',detail:'Upscale quality'},
  'remove-background':{title:'Remove background',detail:'Auto cutout'},
  'magic-eraser':{title:'Magic Eraser',detail:'Remove objects'},
  'face-blur':{title:'Face blur',detail:'Blur faces (AI)'},
  'object-blur':{title:'Object blur',detail:'Blur objects (AI)'},
};
type ArtName=Exclude<keyof typeof ART,'brand'>;
// Stretch only the light/gradient surfaces. Keep illustrations undistorted
// and independently positioned, even when a card grows for larger text.
function Art({name,placement='fill'}:{name:ArtName;placement?:'fill'|'feature'|'hero'|'heroCompact'}) {
  const surface=placement==='fill';
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={surface?styles.artLayer:placement==='feature'?styles.featureArtLayer:placement==='heroCompact'?styles.heroArtCompact:styles.heroArtLayer}>
    <Image accessible={false} source={ART[name]} resizeMode={surface?'stretch':'contain'} fadeDuration={0} style={styles.artFill}/>
  </View>;
}
// Keep decoration independent from content padding and outside accessibility.
function AiLighting({name}:{name:'hero'|'card'|'intro'}) {
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.artLayer}>
    <Image accessible={false} source={AI_LIGHT[name]} resizeMode="stretch" fadeDuration={0} style={styles.artFill}/>
  </View>;
}
function Sheen(){return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.sheen}/>;}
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
  const darkWorkspace=isDark;
  const [busy,setBusy]=useState<string|null>(null);
  const gate=useRef(createLaunchGate());
  const locked=busy!==null;
  useEffect(()=>{
    if(page==='home')interstitialManager.loadAd();
  },[page]);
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
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={detail} accessibilityState={{disabled:locked,busy:busy===key}} disabled={locked} onPress={()=>interstitialManager.showAd(action)}
      style={({pressed})=>[styles.feature,{opacity:pressed||(locked&&busy!==key)?0.68:1}]}>
      <Art name="surface"/><Art name={key} placement="feature"/><Sheen/>
      <View style={styles.featureIcon}>{busy===key?<ActivityIndicator color={MINT}/>:icon(name,MINT,30)}</View>
      <Text style={styles.featureTitle}>{title}</Text>
      <View style={styles.featureBottom}><Text style={styles.featureDetail}>{detail}</Text><View style={styles.circleArrow}>{icon('chevron',WHITE,17)}</View></View>
    </Pressable>);
  const toolRow=(item:AiShortcut)=>(<Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title} accessibilityHint={`${item.kind==='photo'?'Choose a photo':'Choose a video'}. ${item.detail}`} accessibilityState={{disabled:locked,busy:busy===item.id}} disabled={locked} onPress={()=>{void open(item.kind,item);}}
    style={({pressed})=>[styles.aiCard,{backgroundColor:isDark?'#0B2D25':colors.card,borderColor:isDark?'#367C66':colors.border,opacity:pressed||(locked&&busy!==item.id) ? 0.65 : 1}]}>
    {isDark&&<AiLighting name="card"/>}
    <View style={[styles.aiCardContent,compact&&styles.aiCardCompact]}>
      <View style={[styles.aiPreview,{width:compact?76:106,height:(compact?76:106)*9/16,borderColor:isDark?'#4B9D84':colors.border}]}>
        <Image accessible={false} source={AI_ART[item.id as keyof typeof AI_ART]} resizeMode="cover" fadeDuration={0} style={styles.artFill}/>
        {busy===item.id&&<View pointerEvents="none" style={styles.aiPreviewBusy}><ActivityIndicator color={MINT}/></View>}
      </View>
      <View style={styles.flex}><Text style={[styles.aiCardTitle,{color:isDark?WHITE:colors.textPrimary}]}>{item.title}</Text><Text style={[styles.aiCardDetail,{color:isDark?MUTED:colors.textSecondary}]}>{item.detail}</Text></View>
      <View style={[styles.aiArrow,{borderColor:isDark?'#367C66':colors.border}]}>{icon('chevron',isDark?MINT:colors.primary,17)}</View>
    </View>
    <View pointerEvents="none" style={[styles.surfaceBorder,{borderColor:isDark?'#4B9D84':colors.border,borderRadius:15}]}/>
  </Pressable>);
  const aiSection=(kind:MediaKind,title:string)=><View style={styles.aiSection}>
    {icon(kind==='photo'?'photo':'video',isDark?MINT:colors.primary,23)}<Text accessibilityRole="header" style={[styles.aiSectionTitle,{color:colors.textPrimary}]}>{title}</Text><View style={[styles.aiSectionLine,{backgroundColor:isDark?'#367C66':colors.border}]}/>
  </View>;
  const dock=[{id:'home',title:'Home',name:'home',action:goHome,selected:page==='home'},{id:'photo',title:'Photo',name:'photo',action:()=>{void open('photo');}},{id:'camera',title:'AR',name:'camera',action:()=>{void openCamera();}},{id:'video',title:'Video',name:'video',action:()=>{void open('video');}},{id:'ai',title:'AI tools',name:'sparkles',action:goAi,selected:page==='ai'}] as const;
  return <SafeAreaView edges={['top','bottom','left','right']} style={[styles.root,{backgroundColor:darkWorkspace?'#041411':colors.background}]}>
    <View style={styles.header}>
      <Image source={ART.brand} accessible={false} resizeMode="contain" style={styles.logo}/>
      <View style={styles.flex}>
        {page==='home'?<><Text accessibilityRole="header" style={[styles.brandTitle,{color:colors.textPrimary}]}>IV<Text style={{color:darkHome?MINT:colors.primary}}>Editor</Text></Text><Text style={[styles.wordmarkSub,{color:darkHome?MINT:colors.primary}]}>CREATIVE STUDIO</Text></>:<><Text style={[Typography.eyebrow,{color:colors.primary}]}>CREATIVE STUDIO</Text><Text accessibilityRole="header" style={[styles.brandTitle,{color:colors.textPrimary}]}>AI Tools</Text></>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Settings" disabled={locked} accessibilityState={{disabled:locked}} onPress={()=>navigation.navigate('Settings')} style={({pressed})=>[styles.headerButton,{backgroundColor:darkWorkspace?'#10372F':colors.card,borderColor:darkWorkspace?EDGE:colors.border,opacity:pressed||locked?0.55:1}]}>{icon('settings',darkWorkspace?WHITE:colors.textPrimary,27)}</Pressable>
    </View>
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {page==='home'?<>
        <View style={[styles.hero,compact&&styles.heroCompact]}>
          <Art name="hero"/><Art name="heroArt" placement={compact?'heroCompact':'hero'}/><Sheen/>
          <View style={[styles.heroCopy,compact&&styles.heroCopyCompact]}><View style={styles.heroHeading}><View style={styles.heroAccent}/><Text style={styles.heroTitle}>Create, edit &amp; enhance.</Text></View><Text style={styles.heroDescription}>A complete creative studio for photos, videos and AI.</Text></View>
        </View>
        <View style={[styles.row,compact&&styles.column]}>{feature('photo','Photo editor','Edit, crop and enhance photos','photo',()=>{void open('photo');})}{feature('video','Video editor','Trim, mix and compose videos','video',()=>{void open('video');})}</View>
        <View style={[styles.row,compact&&styles.column]}>{feature('camera','Live AR camera','Filters, makeup and capture','camera',()=>{void openCamera();})}{feature('ai','AI tools','Intelligent editing with AI','sparkles',goAi)}</View>
        <View style={styles.sectionRow}><View style={styles.sectionAccent}/><Text accessibilityRole="header" style={[styles.sectionHeading,{color:colors.textPrimary}]}>Quick AI tools</Text><Pressable accessibilityRole="button" accessibilityLabel="See all AI tools" disabled={locked} onPress={goAi} style={styles.link}><Text style={[Typography.label,{color:darkHome?MINT:colors.primary}]}>See all</Text>{icon('chevron',darkHome?MINT:colors.primary,16)}</Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
          {QUICK_IDS.map(id=>{const item=AI_SHORTCUTS.find(x=>x.id===id)!;const copy=QUICK_COPY[id];return <Pressable key={id} accessibilityRole="button" accessibilityLabel={item.title} accessibilityHint={item.detail} accessibilityState={{disabled:locked,busy:busy===id}} disabled={locked} onPress={()=>{void open(item.kind,item);}} style={({pressed})=>[styles.quick,{width:quickWidth,opacity:pressed||(locked&&busy!==id)?0.65:1}]}><Art name="quick"/><Sheen/>{busy===id?<ActivityIndicator color={MINT}/>:icon(item.icon,MINT,27)}<Text style={styles.quickTitle}>{copy.title}</Text><Text style={styles.quickDetail}>{copy.detail}</Text></Pressable>;})}
        </ScrollView>
      </>:<>
        <View style={styles.aiHero}>
          <AiLighting name="hero"/>
          <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.aiChip,compact&&styles.aiChipCompact]}><Image accessible={false} source={AI_LIGHT.chip} resizeMode="contain" fadeDuration={0} style={styles.artFill}/></View>
          <View style={[styles.aiHeroCopy,compact&&styles.aiHeroCopyCompact]}>
            <View style={styles.aiHeroTag}>{icon('sparkles','#D9BDFF',19)}<Text style={styles.aiHeroEyebrow}>AI CREATIVE STUDIO</Text></View>
            <Text style={styles.aiHeroTitle}>Intelligent editing.<Text style={{color:'#C4B5FD'}}> Powered by AI.</Text></Text>
            <Text style={styles.aiHeroDetail}>Powerful tools for your photos and videos.</Text>
          </View>
          <View pointerEvents="none" style={[styles.surfaceBorder,{borderColor:'#4B9D84',borderRadius:19}]}/>
        </View>
        <View style={[styles.aiIntro,{backgroundColor:isDark?'#231A3D':colors.aiSurface,borderColor:isDark?'#9276B9':colors.border}]}>
          {isDark&&<AiLighting name="intro"/>}
          <View style={styles.aiIntroContent}>{icon('sparkles',isDark?'#D9BDFF':colors.ai,26)}<View style={styles.flex}><Text style={[styles.aiCardTitle,{color:isDark?WHITE:colors.textPrimary}]}>Intelligent editing, simplified.</Text><Text style={[styles.aiCardDetail,{color:isDark?'#E0D4F1':colors.textSecondary}]}>Choose media. AI models prepare automatically, then work offline where supported.</Text></View></View>
          <View pointerEvents="none" style={[styles.surfaceBorder,{borderColor:isDark?'#9276B9':colors.border,borderRadius:15}]}/>
        </View>
        {aiSection('photo','AI photo tools')}{AI_SHORTCUTS.filter(x=>x.kind==='photo').map(toolRow)}
        {aiSection('video','AI video tools')}{AI_SHORTCUTS.filter(x=>x.kind==='video').map(toolRow)}
      </>}
      {__DEV__&&page==='ai'&&<Pressable accessibilityRole="button" disabled={locked} onPress={()=>navigation.navigate('AiVideoGeneration')} style={[styles.toolRow,{backgroundColor:colors.card,borderColor:colors.border}]}><StudioIconTile tone="ai">{icon('sparkles',colors.ai)}</StudioIconTile><View style={styles.flex}><Text style={[Typography.title,{color:colors.textPrimary}]}>AI video generator</Text><Text style={[Typography.caption,{color:colors.textSecondary}]}>Development preview · Local server required</Text></View>{icon('chevron',colors.textSecondary,20)}</Pressable>}
      {page==='ai'&&<Text style={[Typography.caption,{color:colors.textSecondary,textAlign:'center'}]}>Your original photos and videos stay unchanged.</Text>}
    </ScrollView>
    <View style={[styles.dock,compact&&styles.dockCompact]}>
      {/* The background begins below the raised camera. All interactive controls
          stay inside the parent hit-test bounds; clipping is decoration-only. */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.dockSurface,{backgroundColor:darkWorkspace?'#0B2621':colors.surface,borderColor:darkWorkspace?EDGE:colors.border}]}>
        {darkWorkspace&&<Art name="dock"/>}
        <View style={[styles.surfaceBorder,{borderColor:darkWorkspace?EDGE:colors.border,borderRadius:21}]}/>
      </View>
      {dock.map(tab=>{const selected='selected' in tab&&tab.selected;const ink=selected?'#03251C':darkWorkspace?WHITE:colors.textSecondary;
        const camera=tab.id==='camera';
        return <Pressable key={tab.id} accessibilityRole="button" accessibilityLabel={tab.title} accessibilityHint={camera?'Open live AR camera':undefined} accessibilityState={{selected:!!selected,disabled:locked,busy:busy===tab.id}} disabled={locked} onPress={tab.action}
          style={({pressed})=>[styles.dockItem,compact&&styles.dockCompactItem,camera?styles.dockCamera:styles.dockRegular,{opacity:pressed||(locked&&busy!==tab.id)?0.6:1}]}>
          {camera?<><View style={[styles.cameraHalo,width<340&&styles.cameraHaloSmall]}><View style={[styles.cameraOrb,width<340&&styles.cameraOrbSmall]}>
            <Image accessible={false} source={AI_LIGHT.camera} resizeMode="stretch" fadeDuration={0} style={styles.artLayerWithSize}/>
            {busy===tab.id?<ActivityIndicator color={WHITE}/>:icon('camera',WHITE,27)}
            <View pointerEvents="none" style={[styles.cameraRim,width<340&&styles.cameraRimSmall]}/>
          </View></View><Text style={[styles.dockLabel,{color:darkWorkspace?MINT:colors.primary,fontWeight:'700'}]}>AR</Text></>:<View style={[styles.dockInner,{backgroundColor:selected?'#6DEBC2':'transparent'}]}>
            {selected&&<Art name="selected"/>}{busy===tab.id?<ActivityIndicator color={ink}/>:icon(tab.name,ink,23)}<Text style={[styles.dockLabel,{color:ink,fontWeight:selected?'700':'500'}]}>{tab.title}</Text>
          </View>}
        </Pressable>;})}
    </View>
    {page==='home'&&<SmallNativeAdCard isLight={!darkWorkspace}/>}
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
  artLayer:{position:'absolute',top:0,right:0,bottom:0,left:0},
  artFill:{width:'100%',height:'100%'},
  featureArtLayer:{position:'absolute',top:0,right:0,width:'67%',height:'90%'},
  heroArtLayer:{position:'absolute',top:0,bottom:0,right:0,width:'48%'},
  heroArtCompact:{position:'absolute',top:0,right:0,width:'65%',height:120},
  sheen:{position:'absolute',top:0,left:15,right:15,height:1,backgroundColor:'#8EF8D6',opacity:0.55},
  hero:{borderRadius:19,padding:15,minHeight:146,overflow:'hidden',justifyContent:'center',backgroundColor:'#07372B',borderWidth:1,borderColor:EDGE},
  heroCompact:{minHeight:230,paddingTop:112,justifyContent:'flex-end'},
  heroCopy:{maxWidth:'59%',gap:8},heroCopyCompact:{maxWidth:'100%',backgroundColor:'#092D25',padding:9,borderRadius:9},
  heroHeading:{flexDirection:'row',alignItems:'stretch',gap:9},heroAccent:{width:4,borderRadius:3,backgroundColor:MINT},
  heroTitle:{flex:1,fontSize:25,lineHeight:27,fontWeight:'800',letterSpacing:-0.5,color:WHITE},
  heroDescription:{fontSize:12,lineHeight:17,color:MUTED,marginLeft:13},
  row:{flexDirection:'row',gap:10},column:{flexDirection:'column'},
  feature:{flex:1,minWidth:0,minHeight:116,borderRadius:16,borderWidth:1,borderColor:EDGE,backgroundColor:'#0B2D25',padding:11,gap:3,overflow:'hidden',justifyContent:'space-between'},
  featureIcon:{alignSelf:'flex-start',minHeight:31,justifyContent:'center'},
  featureTitle:{fontSize:16,lineHeight:20,fontWeight:'800',color:WHITE,textShadowColor:'#021510',textShadowRadius:5,textShadowOffset:{width:0,height:1}},
  featureBottom:{flexDirection:'row',alignItems:'flex-end',gap:5},
  featureDetail:{flex:1,fontSize:12,lineHeight:15,color:MUTED,textShadowColor:'#021510',textShadowRadius:4,textShadowOffset:{width:0,height:1}},
  circleArrow:{width:25,height:25,borderWidth:1,borderColor:EDGE,borderRadius:13,justifyContent:'center',alignItems:'center',backgroundColor:'#0B3229'},
  sectionRow:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44},sectionAccent:{width:4,height:20,borderRadius:3,backgroundColor:'#43EBC0'},
  sectionHeading:{fontSize:19,fontWeight:'800',flex:1},
  link:{minHeight:TouchTarget,flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:3},
  quickRow:{gap:8,alignItems:'stretch'},quick:{minHeight:98,alignItems:'center',justifyContent:'flex-start',paddingHorizontal:4,paddingVertical:9,borderWidth:1,borderColor:EDGE,borderRadius:14,backgroundColor:'#0D2D25',gap:5,overflow:'hidden'},
  quickTitle:{fontSize:11,lineHeight:14,fontWeight:'700',color:WHITE,textAlign:'center'},quickDetail:{fontSize:10,lineHeight:13,color:MUTED,textAlign:'center'},
  toolRow:{flexDirection:'row',alignItems:'center',borderWidth:1,borderRadius:Radii.card,padding:12,gap:12,minHeight:72},
  // No padding/border on the outer artwork surfaces; content is inset independently.
  surfaceBorder:{position:'absolute',top:0,right:0,bottom:0,left:0,borderWidth:1},
  aiHero:{minHeight:158,borderRadius:19,overflow:'hidden',backgroundColor:'#082820',justifyContent:'center'},
  aiChip:{position:'absolute',right:5,top:0,bottom:0,width:'40%'},
  aiChipCompact:{width:'36%',height:108,top:4,bottom:undefined},
  aiHeroCopy:{padding:14,width:'65%',gap:6},
  aiHeroCopyCompact:{width:'100%',paddingTop:104},
  aiHeroTag:{flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'},
  aiHeroEyebrow:{fontSize:10,fontWeight:'700',letterSpacing:1,color:'#D9BDFF'},
  aiHeroTitle:{fontSize:23,lineHeight:29,fontWeight:'800',letterSpacing:-0.5,color:WHITE},
  aiHeroDetail:{fontSize:12,lineHeight:18,color:MUTED},
  aiIntro:{borderRadius:15,overflow:'hidden'},
  aiIntroContent:{flexDirection:'row',alignItems:'center',gap:10,padding:12},
  aiSection:{flexDirection:'row',alignItems:'center',gap:8,minHeight:30,marginTop:3},
  aiSectionTitle:{fontSize:18,fontWeight:'800'},aiSectionLine:{flex:1,height:1,minWidth:0},
  aiCard:{minHeight:80,borderRadius:15,overflow:'hidden'},
  aiCardContent:{flexDirection:'row',alignItems:'center',gap:11,padding:9,minHeight:80},
  aiCardCompact:{gap:7,padding:8},
  aiPreview:{height:62,borderRadius:10,borderWidth:1,overflow:'hidden',backgroundColor:'#0B2D25'},
  aiPreviewBusy:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#041411BB',alignItems:'center',justifyContent:'center'},
  aiCardTitle:{fontSize:15,fontWeight:'700',lineHeight:20},aiCardDetail:{fontSize:12,lineHeight:17,marginTop:2},
  aiArrow:{width:25,height:25,borderRadius:13,borderWidth:1,alignItems:'center',justifyContent:'center'},
  guide:{flexDirection:'row',alignItems:'center',borderRadius:15,borderWidth:1,borderColor:EDGE,padding:11,gap:11,minHeight:64,overflow:'hidden',backgroundColor:'#0B2D25'},
  guideIcon:{width:43,height:43,borderRadius:12,backgroundColor:'#10634C',borderWidth:1,borderColor:EDGE,alignItems:'center',justifyContent:'center'},
  guideTitle:{fontSize:16,fontWeight:'800',color:WHITE},guideDetail:{fontSize:12,lineHeight:17,color:MUTED},
  dock:{flexDirection:'row',alignItems:'stretch',marginHorizontal:12,marginTop:3,marginBottom:5,paddingHorizontal:5,paddingBottom:5,gap:3},
  dockSurface:{position:'absolute',top:15,bottom:0,right:0,left:0,borderRadius:21,overflow:'hidden'},
  dockItem:{flex:1,minWidth:0,minHeight:TouchTarget,alignItems:'stretch',justifyContent:'flex-end'},
  dockRegular:{paddingTop:20},
  dockInner:{minHeight:54,flex:1,borderRadius:15,alignItems:'center',justifyContent:'center',paddingVertical:5,paddingHorizontal:1,gap:3,overflow:'hidden'},
  dockCamera:{alignItems:'center',justifyContent:'flex-start',gap:2,paddingBottom:2},
  cameraHalo:{width:60,height:60,borderRadius:30,alignItems:'center',justifyContent:'center',backgroundColor:'#124D3C',borderWidth:1,borderColor:'#369F7D'},
  cameraOrb:{width:54,height:54,borderRadius:27,overflow:'hidden',backgroundColor:'#19664F',justifyContent:'center',alignItems:'center'},
  artLayerWithSize:{position:'absolute',top:0,right:0,bottom:0,left:0,width:'100%',height:'100%'},
  cameraHaloSmall:{width:52,height:52,borderRadius:26},cameraOrbSmall:{width:48,height:48,borderRadius:24},cameraRimSmall:{borderRadius:24},
  cameraRim:{position:'absolute',top:0,right:0,bottom:0,left:0,borderRadius:27,borderWidth:1.5,borderColor:'#B0FFE6'},
  dockLabel:{fontSize:11,textAlign:'center'},dockCompact:{marginHorizontal:7,paddingHorizontal:3,gap:1},dockCompactItem:{flex:1,minWidth:0},
});
