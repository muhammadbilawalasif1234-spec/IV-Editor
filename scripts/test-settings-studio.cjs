// Actual TSX evaluation with mocked platform, not an Android render test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const cache=new Map();let slots=[],cursor=0,scheme='dark',mode='dark',effectFns=[],calls=[],status=[],statusFailure=false,downloadResolve,deleteResult=true,dialog;
const state=init=>{const i=cursor++;if(!(i in slots))slots[i]=typeof init==='function'?init():init;return i;};
const react={createElement:(type,props,...children)=>({type,props:props||{},children}),Fragment:Symbol('fragment'),useState:init=>{const i=state(init);return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}]},useRef:v=>slots[state(()=>({current:v}))],useEffect:f=>effectFns.push(f),useCallback:f=>f,createContext:value=>({value}),useContext:c=>({...c.value,mode,setMode:m=>{mode=m;}})};
const service={getAiModelStatus:async()=>{if(statusFailure)throw Error('Read failed');return JSON.stringify(status);},downloadAiModel:id=>{calls.push(['download',id]);return new Promise(r=>{downloadResolve=r;});},cancelAiModelDownload:async id=>{calls.push(['cancel',id]);return true;},deleteAiModel:async id=>{calls.push(['delete',id]);return deleteResult;}};
const native={StyleSheet:{create:s=>s,absoluteFill:{position:'absolute',top:0,left:0,bottom:0,right:0}},useColorScheme:()=>scheme,Alert:{alert:(...v)=>{dialog=v;}},Linking:{openURL:async()=>{}},TurboModuleRegistry:{get:()=>service}};for(const n of ['View','Text','ScrollView','Pressable','Image','ActivityIndicator'])native[n]=n;
const external={react,'react-native':native,'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},'@react-navigation/native':{useIsFocused:()=>true}};
global.__DEV__=false;
function load(f){if(cache.has(f))return cache.get(f).exports;const m={exports:{}};cache.set(f,m);const out=ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,esModuleInterop:true}});assert(!out.diagnostics.some(x=>x.category===ts.DiagnosticCategory.Error),f);function req(id){if(id in external)return external[id];assert(id.startsWith('.'),id);const p=path.resolve(path.dirname(f),id);if(/\.(png|jpg)$/.test(id)){assert(fs.existsSync(p),p);return p;}for(const q of [p+'.ts',p+'.tsx',path.join(p,'index.ts')])if(fs.existsSync(q))return load(q);throw Error('Missing '+id);}new Function('require','module','exports',out.outputText)(req,m,m.exports);return m.exports;}
const Screen=load(path.resolve(__dirname,'../src/app/screens/StudioSettingsScreen.tsx')).StudioSettingsScreen;
const Progress=load(path.resolve(__dirname,'../src/app-kit/components/StudioUI.tsx')).StudioProgress;
const props={navigation:{navigate:id=>calls.push(['navigate',id])}};
function walk(n,out=[]){if(Array.isArray(n)){for(const v of n)walk(v,out);return out;}if(!n||typeof n!=='object')return out;out.push(n);walk(n.children,out);return out;}
const render=()=>{cursor=0;effectFns=[];return walk(Screen(props));};
const btn=(t,l)=>{const b=t.find(n=>n.type==='Pressable'&&n.props.accessibilityLabel===l);assert(b,l);return b;};
const text=t=>t.filter(n=>n.type==='Text').flatMap(n=>n.children).filter(x=>typeof x==='string'||typeof x==='number').join(' ');
const tick=()=>new Promise(r=>setImmediate(r));
const model=(id,name,sizeBytes,downloaded=false,downloading=false,downloadedBytes=0)=>({id,name,sizeBytes,downloaded,downloading,downloadedBytes});
const fixtures=()=>[model('super-resolution','Super Resolution',240078,true),model('background-removal','Background',4574861),model('object-removal','Eraser',28079181)];
let count=0;async function check(name,fn){await fn();console.log('PASS '+name);count++;}
(async()=>{
 const oldInterval=global.setInterval;global.setInterval=()=>0;const oldClear=global.clearInterval;global.clearInterval=()=>{};
 try{status=fixtures();let t=render();const refreshEffect=effectFns[1];
 await check('initial status is loading, not fabricated zero',()=>{assert(text(t).includes('Checking installed models'));assert(!text(t).includes('0.00 MB'));});
 const refresh=async()=>{refreshEffect();await tick();return render();};
 await check('real status, catalog and downloaded bytes',async()=>{t=await refresh();assert(text(t).includes('0.24 MB'));assert(text(t).includes('32.89 MB'));assert(text(t).includes('1 / 3'));assert(t.some(n=>n.type===Progress&&n.props.value===0));});
 await check('full-bleed surfaces use independent noninteractive artwork and outline on RN 0.88',()=>{
   assert.equal(native.StyleSheet.absoluteFillObject,undefined);
   const flatten=s=>Object.assign({},...(Array.isArray(s)?s.flat(Infinity):[s]));
   const fill={position:'absolute',top:0,left:0,right:0,bottom:0};
   for(const id of ['settings-hero','settings-model-panel','settings-storage']){
     const outer=t.find(n=>n.props.testID===id);assert(outer,id);
     const st=flatten(outer.props.style);assert.equal(st.overflow,'hidden');assert.equal(st.padding,undefined);assert.equal(st.borderWidth,undefined);
     const art=walk(outer).find(n=>typeof n.type==='function'&&n.props.id===id);assert(art,id);
     const nodes=walk(art.type(art.props));
     const bg=nodes.find(n=>n.props.testID===id+'-art');const outline=nodes.find(n=>n.props.testID===id+'-outline');
     assert.deepEqual(bg.props.style,fill);assert.equal(bg.props.pointerEvents,'none');assert.equal(bg.props.importantForAccessibility,'no-hide-descendants');
     const img=walk(bg).find(n=>n.type==='Image');assert.equal(img.props.resizeMode,'stretch');assert.deepEqual(img.props.style,{width:'100%',height:'100%'});assert.equal(img.props.accessible,false);assert(fs.existsSync(img.props.source));
     const border=flatten(outline.props.style);for(const [k,v] of Object.entries(fill))assert.equal(border[k],v);assert.equal(border.borderWidth,1);assert.equal(border.borderRadius,st.borderRadius);assert.equal(outline.props.pointerEvents,'none');
     assert(outer.children.some(n=>n?.type==='View'&&flatten(n.props.style).padding>0));
   }
 });
 await check('light mode preserves legibility and uses neutral model surfaces',()=>{
   btn(t,'Light appearance').props.onPress();const light=render();
   assert(light.some(n=>typeof n.type==='function'&&n.props.id==='settings-hero'));
   for(const id of ['settings-model-panel','settings-storage']){const outer=light.find(n=>n.props.testID===id);assert(outer);assert(!walk(outer).some(n=>typeof n.type==='function'&&n.props.id===id));assert(walk(outer).some(n=>n.type==='View'&&n.props.pointerEvents==='none'));}
   btn(light,'Dark appearance').props.onPress();t=render();
 });
 await check('dark/light/system selection',()=>{assert.equal(t[0].props.style.backgroundColor,'#041411');btn(t,'Light appearance').props.onPress();t=render();assert.equal(t[0].props.style.backgroundColor,'#F5F8F6');assert(btn(t,'Light appearance').props.accessibilityState.selected);btn(t,'System appearance').props.onPress();scheme='dark';t=render();assert.equal(t[0].props.style.backgroundColor,'#041411');btn(t,'Dark appearance').props.onPress();});
 await check('compact disclosures and help navigation',()=>{t=render();assert(!text(t).includes('Pictures/IVEditor'));btn(t,'Storage & media').props.onPress();t=render();assert(text(t).includes('Pictures/IVEditor'));btn(t,'Privacy information').props.onPress();t=render();assert(text(t).includes('SHA-256'));assert(!text(t).includes('Development only'));btn(t,'Getting started').props.onPress();assert.deepEqual(calls.pop(),['navigate','Guide']);});
 await check('download is deduplicated and cancel remains accessible',async()=>{let b=btn(render(),'Download model');b.props.onPress();b.props.onPress();assert.deepEqual(calls,[['download','background-removal']]);status[1].downloading=true;status[1].downloadedBytes=2287430;await tick();t=await refresh();assert(t.some(n=>n.type===Progress&&n.props.value===49));btn(t,'Cancel download').props.onPress();assert.deepEqual(calls.at(-1),['cancel','background-removal']);downloadResolve('[]');status[1].downloading=false;await tick();t=await refresh();assert(btn(t,'Download model'));});
 await check('delete requires confirmation and failed delete reports error',async()=>{deleteResult=false;btn(render(),'Delete model').props.onPress();assert.equal(dialog[0],'Remove downloaded model?');assert(!calls.some(c=>c[0]==='delete'));dialog[2].find(x=>x.text==='Delete').onPress();await tick();assert.deepEqual(calls.at(-1),['delete','super-resolution']);assert(text(render()).includes('currently in use'));});
 await check('status read failure and recovery',async()=>{statusFailure=true;t=await refresh();assert(text(t).includes('Read failed'));statusFailure=false;btn(t,'Refresh model status').props.onPress();await tick();assert(!text(render()).includes('Read failed'));});
 await check('malformed and empty model status',async()=>{status=[{id:'broken'}];t=await refresh();assert(text(t).includes('Unable to read AI model status'));status=[];t=await refresh();assert(text(t).includes('No downloadable models reported'));});
 }finally{global.setInterval=oldInterval;global.clearInterval=oldClear;}
 console.log(`${count}/${count} settings checks passed (mocked React Native).`);
})().catch(e=>{console.error(e);process.exitCode=1;});
