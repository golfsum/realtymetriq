(function(root){
 'use strict';
 const KEYS=['ios','android','desktop','other'],NAMES={ios:'iOS',android:'Android',desktop:'Desktop',other:'Other / unknown'};
 const number=v=>Number.isFinite(v)&&v>=0?v:0;
 const sum=(c,k)=>(c.daily||[]).reduce((s,d)=>s+number(d[k]),0);
 function summary(items,days){
  const total=key=>items.reduce((n,c)=>n+sum(c,key),0);
  const scans=total('scans'),pageViews=total('pageViews');
  const devices=KEYS.map(k=>({key:k,label:NAMES[k],count:total(k)}));
  const actions=['contactDownloads','propertySaves','listingClicks','callClicks','textClicks','emailClicks'].map(key=>({key,count:total(key)}));
  return {scans,pageViews,leads:total('leads'),measuredScans:total('measuredScans'),estimatedDailyVisitors:total('estimatedDailyVisitors'),repeatScans:total('repeatScans'),devices,actions,enabled:items.filter(c=>c.enabled).length,
   days:days.map(day=>({day,scans:items.reduce((s,c)=>s+number(c.daily.find(d=>d.day===day)?.scans),0),pageViews:items.reduce((s,c)=>s+number(c.daily.find(d=>d.day===day)?.pageViews),0)})),
   campaignRanks:items.map(c=>({id:c.id,name:c.name,variant:c.variant||'',product:c.product,scans:sum(c,'scans')})).sort((a,b)=>b.scans-a.scans||a.name.localeCompare(b.name))};
 }
 function filter(items,{product='',listing='',campaign=''}={}){return items.filter(c=>(!product||c.product===product)&&(!listing||c.listing===listing)&&(!campaign||c.id===campaign));}
 // Compare measured activity, never infer unique visitors or conversions.
 function comparisons(items,group='product'){
  const key=['product','listing','placement','variant'].includes(group)?group:'product', buckets=new Map();
  for(const c of items){
   const label=String(c[key]||'Unspecified'),row=buckets.get(label)||{label,campaigns:0,scans:0,measuredPageScans:0,pageViews:0,actions:0};
   row.campaigns++;row.scans+=sum(c,'scans');
   if(c.destinationKind==='property'||c.destinationKind==='agent'){row.measuredPageScans+=sum(c,'scans');row.pageViews+=sum(c,'pageViews');row.actions+=['contactDownloads','propertySaves','listingClicks','callClicks','textClicks','emailClicks'].reduce((n,k)=>n+sum(c,k),0)}
   buckets.set(label,row);
  }
  return Array.from(buckets.values()).map(r=>({...r,actionsPer100:r.measuredPageScans?Math.round(r.actions/r.measuredPageScans*1000)/10:null})).sort((a,b)=>b.scans-a.scans||a.label.localeCompare(b.label));
 }
 const api={summary,filter,sum,number,comparisons};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CampaignModel=api;
})(typeof window!=='undefined'?window:globalThis);
