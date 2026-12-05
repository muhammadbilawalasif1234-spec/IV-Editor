const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=mkdtempSync(path.join(tmpdir(),'iv-ai-video-'));
try {
 const tsc=process.env.TIMELINE_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
 const major=Number(execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'}).match(/Version (\d+)/)[1]);
 execFileSync(process.execPath,[tsc,...(major>=6?['--ignoreConfig']:[]),'src/features/video-editor/domain/aiVideoPlan.ts','--strict','--target','ES2020','--module','commonjs','--skipLibCheck','--outDir',out],{cwd:root,stdio:'inherit'});
 const {aiVideoPlan,initialAiRange}=require(path.join(out,'aiVideoPlan.js'));
 const tests={
  default:()=>assert.deepEqual(initialAiRange(12000),{startMs:0,endMs:3000}),
  short:()=>assert.deepEqual(initialAiRange(1500),{startMs:0,endMs:1500}),
  full:()=>assert.deepEqual(aiVideoPlan({startMs:0,endMs:3000},12000),{startMs:0,endMs:3000,frames:30,fps:10}),
  offset:()=>assert.deepEqual(aiVideoPlan({startMs:4000,endMs:6000},12000),{startMs:4000,endMs:6000,frames:20,fps:10}),
  rounding:()=>assert.deepEqual(aiVideoPlan({startMs:17,endMs:1999},12000),{startMs:17,endMs:1917,frames:19,fps:10}),
  minimum:()=>assert.equal(aiVideoPlan({startMs:0,endMs:1000},1000).frames,10),
  invalid:()=>{for(const r of [{startMs:0,endMs:999},{startMs:0,endMs:3001},{startMs:-1,endMs:1000},{startMs:0,endMs:12001},{startMs:2.5,endMs:2000}])assert.throws(()=>aiVideoPlan(r,12000));},
  randomized:()=>{let seed=17;const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;for(let i=0;i<5000;i++){let a=next()%10000,d=1000+next()%2001;let p=aiVideoPlan({startMs:a,endMs:a+d},15000);assert.ok(p.frames>=10&&p.frames<=30);assert.equal(p.endMs-p.startMs,p.frames*100);assert.ok(p.endMs<=a+d&&a+d-p.endMs<100);}}
 };
 for(const [name,fn] of Object.entries(tests)){fn();console.log('PASS '+name);}
 console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} AI video tests passed.`);
} finally {rmSync(out,{recursive:true,force:true});}
