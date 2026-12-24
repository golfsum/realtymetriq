'use strict';
const $s=id=>document.getElementById(id), M=window.ShipmentModel;
const adminMode=new URLSearchParams(location.search).get('mode')==='admin';
let ctx,activeUid=null,records=[],editRecord=null,revision=0;
const nodeS=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const dateS=v=>Number.isFinite(M.ms(v))?new Date(M.ms(v)).toLocaleString():'Not available';
const val=id=>$s(id).value.trim();
const fieldList=[['orderId','Order ID','text',80],['uid','Customer Firebase UID','text',128],['product','Product / package','text',120],['supplier','Supplier','text',80],['supplierOrder','Supplier order reference','text',100],['status','Shipment status','select',M.states],['carrier','Carrier','select',['',...M.carriers]],['tracking','Tracking number','text',80],['eta','Expected delivery date','date'],['shipNote','Customer-visible update (no personal details)','text',300]];
if(adminMode){$s('back').href='admin.html';$s('back').textContent='← Admin dashboard';$s('gateTitle').textContent='Shipping operations';$s('shipTitle').textContent='Shipping operations';$s('shipRole').textContent='Administrator';$s('shipDesc').textContent='Search customer accounts, orders, carrier references and delivery exceptions.';$s('newShipment').hidden=false;}
for(const s of M.states){const o=nodeS('option',M.labels[s]);o.value=s;$s('shipFilter').append(o);}
function updateAdminShell(on,user){
 if(!adminMode)return;
 if(!on)window.AdminNavigation?.close(false);
 $s('shipLayout').classList.toggle('layout',on);
 $s('adminSidebar').hidden=!on;$s('shipAdminTopbar').hidden=!on;
 $s('shipPublicHeader').hidden=on;$s('shipWho').textContent=on?user.email:'';
 document.body.classList.toggle('admin-page',on);
 window.AdminNavigation?.sync();
 if(on&&typeof revealLeadInbox==='function')revealLeadInbox();
}
function resetShip(msg){updateAdminShell(false);revision++;activeUid=null;records=[];editRecord=null;$s('shipList').replaceChildren();$s('shipMetrics').replaceChildren();$s('workspaceShip').hidden=true;$s('authGate').hidden=false;$s('gateMessage').textContent=msg;$s('logout').hidden=!ctx?.auth.currentUser;if($s('shipDialog').open)$s('shipDialog').close();$s('shipFields').replaceChildren();}
async function connect(){
 const [a,fs]=await Promise.all([loadAccountAuth(),import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js')]);
 ctx={...a,fs,db:fs.getFirestore(a.auth.app)};
 a.sdk.onAuthStateChanged(a.auth,()=>loadShipments());
}
async function loadShipments(){
 if(!ctx)return;const run=++revision,u=ctx.auth.currentUser;records=[];$s('shipList').replaceChildren();$s('shipMetrics').replaceChildren();
 if(!u){resetShip('Sign in to see shipments.');return;}
 if(!u.emailVerified){resetShip('Verify your email, then refresh verification.');return;}
 const {fs,db}=ctx;$s('logout').hidden=false;$s('shipNotice').textContent='Loading shipments…';
 try{
  if(adminMode){const a=await fs.getDocFromServer(fs.doc(db,'adminAllowlist',u.email));if(!a.exists()||a.data().enabled!==true){resetShip('Administrator access required.');return;}}
  if(run!==revision||ctx.auth.currentUser?.uid!==u.uid)return;
  activeUid=u.uid;updateAdminShell(true,u);$s('authGate').hidden=true;$s('workspaceShip').hidden=false;
  const base=fs.collection(db,'shipmentOrders');
  const q=adminMode?fs.query(base,fs.orderBy('updatedAt','desc'),fs.limit(250)):fs.query(base,fs.where('uid','==',u.uid),fs.limit(250));
  const snap=await fs.getDocsFromServer(q);
  if(run!==revision||ctx.auth.currentUser?.uid!==u.uid)return;
  records=snap.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>M.ms(b.updatedAt)-M.ms(a.updatedAt));
  $s('shipNotice').textContent='Manual status updates only · Carrier links open tracking directly · '+records.length+' loaded (maximum 250). No automatic delay or delivery feed.';
  renderShip();
 }catch(e){if(run!==revision)return;resetShip('Shipment records are unavailable. The tracking rules may not be deployed yet, or access is denied.');}
}
function renderShip(){
 if(!activeUid)return;
 const count=p=>records.filter(p).length;const m=$s('shipMetrics');m.replaceChildren();
 for(const [label,v] of [['Shipments',records.length],['In transit',count(r=>r.status==='shipped')],['Needs attention',count(r=>M.match(r,'','attention'))],['Delivered',count(r=>r.status==='delivered')]]){const c=nodeS('div',undefined,'metric');c.append(nodeS('div',label,'metric-label'),nodeS('div',String(v),'metric-value'));m.append(c);}
 const out=$s('shipList');out.replaceChildren();
 const matches=records.filter(r=>M.match(r,val('shipSearch'),val('shipFilter')));
 if(!matches.length){out.append(nodeS('p',records.length?'No matching shipments.':'No shipment records yet. Local design previews are not real print orders.','ship-empty'));return;}
 for(const r of matches){
  const box=nodeS('article',undefined,'ship-record'),head=nodeS('div',undefined,'heading'),title=nodeS('div'),h=M.health(r);
  title.append(nodeS('h3',r.id+' · '+r.product),nodeS('p',M.labels[r.status]||'Unknown status','muted'));
  head.append(title,nodeS('span',h,'ship-health'+(M.match(r,'','attention')?' warn':'')));box.append(head);
  if(!['exception','cancelled'].includes(r.status)){const progress=nodeS('div',undefined,'ship-progress');M.states.slice(0,5).forEach((s,i)=>progress.append(nodeS('span',M.labels[s],(i<=M.states.indexOf(r.status)?'done ':'')+(s===r.status?'current':''))));box.append(progress);}
  const grid=nodeS('div',undefined,'ship-details');
  const entries=[['Expected delivery',dateS(r.eta)],['Carrier',r.carrier||'Not assigned'],['Tracking number',r.tracking||'Not available'],['Last updated',dateS(r.updatedAt)]];
  if(adminMode)entries.push(['Customer UID',r.uid],['Supplier',r.supplier],['Supplier order',r.supplierOrder||'Not available']);
  for(const [k,v] of entries){const p=nodeS('p');p.append(nodeS('small',k,'muted'),nodeS('strong',v));grid.append(p);}box.append(grid);
  if(r.shipNote)box.append(nodeS('p',r.shipNote,'muted'));
  const actions=nodeS('div',undefined,'ship-actions'),url=M.trackingUrl(r.carrier,r.tracking);
  if(url){const a=nodeS('a','Track with '+r.carrier,'secondary');a.href=url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);}
  if(adminMode){const b=nodeS('button','Update shipment','secondary');b.onclick=()=>openEditor(r);actions.append(b);}
  box.append(actions);out.append(box);
 }
}
function openEditor(r=null){
 if(!adminMode||!activeUid)return;editRecord=r;const out=$s('shipFields');out.replaceChildren();$s('formStatus').textContent='';$s('shipDialogTitle').textContent=r?'Update '+r.id:'Add shipment';
 for(const [id,label,type,extra] of fieldList){const l=nodeS('label',label),i=nodeS(type==='select'?'select':'input');i.id=id;if(type==='select'){for(const v of extra){const o=nodeS('option',M.labels[v]||v||'Not assigned');o.value=v;i.append(o);}}else{i.type=type;if(extra)i.maxLength=extra;}
  i.required=['orderId','uid','product','supplier','status'].includes(id);
  if(r&&(['orderId','uid'].includes(id)||id==='status'&&M.terminal(r.status)))i.disabled=true;
  i.value=id==='orderId'?r?.id||'':id==='eta'?(r?.eta?new Date(M.ms(r.eta)).toISOString().slice(0,10):''):r?.[id]|| (id==='status'?'confirmed':'');
  l.append(i);out.append(l);}
 $s('shipDialog').showModal();
}
$s('shipForm').onsubmit=async e=>{
 e.preventDefault();if(!adminMode||!activeUid)return;
 const {fs,db}=ctx,id=val('orderId'),uid=val('uid'),editing=editRecord,now=revision;
 if(!/^[A-Za-z0-9_-]{1,80}$/.test(id)||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)){ $s('formStatus').textContent='Use a valid order ID and customer Firebase UID (from Admin → Users).';return;}
 const eta=val('eta'); const tracking=val('tracking');
 if(tracking&&!/^[A-Za-z0-9 -]{4,80}$/.test(tracking)){ $s('formStatus').textContent='Enter a valid tracking number.';return;}
 const d={uid,product:val('product'),supplier:val('supplier'),supplierOrder:val('supplierOrder'),status:val('status'),carrier:val('carrier'),tracking,shipNote:val('shipNote'),eta:eta?fs.Timestamp.fromDate(new Date(eta+'T23:59:59Z')):null,updatedAt:fs.serverTimestamp()};
 $s('shipSave').disabled=true;try{
  await fs.runTransaction(db,async tx=>{const ref=fs.doc(db,'shipmentOrders',id),snap=await tx.get(ref);
   if(editing){if(!snap.exists()||snap.data().uid!==uid||M.ms(snap.data().updatedAt)!==M.ms(editing.updatedAt))throw Error('Changed; refresh first.');tx.update(ref,d);}
   else{if(snap.exists())throw Error('Duplicate order ID.');tx.set(ref,{...d,createdAt:fs.serverTimestamp()});}});
  if(now===revision){$s('shipDialog').close();await loadShipments();}
 }catch{$s('formStatus').textContent='Could not save. Verify access, unique order ID, and refresh before retrying.';}finally{$s('shipSave').disabled=false;}
};
$s('shipLogin').onsubmit=async e=>{e.preventDefault();if(!ctx)return;try{await ctx.sdk.signInWithEmailAndPassword(ctx.auth,val('shipEmail'),$s('shipPassword').value);$s('shipPassword').value='';}catch(err){$s('gateMessage').textContent=accountError(err);}};
$s('checkAccess').onclick=async()=>{try{const u=ctx?.auth.currentUser;if(u){await ctx.sdk.reload(u);await u.getIdToken(true);}await loadShipments();}catch{resetShip('Could not refresh account access.');}};
$s('logout').onclick=async()=>{resetShip('Signing out…');await ctx.sdk.signOut(ctx.auth);};$s('shipAdminLogout').onclick=$s('logout').onclick;
$s('newShipment').onclick=()=>openEditor();$s('shipClose').onclick=()=>$s('shipDialog').close();
$s('exactLookup').onclick=async()=>{
 if(!activeUid||!ctx)return;
 const term=val('shipSearch'), seq=revision;
 if(!/^[A-Za-z0-9_-]{1,80}$/.test(term)){$s('shipNotice').textContent='Enter the exact RealtyMetriq order ID to look up a specific shipment.';return;}
 try{const d=await ctx.fs.getDocFromServer(ctx.fs.doc(ctx.db,'shipmentOrders',term));
  if(seq!==revision)return;
  if(!d.exists())throw Error('Not found');
  records=[{...d.data(),id:d.id},...records.filter(r=>r.id!==d.id)];$s('shipFilter').value='all';
  $s('shipNotice').textContent='Exact order retrieved. Manual shipment status; use carrier link for current transit data.';renderShip();
 }catch{if(seq===revision)$s('shipNotice').textContent='No accessible shipment found for that order ID.';}
};
$s('shipRefresh').onclick=loadShipments;$s('shipSearch').oninput=renderShip;$s('shipFilter').onchange=renderShip;
connect().catch(()=>resetShip('Could not connect to Firebase.'));

