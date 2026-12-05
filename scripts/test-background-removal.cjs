const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'iv-background-'));
try {
 const root=path.resolve(__dirname,'..'),tsc=process.env.TSC_JS||require.resolve('typescript/bin/tsc',{paths:[root]});
 const major=Number(cp.execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'}).match(/\d+/)[0]);
 cp.execFileSync(process.execPath,[tsc,...(major>=6?['--ignoreConfig']:[]),'--target','ES2020','--module','Node16','--moduleResolution','Node16','--strict','--skipLibCheck','--outDir',dir,path.join(root,'src/features/photo-editor/domain/photoOperations.ts')],{stdio:'inherit'});
 const {validateBackground,BACKGROUND_COLORS}=require(path.join(dir,'backgroundRemoval.js'));
 const {outputSize,initialHistory,append,undo,redo,reset}=require(path.join(dir,'photoOperations.js'));
 const size={width:800,height:600},cut={type:'aiBackground',mode:'transparent'},color={type:'aiBackground',mode:'color',color:'#16A34A'},image={type:'aiBackground',mode:'image',backgroundId:'12345678-abcd-1234-abcd-123456789abc'};
 let n=0;function test(name,fn){fn();n++;console.log('PASS '+name);}
 test('transparent',()=>assert.deepEqual(outputSize(size,[cut]),size));
 test('color presets',()=>BACKGROUND_COLORS.forEach(c=>validateBackground({...color,color:c})));
 test('custom image',()=>assert.deepEqual(outputSize(size,[image]),size));
 test('bad color',()=>['red','#000','#GGGGGG','#AA112233','../'].forEach(c=>assert.throws(()=>validateBackground({...color,color:c}))));
 test('bad ID',()=>['../foo','123','file:///etc/passwd',''].forEach(backgroundId=>assert.throws(()=>validateBackground({...image,backgroundId}))));
 test('bad mode',()=>assert.throws(()=>validateBackground({type:'aiBackground',mode:'unknown'})));
 test('crop and rotate',()=>assert.deepEqual(outputSize(size,[cut,{type:'crop',x:100,y:100,width:300,height:200},{type:'rotate',degrees:90}]),{width:200,height:300}));
 test('AI upscale then removal',()=>assert.deepEqual(outputSize({width:320,height:240},[{type:'aiUpscale'},cut]),{width:960,height:720}));
 test('history',()=>{const h=append(initialHistory(),image,size);assert.deepEqual(redo(undo(h)).present,[image]);assert.deepEqual(reset(h).present,[]);});
 test('operation limit',()=>assert.throws(()=>outputSize(size,Array.from({length:41},()=>cut))));
 console.log(`${n}/10 background logic tests passed.`);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
