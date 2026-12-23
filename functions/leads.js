'use strict';
const crypto=require('node:crypto'),C=require('./core'),P=require('./pages-core'),L=require('./leads-core');
function makeLeads(db,FieldValue,entitlement){
 const stamp=()=>FieldValue.serverTimestamp(),items=u=>db.collection('agentLeadInboxes').doc(u).collection('items'),settings=u=>db.doc('leadPreferences/'+u);
 const hash=(...a)=>crypto.createHash('sha256').update(JSON.stringify(a)).digest('hex');
 async function submit(token,body){
  const v=L.input(body,token),target=db.doc((v.kind==='property'?'publicProperties/':'publicAgents/')+v.targetId),quota=db.doc('leadBuyerLimits/'+token.uid),requestKey=hash(token.uid,v.requestId);
  const initial=await target.get(),owner=initial.data()?.uid; if(!owner)throw C.error(404,'This page is not available.');
  if(owner===token.uid)throw C.error(400,'You cannot submit an inquiry to your own property or profile.');
  const measure=v.campaignId&&await entitlement(owner);
  return db.runTransaction(async tx=>{
   const [s,q]=await tx.getAll(target,quota);const row=s.data(),limits=q.data()||{},today=C.day(),priorKeys=Array.isArray(limits.keys)?limits.keys.filter(k=>k&&Number.isFinite(k.at)&&k.at>Date.now()-7*86400000).slice(-35):[],key=priorKeys.find(k=>k.key===requestKey),count=limits.day===today?Number(limits.count)||0:0;
   if(!row||row.uid!==owner||row.published!==true)throw C.error(404,'This page is not available.');
   if(key){if(key.targetId!==v.targetId||key.owner!==owner)throw C.error(409,'This request ID was already used.');return {ok:true,duplicate:true};}
   let agent=row;if(v.kind==='property'){const profile=await tx.get(db.doc('publicAgents/'+row.agentId));agent=profile.data();}
   if(!agent||agent.uid!==owner||agent.published!==true)throw C.error(404,'This page is not available.');
   if(count>=5)throw C.error(429,'Daily inquiry limit reached. Try again tomorrow or contact the agent directly.');
   const receiver=await tx.get(settings(owner));let campaign=null,daily=null,dailySnap=null;
   if(measure){const ref=db.doc('qrCampaigns/'+v.campaignId),snap=await tx.get(ref),c=snap.data();if(c?.uid===owner&&P.matchesCampaign(c,v.kind,v.targetId)){campaign=c;daily=ref.collection('daily').doc(C.day());dailySnap=await tx.get(daily);}}
   const id=C.createId(),ref=items(owner).doc(id);
   tx.create(ref,{type:v.type,status:'new',name:v.name,email:v.email,phone:v.phone,message:v.message,listingId:v.kind==='property'?v.targetId:'',property:v.kind==='property'?row.address:'Agent profile',source:campaign?'QR campaign':'Public page',campaign:campaign?.name||'',placement:campaign?.placement||'',notes:'',createdAt:stamp(),updatedAt:stamp()});
   tx.set(quota,{day:today,count:count+1,keys:priorKeys.concat({key:requestKey,owner,targetId:v.targetId,at:Date.now()}).slice(-35)});
   if(receiver.data()?.leadEmail===true)tx.create(db.doc('leadMailJobs/'+id),{uid:owner,kind:'lead',status:'pending',attempts:0,createdAt:stamp(),nextAt:new Date()});
   if(daily&&((dailySnap.data()?.leads)||0)<20000){tx.set(daily,{day:C.day(),leads:FieldValue.increment(1)},{merge:true});tx.set(db.doc('adminQrDaily/'+v.campaignId+'_'+C.day()),{at:new Date(C.day()+'T00:00:00Z'),campaign:campaign.name,product:campaign.product,leads:FieldValue.increment(1)},{merge:true});}
   return {ok:true,duplicate:false};
  });
 }
 async function route(token,path,req,res){
  const u=token.uid;
  if(path==='/lead-submit'&&req.method==='POST')return res.json(await submit(token,req.body));
  if(path==='/leads'&&req.method==='GET'){
   let query=items(u).orderBy('createdAt','desc').limit(51);
   if(req.query.cursor){if(!C.validId(req.query.cursor))throw C.error(400,'Invalid cursor.');const cursor=await items(u).doc(req.query.cursor).get();if(!cursor.exists)throw C.error(400,'Invalid cursor.');query=query.startAfter(cursor);}
   const s=await query.get(),rows=s.docs.slice(0,50);return res.json({items:rows.map(L.record),next:s.docs.length>50?rows.at(-1).id:null});
  }
  const m=path.match(/^\/leads\/([A-Za-z0-9_-]{20,80})$/);
  if(m&&req.method==='PUT'){const v=L.change(req.body),ref=items(u).doc(m[1]);await db.runTransaction(async tx=>{const row=await tx.get(ref);if(!row.exists)throw C.error(404,'Inquiry not found.');tx.update(ref,{...v,updatedAt:stamp()});});return res.json({ok:true});}
  if(path==='/lead-settings'&&req.method==='GET'){const v=(await settings(u).get()).data()||{},mail=(await db.doc('realtyConfig/mail').get()).data();return res.json({leadEmail:v.leadEmail===true,weeklyEmail:v.weeklyEmail===true,email:token.email,emailAvailable:mail?.enabled===true});}
  if(path==='/lead-settings'&&req.method==='PUT'){const v=L.preferences(req.body);const mail=(await db.doc('realtyConfig/mail').get()).data();if((v.leadEmail||v.weeklyEmail)&&mail?.enabled!==true)throw C.error(503,'Email delivery is not configured. The inbox is available now.');await settings(u).set({...v,updatedAt:stamp()},{merge:true});return res.json({ok:true});}
  return res.status(404).json({error:'Not found.'});
 }
 return {route,submit};
}
module.exports={makeLeads};
