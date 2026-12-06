const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),out=mkdtempSync(path.join(os.tmpdir(),'iv-ar-video-'));
try {
 const tsc=process.env.TIMELINE_TSC||require.resolve('typescript/bin/tsc',{paths:[root]});
 const major=Number(execFileSync(process.execPath,[tsc,'--version'],{encoding:'utf8'}).match(/Version (\d+)/)[1]);
 execFileSync(process.execPath,[tsc,...(major>=6?['--ignoreConfig']:[]),'src/features/media-picker/arMediaResult.ts','--strict','--target','ES2020','--module','commonjs','--skipLibCheck','--outDir',out],{cwd:root,stdio:'inherit'});
 const {parseArMediaResult:parse}=require(path.join(out,'features/media-picker/arMediaResult.js'));
 const sample={uri:'content://media/external_primary/video/media/12',fileName:'IVEditor_AR_12345678-1234-1234-1234-123456789abc.mp4',mimeType:'video/mp4',width:540,height:960,durationMs:3000};
 const valid=(patch={})=>parse(JSON.stringify({...sample,...patch}));
 const tests={cancel:()=>assert.equal(parse(''),null),video:()=>assert.deepEqual(valid(),{kind:'video',...sample}),photo:()=>assert.equal(valid({fileName:'IVEditor_AR_abc.jpg',mimeType:'image/jpeg'}).kind,'photo'),legacy:()=>assert.equal(valid({uri:'file:///storage/emulated/0/Movies/IVEditor/IVEditor_AR_abc.mp4'}).kind,'video'),malformed:()=>{for(const v of ['{}','null','not json','[]','true',undefined])assert.throws(()=>parse(v));},uri:()=>{for(const uri of ['https://example.com/vid.mp4','content://other/path','',42])assert.throws(()=>valid({uri}));},mime:()=>assert.throws(()=>valid({mimeType:'video/webm'})),name:()=>{for(const fileName of ['../../test.mp4','other.mp4','IVEditor_AR_abc.jpg'])assert.throws(()=>valid({fileName}));},dimensions:()=>{for(const width of [0,31,961,1.5,'720',null])assert.throws(()=>valid({width}));assert.throws(()=>valid({height:0}));},duration:()=>{for(const durationMs of [899,5501,1.2,'3000',null])assert.throws(()=>valid({durationMs}));assert.equal(valid({durationMs:900}).durationMs,900);assert.equal(valid({durationMs:5500}).durationMs,5500);},oversize:()=>assert.throws(()=>parse('x'.repeat(8193)))};
 for(const [name,test] of Object.entries(tests)){test();console.log('PASS '+name)}
 console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} AR video result tests passed.`);
} finally {rmSync(out,{recursive:true,force:true});}
