const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function load(p){const m={exports:{}};new Function('exports','module',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m.exports,m);return m.exports;}
const {AI_SHORTCUTS,QUICK_IDS,photoShortcut,videoShortcut,photoAiSection,createLaunchGate}=load('src/app/navigation/studioTools.ts');
const {MODEL_INFO,modelForVideo}=load('src/core/ai/modelPreparation.ts');
let count=0;function check(label,fn){fn();count++;console.log('PASS '+label);}
check('seven unique actionable AI tools',()=>{assert.equal(AI_SHORTCUTS.length,7);assert.equal(new Set(AI_SHORTCUTS.map(x=>x.id)).size,7);});
check('four photo tools and three video tools',()=>{assert.equal(AI_SHORTCUTS.filter(x=>x.kind==='photo').length,4);assert.equal(AI_SHORTCUTS.filter(x=>x.kind==='video').length,3);});
for(const [tool,model,section] of [['enhance','super-resolution','enhance'],['background','background-removal','background'],['replace','background-removal','background'],['eraser','object-removal','eraser']])check('photo shortcut '+tool,()=>{const item=photoShortcut(tool);assert.equal(item.kind,'photo');assert.equal(item.model,model);assert.equal(photoAiSection(tool),section);});
for(const tool of ['ai','face','object'])check('video shortcut '+tool,()=>{const item=videoShortcut(tool);assert.equal(item.kind,'video');assert.equal(item.model,modelForVideo(tool));});
check('normal editor entry remains unchanged',()=>{assert.equal(photoShortcut(undefined),undefined);assert.equal(videoShortcut(undefined),undefined);assert.equal(photoAiSection(undefined),'enhance');});
check('every shortcut references existing model',()=>{for(const tool of AI_SHORTCUTS)assert(MODEL_INFO[tool.model]);});
check('quick shortcuts are unique and valid',()=>{assert.equal(QUICK_IDS.length,5);assert.equal(new Set(QUICK_IDS).size,5);for(const id of QUICK_IDS)assert(AI_SHORTCUTS.some(x=>x.id===id));});
check('launch gate blocks concurrent camera/picker',()=>{const gate=createLaunchGate();assert(gate.enter());assert(!gate.enter());gate.leave();assert(gate.enter());gate.leave();});
check('launch gate can recover after failure',()=>{const gate=createLaunchGate();try{assert(gate.enter());throw Error('cancel');}catch(e){assert.equal(e.message,'cancel');}finally{gate.leave();}assert(gate.enter());gate.leave();});
check('separate workspaces have independent gates',()=>{assert(createLaunchGate().enter());assert(createLaunchGate().enter());});
const home=read('src/app/screens/HomeScreen.tsx'),photo=read('src/features/photo-editor/PhotoEditorScreen.tsx'),video=read('src/features/video-editor/VideoEditorScreen.tsx'),nav=read('src/app/navigation/RootNavigator.tsx');
check('picker cancellation does not navigate',()=>assert(home.includes('if(!asset||!navigation.isFocused())return;')));
check('picker and camera release lock even on error',()=>assert.equal((home.match(/finally\{gate.current.leave\(\);setBusy\(null\);\}/g)||[]).length,2));
check('camera capture routes by returned media kind',()=>{assert(home.includes("asset?.kind==='photo'"));assert(home.includes("asset?.kind==='video'"));});
check('AI catalogue is a dedicated registered route',()=>{assert(nav.includes('name="AiTools" component={AiToolsScreen}'));assert(home.includes("navigation.navigate('AiTools')"));});
check('production generator remains hidden',()=>{assert(nav.includes('__DEV__ &&'));assert(home.includes('__DEV__&&'));});
check('photo shortcut prepares model after preview ready',()=>{assert(photo.includes("initialAiTool?'ai':'transform'"));assert(photo.includes('prefetch(initialShortcut.model)'));assert(photo.includes('!preview||busy||preparedShortcut.current'));});
check('video shortcut initializes selected tool after duration loads',()=>{assert(video.includes("initialAiTool??'trim'"));assert(video.includes('!duration||mode!==initialAiTool'));assert(video.includes('prefetch(activeModel)'));});
check('narrow screen and accessible navigation wiring',()=>{assert(home.includes('fontScale>=1.35'));assert(home.includes('compact&&styles.dockCompact'));assert(home.includes('accessibilityState={{selected:!!selected,disabled:locked,busy:busy===tab.id}}'));});
check('all static icons exist and stay lightweight',()=>{const glyph=read('src/app/screens/components/StudioGlyph.tsx');const files=[...glyph.matchAll(/require\('\.\.\/assets\/([^']+)'\)/g)].map(x=>x[1]);assert.equal(files.length,15);let total=0;for(const file of files){const bytes=fs.readFileSync(path.join(root,'src/app/screens/assets',file));assert.equal(bytes.subarray(1,4).toString(),'PNG');total+=bytes.length;}assert(total<25000);});
console.log(`${count}/${count} home dashboard checks passed (catalog, launch gate, source wiring and icon assets).`);
