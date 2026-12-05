const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const cp=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'iv-ai-test-'));
try {
 const root=path.resolve(__dirname,'..');const tsc=process.env.TSC_JS||require.resolve('typescript/bin/tsc',{paths:[root]});
 const version=cp.execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'});
 cp.execFileSync(process.execPath,[tsc,...(Number(version.match(/\d+/)[0])>=6?['--ignoreConfig']:[]),'--target','ES2020','--module','Node16','--moduleResolution','Node16','--strict','--skipLibCheck','--outDir',dir,path.join(root,'src/features/photo-editor/domain/photoOperations.ts')],{stdio:'inherit'});
 const {aiUpscaleSize}=require(path.join(dir,'aiUpscale.js'));const ops=require(path.join(dir,'photoOperations.js'));
 let n=0; const test=(name,fn)=>{fn();n++;console.log('PASS '+name);};
 test('dimensions',()=>assert.deepEqual(aiUpscaleSize({width:320,height:240}),{width:960,height:720}));
 test('maximum',()=>assert.deepEqual(aiUpscaleSize({width:640,height:640}),{width:1920,height:1920}));
 test('invalid',()=>{for(const width of [0,641,1.2,NaN])assert.throws(()=>aiUpscaleSize({width,height:10}));});
 test('rotate',()=>assert.deepEqual(ops.outputSize({width:300,height:200},[{type:'rotate',degrees:90},{type:'aiUpscale'}]),{width:600,height:900}));
 test('crop before AI',()=>assert.deepEqual(ops.outputSize({width:1200,height:800},[{type:'crop',x:20,y:20,width:400,height:300},{type:'aiUpscale'}]),{width:1200,height:900}));
 test('crop after AI',()=>assert.deepEqual(ops.outputSize({width:300,height:200},[{type:'aiUpscale'},{type:'crop',x:500,y:200,width:100,height:200}]),{width:100,height:200}));
 test('history',()=>{let h=ops.append(ops.initialHistory(),{type:'aiUpscale'},{width:200,height:100});assert.equal(ops.undo(h).present.length,0);assert.deepEqual(ops.redo(ops.undo(h)).present,h.present);});
 test('oversize rejected',()=>assert.throws(()=>ops.outputSize({width:800,height:600},[{type:'aiUpscale'}])));
 console.log(`${n}/8 AI logic tests passed.`);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
