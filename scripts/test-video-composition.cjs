const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=mkdtempSync(path.join(tmpdir(),'iv-composition-'));
try{
 const tsc=process.env.TIMELINE_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
 const major=Number(execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'}).match(/Version (\d+)/)[1]);
 execFileSync(process.execPath,[tsc,...(major>=6?['--ignoreConfig']:[]),'src/features/video-editor/domain/clipComposition.ts','--strict','--target','ES2020','--module','commonjs','--skipLibCheck','--outDir',out],{cwd:root,stdio:'inherit'});
 const {makeClip,setClipRange,moveClip,totalClipDuration,validateComposition,replaceSegment,compositionPayload,MAX_CLIPS}=require(path.join(out,'clipComposition.js'));
 const range=(startMs,endMs)=>({startMs,endMs});
 const a=makeClip('a','file:///a.mp4','A',12000),b=makeClip('b','content://media/b','B',6000),c=makeClip('c','file:///c.mp4','C',3000);
 const tests={
  full:()=>assert.deepEqual(a.range,range(0,12000)),
  trim:()=>{assert.deepEqual(setClipRange(a,range(4000,8000)).range,range(4000,8000));assert.deepEqual(a.range,range(0,12000));},
  badRange:()=>{for(const r of [range(-1,10),range(0,0),range(0,12001),range(0,NaN),range(.5,10)])assert.throws(()=>setClipRange(a,r));},
  uri:()=>assert.throws(()=>makeClip('x','https://x','X',1000)),
  merge:()=>assert.equal(totalClipDuration([a,b,c]),21000),
  reorder:()=>{const list=Object.freeze([a,b,c]);assert.deepEqual(moveClip(list,1,-1),[b,a,c]);assert.deepEqual(moveClip(list,1,1),[a,c,b]);assert.deepEqual(list,[a,b,c]);},
  boundaries:()=>{assert.deepEqual(moveClip([a,b],0,-1),[a,b]);assert.deepEqual(moveClip([a,b],1,1),[a,b]);assert.deepEqual(moveClip([a,b],-1,1),[a,b]);},
  middle:()=>{const p=replaceSegment(a,range(4000,8000),b);assert.deepEqual(p.map(x=>x.uri),[a.uri,b.uri,a.uri]);assert.deepEqual(p.map(x=>x.range),[range(0,4000),range(0,6000),range(8000,12000)]);assert.equal(totalClipDuration(p),14000);},
  beginning:()=>assert.deepEqual(replaceSegment(a,range(0,4000),b).map(x=>x.range),[b.range,range(4000,12000)]),
  ending:()=>assert.deepEqual(replaceSegment(a,range(8000,12000),b).map(x=>x.range),[range(0,8000),b.range]),
  whole:()=>assert.deepEqual(replaceSegment(a,a.range,b).map(x=>x.uri),[b.uri]),
  equalLength:()=>assert.equal(totalClipDuration(replaceSegment(a,range(4000,8000),setClipRange(b,range(1000,5000)))),12000),
  shorter:()=>assert.equal(totalClipDuration(replaceSegment(a,range(4000,8000),c)),11000),
  limits:()=>{assert.throws(()=>validateComposition([]));assert.throws(()=>validateComposition(Array(MAX_CLIPS+1).fill(a)));validateComposition(Array(MAX_CLIPS).fill(a));const long=makeClip('long','file:///long.mp4','Long',86400000);assert.throws(()=>validateComposition([long,a]));},
  payload:()=>assert.deepEqual(JSON.parse(compositionPayload([b,a])),[{uri:b.uri,startMs:0,endMs:6000},{uri:a.uri,startMs:0,endMs:12000}]),
  randomized:()=>{let seed=102;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};for(let i=0;i<5000;i++){const d=1+rand()%100000,r=1+rand()%100000,x=rand()%d,y=x+1+rand()%(d-x),o=makeClip('a','file:///a.mp4','A',d),rep=makeClip('b','file:///b.mp4','B',r);const p=replaceSegment(o,range(x,y),rep);assert.equal(totalClipDuration(p),d-y+x+r);assert.equal(p.filter(c=>c.uri===rep.uri).length,1);assert.ok(p.every(c=>c.range.endMs>c.range.startMs));}}
 };
 for(const [name,fn] of Object.entries(tests)){fn();console.log(`PASS ${name}`);}
 console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} composition logic tests passed.`);
}finally{rmSync(out,{recursive:true,force:true});}
