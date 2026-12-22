// All inputs are totals for one entire order, in USD. Pure functions shared with tests.
(function(root){
'use strict';
function cents(v){const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=1000000?Math.round(n*100):NaN;}
function economics({price,print,shipping,extras=0,feePct=2.9,feeFlat=.30,target=45}){
 const p=cents(price),c=cents(print),s=cents(shipping),x=cents(extras),f=cents(feeFlat);
 const rate=Number(feePct)/100,m=Number(target)/100;
 if(![p,c,s,x,f,rate,m].every(Number.isFinite)||p<=0||rate<0||m<0||rate+m>=1)return null;
 const landed=c+s+x,fees=Math.round(p*rate)+f,profit=p-landed-fees;
 // Round up, then check actual rounded payment fee.
 let recommended=Math.ceil((landed+f)/(1-rate-m));
 while(recommended-Math.round(recommended*rate)-f-landed < recommended*m)recommended++;
 return {landed:landed/100,fees:fees/100,profit:profit/100,margin:profit/p*100,recommended:recommended/100,maxLanded:Math.max(0,Math.floor(p*(1-m))-fees)/100};
}
function rank(quotes,inputs){
 return quotes.map(q=>{
  const complete=q.print!==null&&q.shipping!==null&&q.extras!==null;
  return {...q,result:complete?economics({...inputs,...q}):null};
 }).sort((a,b)=>(a.result?.landed??Infinity)-(b.result?.landed??Infinity));
}
root.SupplierPricing={economics,rank};
})(typeof window!=='undefined'?window:globalThis);
