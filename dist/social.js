/* Real image downloads for social posts, not an auto-posting or social account integration. */
'use strict';
const socialFormats={'Portrait post':[1080,1350],'Square post':[1080,1080],'Story / reel cover':[1080,1920],'Landscape post':[1200,628]};
const socialEscape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function socialArtwork(listing,opts,assets={}){
 const [w,h]=socialFormats[opts.format]||socialFormats['Portrait post'],bg=/^#[a-f0-9]{6}$/i.test(opts.bg)?opts.bg:'#18374a',fg=/^#[a-f0-9]{6}$/i.test(opts.fg)?opts.fg:'#ffffff',accent=/^#[a-f0-9]{6}$/i.test(opts.accent)?opts.accent:'#d5ed91',accentText=/^#[a-f0-9]{6}$/i.test(opts.accentText)?opts.accentText:'#18374a',landscape=w>h,photo=RMArtwork.safeImage(assets.photo),logo=RMArtwork.safeImage(assets.logo),safe=Math.round(w*.055),headline=opts.headline||'JUST LISTED';
 let body='<rect width="'+w+'" height="'+h+'" fill="'+bg+'"/>';
 const text=(s,x,y,max,size,weight=500,color=fg,anchor='start')=>{
  if(!String(s??'').trim())return '';
  const t=String(s).trim(),ctx=typeof document!=='undefined'?document.createElement('canvas').getContext('2d'):null;
  const measure=(v,sz)=>{if(ctx){ctx.font=weight+' '+sz+'px Arial';return ctx.measureText(v).width}return v.length*sz*.57};
  size=Math.min(size,max/Math.max(1,measure(t,size))*size);
  return '<text x="'+x+'" y="'+y+'" fill="'+color+'" font-family="Arial,sans-serif" font-weight="'+weight+'" font-size="'+size.toFixed(2)+'" text-anchor="'+anchor+'" dominant-baseline="middle">'+socialEscape(t)+'</text>';
 };
 const img=(src,x,y,iw,ih,meet=false)=>src?'<svg x="'+x+'" y="'+y+'" width="'+iw+'" height="'+ih+'" viewBox="0 0 '+iw+' '+ih+'" overflow="hidden"><image href="'+src+'" width="'+iw+'" height="'+ih+'" preserveAspectRatio="xMidYMid '+(meet?'meet':'slice')+'"/></svg>':'';
 if(landscape){
  const x=photo?w*.53+safe:safe,tw=w-x-safe;
  if(photo)body+=img(photo,0,0,w*.53,h);
  body+='<rect x="'+x+'" y="'+(safe*.8)+'" width="'+Math.min(tw,tw*.40)+'" height="7" fill="'+accent+'"/>';
  if(logo)body+=img(logo,x,safe+12,Math.min(tw*.38,140),60,true);
  body+=text(opts.brand,x,h*.20,tw,h*.05,600)+text(headline,x,h*.32,tw,h*.10,750)+text(listing.address,x,h*.46,tw,h*.064,700)+text(listing.city,x,h*.53,tw,h*.04)+text(listing.details,x,h*.62,tw,h*.044)+text(listing.price,x,h*.73,tw,h*.10,700);
  body+='<rect x="'+(photo?w*.53:0)+'" y="'+h*.82+'" width="'+(photo?w*.47:w)+'" height="'+h*.18+'" fill="'+accent+'"/>'+text(opts.contact,x,h*.91,tw,h*.047,700,accentText);
 } else {
  const photoH=photo?h*.49:0;
  if(photo)body+=img(photo,0,0,w,photoH);
  const remain=h-photoH,top=photoH;
  body+='<rect x="'+safe+'" y="'+(top+remain*.075)+'" width="'+w*.14+'" height="'+Math.max(6,h*.005)+'" fill="'+accent+'"/>';
  if(logo)body+=img(logo,w-safe-w*.20,top+remain*.04,w*.20,remain*.14,true);
  body+=text(opts.brand,safe,top+remain*.16,w-safe*2-(logo?w*.23:0),w*.033,600)+text(headline,safe,top+remain*.32,w-2*safe,Math.min(w*.09,remain*.14),750)+text(listing.address,safe,top+remain*.47,w-2*safe,w*.055,700)+text(listing.city,safe,top+remain*.55,w-2*safe,w*.033)+text(listing.details,safe,top+remain*.65,w-2*safe,w*.035)+text(listing.price,safe,top+remain*.77,w-2*safe,Math.min(w*.085,remain*.12),750);
  body+='<rect x="0" y="'+(top+remain*.85)+'" width="'+w+'" height="'+(remain*.15)+'" fill="'+accent+'"/>'+text(opts.contact,safe,top+remain*.925,w-2*safe,Math.min(w*.036,remain*.07),700,accentText);
 }
 return {w,h,svg:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>'};
}
async function socialStudio(index){
 const l=listings[index];if(!l)return;const b=readBrand();
 show('Social graphics / '+l.address,'<div class="artwork-shell"><div class="artwork-canvas-panel"><div class="artwork-proof-head"><div><h2>Social graphic</h2><p class="summary" id="socialSize"></p></div></div><div id="socialStage"><p>Preparing preview…</p></div></div><form class="fields artwork-controls" id="socialForm">'+select('socialFormat','Image format',Object.keys(socialFormats),'Portrait post')+select('socialHeadline','Announcement',['JUST LISTED','FOR SALE','OPEN HOUSE','PRICE REDUCED','UNDER CONTRACT','SOLD'],'JUST LISTED')+field('socialDetails','Property details / event date',l.details||'')+field('socialBrand','Brokerage',b.brand||'')+field('socialContact','Agent and contact information',b.contact||'')+'<div class="colorgrid">'+field('socialBg','Background',b.color||'#18374a','color')+field('socialFg','Text',b.textcolor||'#ffffff','color')+field('socialAccent','Accent',b.bandcolor||'#d5ed91','color')+field('socialAccentText','Accent text',b.bandtext||'#18374a','color')+'</div><label class="toggle"><input id="socialPhoto" type="checkbox" '+(l.photo?'checked':'disabled')+'> Use listing photograph</label><label class="toggle"><input id="socialLogo" type="checkbox" '+(b.logo?'checked':'disabled')+'> Use brand logo</label><button type="submit" class="btn" id="socialDownload" disabled>Download PNG</button><p class="summary">Images are generated on your device. Upload them to your social account manually.</p><p id="socialStatus" role="status"></p></form></div>',true);
 const stage=$('socialStage'),form=$('socialForm'),download=$('socialDownload'),status=$('socialStatus');let photo='',logo='',model;
 const refresh=()=>{if(!stage.isConnected)return;model=socialArtwork({...l,details:$('socialDetails').value},{format:$('socialFormat').value,headline:$('socialHeadline').value,brand:$('socialBrand').value,contact:$('socialContact').value,bg:$('socialBg').value,fg:$('socialFg').value,accent:$('socialAccent').value,accentText:$('socialAccentText').value},{photo:$('socialPhoto').checked?photo:'',logo:$('socialLogo').checked?logo:''});stage.innerHTML=model.svg;stage.querySelector('svg').style.setProperty('--social-ratio',model.w/model.h);$('socialSize').textContent=model.w+' × '+model.h+' pixels';};
 form.oninput=refresh;
 form.onsubmit=async e=>{e.preventDefault();if(!model)return;download.disabled=true;let url;try{const snap=model;url=URL.createObjectURL(new Blob([snap.svg],{type:'image/svg+xml'}));const im=new Image();await new Promise((ok,fail)=>{im.onload=ok;im.onerror=()=>fail(Error('Unable to render graphic.'));im.src=url});const c=document.createElement('canvas');c.width=snap.w;c.height=snap.h;c.getContext('2d').drawImage(im,0,0);const blob=await canvasBlob(c,'image/png');if(stage.isConnected){artworkDownload(blob,('RealtyMetriq-'+l.address+'-'+snap.w+'x'+snap.h).replace(/[^a-zA-Z0-9_-]/g,'-')+'.png');status.textContent='Social graphic downloaded.'}c.width=c.height=1;}catch(err){status.textContent=err.message}finally{if(url)URL.revokeObjectURL(url);download.disabled=false}};
 try{[photo,logo]=await Promise.all([artworkImage(l.photo),artworkImage(b.logo)]);if(stage.isConnected){refresh();download.disabled=false;}}catch(e){status.textContent=e.message;}
}
