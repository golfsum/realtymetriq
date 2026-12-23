// Explicitly open a private account workspace. Guest design data is never silently uploaded.
let cloudWorkspace=null;
function cloudControls(){return '<div class="panel brandpanel"><h3>'+(cloudWorkspace?'Account workspace':'Device workspace')+'</h3><p class="summary">'+(cloudWorkspace?'Changes are kept in this session until you save to your account.':'Open your private account workspace or copy your editable templates to it. Original uploaded print artwork stays on this device.')+'</p><div class="actions">'+(cloudWorkspace?'<button class="btn" data-rm-action="saveCloud()">Save to account</button><button class="btn light" data-rm-action="exitCloud()">Return to device workspace</button>':'<button class="btn" data-rm-action="openCloud(false)">Open account workspace</button><button class="btn light" data-rm-action="openCloud(true)">Copy device designs to account</button>')+'</div><p id="cloudStatus" role="status"></p></div>'}
function cloudMsg(s){const el=$('cloudStatus');if(el)el.textContent=s;}
async function openCloud(copy){
 try{
  cloudMsg('Connecting…');const {auth,sdk}=await loadAccountAuth(),user=auth.currentUser;
  if(!user){await openAccount();cloudMsg('Sign in, then try again.');return;}
  const snapshot=await studioApi('/workspace','GET',undefined,user.uid);
  const guest={drafts,listings,brand:readBrand()};
  const data=copy?{drafts:drafts.filter(d=>!d.uploaded),listings,brand:guest.brand}:snapshot.data;
  if(copy&&snapshot.version&&!confirm('Replace the saved account workspace with editable designs and listings from this device? This cannot be undone.')){cloudMsg('No changes made.');return;}
  cloudWorkspace={uid:user.uid,version:snapshot.version,guest,brand:structuredClone(data.brand),dirty:copy};
  drafts=structuredClone(data.drafts).filter(d=>d&&typeof d==='object'&&products.some(p=>p.name===d.type)).map(d=>({...d,quantity:Number.isSafeInteger(d.quantity)&&d.quantity>0&&d.quantity<=10000?d.quantity:1}));listings=structuredClone(data.listings).filter(l=>l&&typeof l==='object'&&typeof l.address==='string');closeDialog();renderApp();
  sdk.onAuthStateChanged(auth,u=>{if(cloudWorkspace&&u?.uid!==cloudWorkspace.uid)exitCloud(true);});
  if(copy)await saveCloud();else cloudMsg('Account workspace opened.');
 }catch(e){cloudMsg(e.message);}
}
async function saveCloud(){
 const state=cloudWorkspace;if(!state||state.saving)return;
 state.saving=true;cloudMsg('Saving…');
 try{const result=await studioApi('/workspace','PUT',{version:state.version,data:{drafts,listings,brand:state.brand}},state.uid);if(cloudWorkspace===state){state.version=result.version;cloudMsg('Account workspace saved.');}}
 catch(e){if(cloudWorkspace===state)cloudMsg(e.message);}
 finally{state.saving=false;}
}
function exitCloud(force=false){
 if(!cloudWorkspace)return;if(!force&&!confirm('Return to device workspace? Unsaved account changes will be discarded.'))return;
 const {guest}=cloudWorkspace;cloudWorkspace=null;drafts=guest.drafts;listings=guest.listings;closeDialog();renderApp();
}
