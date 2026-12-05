const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=mkdtempSync(path.join(tmpdir(),'iv-mp3-'));
try {
 const tsc=process.env.TIMELINE_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
 const major=Number(execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'}).match(/Version (\d+)/)[1]);
 execFileSync(process.execPath,[tsc,...(major>=6?['--ignoreConfig']:[]),'src/features/video-editor/domain/mp3Plan.ts','--strict','--target','ES2020','--module','commonjs','--skipLibCheck','--outDir',out],{cwd:root,stdio:'inherit'});
 const {validateMp3,estimateMp3Bytes,MP3_BITRATES}=require(path.join(out,'mp3Plan.js'));
 const settings={range:{startMs:0,endMs:12000},bitrate:192,channels:2};
 const tests={
  full:()=>assert.doesNotThrow(()=>validateMp3(settings,12000)),
  trim:()=>assert.equal(estimateMp3Bytes({...settings,range:{startMs:4000,endMs:8000}},12000),96000),
  allRates:()=>{for(const bitrate of MP3_BITRATES)assert.equal(estimateMp3Bytes({...settings,bitrate},12000),12000*bitrate/8)},
  mono:()=>assert.doesNotThrow(()=>validateMp3({...settings,channels:1},12000)),
  channels:()=>{for(const channels of [0,3,1.5,NaN])assert.throws(()=>validateMp3({...settings,channels},12000))},
  badRates:()=>{for(const bitrate of [0,64,160,321,Infinity])assert.throws(()=>validateMp3({...settings,bitrate},12000))},
  bounds:()=>{for(const range of [{startMs:-1,endMs:1},{startMs:1,endMs:1},{startMs:0,endMs:12001},{startMs:1.2,endMs:5}])assert.throws(()=>validateMp3({...settings,range},12000))},
  duration:()=>{for(const d of [0,NaN,86400001])assert.throws(()=>validateMp3(settings,d))},
  tiny:()=>assert.equal(estimateMp3Bytes({...settings,range:{startMs:0,endMs:1}},1),24),
  max:()=>assert.equal(estimateMp3Bytes({...settings,range:{startMs:0,endMs:86400000},bitrate:320},86400000),3456000000),
  randomized:()=>{let seed=42;const r=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};for(let i=0;i<5000;i++){const d=1+r()%1000000,a=r()%d,b=a+1+r()%(d-a),bitrate=MP3_BITRATES[r()%4],channels=1+r()%2;const result=estimateMp3Bytes({range:{startMs:a,endMs:b},bitrate,channels},d);assert.equal(result,Math.ceil((b-a)*bitrate/8));}},
 };
 for(const [name,test] of Object.entries(tests)){test();console.log(`PASS ${name}`);}
 console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} MP3 logic tests passed.`);
} finally {rmSync(out,{recursive:true,force:true});}
