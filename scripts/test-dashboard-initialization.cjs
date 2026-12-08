// Load real TS/TSX modules using lightweight platform stubs. This catches
// missing exports and top-level initialization errors without Android/Metro.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const cache = new Map();
const react = {
  createElement: (type, props, ...children) => ({type, props, children}),
  Fragment: Symbol('Fragment'), createContext: value => ({value}),
  useContext: ctx => ctx.value, useState: initial => [initial, () => {}],
  useRef: current => ({current}),
};
const native = {
  StyleSheet: {create: styles => styles, hairlineWidth: 1},
  useColorScheme: () => 'dark', useWindowDimensions: () => ({width: 390, fontScale: 1}),
};
for (const name of ['ActivityIndicator','Pressable','ScrollView','Text','View','Image','TouchableOpacity']) native[name] = name;
const nav = {useNavigation: () => ({isFocused: () => true}), usePreventRemove: () => {}};
const stubs = {'react': react, 'react-native': native, 'react-native-safe-area-context': {SafeAreaView: 'SafeAreaView'}, '@react-navigation/native': nav};
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const module = {exports: {}}; cache.set(file,module);
  const code = ts.transpileModule(fs.readFileSync(file,'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true}}).outputText;
  const localRequire = id => {
    if (Object.prototype.hasOwnProperty.call(stubs,id)) return stubs[id];
    if (id.endsWith('/pickMedia')) return {pickMedia: async () => null};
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
const tokens = load(src('app-kit/theme/visualTokens.ts'));
const kit = load(src('app-kit/index.ts'));
assert.equal(tokens.Radii.control,14);
for(const key of ['Radii','Typography','TouchTarget']) assert.equal(kit[key],tokens[key]);
for(const key of ['SectionTitle','StudioIconTile','StudioProgress','useTheme']) assert.equal(typeof kit[key],'function');
const home = load(src('app/screens/HomeScreen.tsx'));
assert.equal(typeof home.HomeScreen,'function'); assert.equal(typeof home.AiToolsScreen,'function');
for(const screen of [home.HomeScreen, home.AiToolsScreen]) {
  const entry = screen(); const tree = entry.type(entry.props);
  assert.equal(tree.type,'SafeAreaView');
}
console.log('PASS: real shared module exports, both dashboard module initializations and both workspace render functions (mock platform).');
