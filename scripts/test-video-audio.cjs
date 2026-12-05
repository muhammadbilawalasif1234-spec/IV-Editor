const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=mkdtempSync(path.join(tmpdir(),'iv-audio-'));
try{
 const tsc=process.env.TIMELINE_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
 const major=Number(execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'}).match(/Version (\d+)/)[1]);
 execFileSync(process.execPath,[tsc,...(major>=6?['--ignoreConfig']:[]),'src/features/video-editor/domain/audioPlan.ts','--strict','--target','ES2020','--module','commonjs','--skipLibCheck','--outDir',out],{cwd:root,stdio:'inherit'});
 const {makeAudioClip,setAudioRange,audioPlan,audioPayload}=require(path.join(out,'audioPlan.js'));
 const music=makeAudioClip('content://audio/1','Tone',6000);
 const settings={mode:'mix',originalVolume:60,musicVolume:40,music,loop:true};
 const plan=(change={},duration=12000)=>audioPlan({...settings,...change},duration);
 const tests={
  mute:()=>assert.deepEqual(plan({mode:'mute',music:null}),{originalGain:0,musicGain:0,music:null,loop:false}),
  volume:()=>assert.deepEqual(plan({mode:'volume',originalVolume:75,music:null}),{originalGain:.75,musicGain:0,music:null,loop:false}),
  zeroVolume:()=>assert.equal(plan({mode:'volume',originalVolume:0}).originalGain,0),
  replace:()=>{const p=plan({mode:'replace',musicVolume:100});assert.equal(p.originalGain,0);assert.equal(p.musicGain,1);},
  mix:()=>{const p=plan();assert.equal(p.originalGain,.6);assert.equal(p.musicGain,.4);},
  headroom:()=>{const p=plan({originalVolume:100,musicVolume:100});assert.equal(p.originalGain,.5);assert.equal(p.musicGain,.5);},
  asymmetricHeadroom:()=>{const p=plan({originalVolume:80,musicVolume:60});assert.equal(p.originalGain,80/140);assert.equal(p.musicGain,60/140);},
  loop:()=>assert.equal(plan().loop,true),
  noLoop:()=>assert.equal(plan({loop:false}).loop,false),
  zeroMusic:()=>assert.deepEqual(plan({musicVolume:0}),{originalGain:.6,musicGain:0,music:null,loop:false}),
  shortTrack:()=>assert.deepEqual(plan().music,{uri:music.uri,startMs:0,endMs:6000}),
  longTrack:()=>assert.deepEqual(plan({music:makeAudioClip('file:///long.wav','Long',20000)}).music,{uri:'file:///long.wav',startMs:0,endMs:12000}),
  range:()=>{const c=setAudioRange(music,{startMs:1000,endMs:5000});assert.deepEqual(plan({music:c},2500).music,{uri:music.uri,startMs:1000,endMs:3500});assert.equal(music.range.startMs,0);},
  invalid:()=>{for(const v of [-1,101,NaN,Infinity])assert.throws(()=>plan({musicVolume:v}));assert.throws(()=>plan({mode:'unknown'}));assert.throws(()=>plan({loop:'true'}));assert.throws(()=>plan({},0));assert.throws(()=>plan({music:null}));assert.throws(()=>makeAudioClip('https://audio','Remote',1000));assert.throws(()=>setAudioRange(music,{startMs:2,endMs:1}));},
  payload:()=>assert.deepEqual(JSON.parse(audioPayload(settings,12000)),plan()),
  randomized:()=>{let seed=832;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};for(let i=0;i<5000;i++){const d=1+rand()%100000,ad=1+rand()%100000,start=rand()%ad,end=start+1+rand()%(ad-start),c=setAudioRange(makeAudioClip('file:///a.wav','A',ad),{startMs:start,endMs:end}),p=plan({music:c,originalVolume:rand()%101,musicVolume:1+rand()%100},d);assert.ok(p.originalGain+p.musicGain<=1.000001);assert.ok(p.music.endMs>p.music.startMs);assert.ok(p.music.endMs-p.music.startMs<=d);assert.ok(p.music.endMs<=ad);}}
 };
 for(const [name,fn] of Object.entries(tests)){fn();console.log(`PASS ${name}`);}
 console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} audio plan tests passed.`);
}finally{rmSync(out,{recursive:true,force:true});}
