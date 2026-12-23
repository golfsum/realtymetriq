'use strict';
const C=require('./core');
function validateRequest(req,max=6*1024*1024){
 if(!['GET','HEAD','POST','PUT'].includes(req.method))throw C.error(405,'Method not allowed.');
 if(['POST','PUT'].includes(req.method)){
  const n=Number(req.get('Content-Length')||0);
  if(n>max||req.rawBody?.length>max)throw C.error(413,'Request too large.');
  if(!/^application\/json(?:\s*;|$)/i.test(req.get('Content-Type')||''))throw C.error(415,'JSON request required.');
  if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))throw C.error(400,'Invalid request body.');
 }
}
// Bounded best-effort per-instance safety valve. Not a distributed IP firewall.
// No raw IPs or fingerprinting, no persistent identifiers in public analytics.
function limiter({maxKeys=4000,windowMs=60000,now=()=>Date.now()}={}){
 const buckets=new Map();let minute=-1;
 return (key,limit)=>{
  const bucket=Math.floor(now()/windowMs);
  if(bucket!==minute){minute=bucket;buckets.clear();}
  const count=buckets.get(key)||0;
  if(!buckets.has(key)&&buckets.size>=maxKeys)return false;
  if(count>=limit)return false;
  buckets.set(key,count+1);return true;
 };
}
module.exports={validateRequest,limiter};
