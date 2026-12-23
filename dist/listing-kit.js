/* Create coordinated editable drafts from an existing property in one operation. */
'use strict';
function buildListingKit(listing,options,brand,stamp=Date.now()){
 if(!listing?.id||!String(listing.address||'').trim())throw Error('Save a listing before creating its materials.');
 const labels=[['sign','s1'],['flyer','f1'],['card','b1'],['openSign','s2'],['openFlyer','f3']];
 const chosen=labels.filter(([key])=>options[key]);if(!chosen.length)throw Error('Select at least one material.');
 const name=String(options.agent||'').trim(),broker=String(options.broker||'').trim(),phone=String(options.contact||'').trim(),url=String(options.url||'').trim(),openInfo=String(options.openInfo||'').trim();
 if(!name||!broker||!phone)throw Error('Enter your agent name, brokerage and contact information.');
 if(url&&!RMArtwork.validURL(url))throw Error('Enter a valid property website or leave the QR destination blank.');
 if((options.openSign||options.openFlyer)&&!openInfo)throw Error('Enter the open house date and time.');
 return chosen.map(([key,templateId],i)=>{
  const t=templates.find(x=>x.id===templateId),{id:unused,...style}=t,spec=specs[t.type];
  const isFlyer=t.type==='Property flyer',isCard=t.type==='Business cards',isOpen=key.startsWith('open');
  const contact=name+' · '+phone;
  return {...defaults,...style,...brand,type:t.type,id:stamp+i,templateId,kitId:'kit-'+stamp,listingId:listing.id,brand:broker,contact,
   headline:isCard?name:isOpen?'OPEN HOUSE':isFlyer?'JUST LISTED':'FOR SALE',showheadline:true,showbrand:true,showcontact:true,
   details:isOpen?openInfo:isCard?'REAL ESTATE AGENT':String(listing.details||''),showdetails:!!(isOpen||isCard||listing.details),
   address:[listing.address,listing.city].filter(Boolean).join(' · '),priceText:isFlyer?listing.price||'':'',
   photo:isFlyer?listing.photo||'':'',logo:brand.logo||'',headshot:isCard?brand.headshot||'':'',layout:isFlyer?'Portrait':'Landscape',
   size:style.size||spec.sizes[0],finish:spec.finishes.includes(style.finish)?style.finish:spec.finishes[0],quantity:spec.unit,
   url,qrmode:url?'static':'none',qrlabel:'View property details',campaignName:listing.address+' · '+t.type+' · '+(isOpen?'Open house':'Listing kit'),variant:t.name,placement:isOpen?'Open house':isCard?'Networking':isFlyer?'Handout':'Front yard',order:false};
 });
}
function listingKit(index){
 const l=listings[index];if(!l)return;const brand=readBrand(),parts=String(brand.contact||'').split('·');
 show('Create listing marketing kit','<form class="fields kit-form" id="kitForm"><div class="kit-intro"><h2>'+esc(l.address)+'</h2><p>'+esc([l.city,l.price,l.details].filter(Boolean).join(' · '))+'</p></div><p>Build coordinated drafts using this listing and your brand kit. Customize individual designs and download artwork from Saved designs.</p>'+field('kitAgent','Agent name',parts[0]?.trim()||'')+field('kitBroker','Brokerage name',brand.brand||'')+field('kitContact','Phone / contact information',parts.slice(1).join('·').trim())+field('kitURL','Property URL (optional; static QR)','', 'url')+'<p class="summary">Use your own property page, Zillow or another website. You can assign a unique tracked campaign to each design later.</p><h3>Materials</h3><div class="kit-options">'+[['sign','Yard sign','For sale panel'],['flyer','Property flyer','Listing details and photo'],['card','Business cards','Agent contact'],['openSign','Open house sign','Directional sign'],['openFlyer','Open house flyer','Event handout']].map(([key,title,sub],i)=>'<label class="kit-option"><input type="checkbox" id="kit-'+key+'" '+(i<3?'checked':'')+'><span><b>'+title+'</b><small>'+sub+'</small></span></label>').join('')+'</div>'+field('kitOpen','Open house date / time (for open house materials)','')+'<button class="btn" type="submit">Create selected designs</button><p id="kitStatus" role="status"></p></form>');
 for(const id of ['kitAgent','kitBroker','kitContact'])$(id).required=true;
 const open=$('kitOpen').closest('label'),update=()=>{const active=$('kit-openSign').checked||$('kit-openFlyer').checked;open.hidden=!active;$('kitOpen').required=active};$('kit-openSign').onchange=update;$('kit-openFlyer').onchange=update;update();
 $('kitForm').onsubmit=e=>{e.preventDefault();try{
  const opts={agent:$('kitAgent').value,broker:$('kitBroker').value,contact:$('kitContact').value,url:$('kitURL').value,openInfo:$('kitOpen').value};for(const key of ['sign','flyer','card','openSign','openFlyer'])opts[key]=$('kit-'+key).checked;
  const stamp=Math.max(Date.now(),...drafts.map(d=>Number(d.id)||0))+1,items=buildListingKit(l,opts,brand,stamp),next=drafts.concat(items);
  if(!put('realtymetriq-drafts',next))throw Error('Device storage is full. Reduce photo sizes or remove unused designs.');
  drafts=next;closeDialog();openApp('designs');
 }catch(err){$('kitStatus').textContent=err.message}};
}
function brandAssetFields(b){
 return '<div class="brand-assets">'+[['logo','Brokerage logo'],['headshot','Agent headshot']].map(([k,title])=>'<div class="brand-asset"><label>'+title+'<input type="file" id="bk-'+k+'" accept="image/png,image/jpeg,image/webp,image/gif"></label><img id="bk-preview-'+k+'" alt="'+title+'" '+(RMArtwork.safeImage(b[k])?'src="'+esc(b[k])+'"':'hidden')+'><button type="button" class="btn light small" id="bk-clear-'+k+'">Remove</button></div>').join('')+'</div><p class="summary">Saved locally in your workspace. Use your account workspace to save to your private account.</p>';
}
function bindBrandAssets(){
 const b=readBrand(),assets={logo:RMArtwork.safeImage(b.logo),headshot:RMArtwork.safeImage(b.headshot)};
 for(const k of ['logo','headshot']){
  const input=$('bk-'+k),preview=$('bk-preview-'+k);
  const draw=()=>{preview.hidden=!assets[k];if(assets[k])preview.src=assets[k];else preview.removeAttribute('src')};
  input.onchange=()=>{const f=input.files[0];if(!f)return;if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type)||f.size>1024*1024){$('brandNotice').textContent='Choose a PNG, JPEG, WebP or GIF under 1 MB.';input.value='';return}const r=new FileReader();r.onload=()=>{if(!input.isConnected)return;assets[k]=RMArtwork.safeImage(r.result);draw();$('brandNotice').textContent='Select Save brand kit to keep changes.'};r.readAsDataURL(f)};
  $('bk-clear-'+k).onclick=()=>{assets[k]='';input.value='';draw()};
 }
 return assets;
}
