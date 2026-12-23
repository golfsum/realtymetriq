'use strict';
const {onRequest}=require('firebase-functions/v2/https');
const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const C=require('./core'),V=require('./visitors');
initializeApp();const db=getFirestore();
const opt={region:'us-central1',maxInstances:2,timeoutSeconds:30,memory:'256MiB'};
const cap=20000; // cap stored aggregate hits per campaign/day, not visitor requests or billing
const noCache=res=>{res.set('Cache-Control','private, no-store');res.set('X-Content-Type-Options','nosniff');res.set('X-Frame-Options','DENY');res.set('Referrer-Policy','no-referrer');res.set('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'");};
const S=require('./security'),validateRequest=S.validateRequest,limit=S.limiter();
async function identity(req){
 const h=req.get('Authorization')||'';if(!h.startsWith('Bearer ')||h.length>8192)throw C.error(401,'Sign in to continue.');
 let t;try{t=await getAuth().verifyIdToken(h.slice(7),true);}catch{throw C.error(401,'Sign in again.');}
 if(!t.email_verified)throw C.error(403,'Verify your email first.');return t;
}
async function access(u){
 const paid=await db.doc('accountEntitlements/'+u).get();
 if(C.hasEntitlement(paid.data()))return {active:true,source:'subscription',expiresAt:paid.data().expiresAt};
 const trial=await db.doc('accountQrTests/'+u).get();const data=trial.data();
 return C.hasEntitlement(data)&&data.source==='admin-test'?{active:true,source:'admin-test',expiresAt:data.expiresAt}:{active:false,source:'free'};
}
async function entitlement(u){return (await access(u)).active;}
async function canTest(t){
 if(typeof t.email!=='string'||!t.email_verified||t.email.includes('/'))return false;
 return (await db.doc('adminAllowlist/'+t.email).get()).data()?.enabled===true;
}
async function paid(u){if(!await entitlement(u))throw C.error(403,'An active QR analytics subscription is required.');}
function sendError(res,e){if(e.status)return res.status(e.status).json({error:e.message});console.error('studio-operation-failed');return res.status(500).json({error:'Service temporarily unavailable.'});}
const workspaceRef=u=>db.doc('accountWorkspaces/'+u);
function checkedVersion(n){if(!Number.isSafeInteger(n)||n<0)throw C.error(400,'Invalid workspace version.');return n;}
async function readWorkspace(u){
 const ref=workspaceRef(u);
 return db.runTransaction(async tx=>{
  const m=await tx.get(ref);if(!m.exists)return {version:0,data:{drafts:[],listings:[],brand:{}}};
  const {version,parts}=m.data();
  if(!Number.isInteger(parts)||parts<1||parts>13)throw C.error(500,'Workspace needs support.');
  const snaps=await tx.getAll(...Array.from({length:parts},(_,i)=>ref.collection('parts').doc(String(i))));
  if(snaps.some(s=>!s.exists||s.data().version!==version||!(s.data().bytes instanceof Uint8Array)))throw C.error(500,'Workspace snapshot unavailable.');
  return {version,data:JSON.parse(Buffer.concat(snaps.map(s=>s.data().bytes)).toString('utf8'))};
 });
}
async function writeWorkspace(u,body){
 const expected=checkedVersion(body?.version),parts=C.splitBytes(C.workspacePayload(body?.data)),ref=workspaceRef(u);
 return db.runTransaction(async tx=>{
  const m=await tx.get(ref),old=m.exists?m.data():{version:0,parts:0};
  if(old.version!==expected)throw C.error(409,'Workspace changed on another device. Reload the account snapshot before saving.');
  const version=expected+1;for(let i=0;i<parts.length;i++)tx.set(ref.collection('parts').doc(String(i)),{version,bytes:parts[i]});
  for(let i=parts.length;i<old.parts;i++)tx.delete(ref.collection('parts').doc(String(i)));
  tx.set(ref,{version,parts:parts.length,updatedAt:FieldValue.serverTimestamp()});return {version};
 });
}
const campaignRef=id=>db.doc('qrCampaigns/'+id);
const pages=require('./pages').makePages(db,FieldValue,entitlement);
const leads=require('./leads').makeLeads(db,FieldValue,entitlement);
exports.publicPages=onRequest(opt,async(req,res)=>{noCache(res);res.set('Referrer-Policy','no-referrer');try{validateRequest(req,4096);if(!limit(req.method==='POST'?'public-events':'public-reads',req.method==='POST'?600:1200))throw C.error(429,'Temporarily busy. Try again shortly.');if(req.path==='/api/public/visit'){if(!V.validSite(req))throw C.error(400,'Invalid visit.');if(!V.eligible(req))return res.status(204).end();const day=C.day(),mark=V.marker(req,{day,path:'/api/public/visit',name:V.SITE}),ref=db.doc('adminVisitorDaily/'+day);const counted=await db.runTransaction(async tx=>{const snap=await tx.get(ref),data=snap.data()||{};if((data.pageViews||0)>=cap)return false;tx.set(ref,{day,at:new Date(day+'T00:00:00Z'),pageViews:FieldValue.increment(1),estimatedDailyVisitors:FieldValue.increment(mark.repeat?0:1),repeatViews:FieldValue.increment(mark.repeat?1:0),[req.body.page+'Views']:FieldValue.increment(1)},{merge:true});return true;});if(counted)res.set('Set-Cookie',mark.cookie);return res.status(204).end();}return await pages.publicRoute(req,res);}catch(e){return sendError(res,e);}});
exports.studioApi=onRequest(opt,async(req,res)=>{
 noCache(res);try{
  if(!(req.method==='POST'&&/^\/api\/studio\/admin-test\/?$/.test(req.path)&&!req.rawBody?.length))validateRequest(req,req.path.endsWith('/workspace')?6*1024*1024:512*1024);
  const token=await identity(req),user=token.uid,path=req.path.replace(/^\/api\/studio/,'').replace(/\/$/,'')||'/';
  if(!limit('studio:'+user+':'+(req.method==='GET'?'read':'write'),req.method==='GET'?120:30))throw C.error(429,'Too many requests. Try again shortly.');
  if(path==='/admin-visitors'&&req.method==='GET'){if(!await canTest(token))throw C.error(403,'Administrator access required.');const rows=await db.collection('adminVisitorDaily').orderBy('day','desc').limit(90).get();return res.json({items:rows.docs.map(d=>{const v=d.data();return {day:v.day,pageViews:v.pageViews||0,estimatedDailyVisitors:v.estimatedDailyVisitors||0,repeatViews:v.repeatViews||0,homeViews:v.homeViews||0,propertyViews:v.propertyViews||0,agentViews:v.agentViews||0};})});}
  if(path==='/lead-submit'||path==='/lead-settings'||path==='/leads'||path.startsWith('/leads/'))return await leads.route(token,path,req,res);
  if(path==='/pages'||path.startsWith('/pages/')||path==='/saved'){const result=await pages.ownerRoute(user,path,req,res);if(res.headersSent)return result;return res.status(404).json({error:'Not found.'});}
  if(path==='/workspace'&&req.method==='GET')return res.json(await readWorkspace(user));
  if(path==='/workspace'&&req.method==='PUT')return res.json(await writeWorkspace(user,req.body));
  if(path==='/entitlement'&&req.method==='GET')return res.json({...await access(user),canTest:await canTest(token)});
  if(path==='/admin-test'&&req.method==='POST'){
   if(!await canTest(token))throw C.error(403,'Administrator test access is not available for this account.');
   const expiresAt=Date.now()+24*60*60*1000;
   await db.doc('accountQrTests/'+user).set({active:true,plan:'pro',source:'admin-test',expiresAt,updatedAt:FieldValue.serverTimestamp()});
   return res.json({active:true,source:'admin-test',expiresAt});
  }
  if(path.startsWith('/billing/'))throw C.error(503,'Subscription checkout is not configured.');
  if(path==='/campaigns'&&req.method==='GET'){
   await paid(user);
   const days=Number(req.query.days||30);if(![7,30,90].includes(days))throw C.error(400,'Invalid date range.');
   const start=C.day(new Date(Date.now()-(days-1)*86400000));
   const snap=await db.collection('qrCampaigns').where('uid','==',user).limit(50).get();
   const items=await Promise.all(snap.docs.map(async doc=>{
    const d=doc.data(),daily=await doc.ref.collection('daily').where('day','>=',start).orderBy('day','asc').limit(90).get();
    return {id:doc.id,name:d.name,product:d.product,variant:d.variant,listing:d.listing,placement:d.placement,destination:d.destination,destinationKind:d.destinationKind||'url',targetId:d.targetId||'',enabled:d.enabled,daily:daily.docs.map(x=>x.data())};
   }));return res.json({items,days,limit:50,features:{leadCapture:true,visitorMetrics:true}});
  }
  if(path==='/campaigns'&&req.method==='POST'){
   await paid(user);
   const data=C.campaignInput(req.body),id=C.createId(),ref=campaignRef(id),quota=db.doc('qrOwnerLimits/'+user);
   await db.runTransaction(async tx=>{const q=await tx.get(quota),count=q.exists?q.data().count:0;if(count>=50)throw C.error(429,'Campaign limit reached (50).');await pages.checkTarget(tx,user,data);tx.create(ref,{...data,uid:user,enabled:true,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});tx.set(quota,{count:count+1});});
   return res.status(201).json({id});
  }
  const m=path.match(/^\/campaigns\/([A-Za-z0-9_-]{20,80})$/);
  if(m&&req.method==='PUT'){
   await paid(user);const data=C.campaignInput(req.body),ref=campaignRef(m[1]);
   if(typeof req.body.enabled!=='boolean')throw C.error(400,'Invalid campaign state.');
   await db.runTransaction(async tx=>{const doc=await tx.get(ref);if(!doc.exists||doc.data().uid!==user)throw C.error(404,'Campaign not found.');await pages.checkTarget(tx,user,data);tx.update(ref,{...data,enabled:req.body.enabled,updatedAt:FieldValue.serverTimestamp()});});
   return res.json({ok:true});
  }
  return res.status(404).json({error:'Not found.'});
 }catch(e){return sendError(res,e);}
});
exports.qrRedirect=onRequest({...opt,timeoutSeconds:15},async(req,res)=>{
 noCache(res);res.set('Referrer-Policy','no-referrer');
 if(req.method!=='GET'&&req.method!=='HEAD')return res.status(405).send('Method not allowed');
 const route=V.qrRoute(req.path),id=route?.id;if(!id)return res.status(404).send('QR code not found');
 try{
  const ref=campaignRef(id),snap=await ref.get();if(!snap.exists||snap.data().enabled!==true)return res.status(404).send('This QR code is unavailable.');
  const campaign=snap.data(),kind=campaign.destinationKind||'url',url=kind==='property'||kind==='agent'?(C.validId(campaign.targetId)?'https://realtymetriq.com/'+kind+'.html?id='+encodeURIComponent(campaign.targetId)+'&c='+encodeURIComponent(id):'https://realtymetriq.com/'):C.safeDestination(campaign.destination);
  // A cancelled plan does not break printed signs. It pauses measurement.
  if(req.method==='GET'&&V.eligible(req)&&limit('qr-measurement',1200)){
   try{if(await entitlement(campaign.uid)){
   const day=C.day(),device=C.device(req.get('User-Agent')||''),daily=ref.collection('daily').doc(day),mark=route.branded?V.marker(req,{day,path:'/r/'+id}):null;
   const counted=await db.runTransaction(async tx=>{
    const current=await tx.get(daily),data=current.data()||{};
    if((data.scans||0)>=cap)return false;
    const measure=mark?{measuredScans:FieldValue.increment(1),estimatedDailyVisitors:FieldValue.increment(mark.repeat?0:1),repeatScans:FieldValue.increment(mark.repeat?1:0)}:{};
    tx.set(daily,{day,scans:FieldValue.increment(1),[device]:FieldValue.increment(1),...measure},{merge:true});
    tx.set(db.doc('adminQrDaily/'+id+'_'+day),{at:new Date(day+'T00:00:00Z'),campaign:campaign.name,product:campaign.product+' / '+campaign.variant,scans:FieldValue.increment(1),...measure},{merge:true});return true;
   });if(counted&&mark)res.set('Set-Cookie',mark.cookie);}}catch{console.error('qr-count-failed');}
  }
  return res.redirect(302,url);
 }catch{console.error('qr-redirect-failed');return res.status(503).send('QR service temporarily unavailable.');}
});

// Billing sandbox is deliberately excluded from the production QR deployment.
// Restore its exports only after separate staging tests and secret configuration.

// Optional mail jobs: deploy these only after a verified sending domain, sending key,
// and explicit mail configuration have been set. No buyer contact details are emailed.
const {onSchedule}=require('firebase-functions/v2/scheduler');
const {defineSecret,defineString}=require('firebase-functions/params');
const mailKey=defineSecret('REALTY_RESEND_KEY'),mailFrom=defineString('REALTY_MAIL_FROM',{default:'not-configured'});
const mail=require('./mail').makeMail(db,FieldValue,getAuth(),entitlement);
exports.leadMailDispatch=onSchedule({schedule:'every 10 minutes',region:'us-central1',maxInstances:1,timeoutSeconds:300,secrets:[mailKey]},async()=>{await mail.dispatch({key:mailKey.value(),from:mailFrom.value()});});
exports.weeklyQrReportQueue=onSchedule({schedule:'0 15 * * 1',timeZone:'Etc/UTC',region:'us-central1',maxInstances:1,timeoutSeconds:300},async()=>{await mail.enqueueWeekly();});
