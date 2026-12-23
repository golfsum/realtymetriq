import {test} from 'node:test';
import assert from 'node:assert/strict';
import V from '../functions/visitors.js';
import M from '../dist/campaign-model.js';
const day='2026-12-22',now=Date.parse(day+'T23:59:00Z'),id='a'.repeat(27),path='/r/'+id;
const req=(headers={},method='GET',body)=>({method,body,get:k=>headers[k]});
test('QR measurement uses a shared day marker scoped to one campaign, no identifying token',()=>{
 const first=V.marker(req(),{day,path,now});assert.equal(first.repeat,false);assert.ok(first.cookie.includes('rm_day='+day));assert.ok(first.cookie.includes('Path='+path));assert.ok(first.cookie.includes('Max-Age=60'));assert.match(first.cookie,/Secure; HttpOnly; SameSite=Lax/);
 assert.equal(V.marker(req({Cookie:'other=xyz; rm_day='+day}),{day,path,now}).repeat,true);
 assert.equal(V.marker(req({Cookie:'rm_day=2026-12-21'}),{day,path,now}).repeat,false);
 assert.equal(V.marker(req({Cookie:'rm_day='+day+'-fake'}),{day,path,now}).repeat,false);
 assert.deepEqual(V.qrRoute('/branded'+path),{id,branded:true});assert.deepEqual(V.qrRoute(path),{id,branded:false});assert.equal(V.qrRoute('/r/short'),null);
});
test('public site measurements reject invalid origins and page types, honor opt-out and known bots',()=>{
 const body={page:'home'},headers={Origin:'https://realtymetriq.com','Sec-Fetch-Site':'same-origin','User-Agent':'Mozilla'};
 assert.equal(V.validSite(req(headers,'POST',body)),true);assert.equal(V.validSite(req({...headers,Origin:'https://evil.example'},'POST',body)),false);
 assert.equal(V.validSite(req(headers,'POST',{page:'admin'})),false);assert.equal(V.validSite(req(headers,'POST',{page:'home',uid:'private'})),false);assert.equal(V.validSite(req(headers,'GET',body)),false);
 assert.equal(V.eligible(req({...headers,'Sec-GPC':'1'})),false);assert.equal(V.eligible(req({...headers,DNT:'1'})),false);assert.equal(V.eligible(req({'User-Agent':'Googlebot'})),false);assert.equal(V.eligible(req(headers)),true);
});
test('legacy count coverage stays distinct from measured daily estimates',()=>{
 const r=M.summary([{name:'Old + new',id:'a',product:'Sign',enabled:true,daily:[{day,scans:8,measuredScans:5,estimatedDailyVisitors:3,repeatScans:2}]}],[day]);
 assert.equal(r.scans,8);assert.equal(r.measuredScans,5);assert.equal(r.estimatedDailyVisitors,3);assert.equal(r.repeatScans,2);assert.equal(M.summary([],[]).measuredScans,0);
});
