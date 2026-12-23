'use strict';
const C=require('./core');
const TYPES=['showing','information','contact'],STATES=['new','contacted','qualified','closed','archived'];
const fail=message=>{throw C.error(400,message)};
const string=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))fail('Check the field lengths and required values.');return v.trim()};
function input(v,t){
 if(!v||!['property','agent'].includes(v.kind)||!C.validId(v.targetId)||!TYPES.includes(v.type)||v.consent!==true)fail('Select an inquiry type and agree to share your contact details.');
 if(!t?.email_verified||typeof t.email!=='string'||t.email.length>254)throw C.error(403,'Verify your email before sending an inquiry.');
 if(v.campaignId&&!C.validId(v.campaignId))fail('Invalid campaign link.');
 const phone=string(v.phone??'',40);if(phone&&!/^\+?[\d().\s-]{7,40}$/.test(phone))fail('Enter a valid phone number or leave it blank.');
 if(!C.validId(v.requestId))fail('Invalid request identifier.');
 return {kind:v.kind,targetId:v.targetId,type:v.type,name:string(v.name,120,true),email:t.email,phone,message:string(v.message??'',1200),campaignId:v.campaignId||'',requestId:v.requestId};
}
function change(v){if(!v||!STATES.includes(v.status))fail('Select a valid lead status.');return {status:v.status,notes:string(v.notes??'',2000)}}
function preferences(v){if(!v||typeof v.leadEmail!=='boolean'||typeof v.weeklyEmail!=='boolean')fail('Invalid notification settings.');return {leadEmail:v.leadEmail,weeklyEmail:v.weeklyEmail};}
function record(d){const v=d.data();return {id:d.id,type:v.type,status:v.status,name:v.name,email:v.email,phone:v.phone,message:v.message,property:v.property,listingId:v.listingId,source:v.source,campaign:v.campaign||'',placement:v.placement||'',notes:v.notes||'',createdAt:v.createdAt?.toDate?.().toISOString()||null,updatedAt:v.updatedAt?.toDate?.().toISOString()||null};}
module.exports={input,change,preferences,record,TYPES,STATES};
