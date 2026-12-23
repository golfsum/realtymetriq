import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import artwork from '../dist/artwork.js';
const source=name=>readFile(new URL('../dist/'+name,import.meta.url),'utf8');
test('physical print size, bleed, orientation and raster tile coverage',()=>{
 const dim=artwork.dimensions({size:'18 × 24 in',layout:'Landscape'},.125);
 assert.deepEqual([dim.w,dim.h,dim.W,dim.H],[24,18,24.25,18.25]);
 const [w,h]=artwork.pixels(dim,300),tiles=artwork.tiles(dim,300);
 assert.equal(tiles.reduce((n,t)=>n+t.w*t.h,0),w*h);assert.ok(tiles.every(t=>t.w<=1900&&t.h<=1900));
 assert.deepEqual(artwork.pixels(artwork.dimensions({size:'3.5 × 2 in',layout:'Landscape'}),300),[1125,675]);
});
test('proof has no fake QR, escapes text and validates stored layout adjustments',()=>{
 const v={size:'18 × 24 in',layout:'Landscape',type:'Yard sign',headline:'<script>Example</script>',qrmode:'static',url:'javascript:alert(1)',artworkAdjust:{headline:{x:999,y:-99,s:20}}};
 const m=artwork.makeModel(v); assert.equal(m.block,true);assert.ok(!m.parts.some(p=>p.key==='qr')); assert.match(artwork.svg(m),/&lt;script&gt;Example&lt;\/script&gt;/);
 assert.deepEqual(artwork.adjustments(v.artworkAdjust),{headline:{x:.85,y:-.85,s:1.8}});
 assert.equal(artwork.makeModel({...v,qrmode:'none'}).block,false);
 assert.doesNotMatch(artwork.svg(m),/stroke-dasharray/);assert.match(artwork.svg(m,{guides:true}),/stroke-dasharray/);
});
test('PDF contains physical trim boxes, JPEG resources and valid xref byte offsets',async()=>{
 const d=artwork.dimensions({size:'3.5 × 2 in',layout:'Landscape'}),t={x:0,y:0,w:1,h:1,width:1,height:1,bytes:Uint8Array.from([255,216,255,217])};
 const pdf=Buffer.from(await artwork.pdfBytes(d,300,[t]).arrayBuffer()),latin=pdf.toString('latin1');
 assert.match(latin,/\/MediaBox \[0 0 270 162\]/);assert.match(latin,/\/TrimBox \[9 9 261 153\]/);
 const x=Number(latin.match(/startxref\n(\d+)/)[1]);assert.equal(latin.slice(x,x+4),'xref');
 for(const [i,l] of latin.slice(x).split('\n').slice(3,8).entries()){const off=Number(l.slice(0,10));assert.ok(latin.slice(off).startsWith((i+1)+' 0 obj'))}
});
test('marketing kit creates distinct drafts; no fake campaigns, no sample branding/photo',async()=>{
 const c=vm.createContext({URL,Blob,localStorage:{getItem:()=>null},window:{},console});
 for(const f of ['data.js','editor.js','artwork.js','listing-kit.js'])vm.runInContext(await source(f),c);
 const kit=vm.runInContext(`buildListingKit({id:'l1',address:'123 Main',city:'Tucson',price:'$500,000',details:'3 beds'}, {sign:true,flyer:true,card:true,openSign:true,agent:'Jane Doe',broker:'My Brokerage',contact:'520-555-0101',url:'https://example.com/home',openInfo:'Saturday 1–3'}, {},1234)`,c);
 assert.equal(kit.length,4);assert.equal(new Set(kit.map(d=>d.id)).size,4);assert.ok(kit.every(d=>d.listingId==='l1'&&d.brand==='My Brokerage'&&d.url==='https://example.com/home'&&d.qrmode==='static'&&d.order===false&&!d.campaignId));
 assert.equal(kit[1].photo,''); assert.equal(kit[2].headline,'Jane Doe'); assert.equal(kit[3].details,'Saturday 1–3');
});
test('social graphics use exact format dimensions and safely escape listing details',async()=>{
 const c=vm.createContext({URL,Blob,console});for(const f of ['artwork.js','social.js'])vm.runInContext(await source(f),c);
 const s=vm.runInContext(`socialArtwork({address:'12 <Main>',city:'Tucson',price:'$500,000'}, {format:'Story / reel cover',brand:'Pinecrest',headline:'JUST LISTED',contact:'Jane',bg:'#123456'}, {})`,c);
 assert.equal(s.w,1080);assert.equal(s.h,1920);assert.match(s.svg,/12 &lt;Main&gt;/);assert.doesNotMatch(s.svg,/<Main>/);
});
test('upload preflight rejects fake file signatures and flags mismatched print proportions',async()=>{
 const c=vm.createContext({URL,Blob,TextDecoder,Uint8Array,console});vm.runInContext(await source('upload-check.js'),c);
 c.fake=new Blob(['not a PDF'],{type:'application/pdf'});c.fake.name='fake.pdf';await assert.rejects(vm.runInContext('inspectPrintFile(fake)',c),/do not match/);
 assert.match(vm.runInContext("printImageCheck({kind:'PNG',width:300,height:300},'18 × 24 in')",c),/Low resolution.*aspect ratio differs/);
});
