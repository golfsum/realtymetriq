'use strict';
let rmLeadCapability;
function revealLeadInbox(){
 if(!rmLeadCapability)rmLeadCapability=fetch('/api/public/capabilities',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
 rmLeadCapability.then(v=>{if(v?.leadCapture===true)document.querySelectorAll('[data-lead-inbox]').forEach(a=>a.hidden=false);if(v?.visitorMetrics===true)document.querySelectorAll('[data-visitor-metrics]').forEach(a=>a.hidden=false)});
}
