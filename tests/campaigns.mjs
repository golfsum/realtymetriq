import {test} from 'node:test';
import assert from 'node:assert/strict';
import M from '../dist/campaign-model.js';
const a={id:'a',name:'Sign',product:'Yard sign',listing:'Home A',enabled:true,daily:[{day:'2026-12-21',scans:10,ios:6,android:4,pageViews:5,contactDownloads:2}]};
const b={id:'b',name:'Flyer',variant:'B',product:'Property flyer',listing:'Home A',enabled:false,daily:[{day:'2026-12-21',scans:3,desktop:3,listingClicks:1}]};
test('dashboard compares real counts, devices, buyer actions and zero days without inventing data',()=>{
 const r=M.summary([a,b],['2026-12-20','2026-12-21']);assert.equal(r.scans,13);assert.equal(r.pageViews,5);assert.equal(r.devices.reduce((s,d)=>s+d.count,0),13);assert.equal(r.enabled,1);assert.deepEqual(r.days.map(d=>d.scans),[0,13]);assert.equal(r.actions.find(x=>x.key==='contactDownloads').count,2);assert.equal(r.campaignRanks[0].id,'a');assert.equal(M.summary([],[]).scans,0);
});
test('filters intersect across listing, campaign and product',()=>{
 assert.deepEqual(M.filter([a,b],{listing:'Home A',product:'Property flyer'}),[b]);assert.deepEqual(M.filter([a,b],{campaign:'a',product:'Property flyer'}),[]);assert.equal(M.filter([a,b],{listing:'Home B'}).length,0);
});
test('custom-domain routing uses the trusted Firebase functions and never caches API/QR responses',async()=>{
 const {readFile}=await import('node:fs/promises');const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 for(const path of ['api/studio','api/public','r'])assert.equal(config.rewrites.find(r=>r.source==='/'+path+'/:path*').destination,'https://realtymetriq.web.app/'+path+'/:path*');
 for(const path of ['/api/:path*','/r/:path*'])assert.equal(config.headers.find(h=>h.source===path).headers.find(h=>h.key==='Vercel-CDN-Cache-Control').value,'no-store');
});
test('new branded QR URLs recognize legacy Firebase URLs without confusing unrelated sites',async()=>{
 const {readFile}=await import('node:fs/promises');const {runInNewContext}=await import('node:vm');const code=await readFile(new URL('../dist/live-api.js',import.meta.url),'utf8');
 const id='a'.repeat(27);
 const check=runInNewContext(code+'\n;({make:realtyCampaignURL,valid:isRealtyCampaignURL})',{URL,encodeURIComponent});
 assert.equal(check.make(id),'https://realtymetriq.com/r/'+id);
 assert.equal(check.valid(check.make(id)),true);assert.equal(check.valid('https://realtymetriq.web.app/r/'+id),true);
 assert.equal(check.valid('https://evil.example/r/'+id),false);assert.equal(check.valid('https://realtymetriq.com/r/short'),false);
});

test('group comparison uses only observable buyer actions and preserves external link scans',()=>{
 const rows=M.comparisons([{product:'Yard sign',destinationKind:'url',daily:[{scans:20}]},{product:'Yard sign',destinationKind:'property',daily:[{scans:10,pageViews:9,contactDownloads:3,listingClicks:2}]},{product:'Flyer',destinationKind:'url',daily:[{scans:3}]}],'product');
 assert.equal(rows[0].scans,30);assert.equal(rows[0].measuredPageScans,10);assert.equal(rows[0].actionsPer100,50);assert.equal(rows[1].actionsPer100,null);
});
