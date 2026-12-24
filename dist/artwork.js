/* Original, self-contained artwork composer. Output units are physical inches.
   Supplier color profiles, trim tolerances and mounting holes are not certified. */
(function(root){
'use strict';
const names={brand:'Brokerage',headline:'Headline',details:'Details',contact:'Contact',logo:'Logo',photo:'Property photo',headshot:'Agent photo',address:'Address',price:'Price',qr:'QR code'};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const xml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const num=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const col=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
const fonts=['Arial','Georgia','Verdana','Trebuchet MS','Courier New'];
function dimensions(v,bleed=.125){
 const m=String(v.size).match(/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)/i);
 if(!m)throw Error('Choose a valid print size.');
 let w=+m[1],h=+m[2];if(w<=0||h<=0||w>48||h>48)throw Error('Unsupported print size.');
 if(v.layout==='Portrait'&&w>h||v.layout==='Landscape'&&h>w)[w,h]=[h,w];
 // The selected physical size is authoritative; a square layout does not silently change it.
 const b=bleed===0?0:.125;return {w,h,b,W:w+2*b,H:h+2*b,unit:1000/w};
}
function validURL(s){try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password}catch{return false}}
function adjustments(a){const r={};for(const k of Object.keys(names)){let o=a?.[k];if(o&&typeof o==='object')r[k]={x:clamp(num(o.x),-.85,.85),y:clamp(num(o.y),-.85,.85),s:clamp(num(o.s,1),.5,1.8)}}return r}
function safeImage(s){return /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s||'')?s:''}
function makeModel(v,assets={},bleed=.125){
 const dim=dimensions(v,bleed),w=1000,h=1000*dim.h/dim.w,b=dim.b*dim.unit,fg=col(v.textcolor,'#18374a'),bg=col(v.color,'#ffffff'),band=col(v.bandcolor,'#477a61'),bandtext=col(v.bandtext,'#ffffff'),font=fonts.includes(v.font)?v.font:'Arial',align=['left','right'].includes(v.align)?v.align:'center',a=adjustments(v.artworkAdjust),parts=[],warn=[];
 const photo=assets.photo||'',headshot=assets.headshot||'',logo=assets.logo||'';
 const qrWanted=v.qrmode!=='none',hasQR=qrWanted&&v.qrmode!=='tracked'&&validURL(v.url);
 if(qrWanted&&!hasQR)warn.push('Add a valid destination in QR code settings, or select No QR code.');
 if(v.logo==='sample-mark'||v.photo==='sample'||v.headshot==='sample-agent')warn.push('This artwork contains sample branding or imagery. Replace it with your own before production.');
 if(v.sides==='Double-sided')warn.push('The same artwork is used on both sides. A separate back design is not included.');
 if(v.layout==='Square'&&dim.w!==dim.h)warn.push('The selected physical size is not square; the printed dimensions take precedence.');
 if(String(v.size).includes('rounded'))warn.push('Rounded corners are a finishing option; artwork is delivered as a rectangular trim.');
 const move=(key,x,y,markup)=>{const p=a[key]||{x:0,y:0,s:1};parts.push({key,markup:'<g data-art-key="'+key+'" transform="translate('+((x+p.x*w).toFixed(3))+' '+((y+p.y*h).toFixed(3))+') scale('+p.s+')">'+markup+'</g>'})};
 function text(key,s,x,y,width,size,weight=500,color=fg,anchor=align,maxLines=3){
  s=String(s??'').trim();if(!s)return;size=Math.min(size,width/2);const fam=font==='Georgia'?'Georgia,serif':font==='Courier New'?'Courier New,monospace':font+',sans-serif';
  // Use a measured font where available; in unit tests use a conservative character estimate.
  let ctx;try{ctx=typeof document!=='undefined'?document.createElement('canvas').getContext('2d'):null}catch{}
  const measure=(str,sz)=>{if(ctx){ctx.font=weight+' '+sz+'px '+fam;return ctx.measureText(str).width}return str.length*sz*.58};
  let lines=[];for(let i=0;i<8;i++){lines=[];let line='';for(const word of s.split(/\s+/)){if(line&&measure(line+' '+word,size)>width){lines.push(line);line=word}else line+=(line?' ':'')+word}if(line)lines.push(line);if(lines.length<=maxLines&&lines.every(l=>measure(l,size)<=width))break;size*=.87}
  if(lines.length>maxLines||lines.some(l=>measure(l,size)>width)){size*=Math.min(1,width/Math.max(...lines.map(l=>measure(l,size))),maxLines/lines.length)}
  const lineH=size*1.15,start=-(lines.length-1)*lineH/2,ta=anchor==='left'?'start':anchor==='right'?'end':'middle',xx=anchor==='left'?-width/2:anchor==='right'?width/2:0;
  move(key,x,y,'<text x="'+xx+'" y="'+start+'" fill="'+color+'" font-family="'+xml(fam)+'" font-size="'+size.toFixed(2)+'" font-weight="'+weight+'" text-anchor="'+ta+'" dominant-baseline="central">'+lines.map((l,i)=>'<tspan x="'+xx+'" y="'+(start+i*lineH).toFixed(2)+'">'+xml(l)+'</tspan>').join('')+'</text>');
 }
 function img(key,source,x,y,iw,ih){if(!safeImage(source))return;move(key,x,y,'<svg x="'+(-iw/2)+'" y="'+(-ih/2)+'" width="'+iw+'" height="'+ih+'" viewBox="0 0 '+iw+' '+ih+'" overflow="hidden"><image href="'+source+'" x="0" y="0" width="'+iw+'" height="'+ih+'" preserveAspectRatio="'+(key==='logo'?'xMidYMid meet':'xMidYMid slice')+'"/></svg>')}
 function logoAt(x,y,sz){if(logo)img('logo',logo,x,y,sz*1.7,sz);else if(v.logo==='sample-mark')move('logo',x,y,'<path d="M '+(-sz/2)+' '+(sz/6)+' L 0 '+(-sz/3)+' L '+(sz/2)+' '+(sz/6)+' M '+(-sz/5)+' '+(sz/8)+' V '+(sz/3)+' H '+(sz/5)+' V '+(sz/8)+'" fill="none" stroke="'+fg+'" stroke-width="'+(sz/12)+'" stroke-linejoin="round"/>')}
 function qrAt(x,y,sz){
  if(!hasQR)return;
  try{const q=root.RealtyMetriqQR.create(v.url,{errorCorrectionLevel:'M'}).modules,n=q.size,step=sz/(n+8);const moduleMm=step/dim.unit*25.4*(a.qr?.s||1);if(moduleMm<.4)warn.push('QR modules are smaller than 0.4 mm; increase the QR size or shorten its destination. Test a physical proof at the intended viewing distance.');let path='';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.get(r,c))path+='M'+(c+4)+' '+(r+4)+'h1v1h-1z';
   move('qr',x,y,'<rect x="'+(-sz/2)+'" y="'+(-sz/2)+'" width="'+sz+'" height="'+(sz+(v.qrlabel?sz*.20:0))+'" fill="#fff"/><g transform="translate('+(-sz/2)+' '+(-sz/2)+') scale('+step+')"><path d="'+path+'" fill="#14252b" shape-rendering="crispEdges"/></g>'+(v.qrlabel?'<text x="0" y="'+(sz*.62)+'" font-family="Arial,sans-serif" font-size="'+Math.min(sz*.085,sz*1.65/Math.max(1,v.qrlabel.length))+'" text-anchor="middle" fill="#14252b">'+xml(v.qrlabel)+'</text>':''));
  }catch{warn.push('QR destination is too long or cannot be encoded.')}
 }
 const showBrand=v.showbrand!==false,showHead=v.showheadline!==false,showDetails=v.showdetails!==false,showContact=v.showcontact!==false;
 const card=v.type==='Business cards',flyer=v.type==='Property flyer',scale=clamp(num(v.headlineSize,32)/32,.65,1.8);
 let bandH=showContact&&v.band?h*(card ? .24 : flyer ? .17 : .22):0;
 let base='<rect x="'+(-b)+'" y="'+(-b)+'" width="'+(w+2*b)+'" height="'+(h+2*b)+'" fill="'+bg+'"/>';
 if(bandH)base+='<rect x="'+(-b)+'" y="'+(h-bandH)+'" width="'+(w+2*b)+'" height="'+(bandH+b)+'" fill="'+band+'"/>';
 if(flyer){
  logoAt(w/2,h*.07,h*.07);if(showBrand)text('brand',v.brand,500,h*.13,880,h*.027,700);
  if(showHead)text('headline',v.headline,500,h*.22,880,h*.055*scale,700);
  if(photo)img('photo',photo,500,h*.43,880,h*.31);if(v.address)text('address',v.address,500,h*(photo ? .63 : .39),880,h*(photo ? .031 : .048),600);
  if(v.priceText)text('price',v.priceText,hasQR?355:500,h*(photo ? .715 : .54),hasQR?540:850,h*.046,700);
  if(showDetails)text('details',v.details,hasQR?355:500,h*(photo ? .775 : .65),hasQR?540:850,h*.025,400);
  qrAt(790,h*(photo ? .73 : .61),Math.min(180,h*.12));
  if(showContact)text('contact',v.contact,500,bandH?h-bandH/2:h*.92,860,h*.029,700,bandH?bandtext:fg);
 }else if(card){
  const left=hasQR?360:500,tw=hasQR?605:870;
  logoAt(left,h*.14,h*.17);if(showBrand)text('brand',v.brand,left,h*.26,tw,h*.055,700);
  if(showHead)text('headline',v.headline,left,h*.43,tw,h*.14*scale,700);
  if(showDetails)text('details',v.details,left,h*.61,tw,h*.06,400);
  if(headshot)img('headshot',headshot,hasQR?left:800,h*.17,h*.22,h*.22);
  qrAt(805,h*.40,Math.min(245,h*.49));
  if(showContact)text('contact',v.contact,500,bandH?h-bandH/2:h*.86,910,h*.07,700,bandH?bandtext:fg);
 }else{
  const contentH=h-bandH,hs=!!headshot;
  logoAt(500,contentH*.13,Math.min(115,contentH*.16));if(showBrand)text('brand',v.brand,500,contentH*.255,880,contentH*.052,700);
  if(v.signStyle==='block'&&showHead)base+='<rect x="0" y="'+(contentH*.32)+'" width="1000" height="'+(contentH*.19)+'" fill="'+band+'"/>';
  if(showHead)text('headline',v.headline,500,contentH*((hasQR||hs||photo) ? .42 : .49),900,Math.min(210,contentH*((hasQR||hs||photo) ? .16 : .22))*scale,v.signStyle==='editorial'?400:700,v.signStyle==='block'?bandtext:fg);
  if(showDetails)text('details',v.details,500,contentH*((hasQR||hs||photo) ? .58 : .72),880,contentH*.056,500);
  if(hs)img('headshot',headshot,hasQR?300:500,contentH*.76,Math.min(250,contentH*.26),Math.min(250,contentH*.26));
  if(photo&&!hs)img('photo',photo,hasQR?280:500,contentH*.77,Math.min(320,contentH*.32),Math.min(220,contentH*.23));
  qrAt(hs||photo?710:500,contentH*.77,Math.min(200,contentH*.26));
  if(showContact){
   const pair=String(v.contact||'').split('·').map(x=>x.trim()),y=bandH?h-bandH/2:h*.91,c=bandH?bandtext:fg;
   if(pair.length>1){const name=pair.shift(),phone=pair.join(' · '),fs=Math.min(90,h*.082,850/Math.max(1,phone.length)*1.55),ns=Math.min(48,h*.038,900/Math.max(1,name.length)*1.5);
    move('contact',500,y,'<text x="0" y="'+(-fs*.62)+'" fill="'+c+'" font-family="'+xml(font)+'" text-anchor="middle" dominant-baseline="central" font-size="'+ns+'" font-weight="600">'+xml(name)+'</text><text x="0" y="'+(fs*.29)+'" fill="'+c+'" font-family="'+xml(font)+'" text-anchor="middle" dominant-baseline="central" font-size="'+fs+'" font-weight="700">'+xml(phone)+'</text>');
   }else text('contact',v.contact,500,y,890,Math.min(78,h*.067),700,c,'center',2);
  }
 }
 return {dim,w,h,b,base,parts,warn,block:qrWanted&&!hasQR||warn.some(x=>x.includes('cannot be encoded'))};
}
function svg(model,{guides=false,tile=null}={}){
 const {w,h,b,dim,base,parts}=model;
 const vb=tile||[-b,-b,w+2*b,h+2*b],safe=Math.max(.125,Math.min(dim.w,dim.h)*.035)*dim.unit;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+(tile?vb[2]:dim.W+'in')+'" height="'+(tile?vb[3]:dim.H+'in')+'" viewBox="'+vb.join(' ')+'">'+base+parts.map(p=>p.markup).join('')+(guides?'<g pointer-events="none" fill="none" stroke-width="'+(w/400)+'"><rect x="0" y="0" width="'+w+'" height="'+h+'" stroke="#f58436" stroke-dasharray="12 8"/><rect x="'+safe+'" y="'+safe+'" width="'+(w-2*safe)+'" height="'+(h-2*safe)+'" stroke="#42a5f5" stroke-dasharray="12 8"/></g>':'')+'</svg>';
}
function pixels(dim,dpi){return [Math.round(dim.W*dpi),Math.round(dim.H*dpi)]}
function tiles(dim,dpi,max=1900){const [width,height]=pixels(dim,dpi),out=[];for(let y=0;y<height;y+=max)for(let x=0;x<width;x+=max)out.push({x,y,w:Math.min(max,width-x),h:Math.min(max,height-y),width,height});return out}
function pdfBytes(dim,dpi,images){
 const enc=new TextEncoder(),chunks=[],offsets=[0];let length=0;
 const push=b=>{b=typeof b==='string'?enc.encode(b):b;chunks.push(b);length+=b.length};
 const obj=(id,content)=>{offsets[id]=length;push(id+' 0 obj\n');for(const c of content)push(c);push('\nendobj\n')};
 const W=dim.W*72,H=dim.H*72,b=dim.b*72,f=n=>Number(n.toFixed(5));push('%PDF-1.4\n%RealtyMetriq\n');
 obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);obj(2,['<< /Type /Pages /Kids [3 0 R] /Count 1 >>']);
 const refs=images.map((_,i)=>'/Im'+i+' '+(5+i)+' 0 R').join(' ');
 obj(3,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+f(W)+' '+f(H)+'] /TrimBox ['+[b,b,W-b,H-b].map(f).join(' ')+'] /BleedBox [0 0 '+f(W)+' '+f(H)+'] /Resources << /XObject << '+refs+' >> >> /Contents 4 0 R >>']);
 const commands=images.map((t,i)=>'q '+[W*t.w/t.width,0,0,H*t.h/t.height,W*t.x/t.width,H*(1-(t.y+t.h)/t.height)].map(f).join(' ')+' cm /Im'+i+' Do Q').join('\n');
 obj(4,['<< /Length '+enc.encode(commands).length+' >>\nstream\n',commands,'\nendstream']);
 images.forEach((t,i)=>obj(5+i,['<< /Type /XObject /Subtype /Image /Width '+t.w+' /Height '+t.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+t.bytes.length+' >>\nstream\n',t.bytes,'\nendstream']));
 const xref=length;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(chunks,{type:'application/pdf'});
}
root.RMArtwork={dimensions,adjustments,makeModel,svg,pixels,tiles,pdfBytes,validURL,names,safeImage};
if(typeof module!=='undefined')module.exports=root.RMArtwork;
})(typeof globalThis!=='undefined'?globalThis:this);

