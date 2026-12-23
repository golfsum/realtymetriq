'use strict';
const C=require('./core'),P=require('./pages-core');
function makePages(db,FieldValue,entitlement){
 const profile=u=>db.doc('pageProfiles/'+u),agent=id=>db.doc('publicAgents/'+id),listing=id=>db.doc('publicProperties/'+id),saved=u=>db.doc('buyerSaved/'+u);
 const stamp=()=>FieldValue.serverTimestamp();
 async function ownerAgent(u){const s=await profile(u).get();return s.exists?s.data().agentId:null;}
 async function ownerRoute(u,path,req,res){
  if(path==='/pages'&&req.method==='GET'){
   const id=await ownerAgent(u),a=id?await agent(id).get():null,rows=await db.collection('publicProperties').where('uid','==',u).limit(50).get();
   return res.json({agent:a?.exists?{...P.publicAgent(a.id,a.data()),published:a.data().published}:null,properties:rows.docs.map(d=>({...P.publicListing(d.id,d.data()),published:d.data().published}))});
  }
  if(path==='/pages/agent'&&req.method==='PUT'){
   const data=P.profileInput(req.body),id=await db.runTransaction(async tx=>{const s=await tx.get(profile(u));const id=s.exists?s.data().agentId:C.createId();tx.set(profile(u),{agentId:id});tx.set(agent(id),{...data,uid:u,updatedAt:stamp()});return id;});return res.json({id});
  }
  if(path==='/pages/properties'&&req.method==='POST'){
   const data=P.listingInput(req.body),id=C.createId(),quota=db.doc('pageOwnerLimits/'+u);
   await db.runTransaction(async tx=>{const p=await tx.get(profile(u)),q=await tx.get(quota);if(!p.exists)throw C.error(400,'Create an agent profile first.');const a=await tx.get(agent(p.data().agentId));if(data.published&&a.data()?.published!==true)throw C.error(400,'Publish your agent profile first.');const count=q.data()?.count||0;if(count>=50)throw C.error(429,'Property limit reached (50).');tx.set(listing(id),{...data,uid:u,agentId:p.data().agentId,updatedAt:stamp()});tx.set(quota,{count:count+1});});return res.status(201).json({id});
  }
  const m=path.match(/^\/pages\/properties\/([A-Za-z0-9_-]{20,80})$/);
  if(m&&req.method==='PUT'){
   const data=P.listingInput(req.body);await db.runTransaction(async tx=>{const ref=listing(m[1]),s=await tx.get(ref);if(!s.exists||s.data().uid!==u)throw C.error(404,'Property not found.');const a=await tx.get(agent(s.data().agentId));if(data.published&&a.data()?.published!==true)throw C.error(400,'Publish your agent profile first.');tx.update(ref,{...data,updatedAt:stamp()});});return res.json({ok:true});
  }
  if(path==='/saved'&&req.method==='GET'){const s=await saved(u).get();return res.json(P.savedInput(s.data()||{properties:[],agents:[]}));}
  if(path==='/saved'&&req.method==='PUT'){const data=P.savedInput(req.body);await saved(u).set({...data,updatedAt:stamp()});return res.json({ok:true});}
 }
 // Validate target ownership inside the same transaction as campaign create/update.
 async function checkTarget(tx,u,data){
  if(data.destinationKind==='url')return;
  const ref=data.destinationKind==='agent'?agent(data.targetId):listing(data.targetId),s=await tx.get(ref);
  if(!s.exists||s.data().uid!==u||s.data().published!==true)throw C.error(400,'Select one of your published pages.');
  if(data.destinationKind==='property'){const a=await tx.get(agent(s.data().agentId));if(a.data()?.published!==true)throw C.error(400,'Publish the agent profile first.');}
 }
 async function publicRecord(kind,id){
  const s=await (kind==='property'?listing(id):agent(id)).get();if(!s.exists||s.data().published!==true)throw C.error(404,'This page is not available.');
  if(kind==='property'){const a=await agent(s.data().agentId).get();if(!a.exists||a.data().published!==true)throw C.error(404,'This page is not available.');return {property:P.publicListing(id,s.data()),agent:P.publicAgent(a.id,a.data()),leadCapture:true};}
  // Single-field query avoids a composite index; publication filtering is server-side.
  const rows=await db.collection('publicProperties').where('agentId','==',id).limit(50).get();
  return {leadCapture:true,agent:P.publicAgent(id,s.data()),properties:rows.docs.filter(r=>r.data().published===true).map(r=>{const v=P.publicListing(r.id,r.data());return {...v,photo:''};})};
 }
 async function publicRoute(req,res){
  const path=req.path.replace(/^\/api\/public/,'');if(path==='/capabilities'&&req.method==='GET')return res.json({leadCapture:true,visitorMetrics:true});const m=path.match(/^\/(property|agent)\/([A-Za-z0-9_-]{20,80})$/);
  if(m&&req.method==='GET')return res.json(await publicRecord(m[1],m[2]));
  if(path==='/engagement'&&req.method==='POST'){
   const {campaignId,kind,id,event}=req.body||{};if(!require('./visitors').sameSite(req)||Object.keys(req.body||{}).length!==4)throw C.error(400,'Invalid event source.');if(!C.validId(campaignId)||!C.validId(id)||!['property','agent'].includes(kind)||!P.EVENTS.includes(event))throw C.error(400,'Invalid event.');
   if(!require('./visitors').eligible(req))return res.status(204).end();
   const ref=db.doc('qrCampaigns/'+campaignId),s=await ref.get(),c=s.data();if(!P.matchesCampaign(c,kind,id)||!await entitlement(c.uid))return res.status(204).end();
   const target=await (kind==='property'?listing(id):agent(id)).get();if(!target.exists||target.data().uid!==c.uid||target.data().published!==true)return res.status(204).end();
   const day=C.day(),daily=ref.collection('daily').doc(day);
   await db.runTransaction(async tx=>{const [d,current]=await tx.getAll(daily,ref);if(!P.matchesCampaign(current.data(),kind,id)||((d.data()||{})[event]||0)>=20000)return;tx.set(daily,{day,[event]:FieldValue.increment(1)},{merge:true});tx.set(db.doc('adminQrDaily/'+campaignId+'_'+day),{at:new Date(day+'T00:00:00Z'),campaign:c.name,product:c.product+' / '+c.variant,[event]:FieldValue.increment(1)},{merge:true});});
   return res.status(204).end();
  }
  throw C.error(404,'Not found.');
 }
 return {ownerRoute,publicRoute,checkTarget};
}
module.exports={makePages};
