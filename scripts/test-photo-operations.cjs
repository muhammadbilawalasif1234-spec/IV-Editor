const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const dir=mkdtempSync(path.join(tmpdir(),'iv-photo-'));
try {
  const compiler=process.env.PHOTO_TSC || require.resolve('typescript/bin/tsc',{paths:[root]});
  const version=execFileSync(process.execPath,[compiler,'--version'],{encoding:'utf8'});
  const major=Number(version.match(/Version (\d+)/)?.[1]);
  const configArgs=major>=6?['--ignoreConfig']:[];
  execFileSync(process.execPath,[compiler,...configArgs,'src/features/photo-editor/domain/photoOperations.ts','--strict','--target','ES2020','--module','Node16','--moduleResolution','Node16','--skipLibCheck','--outDir',dir],{cwd:root,stdio:'inherit'});
  const {initialHistory,append,undo,redo,reset,outputSize,integer,validateSize}=require(path.join(dir,'photoOperations.js'));
  const size={width:800,height:600};
  const rotate={type:'rotate',degrees:90};
  const crop={type:'crop',x:10,y:20,width:300,height:200};
  const resize={type:'resize',width:150,height:100};
  const tests={
    rotate:()=>assert.deepEqual(outputSize(size,[rotate]),{width:600,height:800}),
    flip:()=>assert.deepEqual(outputSize(size,[{type:'flip',axis:'horizontal'},{type:'flip',axis:'vertical'}]),size),
    crop:()=>assert.deepEqual(outputSize(size,[crop]),{width:300,height:200}),
    resize:()=>assert.deepEqual(outputSize(size,[resize]),{width:150,height:100}),
    combined:()=>assert.deepEqual(outputSize(size,[rotate,crop,resize]),{width:150,height:100}),
    bounds:()=>assert.throws(()=>outputSize(size,[{...crop,x:700}])),
    invalidSize:()=>{assert.throws(()=>validateSize({width:4000,height:4000}));assert.throws(()=>validateSize({width:0,height:10}));},
    invalidInput:()=>{for(const s of ['','-1','1.5','abc','1e3'])assert.throws(()=>integer(s,'X'));assert.equal(integer(' 100 ','Width',1),100);},
    history:()=>{const a=initialHistory();const b=append(a,rotate,size);const c=append(b,crop,size);assert.deepEqual(undo(c).present,[rotate]);assert.deepEqual(redo(undo(c)).present,c.present);assert.deepEqual(a.present,[]);},
    reset:()=>{const h=append(initialHistory(),rotate,size);assert.deepEqual(reset(h).present,[]);assert.deepEqual(undo(reset(h)).present,[rotate]);},
    branch:()=>{const h=undo(append(initialHistory(),rotate,size));assert.equal(append(h,crop,size).future.length,0);},
    limits:()=>assert.throws(()=>outputSize(size,Array(41).fill(rotate)))
  };
  for(const [name,test] of Object.entries(tests)){test();console.log('PASS',name);}
  console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} photo operation tests passed.`);
} finally {rmSync(dir,{recursive:true,force:true});}
