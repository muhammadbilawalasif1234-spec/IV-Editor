'use strict';
const http=require('node:http');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {validate,generate}=require('./provider.cjs');
const day=()=>new Date().toISOString().slice(0,10);
function createServer({token,provider,ledger,maxDaily=3,mode='live'}) {
  if(!/^[a-f0-9]{64}$/.test(token))throw Error('Invalid session token.');
  let latest=null;
  const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
  const status=()=>latest?{id:latest.id,state:latest.state,error:latest.error,mode}:null;
  function reserve(){
    let count=0;
    if(fs.existsSync(ledger)){const old=JSON.parse(fs.readFileSync(ledger,'utf8'));if(typeof old.day!=='string'||!Number.isSafeInteger(old.count)||old.count<0)throw Error('Invalid quota ledger.');if(old.day===day())count=old.count;}
    if(count>=maxDaily)return false;
    fs.writeFileSync(ledger+'.tmp',JSON.stringify({day:day(),count:count+1}),{mode:0o600});fs.renameSync(ledger+'.tmp',ledger);return true;
  }
  return http.createServer(async(req,res)=>{
    const auth=Buffer.from(req.headers.authorization||'');const expected=Buffer.from(`Bearer ${token}`);
    if(auth.length!==expected.length||!crypto.timingSafeEqual(auth,expected)){json(res,401,{error:'Invalid session token.'});return;}
    try{
      if(req.method==='GET'&&req.url==='/latest'){json(res,200,{job:status()});return;}
      if(req.method==='POST'&&req.url==='/jobs'){
        let size=0;const chunks=[];
        for await(const chunk of req){size+=chunk.length;if(size>5*1024*1024){json(res,413,{error:'Request too large.'});return;}chunks.push(chunk);}
        let p;try{p=validate(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch(e){json(res,400,{error:e.message});return;}
        if(latest?.state==='running'){json(res,409,{error:'A job is already running. Recover latest job.'});return;}
        if(!reserve()){json(res,429,{error:'Daily submission limit reached (UTC).'});return;}
        const job={id:crypto.randomUUID(),state:'running'};latest=job;
        json(res,202,{job:status()});
        Promise.resolve().then(()=>provider(p)).then(video=>{job.video=video;job.state='ready';}).catch(e=>{job.state='failed';job.error=String(e.message||'Generation failed.').slice(0,300);});
        return;
      }
      const m=/^\/jobs\/([a-f0-9-]{36})(\/video)?$/.exec(req.url||'');
      if(req.method==='GET'&&m&&latest?.id===m[1]){
        if(!m[2]){json(res,200,{job:status()});return;}
        if(latest.state!=='ready'){json(res,409,{error:'Video is not ready.'});return;}
        const b=latest.video;let start=0,end=b.length-1,code=200;
        if(req.headers.range){const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);if(range){start=Number(range[1]);end=range[2]?Math.min(end,Number(range[2])):end;}else{const suffix=/^bytes=-(\d+)$/.exec(req.headers.range);if(suffix)start=Math.max(0,b.length-Number(suffix[1]));else start=b.length;}
          if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=b.length){res.writeHead(416,{'Content-Range':`bytes */${b.length}`});res.end();return;}code=206;
        }
        const headers={'Content-Type':'video/mp4','Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'no-store'};
        if(code===206)headers['Content-Range']=`bytes ${start}-${end}/${b.length}`;
        res.writeHead(code,headers);res.end(b.subarray(start,end+1));return;
      }
      json(res,404,{error:'Job not found. Recover latest job or check server.'});
    }catch(e){if(!res.headersSent)json(res,500,{error:'Server request failed. Check local server configuration.'});else res.destroy();}
  });
}
if(require.main===module){
  const fixture=process.env.IV_TEST_FIXTURE;
  const key=process.env.GEMINI_API_KEY;
  if(!fixture&&!key){console.error('Set GEMINI_API_KEY first (or IV_TEST_FIXTURE for offline integration testing).');process.exit(1);}
  const token=crypto.randomBytes(32).toString('hex');
  const ledger=path.join(__dirname,fixture?'.fixture-quota.json':'.quota.json');
  const provider=fixture?async()=>{const b=fs.readFileSync(fixture);if(b.length>64*1024*1024||b.toString('ascii',4,8)!=='ftyp')throw Error('Invalid test MP4.');return b;}:p=>generate(p,key);
  const server=createServer({token,provider,ledger,mode:fixture?'fixture':'live'});
  server.listen(8787,'127.0.0.1',()=>{console.log(fixture?'FIXTURE TEST MODE — no AI requests or charges.':'LIVE PAID AI MODE — max 3 submissions per UTC day.');console.log('USB development token (enter in app): '+token);});
}
module.exports={createServer};
