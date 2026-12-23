'use strict';
const el=id=>document.getElementById(id);
const views={
 visitors:{title:'Website visitors',icon:'◉',desc:'Estimated daily browsers and public page views. Counts are approximate, not people or leads.'},
 overview:{title:'Overview',icon:'▦',desc:'A snapshot of platform activity and operational health.'},
 users:{title:'Users',icon:'◎',desc:'Observed authenticated accounts, verification and last activity.'},
 orders:{title:'Orders',icon:'▤',desc:'Confirmed print orders, revenue, production costs and delivery status.'},
 suppliers:{title:'Suppliers & pricing',icon:'◇',desc:'Compare landed costs, plan profitable prices and manage supplier onboarding.'},
 qr:{title:'QR tracking',icon:'▧',desc:'Scan volume and buyer actions by campaign and print product.'},
 errors:{title:'Errors',icon:'!',desc:'Latest browser diagnostics and trusted server-side error reports.'},
 api:{title:'API usage',icon:'⌁',desc:'Browser API samples and trusted server/provider usage reports.'}
};
const sources={
 visitors:{time:'at',fields:[['Day (UTC)','day'],['Page views','pageViews'],['Estimated daily visitors','estimatedDailyVisitors'],['Repeat views','repeatViews'],['Home views','homeViews'],['Property views','propertyViews'],['Agent views','agentViews']]},
 users:{collection:'userActivity',time:'lastSeen',fields:[['Account ID','id'],['Email verified','verified'],['First seen','firstSeen'],['Last seen','lastSeen']]},
 orders:{collection:'adminOrders',time:'at',fields:[['Order ID','id'],['Product','product'],['Quantity','quantity'],['Status','status'],['Revenue (USD)','revenueUsd'],['Cost (USD)','costUsd'],['Created','at']]},
 qr:{collection:'adminQrDaily',time:'at',fields:[['Campaign','campaign'],['Product / variant','product'],['Scans','scans'],['Measured scans','measuredScans'],['Est. daily visitors','estimatedDailyVisitors'],['Repeat scans','repeatScans'],['Page views','pageViews'],['Contact downloads','contactDownloads'],['Property saves','propertySaves'],['Listing clicks','listingClicks'],['Call clicks','callClicks'],['Text clicks','textClicks'],['Email clicks','emailClicks'],['Date','at']]},
 clientErrors:{collection:'clientErrors',time:'at',fields:[['Account ID','id'],['Category','kind'],['Last occurrence','at']]},
 errors:{collection:'adminServerErrors',time:'at',fields:[['Service','service'],['Code','code'],['Severity','severity'],['Count','count'],['Date','at']]},
 clientApi:{collection:'clientApiSamples',time:'at',fields:[['Account ID','id'],['Operation','operation'],['Success','ok'],['Latency (ms)','latencyMs'],['Observed','at']]},
 api:{collection:'adminApiDaily',time:'at',fields:[['Service','service'],['Operation','operation'],['Requests','requests'],['Failures','failures'],['Average ms','avgLatencyMs'],['Cost (USD)','costUsd'],['Date','at']]}
};
let session=null,authDb=null,rows={},failures={},view='overview',lastRefresh=null,epoch=0,loading=false;
const n=v=>Number.isFinite(v)?v:0;
const total=(a,field)=>a.reduce((sum,r)=>sum+n(r[field]),0);
const money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v);
const fmt=v=>v instanceof Date?v.toLocaleString():typeof v==='boolean'?(v?'Yes':'No'):v===undefined||v===null?'—':typeof v==='object'?'—':String(v);
const time=v=>v instanceof Date?v.getTime():NaN;
function currentRows(key){
 const days=Number(el('range').value); const cutoff=days?Date.now()-days*86400000:-Infinity;
 return (rows[key]||[]).filter(r=>time(r[sources[key].time])>=cutoff);
}
function showGate(message=''){
 ++epoch; session=null; rows={};failures={};loading=false;lastRefresh=null;
 el('dashboard').hidden=true;el('gate').hidden=false;el('who').textContent='';el('gateStatus').textContent=message;
 el('metrics').replaceChildren();el('tableWrap').replaceChildren();el('overviewPanels').replaceChildren();el('supplierPanel').replaceChildren();if(typeof clearSupplierWorkspace==='function')clearSupplierWorkspace();
 const user=authDb?.auth.currentUser;
 el('login').hidden=!!user;el('createAccount').hidden=!!user;el('resetPassword').hidden=!!user;
 el('gateSignOut').hidden=!user;el('refreshAccess').hidden=!user;el('resendVerification').hidden=!user||user.emailVerified;
}
async function init(){
 if(!authDb){
  const [a,fs]=await Promise.all([loadAccountAuth(),import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js')]);
  authDb={...a,fs,db:fs.getFirestore(a.auth.app)};
 }
 return authDb;
}
async function checkAccess(){
 const {auth,fs,db}=await init(), user=auth.currentUser;
 if(!user){showGate('Sign in to continue.');return false;}
 if(!user.emailVerified){showGate('Verify your email, then select Refresh verification.');return false;}
 try {
  const allowed=await fs.getDocFromServer(fs.doc(db,'adminAllowlist',user.email));
  if(!allowed.exists()||allowed.data().enabled!==true||auth.currentUser?.uid!==user.uid){
   showGate('This account does not have administrator access.');return false;
  }
  session=user.uid;el('gate').hidden=true;el('dashboard').hidden=false;el('who').textContent=user.email;
  return true;
 } catch {showGate('Unable to verify administrator access. Check your connection or permissions.');return false;}
}
async function refresh(){
 if(loading)return;
 loading=true;el('refresh').disabled=true;el('notice').textContent='Checking authorization and loading records…';
 const current=++epoch;
 try {
  if(!await checkAccess())return;
  const {fs,db,auth}=authDb, uid=session;
  const result=await Promise.allSettled(Object.entries(sources).map(async ([key,s])=>{
   if(key==='visitors'){const v=await studioApi('/admin-visitors','GET',undefined,uid);return [key,v.items.map(r=>({...r,at:new Date(r.at)}))];}
   const q=fs.query(fs.collection(db,s.collection),fs.orderBy(s.time,'desc'),fs.limit(250));
   const snap=await fs.getDocsFromServer(q);
   return [key,snap.docs.map(d=>{
    const clean={id:d.id};
    for(const [,field] of s.fields)if(field!=='id'){
     const v=d.data()[field]; clean[field]=v&&typeof v.toDate==='function'?v.toDate():v;
    }
    return clean;
   })];
  }));
  if(epoch!==current||auth.currentUser?.uid!==uid)return;
  // Never show stale privileged data on permission errors.
  if(result.some(r=>r.status==='rejected'&&r.reason?.code==='permission-denied')){
   showGate('Access was denied while retrieving reports.');return;
  }
  rows={};failures={};
  result.forEach((r,i)=>{if(r.status==='fulfilled'){const [k,v]=r.value;rows[k]=v;}else failures[Object.keys(sources)[i]]=true;});
  lastRefresh=new Date();render();
 }catch{showGate('Reporting service could not be reached. Sign in or try refreshing again.');}
 finally{loading=false;el('refresh').disabled=false;}
}
function node(tag,cls,text){
 const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;
}
function makeMetrics(specs){
 const out=el('metrics');out.replaceChildren();
 for(const [label,value,detail] of specs){const card=node('div','metric');card.append(node('div','metric-label',label),node('div','metric-value',String(value)),node('div','metric-detail',detail));out.append(card);}
}
const available=(k,value)=>failures[k]?'—':value;
const noRecords=(k,value)=>failures[k]||!currentRows(k).length?'—':value;
function pretty(key,r){return sources[key].fields.map(([,field])=>fmt(r[field]));}
function displayKeys(){
 if(view==='suppliers')return [];
 if(view==='overview')return ['users'];
 if(view==='errors')return ['clientErrors','errors'];
 if(view==='api')return ['clientApi','api'];
 return [view];
}
const sourceTitles={visitors:'Daily public visitor reports',users:'Observed accounts',orders:'Confirmed orders',qr:'Campaign scan reports',clientErrors:'Latest browser diagnostics',errors:'Server error reports',clientApi:'Latest browser API samples',api:'Server/provider API usage'};
function filtered(k){
 const term=el('search').value.trim().toLowerCase();
 return currentRows(k).filter(r=>!term||pretty(k,r).join(' ').toLowerCase().includes(term));
}
function renderTables(){
 const out=el('tableWrap');out.replaceChildren();
 for(const key of displayKeys()){
   if(displayKeys().length>1){const h=node('h2','',sourceTitles[key]);h.style.margin='18px 0 7px';out.append(h);}
   if(failures[key]){out.append(node('p','empty','Could not load this report. Refresh to retry.'));continue;}
   const data=filtered(key);
   if(!data.length){const empty=node('div','empty');empty.append(node('b','',el('search').value?'No matching records':'No records yet'),node('span','',key==='users'||key.startsWith('client')?'Records appear as eligible customers use the signed-in studio.':'Waiting for trusted server integration or the first real event.'));out.append(empty);continue;}
   const t=node('table'),thead=node('thead'),tr=node('tr');for(const [label] of sources[key].fields)tr.append(node('th','',label));thead.append(tr);t.append(thead);
   const body=node('tbody');for(const row of data){const r=node('tr');for(const value of pretty(key,row))r.append(node('td','',value));body.append(r);}t.append(body);out.append(t);
 }
}
function renderOverview(){
 const area=el('overviewPanels');area.replaceChildren();area.hidden=view!=='overview';
 if(view!=='overview')return;
 const left=node('section','panel');left.append(node('h2','','Last-seen activity'),node('p','muted','Observed accounts by last activity date • past 14 days'));
 const chart=node('div','trend');const days=Array.from({length:14},(_,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-13+i);return d;});
 const counts=days.map(d=>currentRows('users').filter(r=>time(r.lastSeen)>=d.getTime()&&time(r.lastSeen)<new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime()).length);
 const max=Math.max(1,...counts);
 for(let i=0;i<14;i++){const col=node('div','barcol'),bar=node('div','bar');bar.style.height=Math.max(1,counts[i]/max*100)+'%';bar.title=days[i].toLocaleDateString()+': '+counts[i]+' accounts';bar.setAttribute('aria-label',bar.title);col.append(bar);chart.append(col);}
 const labels=node('div','chart-labels');labels.append(node('span','',days[0].toLocaleDateString()),node('span','','Today'));left.append(chart,labels);
 const right=node('section','panel');right.append(node('h2','','Data sources'),node('p','muted','Integration and reporting coverage'));
 for(const [label,status,live] of [['Firebase account activity','Instrumented',true],['Browser diagnostics','Sampled',true],['Print vendor / Stripe','Not connected',false],['Public QR redirects','Deployed',true],['Server API usage','Not connected',false]]){
  const r=node('div','integration');r.append(node('span','',label),node('span','tag'+(live?' live':''),status));right.append(r);
 }
 area.append(left,right);
}
function render(){
 if(!session)return;
 const u=currentRows('users'),o=currentRows('orders'),q=currentRows('qr'),ce=currentRows('clientErrors'),se=currentRows('errors'),ca=currentRows('clientApi'),a=currentRows('api');
 const revenue=total(o,'revenueUsd'),cost=total(o,'costUsd');
 el('pageTitle').textContent=views[view].title;el('pageDesc').textContent=views[view].desc;
 document.querySelectorAll('.nav-button').forEach(btn=>{btn.classList.toggle('active',btn.dataset.view===view);btn.setAttribute('aria-current',btn.dataset.view===view?'page':'false');});
 const isSupplier=view==='suppliers';
 el('supplierPanel').hidden=!isSupplier;el('metrics').hidden=isSupplier;el('tablePanel').hidden=isSupplier;
 el('range').hidden=isSupplier;el('export').hidden=isSupplier;
 if(isSupplier){el('overviewPanels').hidden=true;el('notice').classList.remove('error');el('notice').textContent='Supplier planning only · No live ordering or charges · Costs are indicative until confirmed.';renderSupplierPanel();return;}
 const specs={
 visitors:[['Est. daily visitors',noRecords('visitors',total(currentRows('visitors'),'estimatedDailyVisitors')),'Sum of daily browser estimates; not distinct people'],['Public page views',noRecords('visitors',total(currentRows('visitors'),'pageViews')),'Public site, agent and property pages'],['Repeat views',noRecords('visitors',total(currentRows('visitors'),'repeatViews')),'Repeat on the same UTC day'],['Days with data',available('visitors',currentRows('visitors').length),'No retroactive estimates']],
 overview:[['Est. daily visitors',noRecords('visitors',total(currentRows('visitors'),'estimatedDailyVisitors')),'Public browser estimates summed by day'],['Observed users',available('users',u.length),'Active in selected period, not all Auth users'],['Confirmed orders',available('orders',o.length),'Trusted order reports only'],['QR scans',noRecords('qr',total(q,'scans')),'Trusted public scan reports'],['Browser error reports',available('clientErrors',ce.length),'Latest report per verified account']],
 users:[['Observed accounts',available('users',u.length),'Last-seen date in period'],['Verified observed',available('users',u.filter(r=>r.verified).length),'Verification status at last visit'],['First seen in period',available('users',u.filter(r=>!Number(el('range').value)||time(r.firstSeen)>=Date.now()-Number(el('range').value)*86400000).length),'First observed, not total signups'],['Firebase user directory','Open console','Authoritative account list in Firebase Auth']],
 orders:[['Confirmed orders',available('orders',o.length),'No demo orders included'],['Revenue',noRecords('orders',money(revenue)),'Reported USD'],['Production cost',noRecords('orders',money(cost)),'Reported vendor cost'],['Gross profit',noRecords('orders',money(revenue-cost)),'Before other expenses']],
 qr:[['Total scans',noRecords('qr',total(q,'scans')),'Trusted redirect reports'],['Contact downloads',noRecords('qr',total(q,'contactDownloads')),'vCard download requests'],['Campaigns observed',noRecords('qr',new Set(q.map(r=>r.campaign)).size),'Distinct campaign labels'],['Page views',noRecords('qr',total(q,'pageViews')),'Reported page load events']],
 errors:[['Browser reports',available('clientErrors',ce.length),'Latest sampled error per verified account'],['JavaScript errors',available('clientErrors',ce.filter(r=>r.kind==='javascript').length),'Client-reported'],['Promise errors',available('clientErrors',ce.filter(r=>r.kind==='promise').length),'Client-reported'],['Server error count',noRecords('errors',total(se,'count')),'Trusted server reports']],
 api:[['Browser samples',available('clientApi',ca.length),'Latest sample per verified account'],['Sample failures',available('clientApi',ca.filter(r=>r.ok===false).length),'Browser samples only'],['Server requests',noRecords('api',total(a,'requests')),'Trusted provider totals'],['API cost',noRecords('api',money(total(a,'costUsd'))),'Trusted provider usage']]
 };
 makeMetrics(specs[view]);renderOverview();
 el('tableTitle').textContent=view==='overview'?'Recent account activity':view==='errors'?'Error reports':view==='api'?'API reports':sourceTitles[view];
 el('tableDesc').textContent='Filtered to the selected date range; up to 250 recent records per source.';
 renderTables();
 const bad=Object.keys(failures).length;el('notice').classList.toggle('error',bad>0);
 el('notice').textContent=(bad?bad+' report sources failed to load. ':'')+'Live Firestore reports • '+(lastRefresh?'Refreshed '+lastRefresh.toLocaleTimeString():'Loading')+' • Client reports are sampled and untrusted; no sample orders or scans.';
}
function selectView(key){if(!views[key])return;view=key;el('search').value='';document.querySelector('.sidebar').classList.remove('open');render();}
function csvCell(value){let s=String(value);if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function exportCsv(){
 if(!session)return;
 const keys=displayKeys().filter(k=>!failures[k]);const output=[['Report source','Field 1','Field 2','Field 3','Field 4','Field 5','Field 6','Field 7']];
 for(const k of keys){output.push([sourceTitles[k],...sources[k].fields.map(f=>f[0])]);for(const r of filtered(k))output.push([sourceTitles[k],...pretty(k,r)]);}
 const url=URL.createObjectURL(new Blob([output.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='realtymetriq-admin-'+view+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function gateAction(fn){
 const controls=[...el('gate').querySelectorAll('button')];controls.forEach(b=>b.disabled=true);el('gateStatus').textContent='Working…';
 try{const a=await init();await fn(a);}catch(e){el('gateStatus').textContent=accountError(e);}
 finally{controls.forEach(b=>b.disabled=false);}
}
el('login').onsubmit=e=>{e.preventDefault();gateAction(async({auth,sdk})=>{await sdk.signInWithEmailAndPassword(auth,el('email').value.trim(),el('password').value);el('password').value='';await refresh();});};
el('createAccount').onclick=()=>{if(!el('email').reportValidity())return;if(el('password').value.length<8){el('gateStatus').textContent='Enter a password of at least 8 characters.';return;}gateAction(async({auth,sdk})=>{await sdk.createUserWithEmailAndPassword(auth,el('email').value.trim(),el('password').value);el('password').value='';showGate('Account created. Verify your email before using admin access.');try{await sdk.sendEmailVerification(auth.currentUser);el('gateStatus').textContent='Verification email sent. After verifying, select Refresh verification.';}catch{el('gateStatus').textContent='Account created. Select Resend verification.';}});};
el('resetPassword').onclick=()=>{if(!el('email').reportValidity())return;gateAction(async({auth,sdk})=>{try{await sdk.sendPasswordResetEmail(auth,el('email').value.trim());}catch(e){if(e.code!=='auth/user-not-found')throw e;}el('gateStatus').textContent='If the account exists, a reset email will be sent.';});};
el('refreshAccess').onclick=()=>gateAction(async({auth,sdk})=>{if(auth.currentUser){await sdk.reload(auth.currentUser);await auth.currentUser.getIdToken(true);}await refresh();});
el('resendVerification').onclick=()=>gateAction(async({auth,sdk})=>{await sdk.sendEmailVerification(auth.currentUser);el('gateStatus').textContent='Verification email sent.';});
async function signOutAdmin(){try{const {auth,sdk}=await init();await sdk.signOut(auth);}finally{showGate('Signed out.');}}
el('signOut').onclick=signOutAdmin;el('gateSignOut').onclick=signOutAdmin;
el('refresh').onclick=refresh;el('range').onchange=render;el('search').oninput=renderTables;el('export').onclick=exportCsv;
el('menu').onclick=()=>document.querySelector('.sidebar').classList.toggle('open');
for(const [key,v] of Object.entries(views)){const b=node('button','nav-button');b.dataset.view=key;b.append(node('span','nav-icon',v.icon),node('span','',v.title));b.onclick=()=>selectView(key);el('navigation').append(b);}
init().then(async({auth,sdk})=>{
 sdk.onAuthStateChanged(auth,user=>{if(!user)showGate();else if(session&&user.uid!==session)showGate('Account changed. Sign in again.');});
 if(auth.currentUser)await refresh();
}).catch(()=>showGate('Firebase sign-in is unavailable. Refresh to retry.'));
