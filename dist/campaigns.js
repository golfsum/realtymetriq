const el=id=>document.getElementById(id),form=el('form');let items=[],editing=null,link='',request=0,owner=null,features={},pages={agent:null,properties:[]};
const sum=(c,k)=>c.daily.reduce((a,d)=>a+(d[k]||0),0),count=c=>sum(c,'scans');
const engagement=['pageViews','contactDownloads','propertySaves','listingClicks','callClicks','textClicks','emailClicks'];
const filtered=()=>CampaignModel.filter(items,{product:el('product').value,listing:el('listingFilter').value,campaign:el('campaignFilter').value});
const node=(tag,value)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e;};
function updateFilters(){
 for(const [id,values] of [['listingFilter',[...new Set(items.map(c=>c.listing).filter(Boolean))].sort().map(x=>[x,x])],['campaignFilter',items.map(c=>[c.id,[c.name,c.variant].filter(Boolean).join(' · ')])]]){
  const select=el(id),previous=select.value;select.replaceChildren(new Option(id==='listingFilter'?'All listings':'All campaigns',''),...values.map(([value,label])=>new Option(label,value)));if(values.some(([value])=>value===previous))select.value=previous;
 }
}
function bars(id,rows,maximum,empty,percent=false){
 const container=el(id);container.replaceChildren();
 if(!rows.length||!maximum){container.append(node('p',empty));return;}
 for(const row of rows){const item=node('div');item.className='metric-bar';const label=node('span',row.label),value=node('strong',row.count.toLocaleString()+(percent?' · '+Math.round(row.count/maximum*100)+'%':'')),track=node('div'),fill=node('div');track.className='metric-bar-track';fill.className='metric-bar-fill';fill.style.width=Math.min(100,row.count/maximum*100)+'%';track.append(fill);item.append(label,value,track);container.append(item);}
}
function renderComparison(list){
 const rows=CampaignModel.comparisons(list,el('compareBy').value),container=el('comparisonRows'),max=Math.max(1,...rows.map(r=>r.scans));container.replaceChildren();
 if(!rows.length){container.append(node('p','No campaigns in the current filters.'));return;}
 for(const r of rows){
  const card=node('div');card.className='comparison-card';const head=node('div');head.className='comparison-card-head';head.append(node('b',r.label),node('strong',r.scans.toLocaleString()+' scans'));const track=node('div');track.className='metric-bar-track';const fill=node('div');fill.className='metric-bar-fill';fill.style.width=(r.scans/max*100)+'%';track.append(fill);
  const details=node('div');details.className='comparison-details';
  for(const [name,value] of [['Campaigns',r.campaigns],['Tracked page views',r.measuredPageScans?r.pageViews:'—'],['Buyer actions',r.measuredPageScans?r.actions:'—'],['Actions / 100 scans',r.actionsPer100===null?'—':r.actionsPer100.toFixed(1)]]){const metric=node('span');metric.append(node('small',name),node('b',String(value)));details.append(metric)}
  card.append(head,track,details);container.append(card);
 }
}
function render(){
 const list=filtered(),range=Number(el('days').value),days=Array.from({length:range},(_,i)=>new Date(Date.now()-(range-1-i)*86400000).toISOString().slice(0,10)),m=CampaignModel.summary(list,days),total=m.scans;
 renderComparison(list);
 const actions=m.actions.reduce((a,x)=>a+x.count,0),top=[...m.devices].sort((a,b)=>b.count-a.count)[0];
 el('visitorCoverage').textContent=m.measuredScans?'Visitor estimate coverage: '+m.measuredScans.toLocaleString()+' of '+total.toLocaleString()+' scans. Daily, per-campaign browser estimates are summed, not unique people across campaigns or dates.':'Daily visitor estimates are not available for this period. Historical scans are preserved.';
 el('stats').replaceChildren(...[['Total scans',total.toLocaleString()],['Page views',m.pageViews.toLocaleString()],['Buyer actions',actions.toLocaleString()],['Inquiries received',features.leadCapture?m.leads.toLocaleString():'—'],['Daily visitor estimates',m.measuredScans?m.estimatedDailyVisitors.toLocaleString():'—'],['Active campaigns',m.enabled+' / '+list.length]].map(([k,v])=>{let n=node('article');n.className='statcard';n.append(node('span',k),node('strong',v));return n;}));
 const max=Math.max(1,...m.days.flatMap(d=>[d.scans,d.pageViews])),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 750 200');svg.setAttribute('role','img');svg.setAttribute('aria-label','Daily scans and page views: '+m.days.map(d=>d.day+' '+d.scans+' scans, '+d.pageViews+' views').join('; '));
 const make=(tag,attrs)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
 for(let i=0;i<=4;i++){const y=170-i*37.5;svg.append(make('line',{x1:43,x2:740,y1:y,y2:y,stroke:'#e2e8e2'}));const label=make('text',{x:37,y:y+4,'text-anchor':'end','font-size':11,fill:'#697a70'});label.textContent=Math.round(max*i/4);svg.append(label);}
 for(const [key,color] of [['pageViews','#94a8cb'],['scans','#51875d']]){const pts=m.days.map((d,i)=>(43+i*697/Math.max(1,m.days.length-1))+','+(170-d[key]/max*150)).join(' ');svg.append(make('polyline',{points:pts,fill:'none',stroke:color,'stroke-width':3,'stroke-linejoin':'round'}));}
 for(const i of [0,Math.floor((days.length-1)/2),days.length-1]){const label=make('text',{x:43+i*697/Math.max(1,days.length-1),y:192,'text-anchor':i===0?'start':i===days.length-1?'end':'middle','font-size':12,fill:'#697a70'});label.textContent=days[i].slice(5);svg.append(label);}
 el('chart').replaceChildren(svg,node('p',total?'Peak '+Math.max(...m.days.map(d=>d.scans))+' scans in one day':'No measured scans in this date range.'));
 bars('deviceBars',m.devices,total,'No device data yet.',true);
 bars('rankBars',m.campaignRanks.slice(0,5).map(c=>({label:[c.name,c.variant].filter(Boolean).join(' · '),count:c.scans})),Math.max(0,...m.campaignRanks.map(c=>c.scans)),'No campaign scans yet.');
 const names=['Contact downloads','Property saves','Listing link clicks','Call clicks','Text clicks','Email clicks'];bars('actionBars',m.actions.map((a,i)=>({label:names[i],count:a.count})),Math.max(0,...m.actions.map(a=>a.count)),'No measured buyer actions yet.');
 el('rows').replaceChildren(...list.sort((a,b)=>count(b)-count(a)).map(c=>{const tr=node('tr');for(const value of [c.name+' · '+c.product+(c.variant?' / '+c.variant:''),[c.listing,c.placement].filter(Boolean).join(' · ')||'—',count(c),...engagement.slice(0,4).map(k=>sum(c,k)),engagement.slice(4).map(k=>sum(c,k)).join(' / '),c.enabled?'Enabled':'Disabled'])tr.append(node('td',value));const td=node('td');for(const [label,action] of [['Edit',()=>edit(c)],['Get QR',()=>qr(c)]]){const b=node('button',label);b.className='btn light small';b.onclick=action;td.append(b);}tr.append(td);return tr;}));el('empty').hidden=!!list.length;
}
async function load(){
 const run=++request;el('report').hidden=true;el('adminTest').hidden=true;el('download').hidden=true;el('editor').hidden=true;el('status').textContent='Connecting…';items=[];owner=null;
 try{const {auth}=await loadAccountAuth(),user=auth.currentUser;if(!user)throw Error('Sign in using Account, then refresh.');owner=user.uid;
 const entitlement=await studioApi('/entitlement','GET',undefined,owner);if(run!==request)return;el('adminTest').hidden=!entitlement.canTest||entitlement.source==='subscription';if(!entitlement.active)throw Error(entitlement.canTest?'Enable administrator test access to verify QR campaigns without payment.':'QR analytics requires a subscription. Pricing is coming soon; request information for early access.');
 const [result,ownedPages]=await Promise.all([studioApi('/campaigns?days='+el('days').value,'GET',undefined,owner),studioApi('/pages','GET',undefined,owner)]);if(run!==request)return;items=result.items;features=result.features||{};pages=ownedPages;updateFilters();el('report').hidden=false;el('status').textContent=(entitlement.source==='admin-test'?'Admin test access until '+new Date(entitlement.expiresAt).toLocaleString():'Account connected')+' · '+items.length+' of '+result.limit+' campaigns';render();
 }catch(e){if(run===request)el('status').textContent=e.message;}
}
function destinations(target=''){const kind=form.elements.destinationKind.value,sel=form.elements.targetId;el('urlField').hidden=kind!=='url';el('targetField').hidden=kind==='url';form.elements.destination.required=kind==='url';form.elements.destination.disabled=kind!=='url';sel.required=kind!=='url';sel.disabled=kind==='url';const list=kind==='agent'?(pages.agent?.published?[{id:pages.agent.id,address:pages.agent.name}]:[]):pages.agent?.published?pages.properties.filter(p=>p.published):[];sel.replaceChildren(new Option('Choose a published page',''),...list.map(p=>new Option(p.address,p.id)));if(target&&list.some(p=>p.id===target))sel.value=target;}
form.elements.destinationKind.onchange=()=>destinations();
function edit(c){editing=c?.id||null;form.reset();el('formTitle').textContent=editing?'Edit campaign':'New campaign';for(const name of ['name','product','variant','listing','placement','destination'])if(c)form.elements[name].value=c[name]||'';form.elements.destinationKind.value=c?.destinationKind||'url';destinations(c?.targetId||'');form.elements.enabled.checked=c?c.enabled:true;form.elements.enabled.disabled=!editing;el('editor').hidden=false;el('formStatus').textContent='';el('editor').scrollIntoView({behavior:'smooth'});}
form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('[type=submit]');b.disabled=true;el('formStatus').textContent='Saving…';try{const body=Object.fromEntries(new FormData(form));body.enabled=form.elements.enabled.checked;const r=await studioApi('/campaigns'+(editing?'/'+editing:''),editing?'PUT':'POST',body,owner),id=editing||r.id;await load();const c=items.find(x=>x.id===id);if(c)qr(c);}catch(e){el('formStatus').textContent=e.message;}finally{b.disabled=false;}};
function qr(c){link=realtyCampaignURL(c.id);const q=window.RealtyMetriqQR.create(link,{errorCorrectionLevel:'M'}),n=q.modules.size,scale=16,canvas=el('qrCanvas');canvas.width=canvas.height=(n+8)*scale;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='black';for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(q.modules.get(r,col))ctx.fillRect((col+4)*scale,(r+4)*scale,scale,scale);el('qrLink').textContent=link;el('download').hidden=false;el('download').scrollIntoView({behavior:'smooth'});}
el('copy').onclick=async()=>{try{await navigator.clipboard.writeText(link);el('copy').textContent='Copied';}catch{el('copy').textContent='Select and copy link above';}};
el('png').onclick=()=>{const a=node('a');a.href=el('qrCanvas').toDataURL('image/png');a.download='RealtyMetriq-QR.png';a.click();};
const csvCell=v=>'"'+String(v??'').replace(/^[\s\uFEFF]*[=+\-@＝＋－＠\t\r\n]/,"'$&").replaceAll('"','""')+'"';
el('export').onclick=()=>{const rows=[['Campaign','Product','Variant','Listing','Placement','Scans','Page views','Contact downloads','Property saves','Listing clicks','Call clicks','Text clicks','Email clicks','Received inquiries','Measured scans','Daily visitor estimates','Repeat scans'],...filtered().map(c=>[c.name,c.product,c.variant,c.listing,c.placement,count(c),...engagement.map(k=>sum(c,k)),sum(c,'leads'),sum(c,'measuredScans'),sum(c,'estimatedDailyVisitors'),sum(c,'repeatScans')])];const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv'})),a=node('a');a.href=url;a.download='RealtyMetriq-campaigns.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
el('adminTest').onclick=async()=>{const b=el('adminTest');b.disabled=true;try{await studioApi('/admin-test','POST',{},owner);await load();}catch(e){el('status').textContent=e.message;}finally{b.disabled=false;}};
el('account').onclick=openAccount;el('refresh').onclick=load;el('days').onchange=load;el('product').onchange=render;el('listingFilter').onchange=render;el('campaignFilter').onchange=render;el('compareBy').onchange=()=>renderComparison(filtered());el('new').onclick=()=>edit(null);el('cancel').onclick=()=>el('editor').hidden=true;
loadAccountAuth().then(({auth,sdk})=>sdk.onAuthStateChanged(auth,load)).catch(load);
