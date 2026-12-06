const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),out=mkdtempSync(path.join(os.tmpdir(),'iv-ar-photo-'));
try {
 const tsc=process.env.TIMELINE_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
 const major=Number(execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'}).match(/Version (\d+)/)[1]);
 execFileSync(process.execPath,[tsc,...(major>=6?['--ignoreConfig']:[]),'src/features/media-picker/arPhotoResult.ts','--strict','--target','ES2020','--module','commonjs','--skipLibCheck','--outDir',out],{cwd:root,stdio:'inherit'});
 const {parseArPhotoResult:parse}=require(path.join(out,'features/media-picker/arPhotoResult.js'));
 const sample={uri:'content://media/external_primary/images/media/12',fileName:'IVEditor_AR_12345678-1234-1234-1234-123456789abc.jpg',mimeType:'image/jpeg',width:720,height:960};
 const valid=(patch={})=>parse(JSON.stringify({...sample,...patch}));
 const tests={cancel:()=>assert.equal(parse(''),null),gallery:()=>assert.deepEqual(valid(),{kind:'photo',...sample}),legacy:()=>assert.equal(valid({uri:'file:///storage/emulated/0/Pictures/IVEditor/IVEditor_AR_abc.jpg'}).kind,'photo'),malformed:()=>{for(const v of ['{}','null','not json','[]','true',undefined])assert.throws(()=>parse(v));},uri:()=>{for(const uri of ['https://example.com/img.jpg','content://other/path','',42])assert.throws(()=>valid({uri}));},mime:()=>assert.throws(()=>valid({mimeType:'video/mp4'})),name:()=>{for(const fileName of ['../../test.jpg','other.jpg','IVEditor_AR_abc.png'])assert.throws(()=>valid({fileName}));},dimensions:()=>{for(const width of [0,-1,1.5,'720',null,100000])assert.throws(()=>valid({width}));assert.throws(()=>valid({height:0}));assert.throws(()=>valid({width:8193,height:1}));},maxPixels:()=>{assert.equal(valid({width:4000,height:3000}).width,4000);assert.throws(()=>valid({width:4001,height:3000}));},oversize:()=>assert.throws(()=>parse('x'.repeat(8193)))};
 for(const [name,test] of Object.entries(tests)){test();console.log('PASS '+name)}
 console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} AR photo result tests passed.`);
} finally {rmSync(out,{recursive:true,force:true});}
