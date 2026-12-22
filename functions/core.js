'use strict';
const crypto=require('node:crypto');
const MAX_WORKSPACE_BYTES=5*1024*1024, CHUNK_BYTES=400*1024;
function error(status,message){return Object.assign(new Error(message),{status});}
function validId(id){return typeof id==='string'&&/^[A-Za-z0-9_-]{20,80}$/.test(id);}
function safeDestination(raw){
 if(typeof raw!=='string'||raw.length>2048||/[\u0000-\u0020\u007f]/.test(raw))throw error(400,'Enter a valid HTTPS destination.');
 let u;try{u=new URL(raw);}catch{throw error(400,'Enter a valid HTTPS destination.');}
 if(u.protocol!=='https:'||u.username||u.password||!u.hostname.includes('.')||u.hostname==='localhost'||u.hostname.endsWith('.local')||u.hostname.endsWith('.internal')||/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)||u.hostname.includes(':')||['realtymetriq.com','www.realtymetriq.com','realtymetriq.web.app','realtymetriq.firebaseapp.com'].includes(u.hostname)&&u.pathname.startsWith('/r/'))throw error(400,'Enter a public HTTPS destination, not a redirect or private address.');
 return u.href;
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
