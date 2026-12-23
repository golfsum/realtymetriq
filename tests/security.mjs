import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import C from '../functions/core.js';
import S from '../functions/security.js';
import P from '../functions/pages-core.js';
import V from '../functions/visitors.js';
const invalid=['javascript:alert(1)','data:text/html,hello','//example.com','https:example.com','https://user@example.com','https://example.com:444/','https://127.1/','https://0x7f000001/','https://[::1]/','https://host.localhost/','https://host.internal/','https://example.com\\@example.net','https://example.com/%0d%0a','https://example.com/\u202e','https://realtymetriq.com./r/abc','https://realtymetriq.com/%72/abc','https://realtymetriq.com//r/abc','https://realtymetriq.web.app/api/studio','https://realtymetriq-git-main-golf-sum.vercel.app/r/abc','https://example.com..'];
test('URL injection and ambiguous redirect inputs rejected',()=>{
 for(const u of invalid)assert.throws(()=>C.safeDestination(u),u);
 for(const u of ['https://www.zillow.com/homedetails/example/','https://example.com/listing?q=bed%20room','https://realtymetriq.com/property.html?id=123'])assert.equal(C.safeDestination(u),u);
 assert.equal(C.safeDestination('https://EXAMPLE.COM./'), 'https://example.com/');
});
test('legacy public records remove unsafe links and image schemes',()=>{
 const a=P.publicAgent('id',{website:'javascript:alert(1)',photo:'data:image/svg+xml;base64,AAAA'});assert.equal(a.website,'');assert.equal(a.photo,'');
 const l=P.publicListing('id',{links:[null,{label:'Bad',url:'javascript:alert(1)'},{label:'Good',url:'https://example.com/'}]});assert.deepEqual(l.links,[{label:'Good',url:'https://example.com/'}]);
});
test('request guards enforce supported methods, bounded JSON size and types',()=>{
 function req(method,body,headers={},rawBody=Buffer.alloc(0)){return{method,body,rawBody,get:k=>headers[k]}}
 assert.doesNotThrow(()=>S.validateRequest(req('GET')));
 assert.doesNotThrow(()=>S.validateRequest(req('POST',{name:'a'},{'Content-Type':'application/json; charset=utf-8'}),64));
 for(const r of [req('DELETE'),req('POST',{}),req('POST',[] ,{'Content-Type':'application/json'}),req('PUT',{}, {'Content-Type':'application/json','Content-Length':'100'}),req('POST',{}, {'Content-Type':'application/json'},Buffer.alloc(100))])assert.throws(()=>S.validateRequest(r,64));
});
test('rate limiter bounds memory, rejects excessive requests, resets windows',()=>{
 let t=0;const allow=S.limiter({maxKeys:2,now:()=>t});assert.ok(allow('a',2));assert.ok(allow('a',2));assert.equal(allow('a',2),false);assert.ok(allow('b',1));assert.equal(allow('c',1),false);t=60000;assert.ok(allow('c',1));
});
test('cross-site analytics source rejected; origin alone is not an authentication credential',()=>{
 const r=(origin,fetchSite)=>({get:k=>({Origin:origin,'Sec-Fetch-Site':fetchSite}[k])});assert.equal(V.sameSite(r('https://evil.example','same-origin')),false);assert.equal(V.sameSite(r('https://realtymetriq.com','cross-site')),false);assert.equal(V.sameSite(r('https://realtymetriq.com','same-origin')),true);
});
test('strict browser security headers and declarative controls, no inline script attributes',async()=>{
 for(const f of ['vercel.json','firebase.json']){const d=JSON.parse(await readFile(new URL('../'+f,import.meta.url),'utf8')),h=Object.fromEntries((d.headers||d.hosting.headers)[0].headers.map(x=>[x.key,x.value]));assert.match(h['Content-Security-Policy'],/script-src-attr 'none'/);assert.match(h['Content-Security-Policy'],/object-src 'none'/);assert.match(h['Content-Security-Policy'],/frame-ancestors 'none'/);assert.match(h['Content-Security-Policy'],/base-uri 'none'/);assert.doesNotMatch(h['Content-Security-Policy'].split(';')[1],/unsafe-inline|unsafe-eval/);assert.equal(h['X-Content-Type-Options'],'nosniff');assert.equal(h['X-Frame-Options'],'DENY');}
 for(const n of await readdir(new URL('../dist/',import.meta.url))){if(!n.endsWith('.html'))continue;const html=await readFile(new URL('../dist/'+n,import.meta.url),'utf8');assert.doesNotMatch(html,/\son[a-z]+\s*=/i,n);assert.doesNotMatch(html,/<script\s*>/i,n);}
 const fn=await readFile(new URL('../dist/studio-actions.js',import.meta.url),'utf8');assert.doesNotMatch(fn,/\beval\s*\(|new Function\s*\(/);for(const f of ['app.js','editor.js','upload.js','workspace-cloud.js'])assert.doesNotMatch(await readFile(new URL('../dist/'+f,import.meta.url),'utf8'),/onclick="/,f);
});
test('server-only sensitive collections remain default denied to Firestore clients',async()=>{
 const rule=await readFile(new URL('../firestore.rules',import.meta.url),'utf8');assert.match(rule,/match \/\{document=\*\*\} \{ allow read, write: if false; \}/);for(const name of ['accountEntitlements','accountBilling','accountQrTests','qrCampaigns','agentLeadInboxes','leadPreferences','leadMailJobs','accountWorkspaces','publicProperties'])assert.doesNotMatch(rule,new RegExp('match /'+name+'/'));assert.match(rule,/request\.auth\.token\.email_verified == true/);assert.match(rule,/allow list, write: if false/);
});
