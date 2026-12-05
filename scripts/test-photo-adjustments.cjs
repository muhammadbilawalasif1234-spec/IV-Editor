const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const dir=mkdtempSync(path.join(tmpdir(),'iv-adjust-'));
try {
  const compiler=process.env.PHOTO_TSC || require.resolve('typescript/bin/tsc',{paths:[root]});
  const version=execFileSync(process.execPath,[compiler,'--version'],{encoding:'utf8'});
  const major=Number(version.match(/Version (\d+)/)?.[1]);
  execFileSync(process.execPath,[compiler,...(major>=6?['--ignoreConfig']:[]),'src/features/photo-editor/domain/photoOperations.ts','--strict','--target','ES2020','--module','Node16','--moduleResolution','Node16','--skipLibCheck','--outDir',dir],{cwd:root,stdio:'inherit'});
  const {neutralAdjustments,enhancementPreset,validateAdjustments,isNeutral,sliderValue,ADJUSTMENT_TOOLS}=require(path.join(dir,'adjustments.js'));
  const {outputSize,initialHistory,append,undo,redo,reset}=require(path.join(dir,'photoOperations.js'));
  const size={width:800,height:600}; const op={type:'adjust',values:{...neutralAdjustments(),brightness:40}};
  const tests={
    neutral:()=>{assert.ok(isNeutral(neutralAdjustments()));validateAdjustments(neutralAdjustments());},
    preset:()=>{validateAdjustments(enhancementPreset());assert.ok(!isNeutral(enhancementPreset()));},
    allRanges:()=>{for(const {key,min} of ADJUSTMENT_TOOLS){validateAdjustments({...neutralAdjustments(),[key]:min});validateAdjustments({...neutralAdjustments(),[key]:100});assert.throws(()=>validateAdjustments({...neutralAdjustments(),[key]:min-1}));assert.throws(()=>validateAdjustments({...neutralAdjustments(),[key]:101}));}},
    invalid:()=>{for(const value of [NaN,Infinity,0.5,'1',null])assert.throws(()=>validateAdjustments({...neutralAdjustments(),brightness:value}));assert.throws(()=>validateAdjustments({}));},
    dimensions:()=>assert.deepEqual(outputSize(size,[op]),size),
    mixedOperations:()=>assert.deepEqual(outputSize(size,[op,{type:'rotate',degrees:90},{type:'crop',x:10,y:20,width:200,height:300},op]),{width:200,height:300}),
    history:()=>{const a=initialHistory();const b=append(a,op,size);assert.deepEqual(a.present,[]);assert.deepEqual(undo(b).present,[]);assert.deepEqual(redo(undo(b)).present,[op]);assert.deepEqual(reset(b).present,[]);assert.equal(b.past.length,1);},
    sliderSigned:()=>{assert.equal(sliderValue(0,200,-100),-100);assert.equal(sliderValue(100,200,-100),0);assert.equal(sliderValue(200,200,-100),100);},
    sliderPositive:()=>{assert.equal(sliderValue(0,200,0),0);assert.equal(sliderValue(100,200,0),50);assert.equal(sliderValue(200,200,0),100);},
    sliderBounds:()=>{assert.equal(sliderValue(-100,200,-100),-100);assert.equal(sliderValue(1000,200,0),100);assert.equal(sliderValue(1,0,0),0);},
  };
  for(const [name,test] of Object.entries(tests)){test();console.log('PASS',name);}
  console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} adjustment logic tests passed.`);
} finally {rmSync(dir,{recursive:true,force:true});}
