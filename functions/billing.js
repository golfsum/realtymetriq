'use strict';
// Sandbox-only Stripe integration: no production charges can be created by this build.
const Stripe=require('stripe');
const {defineSecret,defineString}=require('firebase-functions/params');
const {onRequest}=require('firebase-functions/v2/https');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const C=require('./core');
const key=defineSecret('STRIPE_TEST_SECRET_KEY'),signing=defineSecret('STRIPE_TEST_WEBHOOK_SECRET');
const price=defineString('STRIPE_TEST_PRO_PRICE_ID');
const opt={region:'us-central1',maxInstances:2,timeoutSeconds:45,memory:'256MiB'};
const origin='https://realtymetriq.com';
function stripe(){const k=key.value();if(!/^(sk|rk)_test_/.test(k))throw C.error(503,'Stripe sandbox not configured.');return new Stripe(k,{maxNetworkRetries:2});}
async function identity(req){try{const h=req.get('Authorization')||'';if(!h.startsWith('Bearer ')||h.length>8192)throw Error();const t=await getAuth().verifyIdToken(h.slice(7),true);if(!t.email_verified)throw Error();return t;}catch{throw C.error(401,'Sign in with a verified email.');}}
async function customer(s,t){
 const db=getFirestore(),ref=db.doc('accountBilling/'+t.uid),doc=await ref.get();if(doc.exists&&doc.data().customer)return doc.data().customer;
 const c=await s.customers.create({email:t.email,metadata:{firebase_uid:t.uid}},{idempotencyKey:'rm-test-customer-'+t.uid});
 await db.runTransaction(async tx=>{const old=await tx.get(ref);if(old.exists&&old.data().customer&&old.data().customer!==c.id)throw C.error(409,'Billing customer conflict. Contact support.');tx.set(ref,{customer:c.id},{merge:true});tx.set(db.doc('stripeCustomerOwners/'+c.id),{uid:t.uid});});
 return c.id;
}
async function subscriptions(s,id){const result=await s.subscriptions.list({customer:id,status:'all',limit:100});if(result.has_more)throw C.error(409,'Billing history requires support.');return result.data;}
function qualified(sub,p){return sub.status==='active'&&sub.items.data.some(i=>i.price.id===p&&Number(i.current_period_end||sub.current_period_end)*1000>Date.now());}
exports.billingApi=onRequest({...opt,secrets:[key]},async(req,res)=>{
 res.set('Cache-Control','private, no-store');res.set('X-Content-Type-Options','nosniff');try{
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'});
 const path=req.path.replace(/^\/api\/studio\/billing/,'');if(!['/portal','/checkout'].includes(path))return res.status(404).json({error:'Not found.'});const t=await identity(req),s=stripe(),id=await customer(s,t);
 if(path==='/portal'){const r=await s.billingPortal.sessions.create({customer:id,return_url:origin+'/#app/billing'});return res.json({url:r.url});}
 if(path!=='/checkout')return res.status(404).json({error:'Not found.'});
 const p=price.value();if(!/^price_/.test(p))throw C.error(503,'Stripe sandbox price not configured.');
 const existing=await subscriptions(s,id);
 if(existing.some(x=>!['canceled','incomplete_expired'].includes(x.status)))throw C.error(409,'A subscription already exists. Manage it in the billing portal.');
 // Reuse a pending checkout session instead of creating multiple sessions.
 const db=getFirestore(),ref=db.doc('accountBilling/'+t.uid);
 const slot=await db.runTransaction(async tx=>{const snap=await tx.get(ref),d=snap.data();if(d.checkoutUntil>Date.now())return {id:d.checkoutSlot,until:d.checkoutUntil};const slot=C.createId(),until=Date.now()+60*60*1000;tx.update(ref,{checkoutSlot:slot,checkoutUntil:until});return {id:slot,until};});
 const r=await s.checkout.sessions.create({mode:'subscription',customer:id,line_items:[{price:p,quantity:1}],success_url:origin+'/#app/billing',cancel_url:origin+'/#app/billing',expires_at:Math.floor(slot.until/1000),client_reference_id:t.uid,subscription_data:{metadata:{firebase_uid:t.uid}}},{idempotencyKey:'rm-test-checkout-'+slot.id});
 return res.json({url:r.url});
 }catch(e){if(!e.status)console.error('billing-api-failed');return res.status(e.status||503).json({error:e.status?e.message:'Billing service unavailable. No payment was taken by RealtyMetriq.'});}
});
exports.stripeWebhook=onRequest({...opt,secrets:[key,signing]},async(req,res)=>{
 if(req.method!=='POST')return res.status(405).send('Method not allowed');
 let s,event;try{s=stripe();event=s.webhooks.constructEvent(req.rawBody,req.get('stripe-signature'),signing.value());if(event.livemode)throw Error();}catch{return res.status(400).send('Invalid sandbox webhook');}
 if(!['checkout.session.completed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed','customer.subscription.paused','customer.subscription.resumed'].includes(event.type))return res.json({received:true});
 try{
 const obj=event.data.object,id=typeof obj.customer==='string'?obj.customer:obj.customer?.id;if(!id)return res.json({received:true});
 const db=getFirestore(),mapping=await db.doc('stripeCustomerOwners/'+id).get();if(!mapping.exists)return res.json({received:true});
 const u=mapping.data().uid,ref=db.doc('accountEntitlements/'+u),p=price.value();
 // Retrieve current Stripe state rather than trusting a potentially stale event payload.
 const list=await subscriptions(s,id);const active=list.filter(sub=>qualified(sub,p));
 const expiresAt=Math.max(0,...active.flatMap(sub=>sub.items.data.filter(i=>i.price.id===p).map(i=>Number(i.current_period_end||sub.current_period_end)*1000)));
 await db.runTransaction(async tx=>{const old=await tx.get(ref);if(old.exists&&(old.data().stripeEventCreated||0)>event.created)return;tx.set(ref,{active:active.length>0,plan:'pro',expiresAt,source:'stripe-test',stripeEventCreated:event.created,updatedAt:FieldValue.serverTimestamp()});});
 return res.json({received:true});
 }catch{console.error('stripe-webhook-failed');return res.status(500).send('Retry');}
});
