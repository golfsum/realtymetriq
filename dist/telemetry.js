// Privacy-minimized client diagnostics. These samples are not billing or sales records.
let telemetryInit, telemetryUser = null;
let telemetryErrorAt=0, telemetryApiAt=0;
function loadTelemetryDB() {
  if (!telemetryInit) telemetryInit=Promise.all([
    loadAccountAuth(),import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js')
  ]).then(([account,fs])=>({...account,fs,db:fs.getFirestore(account.auth.app)}))
    .catch(e=>{telemetryInit=null;throw e;});
  return telemetryInit;
}
async function recordClientActivity(user) {
  if (!user) return;
  const start=performance.now();
  try {
    const {auth,fs,db}=await loadTelemetryDB();
    if(auth.currentUser?.uid!==user.uid)return;
    const ref=fs.doc(db,'userActivity',user.uid);
    await fs.runTransaction(db,async tx=>{
      const snap=await tx.get(ref), t=fs.serverTimestamp();
      if(!snap.exists())tx.set(ref,{firstSeen:t,lastSeen:t,verified:user.emailVerified});
      else if(Date.now()-snap.data().lastSeen.toMillis()>=16*60000 || (!snap.data().verified&&user.emailVerified)) {
        tx.update(ref,{lastSeen:t,verified:user.emailVerified});
      }
    });
    recordClientApi('firestore.activity',performance.now()-start,true);
  } catch {recordClientApi('firestore.activity',performance.now()-start,false);}
}
async function recordClientApi(operation,ms,ok) {
  if(!telemetryUser?.emailVerified||Date.now()-telemetryApiAt<15*60000)return;
  if(!['auth.account','firestore.activity'].includes(operation))return;
  const uid=telemetryUser.uid;telemetryApiAt=Date.now();
  try {
    const {auth,fs,db}=await loadTelemetryDB();
    if(auth.currentUser?.uid!==uid)return;
    await fs.setDoc(fs.doc(db,'clientApiSamples',uid),{at:fs.serverTimestamp(),operation,latencyMs:Math.min(120000,Math.max(0,Math.round(ms)||0)),ok:!!ok});
  } catch {/* Diagnostics never interrupt the studio. */}
}
async function recordClientError(kind) {
  if(!telemetryUser?.emailVerified||Date.now()-telemetryErrorAt<15*60000)return;
  if(!['javascript','promise','account'].includes(kind))return;
  const uid=telemetryUser.uid;telemetryErrorAt=Date.now();
  try {
    const {auth,fs,db}=await loadTelemetryDB();
    if(auth.currentUser?.uid!==uid)return;
    await fs.setDoc(fs.doc(db,'clientErrors',uid),{at:fs.serverTimestamp(),kind});
  } catch {/* Never send stack traces, URLs, messages, credentials or request contents. */}
}
function trackVerification(user){if(user){telemetryUser=user;recordClientActivity(user);}}
function startTelemetry() {
  loadTelemetryDB().then(({auth,sdk})=>{
    sdk.onAuthStateChanged(auth,user=>{
      if(telemetryUser?.uid!==user?.uid){telemetryErrorAt=0;telemetryApiAt=0;}
      telemetryUser=user; if(user)recordClientActivity(user);
    });
  }).catch(()=>{});
  window.addEventListener('error',()=>recordClientError('javascript'));
  window.addEventListener('unhandledrejection',()=>recordClientError('promise'));
}
startTelemetry();
