const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=mkdtempSync(path.join(tmpdir(),'iv-cut-split-'));
try{
 const tsc=process.env.TIMELINE_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
 execFileSync(process.execPath,[tsc,'src/features/video-editor/domain/cutSplit.ts','--strict','--target','ES2020','--module','commonjs','--skipLibCheck','--outDir',out],{cwd:root,stdio:'inherit'});
 const {retainedRanges,splitRanges,clampSplit,defaultCut,totalRangeDuration}=require(path.join(out,'cutSplit.js'));
 const range=(startMs,endMs)=>({startMs,endMs});
 const tests={
  middle:()=>assert.deepEqual(retainedRanges(range(4000,8000),12000),[range(0,4000),range(8000,12000)]),
  beginning:()=>assert.deepEqual(retainedRanges(range(0,4000),12000),[range(4000,12000)]),
  ending:()=>assert.deepEqual(retainedRanges(range(8000,12000),12000),[range(0,8000)]),
  whole:()=>assert.throws(()=>retainedRanges(range(0,12000),12000)),
  badRange:()=>{for(const r of [range(-1,4),range(4,4),range(10,2),range(0,12001),range(NaN,4),range(0.5,4)])assert.throws(()=>retainedRanges(r,12000));},
  duration:()=>assert.equal(totalRangeDuration(retainedRanges(range(4000,8000),12000)),8000),
  split:()=>assert.deepEqual(splitRanges(5000,12000),[range(0,5000),range(5000,12000)]),
  splitBoundary:()=>{for(const p of [0,12000,-1,NaN,0.5])assert.throws(()=>splitRanges(p,12000));},
  clamp:()=>{assert.equal(clampSplit(-500,12000),250);assert.equal(clampSplit(15000,12000),11750);assert.equal(clampSplit(5000.5,12000),5001);},
  short:()=>{assert.equal(clampSplit(9,2),1);assert.deepEqual(splitRanges(1,2),[range(0,1),range(1,2)]);assert.throws(()=>clampSplit(0,1));},
  default:()=>{assert.deepEqual(defaultCut(12000),range(4000,8000));assert.deepEqual(defaultCut(2),range(0,1));assert.throws(()=>defaultCut(1));},
  immutable:()=>{const r=Object.freeze(range(4000,8000));retainedRanges(r,12000);assert.deepEqual(r,range(4000,8000));},
  randomized:()=>{let seed=22;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};for(let i=0;i<5000;i++){const d=2+next()%120000,a=next()%d,b=a+1+next()%(d-a);if(a===0&&b===d)continue;const r=retainedRanges(range(a,b),d);assert.equal(totalRangeDuration(r),d-b+a);r.forEach(x=>assert.ok(x.endMs<=a||x.startMs>=b));const p=clampSplit(next()%d,d);assert.equal(totalRangeDuration(splitRanges(p,d)),d);}}
 };
 for(const [name,fn] of Object.entries(tests)){fn();console.log(`PASS ${name}`);}
 console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} cut/split logic tests passed.`);
}finally{rmSync(out,{recursive:true,force:true});}
