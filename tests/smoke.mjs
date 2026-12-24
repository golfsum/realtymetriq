import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import vm from 'node:vm';
const source = name => readFile(new URL('../dist/'+name, import.meta.url), 'utf8');

test('all templates and products render; paths and brand are current', async () => {
  const html=await source('index.html');
  const css=(await source('base.css'))+(await source('style.css'));
  const names=await readdir(new URL('../dist/',import.meta.url));
  assert.match(html, /<title>RealtyMetriq/);
  assert.doesNotMatch(html, /RealMarque/i);
  for (const [,asset] of [...html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|webp|svg))"/g),...css.matchAll(/url\(['"]?([^)'"]+\.webp)/g)]) {
    assert.ok(names.includes(asset), 'Missing asset '+asset);
  }
  const c=vm.createContext({});
  vm.runInContext(await source('data.js'),c);
  assert.equal(vm.runInContext('products.length',c),3);
  assert.equal(vm.runInContext('templates.length',c),17);
  assert.equal(vm.runInContext('new Set(templates.map(t=>t.id)).size',c),17);
  assert.ok(vm.runInContext('templates.every(t=>products.some(p=>p.name===t.type))',c));
});

test('QR library, no simulated analytics or locally unlocked plan, and studio routes', async () => {
  const storage=new Map();
  const nodes=new Map();
  const el=id=>{
    if(!nodes.has(id))nodes.set(id,{innerHTML:'',hidden:false,querySelectorAll:()=>[],classList:{add(){},remove(){},toggle(){}},style:{}});
    return nodes.get(id);
  };
  const c=vm.createContext({
    console, URL, Blob, TextEncoder, setTimeout,
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    document:{getElementById:el,body:{classList:{add(){},remove(){}}},addEventListener(){}},
    window:{addEventListener(){},scrollTo(){}},
    location:{hash:'',origin:'https://realtymetriq.com',pathname:'/'}
  });
  for(const f of ['qr.js','data.js','editor.js','artwork.js','artwork-ui.js','upload.js','workspace-cloud.js','listing-kit.js','app.js'])vm.runInContext(await source(f),c);
  const run=s=>vm.runInContext(s,c);
  c.RealtyMetriqQR=c.window.RealtyMetriqQR;
  assert.ok(run("RealtyMetriqQR.create('https://realtymetriq.com',{errorCorrectionLevel:'M'}).modules.size")>=21);
  assert.equal(run('metrics().scans'),0);
  assert.equal(run("metrics('30','all',true).scans"),428);
  assert.match(run('analyticsPage()'), /Open QR analytics/);
  run("drafts.push({id:123,type:'Yard sign',qrmode:'tracked',campaignId:'test-id',campaignName:'Test sign',quantity:2,headline:'Test',brand:'Test',style:'Modern'})");
  assert.equal(run("metrics('30','test-id').scans"),0);
  run("tier='pro'; simulateScan(123)");
  assert.equal(run("metrics('30','test-id').scans"),0);
  assert.equal(run("metrics('30','test-id').unique"),0);
  assert.match(run('analyticsPage()'), /Open QR analytics/);
  for(const name of ['overview','listings','templates','designs','orders','analytics','brand','billing']){
    // renderApp attaches a listener to a stub brand form, and otherwise renders markup.
    run("showPage("+JSON.stringify(name)+")");
    assert.ok(el('appcontent').innerHTML.length>100, name);
  }
  assert.match(el('appbar').innerHTML,/RealtyMetriq Studio/);
});

