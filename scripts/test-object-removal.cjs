const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'iv-object-'));
try{
 const root=path.resolve(__dirname,'..'),tsc=process.env.TSC_JS||require.resolve('typescript/bin/tsc',{paths:[root]});
 const major=Number(cp.execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'}).match(/\d+/)[0]);
 cp.execFileSync(process.execPath,[tsc,...(major>=6?['--ignoreConfig']:[]),'--target','ES2020','--module','Node16','--moduleResolution','Node16','--strict','--skipLibCheck','--outDir',dir,path.join(root,'src/features/photo-editor/domain/photoOperations.ts')],{stdio:'inherit'});
 const {maskGrid,blankMask,paintSegment,maskRuns,objectRemovalOperation,validateObjectRemoval,supportsObjectRemoval}=require(path.join(dir,'objectRemoval.js'));
 const {outputSize,initialHistory,append,undo,redo}=require(path.join(dir,'photoOperations.js'));
 const s={width:800,height:600},g=maskGrid(s),zero=blankMask(s),p={x:30,y:30},marked=paintSegment(zero,g,p,p,4,false),op=objectRemovalOperation(s,marked);
 let n=0;function test(name,fn){fn();n++;console.log('PASS '+name);}
 test('landscape and portrait grid',()=>{assert.deepEqual(g,{width:96,height:72});assert.deepEqual(maskGrid({width:600,height:800}),{width:72,height:96});});
 test('tap and immutable brush',()=>{assert.equal(zero.reduce((a,b)=>a+b,0),0);assert.equal(marked[30*g.width+30],1);});
 test('continuous stroke',()=>{const m=paintSegment(zero,g,{x:1,y:10},{x:80,y:10},2,false);for(let x=1;x<80;x++)assert.equal(m[10*g.width+x],1);});
 test('restore selection',()=>assert.deepEqual(paintSegment(marked,g,p,p,4,true),zero));
 test('edge clipping',()=>{const m=paintSegment(zero,g,{x:-2,y:-2},{x:2,y:2},5,false);assert.equal(m[0],1);assert.equal(m.length,zero.length);});
 test('runs match raster',()=>{const reconstructed=blankMask(s);for(const r of maskRuns(marked,g))reconstructed.fill(1,r.y*g.width+r.x,r.y*g.width+r.x+r.length);assert.deepEqual(reconstructed,marked);});
 test('empty and excessive mask',()=>{assert.throws(()=>objectRemovalOperation(s,zero));assert.throws(()=>objectRemovalOperation(s,zero.slice().fill(1)));});
 test('invalid dimensions and mask',()=>{assert.throws(()=>validateObjectRemoval({...op,cols:3},s));assert.throws(()=>validateObjectRemoval({...op,mask:'x'+op.mask.slice(1)},s));assert.throws(()=>validateObjectRemoval(op,{width:600,height:800}));});
 test('size limits',()=>{assert.equal(supportsObjectRemoval({width:1024,height:64}),true);assert.equal(supportsObjectRemoval({width:1025,height:64}),false);assert.equal(supportsObjectRemoval({width:63,height:100}),false);});
 test('geometry and history',()=>{assert.deepEqual(outputSize(s,[op]),s);const h=append(initialHistory(),op,s);assert.deepEqual(redo(undo(h)).present,[op]);assert.deepEqual(outputSize(s,[op,{type:'rotate',degrees:90}]),{width:600,height:800});});
 console.log(`${n}/10 object removal logic tests passed.`);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
