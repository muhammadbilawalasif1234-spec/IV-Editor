const {execFileSync}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const dir=mkdtempSync(path.join(tmpdir(),'iv-crop-'));
try {
  const compiler=process.env.PHOTO_TSC || require.resolve('typescript/bin/tsc',{paths:[root]});
  const version=execFileSync(process.execPath,[compiler,'--version'],{encoding:'utf8'});
  const major=Number(version.match(/Version (\d+)/)?.[1]);
  execFileSync(process.execPath,[compiler,...(major>=6?['--ignoreConfig']:[]),'src/features/photo-editor/domain/cropGeometry.ts','--strict','--target','ES2020','--module','Node16','--moduleResolution','Node16','--skipLibCheck','--outDir',dir],{cwd:root,stdio:'inherit'});
  const {containFrame,dragCrop,fullCrop,toCropOperation}=require(path.join(dir,'cropGeometry.js'));
  const {outputSize,append,undo,redo,initialHistory}=require(path.join(dir,'photoOperations.js'));
  const img={width:800,height:600}; const frame={width:400,height:300};
  const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
  const half={left:0,top:0,right:0.5,bottom:0.5};
  const inner={left:0.25,top:0.25,right:0.75,bottom:0.75};
  const tests={
    landscapeFit:()=>assert.deepEqual(containFrame({width:440,height:500},img),{x:20,y:100,width:400,height:300}),
    portraitFit:()=>assert.deepEqual(containFrame({width:440,height:440},{width:600,height:800}),{x:70,y:20,width:300,height:400}),
    noLayout:()=>assert.deepEqual(containFrame({width:0,height:0},img),{x:0,y:0,width:0,height:0}),
    fullImage:()=>assert.deepEqual(toCropOperation(fullCrop(),img),{type:'crop',x:0,y:0,width:800,height:600}),
    quadrant:()=>assert.deepEqual(toCropOperation(half,img),{type:'crop',x:0,y:0,width:400,height:300}),
    lowerRightDrag:()=>assert.deepEqual(toCropOperation(dragCrop(fullCrop(),'se',-200,-150,frame),img),toCropOperation(half,img)),
    upperLeftDrag:()=>assert.deepEqual(toCropOperation(dragCrop(fullCrop(),'nw',200,150,frame),img),{type:'crop',x:400,y:300,width:400,height:300}),
    move:()=>assert.deepEqual(toCropOperation(dragCrop(half,'move',100,75,frame),img),{type:'crop',x:200,y:150,width:400,height:300}),
    moveBounds:()=>assert.deepEqual(dragCrop(half,'move',999,999,frame),{left:0.5,top:0.5,right:1,bottom:1}),
    edgeOnly:()=>{const c=dragCrop(inner,'e',40,80,frame);approx(c.right,0.85);assert.equal(c.top,inner.top);assert.equal(c.bottom,inner.bottom);},
    minSize:()=>{const c=dragCrop(fullCrop(),'nw',999,999,frame);approx((c.right-c.left)*400,48);approx((c.bottom-c.top)*300,48);},
    bounds:()=>assert.deepEqual(dragCrop(inner,'nw',-999,-999,frame),{...inner,left:0,top:0}),
    tinyImage:()=>assert.deepEqual(toCropOperation({left:.6,top:.6,right:.7,bottom:.7},{width:1,height:1}),{type:'crop',x:0,y:0,width:1,height:1}),
    rotated:()=>{const size=outputSize(img,[{type:'rotate',degrees:90}]);assert.deepEqual(toCropOperation(half,size),{type:'crop',x:0,y:0,width:300,height:400});},
    invalid:()=>assert.throws(()=>toCropOperation({...half,left:-1},img)),
    history:()=>{const h=append(initialHistory(),toCropOperation(half,img),img);assert.deepEqual(outputSize(img,h.present),{width:400,height:300});assert.deepEqual(undo(h).present,[]);assert.deepEqual(redo(undo(h)).present,h.present);},
    allHandles:()=>{let c=fullCrop();let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const handles=['move','n','s','e','w','nw','ne','sw','se'];for(let i=0;i<2000;i++){c=dragCrop(c,handles[i%9],(rnd()-.5)*1000,(rnd()-.5)*1000,frame);const op=toCropOperation(c,img);outputSize(img,[op]);assert.ok(c.left>=0&&c.top>=0&&c.right<=1&&c.bottom<=1);}}
  };
  for(const [name,test] of Object.entries(tests)){test();console.log('PASS',name);}
  console.log(`${Object.keys(tests).length}/${Object.keys(tests).length} visual crop tests passed.`);
} finally {rmSync(dir,{recursive:true,force:true});}
