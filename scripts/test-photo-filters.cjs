const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const dir=mkdtempSync(path.join(tmpdir(),'iv-filters-'));
try {
 const compiler=process.env.PHOTO_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
 const version=execFileSync(process.execPath,[compiler,'--version'],{encoding:'utf8'});
 const major=Number(version.match(/Version (\d+)/)?.[1]);
 execFileSync(process.execPath,[compiler,...(major>=6?['--ignoreConfig']:[]),'src/features/photo-editor/domain/photoOperations.ts','--strict','--target','ES2020','--module','Node16','--moduleResolution','Node16','--skipLibCheck','--outDir',dir],{cwd:root,stdio:'inherit'});
 const {FILTERS,validateFilter,isIdentityFilter}=require(path.join(dir,'filters.js'));
 const {neutralAdjustments}=require(path.join(dir,'adjustments.js'));
 const {outputSize,initialHistory,append,undo,redo,reset}=require(path.join(dir,'photoOperations.js'));
 const size={width:800,height:600};const op={type:'filter',preset:'sepia',intensity:75};
 const tests={
  unique:()=>assert.equal(new Set(FILTERS.map(f=>f.id)).size,14),
  ranges:()=>{for(const f of FILTERS)for(const intensity of [0,1,50,100])validateFilter({type:'filter',preset:f.id,intensity});},
  bad:()=>{for(const intensity of [-1,101,NaN,Infinity,.3,'50'])assert.throws(()=>validateFilter({...op,intensity}));assert.throws(()=>validateFilter({...op,preset:'bad'}));assert.throws(()=>validateFilter(null));},
  identity:()=>{assert.ok(isIdentityFilter({...op,preset:'original'}));assert.ok(isIdentityFilter({...op,intensity:0}));assert.ok(!isIdentityFilter(op));},
  dimensions:()=>assert.deepEqual(outputSize(size,[op]),size),
  combined:()=>assert.deepEqual(outputSize(size,[{type:'adjust',values:neutralAdjustments()},op,{type:'rotate',degrees:90},{type:'crop',x:0,y:0,width:200,height:400}]),{width:200,height:400}),
  history:()=>{const h=append(initialHistory(),op,size);assert.deepEqual(h.present,[op]);assert.deepEqual(undo(h).present,[]);assert.deepEqual(redo(undo(h)).present,[op]);assert.deepEqual(reset(h).present,[]);},
  branch:()=>{const h=append(initialHistory(),op,size);const next=append(undo(h),{...op,preset:'cool'},size);assert.equal(next.future.length,0);},
  invalidHistory:()=>assert.throws(()=>append(initialHistory(),{...op,intensity:101},size)),
  serializable:()=>assert.deepEqual(JSON.parse(JSON.stringify(op)),op),
 };
 for(const [name,test] of Object.entries(tests)){test();console.log('PASS',name);}
 console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} filter logic tests passed.`);
}finally{rmSync(dir,{recursive:true,force:true});}
