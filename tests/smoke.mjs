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
  assert.equal(vm.runInContext('templates.length',c),16);
  assert.equal(vm.runInContext('new Set(templates.map(t=>t.id)).size',c),16);
  assert.ok(vm.runInContext('templates.every(t=>products.some(p=>p.name===t.type))',c));
});

test('QR library, gated analytics, local campaign counting and studio routes', async () => {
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
  for(const f of ['qr.js','data.js','editor.js','upload.js','app.js'])vm.runInContext(await source(f),c);
  const run=s=>vm.runInContext(s,c);
  c.RealtyMetriqQR=c.window.RealtyMetriqQR;
  assert.ok(run("RealtyMetriqQR.create('https://realtymetriq.com',{errorCorrectionLevel:'M'}).modules.size")>=21);
  assert.equal(run('metrics().scans'),428);
  assert.match(run('analyticsPage()'), /Unlock analytics/);
  run("drafts.push({id:123,type:'Yard sign',qrmode:'tracked',campaignId:'test-id',campaignName:'Test sign',quantity:2,headline:'Test',brand:'Test',style:'Modern'})");
  assert.equal(run("metrics('30','test-id').scans"),0);
  run("tier='pro'; simulateScan(123)");
  assert.equal(run("metrics('30','test-id').scans"),1);
  assert.equal(run("metrics('30','test-id').unique"),1);
  assert.match(run('analyticsPage()'), /Export CSV/);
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
