'use strict';
const crypto=require('node:crypto');
const MAX_WORKSPACE_BYTES=5*1024*1024, CHUNK_BYTES=400*1024;
function error(status,message){return Object.assign(new Error(message),{status});}
function validId(id){return typeof id==='string'&&/^[A-Za-z0-9_-]{20,80}$/.test(id);}
// These are browser redirects, not server-side fetches. Public HTTPS only.
function safeDestination(raw){
 const invalid=()=>error(400,'Enter a public HTTPS destination, not a redirect or private address.');
 if(typeof raw!=='string'||raw.length>2048||!/^https:\/\//i.test(raw)||/[\s\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\\]/u.test(raw))throw invalid();
 // Reject escaped ASCII controls and ambiguous authority delimiters.
 if(/%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(raw))throw invalid();
 let u;try{u=new URL(raw);}catch{throw invalid();}
 const h=u.hostname.toLowerCase().replace(/\.$/,'');
 if(u.protocol!=='https:'||u.username||u.password||u.port||!h.includes('.')||h==='localhost'||h.endsWith('.localhost')||h.endsWith('.local')||h.endsWith('.internal')||h.endsWith('.test')||h.endsWith('.invalid')||h.endsWith('.onion')||/^\d+\.\d+\.\d+\.\d+$/.test(h)||h.includes(':')||h.split('.').some(label=>!/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/.test(label)))throw invalid();
 const own=['realtymetriq.com','www.realtymetriq.com','realtymetriq.web.app','realtymetriq.firebaseapp.com','realtymetriq.vercel.app','realtymetriq-golf-sum.vercel.app','realtymetriq-git-main-golf-sum.vercel.app'].includes(h)||/^realtymetriq-[a-z0-9-]+-golf-sum\.vercel\.app$/.test(h);
 let path;try{path=decodeURIComponent(u.pathname).toLowerCase();}catch{throw invalid();}
 if(own&&!['/','/index.html','/agent.html','/property.html'].includes(path))throw invalid();
 u.hostname=h;return u.href;
}
function text(raw,max,required=false){if(typeof raw!=='string'||raw.length>max||required&&!raw.trim())throw error(400,'Invalid campaign field.');return raw.trim();}
function campaignInput(d){if(!d||typeof d!=='object')throw error(400,'Invalid campaign.');return {
 name:text(d.name,120,true),product:text(d.product,80,true),variant:text(d.variant??'',100),listing:text(d.listing??'',150),placement:text(d.placement??'',120),...require('./pages-core').campaignTarget(d)
};}
function day(now=new Date()){return now.toISOString().slice(0,10);}
function device(ua=''){return /iPhone|iPad|iPod/i.test(ua)?'ios':/Android/i.test(ua)?'android':/Windows|Macintosh|Linux/i.test(ua)?'desktop':'other';}
function bot(ua=''){return !ua||/bot|crawl|spider|preview|slurp|facebookexternalhit|headless|curl|wget/i.test(ua);}
function hasEntitlement(d,now=Date.now()){return !!d&&['pro','team'].includes(d.plan)&&d.active===true&&Number.isFinite(d.expiresAt)&&d.expiresAt>now;}
function workspacePayload(input){
 if(!input||typeof input!=='object'||!Array.isArray(input.drafts)||!Array.isArray(input.listings)||!input.brand||typeof input.brand!=='object'||Array.isArray(input.brand)||input.drafts.length>150||input.listings.length>150)throw error(400,'Invalid workspace data.');
 // Snapshots remain private and are restored only to the owning account. Old prototype
 // flags are not trusted for billing, actual orders, or public QR entitlements.
 const drafts=input.drafts.map(d=>{
  if(!d||typeof d!=='object'||!['Yard sign','Property flyer','Business cards'].includes(d.type)||!Number.isSafeInteger(d.id)||d.id<=0)throw error(400,'Invalid design.');
  if(d.uploaded)throw error(400,'Finished artwork uploads need cloud object storage; exclude those local files.');
  const copy={...d,quantity:Number.isSafeInteger(d.quantity)&&d.quantity>0&&d.quantity<=10000?d.quantity:1,order:false,qrmode:d.qrmode==='tracked'?'static':d.qrmode};delete copy.total;delete copy.openQR;delete copy.campaignId;return copy;
 });
 const listings=input.listings.map(l=>{if(!l||typeof l!=='object'||typeof l.id!=='string'||l.id.length>100||typeof l.address!=='string'||l.address.length>1000)throw error(400,'Invalid listing.');return l;});
 const bytes=Buffer.from(JSON.stringify({drafts,listings,brand:input.brand}));
 if(bytes.length>MAX_WORKSPACE_BYTES)throw error(413,'Workspace exceeds the 5 MiB cloud snapshot limit. Reduce photo sizes.');
 return bytes;
}
function splitBytes(buf){const out=[];for(let p=0;p<buf.length;p+=CHUNK_BYTES)out.push(buf.subarray(p,p+CHUNK_BYTES));return out;}
function createId(){return crypto.randomBytes(20).toString('base64url');}
module.exports={error,validId,safeDestination,campaignInput,day,device,bot,hasEntitlement,workspacePayload,splitBytes,createId,MAX_WORKSPACE_BYTES};
