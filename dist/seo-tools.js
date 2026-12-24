'use strict';
(()=>{
 const $=id=>document.getElementById(id), form=$('toolForm'), status=$('toolStatus'), type=document.body.dataset.tool;
 if(!form)return;
 const text=(id,value)=>{$(id).textContent=value;};
 function download(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
 const input=id=>$(id).value.trim();
 const escV=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
 function webURL(s){const u=new URL(s);if(!['https:','http:'].includes(u.protocol)||!u.hostname||u.username||u.password||u.href.length>1200)throw Error('Use a complete public HTTP(S) website address, without credentials, under 1,200 characters.');return u.href}
 function qrData(){
  if(type==='listing-qr'){return webURL(input('qrURL'));}
  const name=input('contactName'),phone=input('contactPhone'),email=input('contactEmail'),site=input('contactSite'),org=input('contactOrg');if(!name)throw Error('Enter an agent name.');
  if(phone&&!/^[+\d()\s.-]{5,30}$/.test(phone))throw Error('Enter a valid phone number.');
  const lines=['BEGIN:VCARD','VERSION:3.0','FN:'+escV(name),'N:'+escV(name)+';;;;'];if(org)lines.push('ORG:'+escV(org));if(phone)lines.push('TEL;TYPE=WORK,VOICE:'+escV(phone));if(email)lines.push('EMAIL;TYPE=WORK:'+escV(email));if(site)lines.push('URL:'+escV(webURL(site)));lines.push('END:VCARD');return lines.join('\r\n')+'\r\n';
 }
 function qr(){
  let svgString='',canvas=$('qrPreview'),generated=false;
  const invalidate=()=>{generated=false;svgString='';$('downloadPNG').disabled=$('downloadSVG').disabled=true;canvas.hidden=true;text('qrInfo','');text('toolStatus','Update the details, then generate a new QR code.');};
  form.addEventListener('input',invalidate);
  form.addEventListener('submit',e=>{e.preventDefault();try{
   const data=qrData();if(data.length>1400)throw Error('The QR content is too long. Shorten the URL or contact details.');const q=RealtyMetriqQR.create(data,{errorCorrectionLevel:'M'}).modules,n=q.size,side=n+8,scale=Math.max(1,Math.ceil(1200/side));canvas.width=canvas.height=side*scale;const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#14252b';let path='';
   for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.get(r,c)){ctx.fillRect((c+4)*scale,(r+4)*scale,scale,scale);path+='M'+(c+4)+' '+(r+4)+'h1v1h-1z';}
   svgString='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+side+' '+side+'" width="'+side+'" height="'+side+'"><rect width="100%" height="100%" fill="#fff"/><path fill="#14252b" shape-rendering="crispEdges" d="'+path+'"/></svg>';
   generated=true;canvas.hidden=false;$('downloadPNG').disabled=$('downloadSVG').disabled=false;text('toolStatus','QR code generated. Scan the preview to verify it before printing.');text('qrInfo',canvas.width+' × '+canvas.height+' px PNG · scalable SVG · four-module quiet zone. Static code, no scan tracking.');
  }catch(err){invalidate();text('toolStatus',err.message==='Invalid URL'?'Enter a complete URL beginning with https:// or http://.':err.message);}});
  $('downloadPNG').onclick=()=>{if(generated)canvas.toBlob(blob=>{if(blob)download('realtymetriq-qr.png',blob)},'image/png')};
  $('downloadSVG').onclick=()=>{if(generated)download('realtymetriq-qr.svg',new Blob([svgString],{type:'image/svg+xml'}))};
 }
 function number(id,min,max){const v=Number(input(id));if(!input(id)||!Number.isFinite(v)||v<min||v>max)throw Error('Enter valid numbers within the indicated limits.');return v;}
 function calculate(){
  form.addEventListener('submit',e=>{e.preventDefault();try{
    if(type==='print-dpi'){
      const w=number('width',.1,120),h=number('height',.1,120),bleed=number('bleed',0,1),dpi=number('dpi',72,600),pxW=Math.ceil((w+2*bleed)*dpi),pxH=Math.ceil((h+2*bleed)*dpi);text('toolResult',pxW.toLocaleString()+' × '+pxH.toLocaleString()+' pixels');let note='Artwork dimensions including bleed: '+(w+2*bleed).toFixed(3).replace(/\.?0+$/,'')+' × '+(h+2*bleed).toFixed(3).replace(/\.?0+$/,'')+' in. Supplier specs may vary.';
      if(input('imageWidth')||input('imageHeight')){const iw=number('imageWidth',1,100000),ih=number('imageHeight',1,100000),effective=Math.floor(Math.min(iw/(w+2*bleed),ih/(h+2*bleed)));note+=' Supplied image: approximately '+effective+' effective DPI if it covers this full artwork.'+(effective<dpi?' Below the selected target.':' Meets the selected target; visual quality still needs review.');}
      text('toolDetail',note);
    }else{
      const count=number('quantity',1,10000);if(!Number.isInteger(count))throw Error('Enter a whole-number quantity.');const unit=number('unitCost',0,10000),shipping=number('shipping',0,100000),setup=number('setup',0,100000),tax=number('tax',0,100),subtotal=count*unit+shipping+setup,total=subtotal*(1+tax/100);
      const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});text('toolResult',money(total));text('toolDetail',money(total/count)+' per item · '+money(subtotal)+' before entered tax. Planning estimate only, not a supplier quote. Use 0% if you do not want tax estimated.');
    }text('toolStatus','Estimate updated.');
  }catch(err){text('toolResult','—');text('toolDetail','');text('toolStatus',err.message);}});
 }
 if(type==='listing-qr'||type==='contact-qr')qr();
 if(type==='print-dpi'||type==='cost-calculator')calculate();
 if(type==='checklist'){
   const items=[...form.querySelectorAll('input[type=checkbox]')];const update=()=>text('toolResult',items.filter(x=>x.checked).length+' of '+items.length+' complete');
   form.addEventListener('change',update);form.addEventListener('submit',e=>{e.preventDefault();const body=items.map(x=>(x.checked?'[x]':'[ ]')+' '+x.closest('label').textContent.trim()).join('\n');download('realtymetriq-listing-marketing-checklist.txt',new Blob(['Listing marketing checklist\n\n'+body+'\n'],{type:'text/plain'}));});update();
 }
 if(type==='campaign-csv'){
   form.addEventListener('submit',e=>{e.preventDefault();const rows=[['Listing or campaign','Product','Design version','Placement','Date placed','Quantity','QR URL','Scans','Page views','Contact clicks','Print cost','Notes'],['Example listing','Yard sign','Classic','Front yard','','1','','','','','',''],['Example listing','Property flyer','Photo-first','Open house','','50','','','','','',''],['Example listing','Business card','Minimal','Networking','','100','','','','','','']];download('realtymetriq-campaign-tracker.csv',new Blob([rows.map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));text('toolStatus','Template downloaded. Replace the example rows with your own campaigns.');});
 }
 if(type==='open-house-sheet'){
   form.addEventListener('submit',e=>{e.preventDefault();text('sheetAddress',input('sheetProperty')||'Property: __________________________');text('sheetDate',input('sheetEvent')||'Date: __________________');window.print();});
 }
})();
