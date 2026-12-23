// Stable public URL for new printed codes. Previously printed Firebase links continue to work.
const realtyPublicOrigin='https://realtymetriq.com';
function realtyCampaignURL(id){return realtyPublicOrigin+'/r/'+encodeURIComponent(id);}
function isRealtyCampaignURL(value){try{const u=new URL(value);return ['https://realtymetriq.com','https://www.realtymetriq.com','https://realtymetriq.web.app','https://realtymetriq.firebaseapp.com'].includes(u.origin)&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/r\/[A-Za-z0-9_-]{20,80}\/?$/.test(u.pathname);}catch{return false;}}
// Never accept local plan flags as authorization.
async function studioApi(path,method='GET',body,expectedUid){
 const {auth}=await loadAccountAuth(),user=auth.currentUser;
 if(!user)throw Error('Sign in to your RealtyMetriq account first.');
 if(expectedUid&&expectedUid!==user.uid)throw Error('Account changed. Reload the page.');
 if(!user.emailVerified)throw Error('Verify your email before using account services.');
 const token=await user.getIdToken();
 const response=await fetch('/api/studio'+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('Account backend is not deployed or temporarily unavailable.');
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Account service unavailable.');
 if(auth.currentUser?.uid!==user.uid)throw Error('Account changed. Reload the page.');
 return result;
}

async function startBilling(operation){
 const status=document.getElementById('billingStatus');status.textContent='Connecting to Stripe test mode…';
 try{const result=await studioApi('/billing/'+operation,'POST');const target=new URL(result.url);if(target.protocol!=='https:'||target.username||target.password||target.port||!['checkout.stripe.com','billing.stripe.com'].includes(target.hostname))throw Error('Invalid billing link.');location.assign(target.href);}
 catch(e){status.textContent=e.message;}
}
