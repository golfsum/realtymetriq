// Quote-only helper. Fixed v4 sandbox host; no order requests. Never run in a browser.
import { pathToFileURL } from 'node:url';
export async function sandboxQuote({key,sku,copies,printAreas=['default'],attributes={}},fetcher=fetch){
 if(typeof key!=='string'||!key.trim()||/^live_/i.test(key))throw Error('Set a non-live PRODIGI_SANDBOX_KEY.');
 if(!/^[A-Za-z0-9_-]{2,100}$/.test(sku)||!Number.isInteger(copies)||copies<1||copies>10000)throw Error('Provide a verified catalog SKU and quantity.');
 if(!Array.isArray(printAreas)||printAreas.length<1||printAreas.length>4||printAreas.some(a=>typeof a!=='string'||!/^[A-Za-z0-9_-]{1,40}$/.test(a)))throw Error('Use verified print-area names.');
 const response=await fetcher('https://api.sandbox.prodigi.com/v4.0/quotes',{
  method:'POST',headers:{'X-API-Key':key,'Content-Type':'application/json'},
  body:JSON.stringify({shippingMethod:'Standard',destinationCountryCode:'US',items:[{sku,copies,attributes,assets:printAreas.map(printArea=>({printArea}))}]}),
  signal:AbortSignal.timeout(15000)
 });
 if(!response.ok)throw Error('Prodigi sandbox quote failed (HTTP '+response.status+'). Verify sandbox key and product configuration.');
 return response.json();
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 try{
  const [sku,qty,areas='default',attrs='{}']=process.argv.slice(2);
  const result=await sandboxQuote({key:process.env.PRODIGI_SANDBOX_KEY,sku,copies:Number(qty),printAreas:areas.split(','),attributes:JSON.parse(attrs)});
  console.log(JSON.stringify(result,null,2));
 }catch(err){console.error(err.message);process.exitCode=1;}
}
