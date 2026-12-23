'use strict';
const C=require('./core');
const err=C.error;
function field(v,max,required=false){if(typeof v!=='string'||v.length>max||required&&!v.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw err(400,'Check the field lengths and required values.');return v.trim();}
function optionalUrl(v=''){return v?C.safeDestination(v):'';}
function photo(v=''){if(typeof v!=='string'||v.length>400000||v&&!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))throw err(400,'Use a JPEG, PNG or WebP image under 300 KB after compression.');return v;}
function profileInput(v){if(!v||typeof v!=='object'||typeof v.published!=='boolean')throw err(400,'Invalid agent profile.');
 const email=field(v.email??'',254),phone=field(v.phone??'',40);if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw err(400,'Enter a valid public email.');if(phone&&!/^\+?[\d().\s-]{7,40}$/.test(phone))throw err(400,'Enter a valid public phone.');
 return {name:field(v.name,120,true),brokerage:field(v.brokerage??'',160),phone,email,website:optionalUrl(v.website),photo:photo(v.photo),bio:field(v.bio??'',500),published:v.published};
}
function listingInput(v){if(!v||typeof v!=='object'||typeof v.published!=='boolean'||!['For sale','Pending','Sold','Coming soon'].includes(v.status))throw err(400,'Invalid listing.');
 const links=Array.isArray(v.links)?v.links:[];if(links.length>5)throw err(400,'Use up to five listing links.');
 return {address:field(v.address,180,true),city:field(v.city??'',100),price:field(v.price??'',50),beds:field(v.beds??'',20),baths:field(v.baths??'',20),area:field(v.area??'',30),description:field(v.description??'',2000),status:v.status,photo:photo(v.photo),published:v.published,links:links.map(l=>({label:field(l?.label,60,true),url:C.safeDestination(l?.url)}))};
}
function safePublicURL(v){try{return optionalUrl(v)}catch{return ''}}
function safePublicPhoto(v){try{return photo(v)}catch{return ''}}
function publicAgent(id,v){return {id,name:v.name,brokerage:v.brokerage,phone:v.phone,email:v.email,website:safePublicURL(v.website),photo:safePublicPhoto(v.photo),bio:v.bio};}
function publicListing(id,v){return {id,agentId:v.agentId,address:v.address,city:v.city,price:v.price,beds:v.beds,baths:v.baths,area:v.area,description:v.description,status:v.status,photo:safePublicPhoto(v.photo),links:(Array.isArray(v.links)?v.links:[]).filter(l=>l&&typeof l.label==='string').map(l=>({label:l.label.slice(0,60),url:safePublicURL(l.url)})).filter(l=>l.url).slice(0,5)};}
function campaignTarget(d){const kind=d.destinationKind||'url';if(!['url','property','agent'].includes(kind))throw err(400,'Invalid QR destination type.');
 if(kind==='url')return {destinationKind:kind,destination:C.safeDestination(d.destination),targetId:''};
 if(!C.validId(d.targetId))throw err(400,'Choose a published destination.');
 return {destinationKind:kind,destination:'',targetId:d.targetId};
}
const EVENTS=['pageViews','contactDownloads','propertySaves','listingClicks','callClicks','textClicks','emailClicks'];
function matchesCampaign(c,kind,id){return c&&c.enabled===true&&c.destinationKind===kind&&c.targetId===id;}
function savedInput(v){if(!v||!Array.isArray(v.properties)||!Array.isArray(v.agents))throw err(400,'Invalid saved collection.');const normalize=a=>{if(a.length>200||a.some(x=>!C.validId(x)))throw err(400,'Invalid saved entries (maximum 200 per type).');return [...new Set(a)];};return {properties:normalize(v.properties),agents:normalize(v.agents)};}
module.exports={profileInput,listingInput,publicAgent,publicListing,campaignTarget,matchesCampaign,EVENTS,savedInput};
