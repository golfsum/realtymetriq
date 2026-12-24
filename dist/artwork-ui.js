'use strict';
const artworkBlobURL=blob=>URL.createObjectURL(blob);
function artworkDownload(blob,name){const url=artworkBlobURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function artworkImage(src){if(!src)return '';if(RMArtwork.safeImage(src))return src;if(src==='sample')src='homes.webp';else if(src==='sample-agent')src='agent-headshot.webp';else if(src==='sample-mark')return '';else throw Error('Use PNG, JPEG, WebP or GIF for artwork images.');const r=await fetch(src);if(!r.ok)throw Error('Could not load sample image.');return await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail;r.blob().then(b=>reader.readAsDataURL(b),fail)});}
async function rasterArtwork(model,tile){
 const totalW=model.w+2*model.b,totalH=model.h+2*model.b,view=[-model.b+tile.x/tile.width*totalW,-model.b+tile.y/tile.height*totalH,tile.w/tile.width*totalW,tile.h/tile.height*totalH];
 // A tile's SVG has explicit pixel dimensions so browser rasterization uses the chosen DPI.
 const markup=RMArtwork.svg(model,{tile:view}).replace(/width="[^"]+" height="[^"]+" viewBox=/,'width="'+tile.w+'" height="'+tile.h+'" viewBox=');
 const url=artworkBlobURL(new Blob([markup],{type:'image/svg+xml;charset=utf-8'}));
 try{const im=new Image();await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(Error('Artwork image could not be rendered.'));im.src=url});const c=document.createElement('canvas');c.width=tile.w;c.height=tile.h;const ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('This device cannot render this artwork size.');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,tile.w,tile.h);return c;}finally{URL.revokeObjectURL(url)}
}
const canvasBlob=(c,type,quality)=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Export is too large for this device. Try PDF or SVG.')),type,quality));
function pngCRC(bytes){let c=0xffffffff;for(const v of bytes){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
async function pngWithDpi(blob,dpi){
 const data=new Uint8Array(await blob.arrayBuffer()),view=new DataView(data.buffer),chunk=new Uint8Array(21),dv=new DataView(chunk.buffer);dv.setUint32(0,9);chunk.set([112,72,89,115],4);dv.setUint32(8,Math.round(dpi/0.0254));dv.setUint32(12,Math.round(dpi/0.0254));chunk[16]=1;dv.setUint32(17,pngCRC(chunk.subarray(4,17)));
 let offset=8;const chunks=[data.slice(0,8)];while(offset+12<=data.length){const len=view.getUint32(offset),end=offset+len+12;if(end>data.length)throw Error('Invalid PNG export');const type=String.fromCharCode(...data.subarray(offset+4,offset+8));if(type!=='pHYs')chunks.push(data.slice(offset,end));if(type==='IHDR')chunks.push(chunk);offset=end}return new Blob(chunks,{type:'image/png'});
}
async function exportArtwork(v){
 const state={...v,artworkAdjust:RMArtwork.adjustments(v.artworkAdjust)},undo=[],redo=[];let selected='',model,assets,working=false,drag=null,version=0;
 show('Artwork proof / '+v.type,'<div class="artwork-shell"><div class="artwork-canvas-panel"><div class="artwork-proof-head"><div><h2>Final artwork</h2><p id="proofDimensions" class="summary"></p></div><label class="artwork-guide"><input type="checkbox" id="proofGuides" checked> Guides</label></div><div id="artworkStage" aria-label="Artwork preview" tabindex="0"><p>Preparing artwork…</p></div><p class="summary artwork-guide-key"><span><i></i> Trim edge</span><span><i></i> Recommended safe area</span></p><p id="artworkWarnings" role="status" class="summary"></p></div><div class="artwork-controls fields"><h3>Adjust artwork</h3><p class="summary">Tap an element or select it below, then drag to position. Use the arrow controls for precise adjustments.</p><label>Element<select id="artworkElement"></select></label><div class="artwork-nudge"><button class="btn light" data-nudge="0,-1" aria-label="Move up">↑</button><button class="btn light" data-nudge="-1,0" aria-label="Move left">←</button><button class="btn light" data-nudge="1,0" aria-label="Move right">→</button><button class="btn light" data-nudge="0,1" aria-label="Move down">↓</button></div><label>Element scale <span id="artScaleLabel">100%</span><input type="range" id="artScale" min="50" max="180" value="100" step="5"></label><div class="artwork-nudge"><button class="btn light" id="artUndo">Undo</button><button class="btn light" id="artRedo">Redo</button><button class="btn light" id="artReset">Reset</button></div><hr><h3>Download</h3><label>Bleed<select id="artBleed"><option value="0.125">1/8 in bleed on every edge</option><option value="0">No bleed</option></select></label><label>Raster resolution<select id="artDpi"><option value="300">300 DPI</option><option value="150">150 DPI</option></select></label><div class="artwork-export-buttons"><button class="btn" id="artPDF">Download PDF</button><button class="btn light" id="artPNG">Download PNG</button><button class="btn light" id="artSVG">Download SVG</button></div><p class="summary">RGB artwork at the selected physical dimensions. PDF includes trim and bleed boxes. Confirm supplier specifications, color profile and mounting holes before printing. No order is placed.</p><p id="artworkStatus" role="status"></p><div class="artwork-export-buttons"><button class="btn light" id="artSave">Save layout</button><button class="btn light" id="artBack">Back to design editor</button></div></div></div>',true);
 const stage=$('artworkStage'),isOpen=()=>document.getElementById('artworkStage')===stage&&$('overlay').classList.contains('open');
 const b=$('artBleed'),dpi=$('artDpi');b.value=String(v.artworkBleed===0?0:.125);dpi.value=String(v.artworkDpi|| (v.type==='Yard sign'?150:300));
 const sel=$('artworkElement'),status=$('artworkStatus'),scale=$('artScale');
 function refresh(pushOpts=false){
  if(!assets||!isOpen())return;
  state.artworkBleed=+b.value;state.artworkDpi=+dpi.value;model=RMArtwork.makeModel(state,assets,+b.value);
  const {dim}=model;stage.innerHTML=RMArtwork.svg(model,{guides:$('proofGuides').checked});const svg=stage.querySelector('svg');svg.style.aspectRatio=dim.W+'/'+dim.H;svg.style.setProperty('--art-preview-ratio',dim.W/dim.H);svg.setAttribute('aria-label','Print proof');
  const keys=model.parts.map(p=>p.key);if(!keys.includes(selected))selected=keys[0]||'';
  if(pushOpts||sel.options.length!==keys.length)sel.replaceChildren(...keys.map(k=>new Option(RMArtwork.names[k],k)));sel.value=selected;
  const item=stage.querySelector('[data-art-key="'+selected+'"]');if(item)item.classList.add('artwork-selected');
  scale.value=Math.round((state.artworkAdjust[selected]?.s||1)*100);$('artScaleLabel').textContent=scale.value+'%';
  $('proofDimensions').textContent=dim.w+' × '+dim.h+' in trim · '+dim.W.toFixed(3).replace(/0+$/,'').replace(/\.$/,'')+' × '+dim.H.toFixed(3).replace(/0+$/,'').replace(/\.$/,'')+' in artwork';
  const warnings=[...model.warn],safe=Math.max(.125,Math.min(dim.w,dim.h)*.035)*dim.unit;
  const outside=[...svg.querySelectorAll('[data-art-key]')].filter(g=>{try{const box=g.getBBox(),m=g.transform.baseVal.consolidate()?.matrix;if(!m)return false;return box.x*m.a+m.e<safe||box.y*m.d+m.f<safe||(box.x+box.width)*m.a+m.e>model.w-safe||(box.y+box.height)*m.d+m.f>model.h-safe;}catch{return false}}).map(g=>RMArtwork.names[g.dataset.artKey]);
  if(outside.length)warnings.push('Review elements outside the recommended safe area: '+outside.join(', ')+'.');
  $('artworkWarnings').textContent=warnings.join(' ');
  $('artUndo').disabled=!undo.length||working;$('artRedo').disabled=!redo.length||working;
  const [w,h]=RMArtwork.pixels(dim,+dpi.value);$('proofDimensions').textContent+=' · '+w.toLocaleString()+' × '+h.toLocaleString()+' px at '+dpi.value+' DPI';$('artPNG').disabled=working||model.block||w*h>16000000;$('artPNG').title=w*h>16000000?'PNG exceeds mobile-safe size. Use tiled PDF or SVG.':'';
  $('artPDF').disabled=working||model.block;$('artSVG').disabled=working||model.block;
  $('artPDF').textContent='Download PDF';$('artSVG').textContent='Download SVG';$('artPNG').textContent=w*h>16000000?'PNG too large at '+dpi.value+' DPI':'Download PNG';
 }
 function remember(){undo.push(JSON.stringify(state.artworkAdjust));if(undo.length>40)undo.shift();redo.length=0}
 function change(dx,dy,s){if(!selected||working)return;const p=state.artworkAdjust[selected]||{x:0,y:0,s:1};state.artworkAdjust[selected]={x:Math.max(-.85,Math.min(.85,p.x+dx)),y:Math.max(-.85,Math.min(.85,p.y+dy)),s:s??p.s};refresh();}
 function selectKey(k){if(!RMArtwork.names[k]||working)return;selected=k;refresh()}
 sel.onchange=()=>selectKey(sel.value);
 document.querySelectorAll('[data-nudge]').forEach(btn=>btn.onclick=()=>{remember();const [x,y]=btn.dataset.nudge.split(',').map(Number);change(x*.01,y*.01)});
 scale.onpointerdown=remember;scale.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))remember()};scale.oninput=()=>change(0,0,+scale.value/100);
 $('artUndo').onclick=()=>{if(!undo.length)return;redo.push(JSON.stringify(state.artworkAdjust));state.artworkAdjust=JSON.parse(undo.pop());refresh()};
 $('artRedo').onclick=()=>{if(!redo.length)return;undo.push(JSON.stringify(state.artworkAdjust));state.artworkAdjust=JSON.parse(redo.pop());refresh()};
 $('artReset').onclick=()=>{remember();state.artworkAdjust={};refresh()};
 ['proofGuides','artBleed','artDpi'].forEach(id=>$(id).onchange=()=>refresh());
 stage.addEventListener('pointerdown',e=>{if(working)return;const item=e.target.closest('[data-art-key]');if(!item)return;e.preventDefault();selected=item.dataset.artKey;remember();const rect=stage.querySelector('svg').getBoundingClientRect();drag={x:e.clientX,y:e.clientY,w:rect.width*model.w/(model.w+2*model.b),h:rect.height*model.h/(model.h+2*model.b),id:e.pointerId};stage.setPointerCapture(e.pointerId);refresh()});
 stage.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;change((e.clientX-drag.x)/drag.w,(e.clientY-drag.y)/drag.h);drag.x=e.clientX;drag.y=e.clientY});
 const stop=()=>{drag=null};stage.addEventListener('pointerup',stop);stage.addEventListener('pointercancel',stop);
 stage.addEventListener('keydown',e=>{const map={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};if(map[e.key]){e.preventDefault();remember();change(map[e.key][0]*.01,map[e.key][1]*.01)}});
 $('artBack').onclick=()=>{version++;editor(state.type,state)};$('artSave').onclick=()=>{if(saveArtworkState(state)){status.textContent='Artwork layout saved in this workspace.';refreshIfApp()}else status.textContent='Could not save to this device. Reduce image sizes.'};
 async function download(kind){
  if(working||!model||model.block)return;working=true;const current=++version;mSet();const snap=model,rate=+dpi.value,filename=('RealtyMetriq-'+state.type+'-'+state.headline).replace(/[^a-z0-9_-]+/gi,'-').slice(0,100);
  try{
   let blob;if(kind==='svg')blob=new Blob([RMArtwork.svg(snap)],{type:'image/svg+xml'});
   else if(kind==='png'){const [width,height]=RMArtwork.pixels(snap.dim,rate);if(width*height>16000000)throw Error('PNG too large. Use PDF or SVG.');const c=await rasterArtwork(snap,{x:0,y:0,w:width,h:height,width,height});blob=await pngWithDpi(await canvasBlob(c,'image/png'),rate);c.width=c.height=1;}
   else {const pieces=RMArtwork.tiles(snap.dim,rate),images=[];for(let i=0;i<pieces.length;i++){if(!isOpen()||current!==version)return;status.textContent='Building PDF · '+(i+1)+' / '+pieces.length;const t=pieces[i],c=await rasterArtwork(snap,t),bytes=new Uint8Array(await (await canvasBlob(c,'image/jpeg',.96)).arrayBuffer());c.width=c.height=1;images.push({...t,bytes});await new Promise(r=>setTimeout(r,0));}blob=RMArtwork.pdfBytes(snap.dim,rate,images)}
   if(isOpen()&&current===version){artworkDownload(blob,filename+'.'+kind);status.textContent=kind.toUpperCase()+' created. Review artwork with your print supplier before ordering.';}
  }catch(e){if(isOpen())status.textContent=e.message}finally{working=false;if(isOpen())mSet()}
 }
 function mSet(){refresh();$('artSave').disabled=working;$('artBack').disabled=working;sel.disabled=working;scale.disabled=working;b.disabled=working;dpi.disabled=working;$('artReset').disabled=working;}
 ['PDF','PNG','SVG'].forEach(k=>$('art'+k).onclick=()=>download(k.toLowerCase()));
 try{const [photo,headshot,logo]=await Promise.all([artworkImage(v.photo),artworkImage(v.headshot),artworkImage(v.logo)]);assets={photo,headshot,logo};if(isOpen())refresh(true)}catch(e){if(isOpen()){status.textContent=e.message;['artPDF','artPNG','artSVG','artSave'].forEach(id=>$(id).disabled=true)}}
}
function saveArtworkState(v){const next=drafts.filter(d=>d.id!==v.id).concat({...v,order:false});if(!put('realtymetriq-drafts',next))return false;drafts=next;return true}

async function refreshArtworkPreview(v){
 const host=document.getElementById('finalArtworkPreview');if(!host)return;
 const serial=(host._serial||0)+1;host._serial=serial;
 const key=JSON.stringify([v.photo,v.logo,v.headshot]);
 try{
  if(host._assetKey!==key){host._assetKey=key;host._assetPromise=Promise.all([artworkImage(v.photo),artworkImage(v.headshot),artworkImage(v.logo)]).then(([photo,headshot,logo])=>({photo,headshot,logo}));}
  const assets=await host._assetPromise;if(host._serial!==serial||!host.isConnected)return;
  const m=RMArtwork.makeModel(v,assets,0);host.innerHTML=RMArtwork.svg(m);host.querySelector('svg').style.setProperty('--art-preview-ratio',m.dim.w/m.dim.h);host.hidden=false;document.getElementById('design').classList.add('artwork-legacy-preview');
 }catch(e){if(host._serial===serial&&host.isConnected){host.hidden=true;document.getElementById('design').classList.remove('artwork-legacy-preview');document.getElementById('previewnote').textContent=e.message;}}
}

