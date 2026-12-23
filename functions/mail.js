'use strict';
const crypto=require('node:crypto'),C=require('./core');
const INBOX='https://realtymetriq.com/leads.html',ANALYTICS='https://realtymetriq.com/campaigns.html';
const MAX_ATTEMPTS=6,RETRY_HOURS=23;
function weeklyWindow(now=new Date()){
 const end=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
 const d=(end.getUTCDay()+6)%7;end.setUTCDate(end.getUTCDate()-d);const start=new Date(end);start.setUTCDate(start.getUTCDate()-7);
 return {start:C.day(start),end:C.day(end)};
}
function reportContent(data,start,end){
 return {subject:'Your weekly RealtyMetriq QR report',text:['QR performance · '+start+' to '+end+' (end exclusive, UTC)','Total QR scans: '+data.scans,'Property and agent page views: '+data.pageViews,'Buyer actions: '+data.actions,'Submitted inquiries from QR campaigns: '+data.leads,'','Counts represent recorded requests/events, not unique people or closed transactions.','View analytics: '+ANALYTICS,'Manage email preferences: '+INBOX].join('\n')};
}
function aggregate(campaigns){const stats={scans:0,pageViews:0,actions:0,leads:0};for(const c of campaigns)for(const d of c){for(const k of ['scans','pageViews','leads'])stats[k]+=Number.isFinite(d[k])&&d[k]>=0?d[k]:0;for(const k of ['contactDownloads','propertySaves','listingClicks','callClicks','textClicks','emailClicks'])stats.actions+=Number.isFinite(d[k])&&d[k]>=0?d[k]:0;}return stats}
async function sendResend({key,from,to,subject,text,id},fetcher=fetch){
 if(!key||!from||!to)throw Error('Mail delivery is not configured.');
 const r=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'realtymetriq-'+id},body:JSON.stringify({from,to:[to],subject,text}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Object.assign(Error('Email provider returned '+r.status),{status:r.status});
 const body=await r.json();if(typeof body.id!=='string'||!body.id)throw Error('Email provider did not confirm delivery acceptance.');return body.id;
}
function makeMail(db,FieldValue,auth,entitlement){
 const jobs=db.collection('leadMailJobs'),prefs=u=>db.doc('leadPreferences/'+u),config=()=>db.doc('realtyConfig/mail');
 const stamp=()=>FieldValue.serverTimestamp(),clear=()=>FieldValue.delete();
 async function enqueueWeekly(now=new Date()){
  const conf=(await config().get()).data();if(conf?.enabled!==true)return 0;
  const {start,end}=weeklyWindow(now);let cursor=null,count=0;
  do{let q=db.collection('leadPreferences').where('weeklyEmail','==',true).orderBy('__name__').limit(100);if(cursor)q=q.startAfter(cursor);const s=await q.get();if(!s.docs.length)break;for(const doc of s.docs){if(!await entitlement(doc.id))continue;const id='weekly-'+crypto.createHash('sha256').update(doc.id+'|'+start).digest('hex'),job=jobs.doc(id);try{await job.create({uid:doc.id,kind:'weekly',start,end,status:'pending',attempts:0,createdAt:stamp(),nextAt:new Date()});count++;}catch(e){if(e.code!==6&&e.code!=='already-exists')throw e;}}cursor=s.docs.at(-1);if(s.size<100)break;}while(cursor);
  return count;
 }
 async function weeklyData(uid,start,end){const s=await db.collection('qrCampaigns').where('uid','==',uid).limit(50).get(),counts=await Promise.all(s.docs.map(async doc=>{const daily=await doc.ref.collection('daily').where('day','>=',start).where('day','<',end).orderBy('day').limit(7).get();return daily.docs.map(d=>d.data());}));return aggregate(counts);}
 async function claim(ref,now){
  return db.runTransaction(async tx=>{const s=await tx.get(ref),v=s.data();if(!v||!['pending','sending'].includes(v.status)||!v.nextAt||v.nextAt.toMillis()>now)return null;
   const first=v.firstAttemptAt?.toMillis()||now;if((v.attempts||0)>=MAX_ATTEMPTS||now-first>RETRY_HOURS*3600000){tx.update(ref,{status:'failed',nextAt:clear(),finishedAt:stamp()});return null;}
   const attempt=(v.attempts||0)+1;tx.update(ref,{status:'sending',attempts:attempt,firstAttemptAt:new Date(first),nextAt:new Date(now+5*60000)});return {...v,attempts:attempt,firstAttemptAt:new Date(first)};});
 }
 async function settle(ref,attempt,update){await db.runTransaction(async tx=>{const s=await tx.get(ref),v=s.data();if(v?.status==='sending'&&v.attempts===attempt)tx.update(ref,update);});}
 async function dispatch({key,from,now=Date.now(),fetcher=fetch}){
  const conf=(await config().get()).data();if(conf?.enabled!==true||!key||!from)return {sent:0,skipped:0,failed:0};
  const s=await jobs.where('nextAt','<=',new Date(now)).orderBy('nextAt').limit(25).get(),stats={sent:0,skipped:0,failed:0};
  for(const doc of s.docs){
   const job=await claim(doc.ref,now);if(!job)continue;
   try{const p=(await prefs(job.uid).get()).data(),pref=job.kind==='lead'?'leadEmail':'weeklyEmail';const user=await auth.getUser(job.uid).catch(e=>{if(e.code==='auth/user-not-found')return null;throw e;});
    if(!p?.[pref]||!user?.emailVerified||user.disabled||!user.email||job.kind==='weekly'&&!await entitlement(job.uid)){await settle(doc.ref,job.attempts,{status:'skipped',nextAt:clear(),finishedAt:stamp()});stats.skipped++;continue;}
    if(!['lead','weekly'].includes(job.kind))throw Object.assign(Error('Unknown email job'),{status:400});
    const content=job.kind==='lead'?{subject:'New RealtyMetriq inquiry',text:'You have a new inquiry in your private RealtyMetriq inbox. Sign in to review and respond.\n\n'+INBOX+'\n\nManage email preferences in your inbox.'}:reportContent(await weeklyData(job.uid,job.start,job.end),job.start,job.end);
    // Retry keys are stable. Avoid changing a rendered report if a prior send was ambiguous.
    const stored=job.content||content;const recipientHash=crypto.createHash('sha256').update(user.email.trim().toLowerCase()).digest('hex');if(job.recipientHash&&job.recipientHash!==recipientHash){await settle(doc.ref,job.attempts,{status:'skipped',nextAt:clear(),finishedAt:stamp(),content:clear()});stats.skipped++;continue;}if(!job.content)await settle(doc.ref,job.attempts,{content:stored,recipientHash});
    const providerId=await sendResend({key,from,to:user.email,...stored,id:doc.id},fetcher);
    await settle(doc.ref,job.attempts,{status:'accepted',providerId,nextAt:clear(),finishedAt:stamp(),content:clear()});stats.sent++;
   }catch(e){const permanent=e.status>=400&&e.status<500&&e.status!==408&&e.status!==429;const terminal=permanent||job.attempts>=MAX_ATTEMPTS;await settle(doc.ref,job.attempts,{status:terminal?'failed':'pending',nextAt:terminal?clear():new Date(now+Math.min(60,2**job.attempts)*60000),lastError:'Mail send failed',...(terminal?{finishedAt:stamp()}: {})});stats.failed++;}
  }
  return stats;
 }
 return {enqueueWeekly,dispatch};
}
module.exports={makeMail,weeklyWindow,reportContent,aggregate,sendResend};
