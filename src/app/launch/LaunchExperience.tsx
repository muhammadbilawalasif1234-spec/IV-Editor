import React,{useEffect,useRef,useState} from 'react';
import {Animated,BackHandler,Image,Pressable,ScrollView,StatusBar,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import NativeIVLaunchPreferences from '../../core/native/specs/NativeIVLaunchPreferences';
import {StudioGlyph} from '../screens/components/StudioGlyph';
import type {StudioGlyphName} from '../navigation/studioTools';
import {OnboardingNativeAd} from '../../app-kit/ads/OnboardingNativeAd';
import {startLaunch,nextPage,saveCompletion,LAST_PAGE,revealPremiumClose,type LaunchStage} from './launchFlow';
import {launchLayout} from './launchLayout';

const MARK=require('../screens/assets/launch/mark.png');
const SPLASH_TOP=require('../screens/assets/launch/splash_top.jpg');
const SPLASH_BOTTOM=require('../screens/assets/launch/splash_bottom.jpg');
const BACKDROP=require('../screens/assets/launch/launch_backdrop.jpg');
const CTA=require('../screens/assets/launch/action_glass.jpg');
const CROWN=require('../screens/assets/launch/crown.jpg');
const PAGES=[
  {title:'Edit Like a',accent:'Pro',detail:'Powerful photo tools to crop, adjust and create stunning images.',art:require('../screens/assets/launch/photo.jpg')},
  {title:'Create Amazing',accent:'Videos',detail:'Edit, trim, add music and more with professional tools.',art:require('../screens/assets/launch/video.jpg')},
  {title:'Explore',accent:'AI & AR',detail:'Try smart AI tools, fun AR filters and virtual makeup.',art:require('../screens/assets/launch/ai_ar.jpg')},
] as const;
const FEATURES: {name:string;detail:string;icon:StudioGlyphName;art:number;tint:string;border:string}[]=[
  {name:'Photo Editor',detail:'Edit & enhance',icon:'photo',art:require('../screens/assets/launch/photo_card.jpg'),tint:'#8EF8D6',border:'#429B8C'},
  {name:'Video Editor',detail:'Create & edit',icon:'video',art:require('../screens/assets/launch/video_card.jpg'),tint:'#E2C3FF',border:'#9772B5'},
  {name:'AI Studio',detail:'Smart tools',icon:'sparkles',art:require('../screens/assets/launch/ai_card.jpg'),tint:'#B4D7FF',border:'#588BD2'},
  {name:'AR Camera',detail:'Filters & makeup',icon:'camera',art:require('../screens/assets/launch/ar_card.jpg'),tint:'#9DF9D6',border:'#459D76'},
];
const MINT='#8EF8D6',BG='#041411',WHITE='#F5FAF8',MUTED='#D0E7DF';
function Wordmark(){return <View style={styles.wordmark}><Text style={styles.brand}>IV<Text style={{color:MINT}}>Editor</Text></Text><Text style={styles.eyebrow}>C R E A T I V E   S T U D I O</Text></View>;}
function Backdrop({stage}:{stage:LaunchStage}){return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" testID="launch-backdrop" style={styles.backdropLayer}>
  {stage==='loading'?<><Image accessible={false} source={SPLASH_TOP} resizeMode="stretch" style={styles.splashTop}/><Image accessible={false} source={SPLASH_BOTTOM} resizeMode="stretch" style={styles.splashBottom}/></>:<Image accessible={false} source={BACKDROP} resizeMode="stretch" style={styles.decorativeImage}/>}
</View>;}
function SplashProgress({width}:{width:number}){
  const position=useRef(new Animated.Value(0)).current;
  useEffect(()=>{const animation=Animated.loop(Animated.timing(position,{toValue:1,duration:1000,useNativeDriver:true,isInteraction:false}));animation.start();return()=>animation.stop();},[position]);
  const barWidth=Math.round(width*.60);
  const translateX=position.interpolate({inputRange:[0,1],outputRange:[-barWidth,width]});
  return <View testID="launch-splash-progress" accessible accessibilityRole="progressbar" accessibilityLabel="Preparing IVEditor" style={[styles.progressTrack,{width}]}><Animated.View style={[styles.progressFill,{width:barWidth,transform:[{translateX}]}]}/></View>;
}
// The art layer has no padding or border. All four edges are anchored to the
// outer surface, and an independent border is painted above the art.
function SurfaceArt({source,border,highlight,radius}:{source:number;border:string;highlight:string;radius:number}){
  return <>
    <View testID="launch-surface-art" pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.surfaceFill}>
      <Image accessible={false} source={source} resizeMode="stretch" style={styles.surfaceImage}/>
    </View>
    <View testID="launch-surface-outline" pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.surfaceOutline,{borderRadius:radius,borderColor:border,borderTopColor:highlight,borderBottomColor:highlight}]}/>
  </>;
}
function Action({label,onPress,height,width,disabled=false}:{label:string;onPress:()=>void;height:number;width:number;disabled?:boolean}){
  return <Pressable testID="launch-primary-action" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.actionHit,{width,opacity:disabled?0.65:pressed?0.82:1}]}>
    <View testID="launch-visual-pill" style={[styles.primary,{minHeight:height}]}><SurfaceArt source={CTA} border="#79EEC8" highlight="#B0FFE6" radius={24}/><View style={styles.actionContent}><Text style={styles.primaryText}>{label}</Text><StudioGlyph name="arrow" color={MINT} size={17}/></View></View>
  </Pressable>;
}
function TextAction({label,onPress,disabled=false}:{label:string;onPress:()=>void;disabled?:boolean}){return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={styles.textAction}><Text style={[styles.link,{opacity:disabled ? 0.5 : 1}]}>{label}</Text></Pressable>;}
export function LaunchExperience({children}:{children:React.ReactNode}) {
  const [stage,setStage]=useState<LaunchStage>('loading');
  const [page,setPage]=useState(0);
  const [saving,setSaving]=useState(false);
  const [saveFailed,setSaveFailed]=useState(false);
  const [safeHeight,setSafeHeight]=useState(0);
  const [onboardingBodyHeight,setOnboardingBodyHeight]=useState(0);
  const [closeVisible,setCloseVisible]=useState(false);
  const live=useRef(true),finishLock=useRef(false);
  const {width,height,fontScale}=useWindowDimensions();
  const laidOut=safeHeight>0;
  const layout=launchLayout(width,safeHeight||height,fontScale);
  useEffect(()=>{
    live.current=true;
    // The preference check and minimum display interval run together after the first real layout.
    const cancel=laidOut?startLaunch(NativeIVLaunchPreferences,value=>{if(live.current)setStage(value);}):undefined;
    return()=>{live.current=false;cancel?.();};
  },[laidOut]);
  useEffect(()=>{
    if(stage==='home'||stage==='loading')return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(finishLock.current)return true;
      if(stage==='premium'){setCloseVisible(false);setSaveFailed(false);setStage('onboarding');setPage(LAST_PAGE);return true;}
      if(page>0){setPage(v=>Math.max(0,v-1));return true;}
      return false;
    });return()=>subscription.remove();
  },[stage,page]);
  useEffect(()=>{
    if(stage!=='premium')return;
    return revealPremiumClose(()=>setCloseVisible(true));
  },[stage]);
  async function finish(){
    if(finishLock.current)return;
    finishLock.current=true;setSaving(true);setSaveFailed(false);
    const saved=await saveCompletion(NativeIVLaunchPreferences);
    finishLock.current=false;
    if(!live.current)return;
    setSaving(false);
    if(saved)setStage('home');else setSaveFailed(true);
  }
  function enterPremium(){setCloseVisible(false);setStage('premium');}
  function advance(){const next=nextPage(page);setPage(next.page);if(next.stage==='premium')enterPremium();else setStage(next.stage);}
  if(stage==='home')return <>{children}</>;
  const item=PAGES[page];
  const wideFeatures=fontScale>=1.6;
  const contentInset={paddingHorizontal:layout.inset};
  const footerSpacing={paddingBottom:layout.footerBottom,gap:layout.footerGap};
  const onboardingCopyReserve=Math.round(102*Math.max(1,fontScale));
  const onboardingArtHeight=onboardingBodyHeight>0
    ?Math.max(48,Math.min(layout.artworkHeight,onboardingBodyHeight-onboardingCopyReserve))
    :layout.artworkHeight;
  const onboardingTitleSize=onboardingBodyHeight>0
    ?Math.max(17,Math.round(layout.titleSize*Math.min(1,Math.max(.74,(onboardingBodyHeight-80)/260))))
    :layout.titleSize;
  const onboardingDescriptionSize=onboardingBodyHeight>0&&onboardingBodyHeight<235?12:14;
  return <SafeAreaView style={[styles.root,stage!=='loading'&&styles.luminousRoot]} edges={['top','bottom','left','right']}>
    <StatusBar barStyle="light-content"/>
    <View testID="launch-frame" style={styles.flex} onLayout={e=>{const h=e.nativeEvent.layout.height;if(h>0)setSafeHeight(h);}}>
      <Backdrop stage={stage}/>
      {stage==='loading'?<ScrollView style={styles.flex} contentContainerStyle={styles.splash} showsVerticalScrollIndicator={false}>
        <Image source={MARK} accessible={false} resizeMode="contain" style={{width:layout.splashMark,height:layout.splashMark}}/>
        <Wordmark/><Text style={styles.tagline}>Photo · Video · AI · AR</Text>
        <SplashProgress width={layout.progressWidth}/>
      </ScrollView>:stage==='onboarding'?<View style={styles.launchColumn}><View style={[styles.content,contentInset]}>
        <View style={styles.topRow}>
          {page>0?<TextAction label="Back" onPress={()=>setPage(v=>Math.max(0,v-1))}/>:<View/>}
          {page===0?<TextAction label="Skip" onPress={enterPremium}/>:<View/>}
        </View>
        <View testID="onboarding-content" key={page} onLayout={e=>setOnboardingBodyHeight(e.nativeEvent.layout.height)} style={[styles.flex,styles.onboardingBody,layout.compact&&styles.compactBody]}>
          <Image testID="onboarding-art" accessible={false} source={item.art} resizeMode="contain" style={{width:'100%',height:onboardingArtHeight}}/>
          <View style={styles.copy}>
            <Text accessibilityRole="header" style={[styles.title,{fontSize:onboardingTitleSize,lineHeight:Math.ceil(onboardingTitleSize*1.2)}]}>{item.title} <Text style={{color:MINT}}>{item.accent}</Text></Text>
            <Text style={[styles.description,{fontSize:onboardingDescriptionSize,lineHeight:onboardingDescriptionSize+5}]}>{item.detail}</Text>
          </View>
        </View>
        <View testID="onboarding-footer" style={[styles.onboardingFooter,footerSpacing]}>
          <View accessible accessibilityLabel={`Page ${page+1} of ${PAGES.length}`} style={styles.dots}>{PAGES.map((_,i)=><View key={i} style={[styles.dot,i===page&&styles.activeDot]}/>)}</View>
          <Action height={layout.actionHeight} width={layout.actionWidth} label={page===LAST_PAGE?'Get started':'Next'} onPress={advance}/>
        </View>
      </View><OnboardingNativeAd/></View>:<View key="premium" style={[styles.content,contentInset]}>
        <View style={styles.topRow}><View/>{closeVisible?<Pressable testID="premium-close" accessibilityRole="button" accessibilityLabel="Close" accessibilityState={{disabled:saving}} disabled={saving} onPress={()=>{void finish();}} style={({pressed})=>[styles.closeHit,{opacity:saving ? 0.5 : pressed ? 0.75 : 1}]}><View style={styles.closeCircle}><View style={[styles.crossStroke,{transform:[{rotate:'45deg'}]}]}/><View style={[styles.crossStroke,{transform:[{rotate:'-45deg'}]}]}/></View></Pressable>:<View style={styles.closePlaceholder}/>}</View>
        <ScrollView testID="premium-content" style={styles.flex} contentContainerStyle={[styles.premiumContent,layout.compact&&styles.compactContent]} showsVerticalScrollIndicator={false}>
          <View style={styles.premiumHeader}><Image testID="premium-crown" accessible={false} source={CROWN} resizeMode="contain" style={{width:'100%',height:layout.crownHeight}}/><Text style={styles.eyebrow}>WELCOME TO</Text><Wordmark/></View>
          <View testID="premium-feature-grid" style={[styles.features,wideFeatures?styles.featuresColumn:null]}>{FEATURES.map(f=><View key={f.name} testID="premium-feature-card" style={[styles.feature,{minHeight:layout.featureHeight},wideFeatures?styles.featureWide:null]}><SurfaceArt source={f.art} border={f.border} highlight={f.tint} radius={16}/><View style={styles.featureContent}><StudioGlyph name={f.icon} color={f.tint} size={28}/><Text style={styles.featureTitle}>{f.name}</Text><Text style={styles.featureDetail}>{f.detail}</Text></View></View>)}</View>
          <Text style={styles.note}>All tools are available without a subscription in this build.</Text>
          {saveFailed&&<Text accessibilityRole="alert" style={styles.error}>Couldn't save your setup preference. You can retry or continue for this session.</Text>}
        </ScrollView>
        <View testID="premium-footer" style={[styles.onboardingFooter,footerSpacing]}><Action height={layout.actionHeight} width={layout.actionWidth} label={saving?'Saving…':saveFailed?'Retry saving':'Start creating'} disabled={saving} onPress={()=>{void finish();}}/>{saveFailed&&<TextAction label="Continue for now" onPress={()=>setStage('home')}/>}</View>
      </View>}
    </View>
  </SafeAreaView>;
}
const styles=StyleSheet.create({
 root:{flex:1,backgroundColor:BG},luminousRoot:{backgroundColor:'#031814'},flex:{flex:1},
 // Backgrounds must never take part in Yoga's normal flex layout. RN 0.85 removed absoluteFillObject.
 backdropLayer:{position:'absolute',top:0,right:0,bottom:0,left:0},
 decorativeImage:{position:'absolute',top:0,left:0,width:'100%',height:'100%'},
 surfaceFill:{position:'absolute',top:0,right:0,bottom:0,left:0},
 surfaceImage:{width:'100%',height:'100%'},
 surfaceOutline:{position:'absolute',top:0,right:0,bottom:0,left:0,borderRadius:16,borderWidth:1},
 splashTop:{position:'absolute',top:0,left:0,width:'100%',height:'32%'},splashBottom:{position:'absolute',bottom:0,left:0,width:'100%',height:'28%'},
 splash:{flexGrow:1,alignItems:'center',justifyContent:'center',padding:24,gap:12},wordmark:{alignItems:'center',gap:4},brand:{fontSize:42,fontWeight:'800',letterSpacing:-1.4,color:WHITE,textAlign:'center'},eyebrow:{fontSize:10,fontWeight:'700',letterSpacing:1.6,color:WHITE,textAlign:'center'},tagline:{fontSize:15,color:MUTED,textAlign:'center',marginTop:10},progressTrack:{height:8,borderRadius:4,backgroundColor:'#164B3E',overflow:'hidden',marginTop:34},progressFill:{height:8,borderRadius:4,backgroundColor:MINT},
 content:{flex:1,width:'100%',maxWidth:540,alignSelf:'center'},launchColumn:{flex:1},premiumContent:{flexGrow:1,justifyContent:'center',gap:18,paddingVertical:8},compactContent:{gap:10,paddingVertical:4},
 closePlaceholder:{width:48,height:48},closeHit:{width:48,height:48,alignItems:'center',justifyContent:'center'},closeCircle:{width:34,height:34,borderRadius:17,borderWidth:1,borderColor:'#367C66',backgroundColor:'#0B2D25',alignItems:'center',justifyContent:'center'},crossStroke:{position:'absolute',width:15,height:2,borderRadius:1,backgroundColor:WHITE},
 topRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:48},textAction:{minHeight:48,minWidth:48,justifyContent:'center',alignItems:'center',paddingHorizontal:8},link:{color:WHITE,fontSize:14,fontWeight:'600'},
 onboardingBody:{flex:1,justifyContent:'center',gap:10,paddingVertical:2},compactBody:{gap:8,paddingVertical:2},copy:{alignItems:'center',gap:8,paddingHorizontal:2},title:{color:WHITE,fontWeight:'800',textAlign:'center',letterSpacing:-.65},description:{color:MUTED,textAlign:'center',maxWidth:350},
 onboardingFooter:{paddingTop:4},dots:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12,minHeight:12},dot:{width:7,height:7,borderRadius:4,backgroundColor:'#35655A'},activeDot:{backgroundColor:MINT,width:8,height:8},
 actionHit:{minHeight:48,alignSelf:'center',justifyContent:'center'},primary:{width:'100%',borderRadius:24,overflow:'hidden',backgroundColor:'#07362B',justifyContent:'center'},actionContent:{flexDirection:'row',alignItems:'center',justifyContent:'center',paddingHorizontal:12,paddingVertical:5,gap:9},primaryText:{fontSize:14,color:WHITE,fontWeight:'700',textAlign:'center',flexShrink:1},
 premiumHeader:{alignItems:'center',gap:6},features:{flexDirection:'row',flexWrap:'wrap',gap:10,justifyContent:'space-between'},featuresColumn:{flexDirection:'column'},feature:{width:'48%',overflow:'hidden',borderRadius:16,backgroundColor:'#0B2D25',justifyContent:'center'},featureContent:{padding:9,alignItems:'center',justifyContent:'center',gap:4},featureWide:{width:'100%'},featureTitle:{fontSize:15,fontWeight:'700',color:WHITE,textAlign:'center'},featureDetail:{fontSize:12,lineHeight:16,color:MUTED,textAlign:'center'},note:{fontSize:12,lineHeight:17,color:MUTED,textAlign:'center',paddingHorizontal:8},error:{fontSize:13,lineHeight:18,color:'#FCA5A5',textAlign:'center'},
});
