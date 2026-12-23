// Run ONLY against Firebase Emulator Suite (--project demo-realtymetriq-security).
import {initializeTestEnvironment, assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,collection,query,where,limit,getDocs,serverTimestamp,Timestamp} from 'firebase/firestore';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test,after} from 'node:test';
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Firestore emulator required; refusing production access.');
const projectId='demo-realtymetriq-security';
const env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8')}});
after(()=>env.cleanup());
const anon=env.unauthenticatedContext().firestore(),owner=env.authenticatedContext('owner',{email:'owner@example.invalid',email_verified:true}).firestore(),other=env.authenticatedContext('other',{email:'other@example.invalid',email_verified:true}).firestore(),admin=env.authenticatedContext('admin',{email:'admin@example.invalid',email_verified:true}).firestore(),unverifiedAdmin=env.authenticatedContext('fakeadmin',{email:'admin@example.invalid',email_verified:false}).firestore();
await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.firestore();
 await Promise.all([
 setDoc(doc(db,'adminAllowlist/admin@example.invalid'),{enabled:true}),
 setDoc(doc(db,'accountEntitlements/owner'),{plan:'pro',active:true}),
 setDoc(doc(db,'agentLeadInboxes/owner/items/lead'),{email:'private@example.invalid'}),
 setDoc(doc(db,'qrCampaigns/campaign'),{uid:'owner'}),
 setDoc(doc(db,'accountWorkspaces/owner'),{version:1}),
 setDoc(doc(db,'publicProperties/secret'),{published:false,uid:'owner'}),
 setDoc(doc(db,'adminOrders/order'),{uid:'owner'}),
 setDoc(doc(db,'shipmentOrders/order'),{uid:'owner',product:'Sign',status:'confirmed'}),
 setDoc(doc(db,'userActivity/owner'),{firstSeen:Timestamp.fromMillis(1),lastSeen:Timestamp.fromMillis(1),verified:true})
 ]);
});
test('anonymous and ordinary users cannot read private/admin/internal data or assign admin or plan',async()=>{
 for(const db of [anon,owner,other,unverifiedAdmin])for(const path of ['accountEntitlements/owner','agentLeadInboxes/owner/items/lead','qrCampaigns/campaign','publicProperties/secret','accountWorkspaces/owner','adminOrders/order'])await assertFails(getDoc(doc(db,path)));
 await assertFails(setDoc(doc(owner,'adminAllowlist/owner@example.invalid'),{enabled:true}));
 await assertFails(setDoc(doc(owner,'accountEntitlements/owner'),{active:true,plan:'pro'}));
 await assertFails(setDoc(doc(owner,'adminOrders/fake'),{uid:'owner'}));
 await assertFails(getDoc(doc(unverifiedAdmin,'adminOrders/order')));
 await assertSucceeds(getDoc(doc(admin,'adminOrders/order')));
 await assertFails(getDoc(doc(admin,'agentLeadInboxes/owner/items/lead'))); // Admin SDK only, not client.
});
test('shipment customer identity and query constraints',async()=>{
 await assertSucceeds(getDoc(doc(owner,'shipmentOrders/order')));
 await assertFails(getDoc(doc(other,'shipmentOrders/order')));
 await assertFails(getDoc(doc(anon,'shipmentOrders/order')));
 await assertFails(updateDoc(doc(owner,'shipmentOrders/order'),{status:'delivered'}));
 await assertFails(getDocs(collection(owner,'shipmentOrders')));
 await assertSucceeds(getDocs(query(collection(owner,'shipmentOrders'),where('uid','==','owner'),limit(20))));
 await assertFails(getDocs(query(collection(other,'shipmentOrders'),where('uid','==','owner'),limit(20))));
 await assertFails(getDocs(query(collection(admin,'shipmentOrders'),limit(251))));
});
test('telemetry update validation and ownership cannot be bypassed',async()=>{
 const ref=doc(owner,'userActivity/owner');await assertSucceeds(getDoc(ref));
 await assertFails(getDoc(doc(other,'userActivity/owner')));
 await assertFails(updateDoc(ref,{verified:false,lastSeen:serverTimestamp()}));
 await assertFails(updateDoc(ref,{role:'admin',lastSeen:serverTimestamp()}));
 await assertFails(updateDoc(ref,{firstSeen:serverTimestamp(),lastSeen:serverTimestamp()}));
 await assertSucceeds(updateDoc(ref,{lastSeen:serverTimestamp()}));
 await assertFails(updateDoc(ref,{lastSeen:serverTimestamp()}));
 await assertFails(updateDoc(doc(other,'userActivity/owner'),{lastSeen:serverTimestamp()}));
});
test('early access inquiry verified email bound to identity and immutable',async()=>{
 const ref=doc(owner,'launchInquiries/owner'),v={name:'Sample',email:'owner@example.invalid',brokerage:'',phone:'',interest:'print',message:'',createdAt:serverTimestamp()};
 await assertFails(setDoc(doc(anon,'launchInquiries/owner'),v));
 await assertFails(setDoc(doc(other,'launchInquiries/owner'),v));
 await assertFails(setDoc(ref,{...v,email:'other@example.invalid'}));
 await assertFails(setDoc(ref,{...v,message:'x'.repeat(1501)}));
 await assertFails(setDoc(ref,{...v,isAdmin:true}));
 await assertSucceeds(setDoc(ref,v));
 await assertFails(getDoc(ref));
 await assertFails(getDoc(doc(other,'launchInquiries/owner')));
 await assertSucceeds(getDoc(doc(admin,'launchInquiries/owner')));
 await assertFails(updateDoc(ref,{message:'changed'}));
 await assertFails(deleteDoc(ref));
});
