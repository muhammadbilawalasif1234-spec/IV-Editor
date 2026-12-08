// Load real TS/TSX modules using lightweight platform stubs. This catches
// missing exports and top-level initialization errors without Android/Metro.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const cache = new Map();
let mode="dark", dimensions={width:390,fontScale:1};
const actions=[]; let pickerResult=null;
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
    if (id.endsWith('/NativeIVVideoProcessor')) return {};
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
  for(const label of ['Photo editor','Video editor','Live AR camera','AI tools','Settings','Getting started guide','See all AI tools',...QUICK_IDS.map(id=>AI_SHORTCUTS.find(x=>x.id===id).title)])assert(find(tree,label),label);
  assert(tree.some(n=>n.type==='ScrollView'&&n.props.horizontal));
  assert(tree.some(n=>n.type==='Image'&&String(n.props.source).endsWith('/premium/hero.png')));
  assert(tree.some(n=>n.type==='Image'&&String(n.props.source).endsWith('/premium/selected.png')));
  const ai=render(home.AiToolsScreen);
  for(const item of AI_SHORTCUTS)assert(find(ai,item.title),item.title);
  count++;console.log('PASS both workspaces '+theme+' '+d.width+'dp font scale '+d.fontScale);
}
mode='dark';dimensions={width:390,fontScale:1};
let tree=render(home.HomeScreen);
find(tree,'See all AI tools').props.onPress();assert.deepEqual(actions.pop(),['AiTools']);
find(tree,'Settings').props.onPress();assert.deepEqual(actions.pop(),['Settings']);
find(tree,'Getting started guide').props.onPress();assert.deepEqual(actions.pop(),['Guide']);
find(tree,'AI object blur').props.onPress();await new Promise(r=>setImmediate(r));assert.equal(actions.length,0);
pickerResult={kind:'video',uri:'file:///test.mp4'};
find(tree,'AI object blur').props.onPress();await new Promise(r=>setImmediate(r));assert.deepEqual(actions.pop(),['VideoEditor',{asset:pickerResult,initialAiTool:'object'}]);
pickerResult={kind:'photo',uri:'file:///test.png'};
find(tree,'Remove background').props.onPress();await new Promise(r=>setImmediate(r));assert.deepEqual(actions.pop(),['PhotoEditor',{asset:pickerResult,initialAiTool:'background'}]);
console.log('PASS navigation, cancelled picker, photo and video AI shortcuts');
const dir=src('app/screens/assets/premium');const images=fs.readdirSync(dir);assert.equal(images.length,9);let bytes=0;for(const file of images){const data=fs.readFileSync(path.join(dir,file));assert.equal(data.subarray(1,4).toString(),'PNG');bytes+=data.length;}assert(bytes<160000);console.log('PASS nine static assets, '+bytes+' bytes');
console.log('Premium dashboard: four theme/size mock renders, navigation and asset checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
