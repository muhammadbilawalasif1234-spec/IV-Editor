const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const colorsCode=ts.transpileModule(read('src/app-kit/theme/colors.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const mod={exports:{}};new Function('exports','module',colorsCode)(mod.exports,mod);
const {Colors}=mod.exports;
function luminance(hex){return hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((acc,v,i)=>acc+v*[.2126,.7152,.0722][i],0);}
function contrast(a,b){const aa=luminance(a),bb=luminance(b);return (Math.max(aa,bb)+.05)/(Math.min(aa,bb)+.05);}
let count=0;for(const [name,c] of Object.entries(Colors)){
 for(const surface of ['background','card','surface'])for(const fg of ['textPrimary','textSecondary','primary','error','success','warning']){
 const ratio=contrast(c[fg],c[surface]);assert(ratio>=4.5,`${name} ${fg}/${surface}: ${ratio.toFixed(2)}`);count++;
 }
 assert(contrast(c.background,c.primary)>=4.5,`${name}: primary button`);count++;
}
console.log(`${count}/${count} WCAG 4.5:1 text contrast pairs passed.`);
// Screen wiring checks are source assertions, not rendered interaction tests.
const home=read('src/app/screens/HomeScreen.tsx');
assert(home.includes("void open('photo')")&&home.includes("void open('video')")&&home.includes('void openCamera()')&&home.includes("__DEV__&&")&&home.includes("navigate('AiVideoGeneration')"));
const photo=read('src/features/photo-editor/PhotoEditorScreen.tsx');
for(const key of ['transform','enhance','ai','export'])assert(photo.includes(`tool==='${key}'`));
for(const label of ['Rotate left','Rotate right','Flip horizontal','Flip vertical','Crop image','Adjust / Enhance photo','Photo filters','AI upscale 3×','Remove background (PNG)','Replace with selected color','Choose background photo','AI Magic Eraser','Apply resize','Undo','Redo','Reset','Save to gallery'])assert(photo.includes(`title="${label}"`),label);
const video=read('src/features/video-editor/VideoEditorScreen.tsx');
for(const mode of ['trim','cut','split','merge','replace','audio','mp3','blur','ai','face','object'])assert(video.includes(`'${mode}'`));
const nav=read('src/app/navigation/RootNavigator.tsx');for(const route of ['Home','PhotoEditor','VideoEditor','AiVideoGeneration','Settings','Guide'])assert(nav.includes(`name="${route}"`));
const camera=read('android/app/src/main/java/com/iveditor/media/LiveFaceCameraActivity.kt');assert(camera.includes('this@LiveFaceCameraActivity.overlay.makeupStrength'));assert(camera.includes('capturePhoto()')&&camera.includes('captureVideo()'));
console.log('5/5 source wiring checks passed (home, photo, video, navigation, camera).');
