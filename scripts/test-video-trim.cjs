const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const out=mkdtempSync(path.join(tmpdir(),'iv-trim-'));
try {
  const tsc=process.env.TIMELINE_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
  execFileSync(process.execPath,[tsc,'src/features/video-editor/domain/trimRange.ts','--strict','--target','ES2020','--module','commonjs','--skipLibCheck','--outDir',out],{cwd:root,stdio:'inherit'});
  const {fullRange,validateRange,moveHandle,timeAtPosition,formatTime,MAX_DURATION_MS}=require(path.join(out,'trimRange.js'));
  const full=Object.freeze(fullRange(12000));
  const tests={
    full:()=>assert.deepEqual(full,{startMs:0,endMs:12000}),
    start:()=>assert.deepEqual(moveHandle(full,'start',4000,12000),{startMs:4000,endMs:12000}),
    end:()=>assert.deepEqual(moveHandle(full,'end',8000,12000),{startMs:0,endMs:8000}),
    preventCrossing:()=>{assert.equal(moveHandle(full,'start',14000,12000).startMs,11750);assert.equal(moveHandle(full,'end',-2000,12000).endMs,250);},
    clamp:()=>{assert.deepEqual(moveHandle(full,'start',-100,12000),full);assert.deepEqual(moveHandle(full,'end',14000,12000),full);},
    geometry:()=>{assert.equal(timeAtPosition(100,300,12000),4000);assert.equal(timeAtPosition(-5,300,12000),0);assert.equal(timeAtPosition(301,300,12000),12000);},
    rounding:()=>assert.equal(moveHandle(full,'start',500.6,12000).startMs,501),
    invalid:()=>{for(const d of [0,-1,NaN,Infinity,10.5,MAX_DURATION_MS+1])assert.throws(()=>fullRange(d));assert.throws(()=>validateRange({startMs:10,endMs:10},12000));assert.throws(()=>validateRange({startMs:0,endMs:12001},12000));assert.throws(()=>moveHandle(full,'start',NaN,12000));assert.throws(()=>timeAtPosition(100,0,12000));},
    shortVideo:()=>assert.deepEqual(moveHandle(fullRange(100),'start',99,100),{startMs:0,endMs:100}),
    immutable:()=>{moveHandle(full,'start',2000,12000);assert.deepEqual(full,{startMs:0,endMs:12000});},
    formatting:()=>{assert.equal(formatTime(65001),'1:05.001');assert.equal(formatTime(0),'0:00.000');},
    randomized:()=>{let r=full;let seed=1234;for(let i=0;i<3000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=(seed/2**32)*20000-4000;r=moveHandle(r,i%2?'start':'end',x,12000);validateRange(r,12000);assert.ok(r.endMs-r.startMs>=250);}},
  };
  for(const [name,fn] of Object.entries(tests)){fn();console.log(`PASS ${name}`);}
  console.log(`${Object.keys(tests).length}/12 trim logic tests passed.`);
}finally{rmSync(out,{recursive:true,force:true});}