test('static server returns all application assets with correct MIME', async () => {
  const port=37951;
  const child=spawn(process.execPath,['dev-server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
  try {
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Server startup timeout')),5000);
      child.once('error',err=>{clearTimeout(timer);reject(err)});
      child.stdout.once('data',()=>{clearTimeout(timer);resolve()});
    });
    const base='http://127.0.0.1:'+port;
    const index=await fetch(base+'/');
    assert.equal(index.status,200);
    assert.match(await index.text(),/RealtyMetriq/);
    for(const name of await readdir(new URL('../dist/',import.meta.url))){
      const result=await fetch(base+'/'+name);
      assert.equal(result.status,200,name);
      if(name.endsWith('.webp'))assert.equal(result.headers.get('content-type'),'image/webp');
      if(name.endsWith('.svg'))assert.equal(result.headers.get('content-type'),'image/svg+xml');
      assert.ok((await result.arrayBuffer()).byteLength>0,name);
    }
    assert.equal((await fetch(base+'/missing.file')).status,404);
  } finally {child.kill()}
});

test('admin surface gates data behind verified Firebase allowlist; supports all report sections', async () => {
  const makeNode=()=>({hidden:false,disabled:false,textContent:'',children:[],value:'',dataset:{},style:{},classList:{toggle(){},remove(){},add(){}},append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args},setAttribute(){},querySelectorAll:()=>[]});
  const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,makeNode());return nodes.get(id);};
  get('dashboard').hidden=true;get('range').value='30';
  const c=vm.createContext({document:{getElementById:get,createElement:makeNode,querySelectorAll:()=>[],querySelector:()=>makeNode()},Date,Intl,console,URLSearchParams,location:{search:''},window:{},loadAccountAuth:()=>Promise.reject(Error('Mock network'))});
  vm.runInContext(await source('admin.js'),c);
  await new Promise(resolve=>setImmediate(resolve));
  const r=code=>vm.runInContext(code,c);
  assert.equal(get('dashboard').hidden,true);
  r("authDb={auth:{currentUser:{uid:'customer', email:'customer@example.invalid',emailVerified:true}},fs:{doc:()=>({}),getDocFromServer:async()=>({exists:()=>false})},db:{}}");
  assert.equal(await r('checkAccess()'),false);
  assert.equal(get('dashboard').hidden,true);
  r("authDb={auth:{currentUser:{uid:'admin', email:'admin@example.invalid',emailVerified:true}},fs:{doc:()=>({}),getDocFromServer:async()=>({exists:()=>true,data:()=>({enabled:true})})},db:{}}");
  assert.equal(await r('checkAccess()'),true);
  assert.equal(get('dashboard').hidden,false);
  for(const key of ['overview','users','orders','qr','errors','api','inquiries']){
    r("selectView("+JSON.stringify(key)+")");
    assert.ok(get('pageTitle').textContent.length>0);
    assert.equal(get('metrics').children.length,key==='overview'?5:4);
    assert.ok(get('tableWrap').children.length>0);
  }
  r('showGate()');assert.equal(get('dashboard').hidden,true);
  assert.equal(get('tableWrap').children.length,0);
  assert.equal(r("csvCell('=1+1')"),'"\'=1+1"');
  const rules=await readFile(new URL('../firestore.rules',import.meta.url),'utf8');
  assert.match(rules,/match \/adminAllowlist\/\{email\}/);
  assert.match(rules,/email_verified == true/);
  assert.match(rules,/match \/\{document=\*\*\} \{ allow read, write: if false; \}/);
});

test('supplier economics calculates contribution margin and never ranks unknown costs as free', async()=>{
 const c=vm.createContext({});vm.runInContext(await source('supplier-pricing.js'),c);
 const p=c.SupplierPricing;
 const a=p.economics({price:199,print:99,shipping:20,extras:0,target:45,feePct:2.9,feeFlat:.3});
 assert.equal(a.landed,119);assert.equal(a.profit,73.93);
 assert.ok(a.recommended>199);
 const atTarget=p.economics({price:a.recommended,print:99,shipping:20,extras:0,target:45,feePct:2.9,feeFlat:.3});
 assert.ok(atTarget.margin>=45);
 const r=p.rank([{name:'missing',print:40,shipping:null,extras:0},{name:'complete',print:99,shipping:20,extras:0}],{price:199,target:45,feePct:2.9,feeFlat:.3});
 assert.equal(r[0].name,'complete');assert.equal(r[1].result,null);
 assert.equal(p.economics({price:199,print:-1,shipping:0}),null);
});
test('Prodigi quote helper uses sandbox quote-only endpoint and rejects live keys',async()=>{
 const {sandboxQuote}=await import('../scripts/prodigi-sandbox.mjs');
 let observed;
 const stub=async(url,options)=>{observed={url,method:options.method,body:JSON.parse(options.body)};return {ok:true,json:async()=>({quotes:[]})};};
 await sandboxQuote({key:'test-sandbox-key',sku:'TEST-SKU',copies:10},stub);
 assert.equal(observed.url,'https://api.sandbox.prodigi.com/v4.0/quotes');
 assert.equal(observed.method,'POST');assert.equal(observed.body.items[0].copies,10);
 await assert.rejects(()=>sandboxQuote({key:'live_not_allowed',sku:'TEST-SKU',copies:1},stub));
});

