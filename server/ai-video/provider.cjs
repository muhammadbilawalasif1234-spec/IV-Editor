'use strict';
const API = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MAX_VIDEO = 64 * 1024 * 1024;
const MODEL = 'gemini-omni-1.2-flash';
function validate(body) {
  if (!body || typeof body !== 'object' || typeof body.prompt !== 'string') throw Error('Enter a prompt.');
  const prompt = body.prompt.trim();
  if (prompt.length < 5 || prompt.length > 1000) throw Error('Prompt must be 5–1000 characters.');
  if (![3,5,8].includes(body.duration) || !['16:9','9:16'].includes(body.aspect) || !['360p','720p'].includes(body.resolution)) throw Error('Invalid video settings.');
  let image;
  if (body.image !== undefined && body.image !== null) {
    const {data,mime} = body.image;
    if (!['image/jpeg','image/png'].includes(mime) || typeof data !== 'string' || data.length > 4*1024*1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data) || data.length%4 !== 0) throw Error('Choose a JPEG or PNG under 3 MiB.');
    const b=Buffer.from(data,'base64');
    if (b.toString('base64') !== data || (mime==='image/jpeg' ? b.length<3 || b[0]!==255 || b[1]!==216 || b[2]!==255 : !b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))) throw Error('Invalid image data.');
    image={data,mime};
  }
  return {prompt,duration:body.duration,aspect:body.aspect,resolution:body.resolution,image};
}
function requestBody(p) {
  return {model:MODEL,input:p.image ? [{type:'image',data:p.image.data,mime_type:p.image.mime},{type:'text',text:p.prompt}] : p.prompt,response_format:{type:'video',duration:`${p.duration}s`,aspect_ratio:p.aspect,resolution:p.resolution}};
}
function extractVideo(r) {
  const contents=(r.steps||[]).filter(s=>s.type==='model_output').flatMap(s=>s.content||[]);
  const item=contents.find(c=>c.type==='video' && c.mime_type==='video/mp4' && typeof c.data==='string');
  if (!item || item.data.length>Math.ceil(MAX_VIDEO/3)*4) throw Error('Provider did not return a supported inline MP4.');
  const video=Buffer.from(item.data,'base64');
  if(video.length<12||video.length>MAX_VIDEO||video.toString('ascii',4,8)!=='ftyp') throw Error('Invalid provider MP4.');
  return video;
}
async function readJson(response) {
  if(!response.ok) throw Error(`Provider HTTP ${response.status}. Check billing, model access and prompt safety.`);
  const chunks=[];let total=0;
  for await(const chunk of response.body){total+=chunk.length;if(total>96*1024*1024)throw Error('Provider response too large.');chunks.push(chunk);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
async function generate(p,key,fetcher=fetch) {
  const headers={'x-goog-api-key':key,'Content-Type':'application/json'};
  const opts={headers,redirect:'error',signal:AbortSignal.timeout(10*60*1000)};
  // One POST only. Do not retry billable requests after ambiguous network failures.
  let r=await readJson(await fetcher(API,{...opts,method:'POST',body:JSON.stringify(requestBody(p))}));
  for(let i=0; ['in_progress','queued','pending','running'].includes(r.status) && i<60;i++){
    if(typeof r.id!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(r.id))throw Error('Invalid provider interaction ID.');
    await new Promise(resolve=>setTimeout(resolve,5000));
    r=await readJson(await fetcher(`${API}/${r.id}`,opts));
  }
  if(r.status!=='completed')throw Error('Generation did not complete. Check provider account; do not automatically retry.');
  return extractVideo(r);
}
module.exports={validate,requestBody,extractVideo,generate,MODEL};
