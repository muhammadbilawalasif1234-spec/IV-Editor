'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {validate,requestBody,extractVideo,generate}=require('./provider.cjs');const {createServer}=require('./server.cjs');
const p={prompt:'A small paper boat on a stream',duration:3,aspect:'16:9',resolution:'360p'};
const b=Buffer.from('000000146674797069736f6d00000000','hex');
const response={status:'completed',steps:[{type:'model_output',content:[{type:'video',mime_type:'video/mp4',data:b.toString('base64')}]}]};
test('valid text request',()=>assert.equal(validate(p).prompt,p.prompt));
test('reject invalid prompt and settings',()=>{for(const patch of [{prompt:'a'},{duration:15},{aspect:'1:1'},{resolution:'4k'},{prompt:'x'.repeat(1001)}])assert.throws(()=>validate({...p,...patch}));});
test('image input signature and shape',()=>{const data=Buffer.from([255,216,255,10]).toString('base64');const a=validate({...p,image:{data,mime:'image/jpeg'}});assert.deepEqual(requestBody(a).input[0],{type:'image',data,mime_type:'image/jpeg'});assert.throws(()=>validate({...p,image:{data,mime:'image/png'}}));});
test('exact provider settings',()=>assert.deepEqual(requestBody(validate(p)).response_format,{type:'video',duration:'3s',aspect_ratio:'16:9',resolution:'360p'}));
test('raw REST MP4 extraction',()=>assert.deepEqual(extractVideo(response),b));
test('reject missing and invalid video',()=>{assert.throws(()=>extractVideo({steps:[]}));assert.throws(()=>extractVideo({steps:[{type:'model_output',content:[{type:'video',mime_type:'video/mp4',data:'YWJjZA=='}]}]}));});
test('provider request sends one authenticated POST',async()=>{let calls=0;const out=await generate(validate(p),'secret',async(url,o)=>{calls++;assert.equal(o.method,'POST');assert.equal(o.headers['x-goog-api-key'],'secret');assert.equal(JSON.parse(o.body).model,'gemini-omni-1.2-flash');return new Response(JSON.stringify(response));});assert.equal(calls,1);assert.deepEqual(out,b);});
test('provider HTTP failure does not retry',async()=>{let calls=0;await assert.rejects(generate(validate(p),'secret',async()=>{calls++;return new Response('{}',{status:429});}),/429/);assert.equal(calls,1);});
test('server auth, validation, running guard, polling, download ranges, quota persistence',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'iv47-'));const ledger=path.join(dir,'quota');const token='a'.repeat(64);let resolve;const server=createServer({token,ledger,maxDaily:1,mode:'fixture',provider:()=>new Promise(r=>resolve=r)});
 try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;const headers={Authorization:`Bearer ${token}`,'Content-Type':'application/json'};const post=(body)=>fetch(base+'/jobs',{method:'POST',headers,body:JSON.stringify(body)});const get=(p,h={})=>fetch(base+p,{headers:{...headers,...h}});
 assert.equal((await fetch(base+'/latest')).status,401);assert.equal((await post({...p,duration:100})).status,400);assert.equal((await get('/latest')).status,200);
 const r=await post(p);assert.equal(r.status,202);const {job}=await r.json();assert.equal(job.state,'running');assert.equal(job.mode,'fixture');assert.equal((await post(p)).status,409);resolve(b);await new Promise(r=>setImmediate(r));
 assert.equal((await (await get(`/jobs/${job.id}`)).json()).job.state,'ready');const v=await get(`/jobs/${job.id}/video`);assert.equal(v.status,200);assert.deepEqual(Buffer.from(await v.arrayBuffer()),b);
 const part=await get(`/jobs/${job.id}/video`,{Range:'bytes=4-7'});assert.equal(part.status,206);assert.equal(await part.text(),'ftyp');assert.equal((await get(`/jobs/${job.id}/video`,{Range:'bytes=999-1000'})).status,416);
 assert.equal((await post(p)).status,429);assert.equal(JSON.parse(fs.readFileSync(ledger)).count,1);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
});
