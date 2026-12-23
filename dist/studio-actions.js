'use strict';
// Declarative studio controls: only explicit actions and typed arguments are
// accepted. Never evaluate attribute contents as JavaScript.
document.addEventListener('click',e=>{
 const el=e.target instanceof Element?e.target.closest('[data-rm-action]'):null;
 if(!el||el.disabled)return;
 const a=el.dataset.rmAction;
 const exact={
  'openAccount()':()=>openAccount(),'goHome()':()=>goHome(),'closeDialog()':()=>closeDialog(),
  'chooseUpload()':()=>chooseUpload(),'chooseUpload(chosenFilter)':()=>chooseUpload(chosenFilter),
  'editListing()':()=>editListing(),'analytics()':()=>analytics(),'saveCloud()':()=>saveCloud(),
  'exitCloud()':()=>exitCloud(),'openCloud(false)':()=>openCloud(false),'openCloud(true)':()=>openCloud(true),
  'editor(orderDraft.type,orderDraft)':()=>{if(orderDraft)editor(orderDraft.type,orderDraft)},
  "document.body.classList.remove('navopen')":()=>document.body.classList.remove('navopen'),
  "document.body.classList.toggle('navopen')":()=>document.body.classList.toggle('navopen'),
  'if(event.target===this)closeDialog()':()=>{if(e.target===el)closeDialog()},
  'this.parentElement.open=false':()=>{if(el.parentElement instanceof HTMLDetailsElement)el.parentElement.open=false}
 };
 if(Object.hasOwn(exact,a)){exact[a]();return}
 const str=a.match(/^(openApp|openTemplates|chooseUpload|switchHome|switchTemplates|startTemplate|setRange|upgrade)\('([A-Za-z0-9 _-]{1,80})'\)$/);
 if(str){const [,name,v]=str;
  if(name==='openApp'&&pages.some(p=>p[0]===v))openApp(v);
  else if(name==='startTemplate'&&templates.some(t=>t.id===v))startTemplate(v);
  else if(name==='setRange'&&['7','30','90'].includes(v))setRange(v);
  else if(name==='upgrade'&&['pro','team'].includes(v))upgrade(v);
  else if(['All',...products.map(p=>p.name)].includes(v)){if(name==='openTemplates')openTemplates(v);else if(name==='chooseUpload')chooseUpload(v);else if(name==='switchHome')switchHome(v);else if(name==='switchTemplates')switchTemplates(v)}
  return;
 }
 const idx=a.match(/^(editListing|publishListing|listingKit|socialStudio|editDraft|duplicateDraft|simulateScan)\((\d{1,16})\)$/);
 if(idx){const [,name,v]=idx,i=Number(v);if(!Number.isSafeInteger(i))return;
  if(name==='simulateScan')return; // legacy demo control is intentionally inactive.
  if(['editListing','publishListing','listingKit','socialStudio'].includes(name)&&listings[i]){
   if(name==='editListing')editListing(i);if(name==='publishListing')publishListing(i);if(name==='listingKit')listingKit(i);if(name==='socialStudio')socialStudio(i);
  }else if(drafts[i]){if(name==='editDraft')editDraft(i);if(name==='duplicateDraft')duplicateDraft(i)}return;
 }
 const art=a.match(/^exportArtwork\(drafts\[(\d{1,6})\]\)$/);if(art&&drafts[+art[1]])exportArtwork(drafts[+art[1]]);
 const upload=a.match(/^uploadArtwork\(products\[(\d{1,3})\]\.name\)$/);if(upload&&products[+upload[1]])uploadArtwork(products[+upload[1]].name);
});