test('shipment tracking identifies delays, missing estimates and carrier links safely',async()=>{
 const c=vm.createContext({Date,URL});vm.runInContext(await source('shipment-model.js'),c);
 const m=c.ShipmentModel, now=Date.parse('2026-12-21T12:00:00Z');
 const r={id:'RM-1',uid:'user-1',status:'shipped',product:'Yard sign',carrier:'UPS',tracking:'1Z1234',eta:new Date(now+86400000),updatedAt:new Date(now)};
 assert.equal(m.health(r,now),'On schedule');
 assert.equal(m.health({...r,eta:new Date(now-1)},now),'Overdue');
 assert.equal(m.health({...r,tracking:''},now),'Missing tracking');
 assert.equal(m.health({...r,eta:null},now),'No estimate');
 assert.equal(m.health({...r,updatedAt:new Date(now-73*3600000)},now),'Needs update');
 assert.equal(m.health({...r,status:'delivered',eta:new Date(now-1)},now),'Delivered');
 assert.equal(m.health({...r,status:'exception'},now),'Exception');
 assert.equal(m.match(r,'user-1','all',now),true);
 assert.equal(m.match(r,'1z1234','all',now),true);
 assert.equal(m.match(r,'wrong','all',now),false);
 assert.equal(m.match({...r,eta:new Date(now-1)},'','attention',now),true);
 assert.equal(m.trackingUrl('UPS','1Z1234'),'https://www.ups.com/track?tracknum=1Z1234');
 assert.equal(m.trackingUrl('UPS','javascript:evil'),null);
 assert.equal(m.trackingUrl('toString','123456'),null);
 const rules=await readFile(new URL('../firestore.rules',import.meta.url),'utf8');
 assert.match(rules,/match \/shipmentOrders\/\{id\}/);
 assert.match(rules,/request\.resource\.data\.uid == resource\.data\.uid/);
 assert.match(rules,/allow create: if isAdmin\(\) && id\.matches/);
 assert.match(rules,/allow update: if isAdmin\(\) && validShipment/);
 assert.match(await source('admin.html'),/shipping\.html\?mode=admin/);
 assert.match(await source('app.js'),/Track confirmed shipments/);
});

test('prelaunch pricing and private inquiry intake', async()=>{
 const home=await source('index.html'), page=await source('interest.html'), logic=await source('interest.js');
 assert.doesNotMatch(home,/\$(?:0|19|49)(?:<|\s)/);
 assert.equal((home.match(/class="price launch-price">Coming soon/g)||[]).length,3);
 assert.match(home,/href="interest.html"/);
 assert.match(page,/id="submitInquiry" type="submit" disabled/);
 assert.match(logic,/await fs.setDoc\(/);
 assert.match(logic,/launchInquiries',u.uid/);
 const rules=await readFile(new URL('../firestore.rules',import.meta.url),'utf8');
 assert.match(rules,/match \/launchInquiries\/\{uid\} \{\s*allow create: if verifiedEmail\(\) && isOwner\(uid\) && validInquiry\(request.resource.data\);\s*allow get: if isAdmin\(\);\s*allow list: if isAdmin\(\) && request.query.limit <= 250;\s*allow update, delete: if false;/);
});

