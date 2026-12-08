const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function load(p){const m={exports:{}};new Function('exports','module',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m.exports,m);return m.exports;}
const {Colors}=load('src/app-kit/theme/colors.ts');
const {Typography,Radii,TouchTarget,clampProgress}=load('src/app-kit/theme/visualTokens.ts');
let checks=0;
function luminance(hex){return hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
for(const [theme,c] of Object.entries(Colors)){
  for(const [a,b] of [['onPrimary','primary'],['ai','aiSurface'],['textPrimary','aiSurface'],['textSecondary','aiSurface'],['error','aiSurface'],['primary','selectedSurface'],['heroText','heroBackground'],['heroMuted','heroBackground'],['heroAccent','heroBackground']]){
    assert(contrast(c[a],c[b])>=4.5,`${theme} ${a}/${b} ${contrast(c[a],c[b])}`);checks++;
  }
  for(const [a,b] of [['controlBorder','card'],['primary','border'],['ai','border']]){assert(contrast(c[a],c[b])>=3,`${theme} ${a}/${b} ${contrast(c[a],c[b])}`);checks++;}
}
for(const [input,expected] of [[-1,0],[0,0],[25.5,25.5],[100,100],[101,100],[NaN,0],[Infinity,0]]){assert.equal(clampProgress(input),expected);checks++;}
assert(TouchTarget>=48);checks++;assert(Radii.card>=Radii.control);checks++;assert(Typography.body.lineHeight>Typography.body.fontSize);checks++;
const ui=read('src/app-kit/components/StudioUI.tsx');
assert(ui.includes('disabled={unavailable}')&&ui.includes('accessibilityState={{disabled:unavailable,selected,busy:loading}}'));checks++;
assert(ui.includes('accessibilityRole="progressbar"')&&ui.includes('clampProgress(value)'));checks++;
const home=read('src/app/screens/HomeScreen.tsx');assert(home.includes('fontScale>=1.35')&&home.includes('compact&&styles.heroCopyCompact')&&home.includes('compact&&styles.column'));checks++;
assert(home.includes("void open('photo')")&&home.includes("void open('video')")&&home.includes('void openCamera()'));checks++;
const notice=read('src/core/ai/ModelPreparationNotice.tsx');assert(notice.includes('onPress={onCancel}')&&notice.includes('onPress={onRetry}')&&notice.includes('StudioProgress'));checks++;
console.log(`${checks}/${checks} redesign foundation checks passed (contrast, token logic and source wiring).`);
