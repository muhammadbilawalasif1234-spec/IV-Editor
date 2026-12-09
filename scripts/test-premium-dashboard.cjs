// Load real TS/TSX modules using lightweight platform stubs. This catches
// missing exports and top-level initialization errors without Android/Metro.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const cache = new Map();
let mode="dark", dimensions={width:390,fontScale:1};
const actions=[]; let pickerResult=null,cameraResult='',cameraCalls=0;
const react = {
  createElement: (type, props, ...children) => ({type, props, children}),
  Fragment: Symbol('Fragment'), createContext: value => ({value}),
  useContext: ctx => ({...ctx.value,mode}), useState: initial => [initial, () => {}],
  useRef: current => ({current}),
};
const native = {
  StyleSheet: {create: styles => styles, hairlineWidth: 1},
  useColorScheme: () => 'dark', useWindowDimensions: () => dimensions,
};
for (const name of ['ActivityIndicator','Pressable','ScrollView','Text','View','Image','TouchableOpacity']) native[name] = name;
const nav = {useNavigation: () => ({isFocused: () => true, navigate: (...args)=>actions.push(args), goBack:()=>actions.push(["back"]), push:(...args)=>actions.push(args)}), usePreventRemove: () => {}};
const stubs = {'react': react, 'react-native': native, 'react-native-safe-area-context': {SafeAreaView: 'SafeAreaView'}, '@react-navigation/native': nav};
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const module = {exports: {}}; cache.set(file,module);
  const code = ts.transpileModule(fs.readFileSync(file,'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true}}).outputText;
  const localRequire = id => {
    if (Object.prototype.hasOwnProperty.call(stubs,id)) return stubs[id];
    if (id.endsWith('/pickMedia')) return {pickMedia: async () => pickerResult};
    if (id.endsWith('/NativeIVVideoProcessor')) return {openLiveCamera:async()=>{cameraCalls++;return cameraResult;}};
    if (!id.startsWith('.')) throw Error('Unexpected dependency '+id);
    const p = path.resolve(path.dirname(file),id);
    if (id.endsWith('.png')) {assert(fs.existsSync(p)); return p;}
    for (const candidate of [p+'.ts',p+'.tsx',path.join(p,'index.ts'),path.join(p,'index.tsx')]) if(fs.existsSync(candidate)) return load(candidate);
    throw Error('Unresolved '+id+' from '+file);
  };
  new Function('require','module','exports','__DEV__',code)(localRequire,module,module.exports,false);
  return module.exports;
}
const src = p => path.join(root,'src',p);
const home=load(src('app/screens/HomeScreen.tsx'));
const {QUICK_IDS,AI_SHORTCUTS}=load(src('app/navigation/studioTools.ts'));
function walk(node,out=[]){
  if(Array.isArray(node)){node.forEach(n=>walk(n,out));return out;}
  if(!node||typeof node!=='object')return out;
  if(typeof node.type==='function'){walk(node.type({...node.props,children:node.children}),out);return out;}
  out.push(node);walk(node.children,out);return out;
}
function render(screen){return walk(screen());}
const find=(nodes,label)=>nodes.find(n=>n.type==='Pressable'&&n.props.accessibilityLabel===label);
(async()=>{
let count=0;
for(const theme of ['dark','light'])for(const d of [{width:390,fontScale:1},{width:320,fontScale:1.6}]){
  mode=theme;dimensions=d;
  const tree=render(home.HomeScreen);
  for(const label of ['Photo editor','Video editor','Live AR camera','AI tools','Settings','See all AI tools',...QUICK_IDS.map(id=>AI_SHORTCUTS.find(x=>x.id===id).title)])assert(find(tree,label),label);
  assert(tree.some(n=>n.type==='ScrollView'&&n.props.horizontal));
  assert(tree.some(n=>n.type==='Image'&&String(n.props.source).endsWith('/premium/hero.png')));
  assert(tree.some(n=>n.type==='Image'&&String(n.props.source).endsWith('/premium/selected.png')));
  const image=(nodes,name)=>nodes.find(n=>n.type==='Image'&&String(n.props.source).endsWith('/premium/'+name+'.png'));
  for(const [label,art] of [['Photo editor','photo'],['Video editor','video'],['Live AR camera','camera'],['AI tools','ai']]){
    const card=walk(find(tree,label).children);
    assert.equal(image(card,'surface').props.resizeMode,'stretch',label+' full card lighting');
    assert.equal(image(card,art).props.resizeMode,'contain',label+' illustration aspect ratio');
    assert(card.some(n=>n.type==='View'&&n.props.pointerEvents==='none'&&n.props.style?.top===0&&n.props.style?.bottom===0&&n.props.style?.left===0&&n.props.style?.right===0),label+' full-bleed surface');
  }
  assert.equal(image(tree,'hero-art').props.resizeMode,'contain');
  for(const name of ['hero','quick','selected'])assert.equal(image(tree,name).props.resizeMode,'stretch');
  assert.equal(!!image(tree,'dock'),theme==='dark');
  const ai=render(home.AiToolsScreen);
  const aiImage=(nodes,name)=>nodes.find(n=>n.type==='Image'&&String(n.props.source).endsWith('/ai-studio/'+name+'.png'));
  for(const item of AI_SHORTCUTS){
    const tool=find(ai,item.title);assert(tool,item.title);
    const card=walk(tool.children);
    assert(aiImage(card,item.id),item.id+' unique artwork');
    assert.equal(!!aiImage(card,'card'),theme==='dark');
    if(theme==='dark')assert(card.some(n=>n.type==='View'&&n.props.pointerEvents==='none'&&n.props.style?.top===0&&n.props.style?.bottom===0&&n.props.style?.left===0&&n.props.style?.right===0),item.id+' full-bleed surface');
  }
  assert.equal(aiImage(ai,'hero').props.resizeMode,'stretch');
  assert.equal(aiImage(ai,'chip').props.resizeMode,'contain');
  for(const [nodes,page] of [[tree,'Home'],[ai,'AI tools']]){
    const tabs=nodes.filter(n=>n.type==='Pressable'&&typeof n.props.accessibilityState?.selected==='boolean');
    assert.deepEqual(tabs.map(n=>n.props.accessibilityLabel),['Home','Photo','AR','Video','AI tools']);
    assert.equal(tabs.filter(n=>n.props.accessibilityState.selected).length,1);
    assert(tabs.find(n=>n.props.accessibilityLabel===page).props.accessibilityState.selected);
    const camera=walk(tabs[2].children);assert(aiImage(camera,'camera-orb'));
    const flat=style=>Object.assign({},...[style].flat(Infinity).filter(x=>x&&typeof x==='object'));
    const circle=camera.find(n=>n.type==='View'&&flat(n.props.style).overflow==='hidden'&&flat(n.props.style).width===flat(n.props.style).height);
    assert(circle);const st=flat(circle.props.style);assert.equal(st.borderRadius,st.width/2);assert(st.width>=48);
    const dock=nodes.find(n=>n.type==='View'&&Array.isArray(n.props.style)&&flat(n.props.style).marginBottom===5&&flat(n.props.style).flexDirection==='row');assert(dock);assert.notEqual(flat(dock.props.style).overflow,'hidden');assert.notEqual(flat(dock.props.style).flexWrap,'wrap');
  }
  count++;console.log('PASS both workspaces '+theme+' '+d.width+'dp font scale '+d.fontScale);
}
mode='dark';dimensions={width:390,fontScale:1};
let tree=render(home.HomeScreen);
find(tree,'See all AI tools').props.onPress();assert.deepEqual(actions.pop(),['AiTools']);
find(tree,'Settings').props.onPress();assert.deepEqual(actions.pop(),['Settings']);
assert(!find(tree,'Getting started guide')); // Help remains available from Settings.
find(tree,'AI object blur').props.onPress();await new Promise(r=>setImmediate(r));assert.equal(actions.length,0);
pickerResult={kind:'video',uri:'file:///test.mp4'};
find(tree,'AI object blur').props.onPress();await new Promise(r=>setImmediate(r));assert.deepEqual(actions.pop(),['VideoEditor',{asset:pickerResult,initialAiTool:'object'}]);
pickerResult={kind:'photo',uri:'file:///test.png'};
find(tree,'Remove background').props.onPress();await new Promise(r=>setImmediate(r));assert.deepEqual(actions.pop(),['PhotoEditor',{asset:pickerResult,initialAiTool:'background'}]);
console.log('PASS navigation, cancelled picker, photo and video AI shortcuts');
const aiTree=render(home.AiToolsScreen);
for(const item of AI_SHORTCUTS){pickerResult={kind:item.kind,uri:'file:///test.'+(item.kind==='photo'?'png':'mp4')};find(aiTree,item.title).props.onPress();await new Promise(r=>setImmediate(r));assert.deepEqual(actions.pop(),[item.kind==='photo'?'PhotoEditor':'VideoEditor',{asset:pickerResult,initialAiTool:item.tool}]);}
find(aiTree,'Home').props.onPress();assert.deepEqual(actions.pop(),['back']);
find(tree,'AR').props.onPress();await new Promise(r=>setImmediate(r));assert.equal(cameraCalls,1);assert.equal(actions.length,0);
cameraResult=JSON.stringify({uri:'file:///ar.mp4',fileName:'IVEditor_AR_abcd.mp4',mimeType:'video/mp4',width:720,height:960,durationMs:2000});
find(aiTree,'AR').props.onPress();await new Promise(r=>setImmediate(r));assert.equal(cameraCalls,2);assert.equal(actions.pop()[0],'VideoEditor');
console.log('PASS all seven dedicated AI routes, Home return and center camera cancellation/capture');
const aiAssets=src('app/screens/assets/ai-studio');const aiFiles=fs.readdirSync(aiAssets);assert.equal(aiFiles.length,12);let aiBytes=0;for(const file of aiFiles){const data=fs.readFileSync(path.join(aiAssets,file));assert.equal(data.subarray(1,4).toString(),'PNG');aiBytes+=data.length;}assert(aiBytes<100000);console.log('PASS 12 new AI/camera assets, '+aiBytes+' bytes');
const dir=src('app/screens/assets/premium');const images=fs.readdirSync(dir);assert.equal(images.length,12);let bytes=0;for(const file of images){const data=fs.readFileSync(path.join(dir,file));assert.equal(data.subarray(1,4).toString(),'PNG');bytes+=data.length;}assert(bytes<210000);console.log('PASS twelve static assets, '+bytes+' bytes');
console.log('Premium dashboard: four theme/size mock renders, full-bleed layers, undistorted illustrations, navigation and asset checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
