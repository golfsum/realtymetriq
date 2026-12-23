'use strict';
const iEl=id=>document.getElementById(id);
const allowedInterests=['general','print','studio','pro','team','pages'];
const initial=new URLSearchParams(location.search).get('interest');
if(allowedInterests.includes(initial))iEl('interest').value=initial;
let inquiryAuth, busy=false, submitted=false;
function renderInquiryAuth(){
 const u=inquiryAuth?.auth.currentUser;
 iEl('email').value=u?.email||'';
 iEl('authStatus').textContent=u?.emailVerified?'Your email is verified. Ready to send your request.':u?'Verify your email, then select Refresh verification in your account.':'Sign in or create an account to submit your request.';
 iEl('accountButton').textContent=u?'Manage account / refresh verification':'Sign in / create account';
 iEl('submitInquiry').disabled=busy||submitted||!u?.emailVerified;
}
iEl('accountButton').onclick=async()=>{await openAccount();document.getElementById('accountDialog')?.addEventListener('close',renderInquiryAuth,{once:true});};
loadAccountAuth().then(a=>{
 inquiryAuth=a;a.sdk.onIdTokenChanged(a.auth,renderInquiryAuth);renderInquiryAuth();
}).catch(()=>{iEl('authStatus').textContent='Account service unavailable. Please refresh and try again.';});
iEl('inquiryForm').onsubmit=async event=>{
 event.preventDefault();if(busy||submitted)return;
 const u=inquiryAuth?.auth.currentUser;if(!u?.emailVerified)return;
 const data={name:iEl('name').value.trim(),email:u.email,brokerage:iEl('brokerage').value.trim(),phone:iEl('phone').value.trim(),interest:iEl('interest').value,message:iEl('message').value.trim()};
 if(!data.name||!allowedInterests.includes(data.interest)){iEl('submitStatus').textContent='Please enter your name and select an interest.';return;}
 busy=true;renderInquiryAuth();iEl('submitStatus').textContent='Sending your request…';
 try{
  const fs=await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js');
  if(inquiryAuth.auth.currentUser?.uid!==u.uid)throw Error('Account changed');
  await fs.setDoc(fs.doc(fs.getFirestore(inquiryAuth.auth.app),'launchInquiries',u.uid),{...data,createdAt:fs.serverTimestamp()});
  submitted=true;iEl('submitStatus').textContent='Request received. Thank you for your interest in RealtyMetriq!';
  iEl('inquiryForm').reset();
 }catch(e){iEl('submitStatus').textContent=e.code==='permission-denied'?'Could not submit. You may have already sent a request, or access is unavailable.':'Could not confirm receipt. Please try again.';}
 finally{busy=false;renderInquiryAuth();}
};
