// Only public pages, aggregate daily measurement. No user IDs, URL or listing IDs.
let rmVisitorCapability;
async function trackPublicVisit(page){
 if(location.origin!=='https://realtymetriq.com'||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||!['home','property','agent'].includes(page))return;
 if(!rmVisitorCapability)rmVisitorCapability=fetch('/api/public/capabilities',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>v?.visitorMetrics===true).catch(()=>false);
 if(!await rmVisitorCapability)return;
 fetch('/api/public/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page}),credentials:'same-origin',cache:'no-store',keepalive:true}).catch(()=>{});
}
if((location.pathname==='/'||location.pathname==='/index.html')&&!location.hash.startsWith('#app/'))trackPublicVisit('home');
