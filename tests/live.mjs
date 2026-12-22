import {test} from 'node:test';
import assert from 'node:assert/strict';
import C from '../functions/core.js';
test('public links and entitlement validation',()=>{
 assert.equal(C.safeDestination('https://example.com/a'),'https://example.com/a');
 for(const url of ['http://example.com','javascript:alert(1)','https://127.0.0.1/','https://realtymetriq.web.app/r/a','https://a:b@example.com/'])assert.throws(()=>C.safeDestination(url));
 assert.equal(C.hasEntitlement({plan:'pro',active:true,expiresAt:100},99),true);
 for(const d of [{plan:'pro',active:true,expiresAt:99},{plan:'free',active:true,expiresAt:100},{plan:'pro',active:'true',expiresAt:100},null])assert.equal(C.hasEntitlement(d,99),false);
 assert.ok(C.validId(C.createId()));assert.ok(C.bot('Googlebot'));assert.equal(C.device('Mozilla iPhone'),'ios');
});
test('workspace snapshot strips legacy orders and rejects original local files',()=>{
 const data={drafts:[{id:123,type:'Yard sign',order:true,qrmode:'tracked',campaignId:'demo',total:5}],listings:[],brand:{}};
 const parsed=JSON.parse(C.workspacePayload(data));
 assert.equal(parsed.drafts[0].order,false);assert.equal(parsed.drafts[0].qrmode,'static');assert.equal(parsed.drafts[0].campaignId,undefined);
 assert.throws(()=>C.workspacePayload({...data,drafts:[{...data.drafts[0],uploaded:true}]}));
 assert.throws(()=>C.workspacePayload({...data,brand:{logo:'x'.repeat(6*1024*1024)}}),/limit/);
 const b=C.workspacePayload({...data,brand:{logo:'x'.repeat(1000000)}});assert.deepEqual(Buffer.concat(C.splitBytes(b)),b);
});
