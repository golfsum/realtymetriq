// Public Firebase web configuration; never put an Admin key here.
const firebaseWebConfig = Object.freeze({
  apiKey: "AIzaSyBL6ZA0oi_ChTq9YYdahWTmLSQNv-ENfXw",
  authDomain: "realtymetriq.firebaseapp.com",
  projectId: "realtymetriq",
  storageBucket: "realtymetriq.firebasestorage.app",
  messagingSenderId: "670975459257",
  appId: "1:670975459257:web:09872441168562c8cc0068"
});
let accountInit;
function loadAccountAuth() {
  if (!accountInit) accountInit = Promise.all([
    import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js")
  ]).then(async ([appSdk, sdk]) => {
    const app = appSdk.getApps().length ? appSdk.getApp() : appSdk.initializeApp(firebaseWebConfig);
    const auth = sdk.getAuth(app);
    await sdk.setPersistence(auth, sdk.browserSessionPersistence);
    await auth.authStateReady();
    return {auth, sdk};
  }).catch(err => {accountInit = null; throw err;});
  return accountInit;
}
function accountError(error) {
  const code = error?.code;
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/weak-password') return 'Use a stronger password (at least 8 characters).';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please try again later.';
  if (code === 'auth/network-request-failed') return 'Could not reach the sign-in service. Check your connection.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'The email or password is incorrect.';
  if (code === 'auth/email-already-in-use') return 'Unable to create this account. Try signing in or resetting your password.';
  return 'Account action could not be completed. Please try again.';
}
async function openAccount() {
  let dialog = document.getElementById('accountDialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'accountDialog';
    dialog.className = 'account-dialog';
    dialog.setAttribute('aria-label','RealtyMetriq account');
    dialog.innerHTML = '<div class="dialogtop"><b>RealtyMetriq account</b><button class="close" aria-label="Close account">×</button></div><div class="dialogbody" id="accountBody"></div>';
    document.body.appendChild(dialog);
    dialog.querySelector('.close').addEventListener('click',()=>dialog.close());
  }
  if (!dialog.open) dialog.showModal();
  const body = dialog.querySelector('#accountBody');
  body.textContent = 'Connecting to your account…';
  try {
    const {auth,sdk} = await loadAccountAuth();
    const notice = '<p class="account-note">Your account is secured by Firebase. Open your private account workspace in Studio to save editable designs to your account. Guest designs and original uploaded print artwork remain on this device. Signed-in activity and limited diagnostic categories and timings are recorded for operational monitoring; passwords, raw error messages and request contents are not collected.</p>';
    function render(message = '') {
      if (!dialog.open) return;
      const user = auth.currentUser;
      body.innerHTML = '<p role="status" class="account-status"></p>' + (user
        ? '<h2>My account</h2><p id="accountEmail"></p><p id="accountVerified"></p><div class="account-buttons"><button class="btn light" id="accountVerify">Resend verification email</button><button class="btn light" id="accountRefresh">Refresh verification</button><button class="btn" id="accountSignOut">Sign out</button></div>'
        : '<h2>Welcome to RealtyMetriq</h2><form id="accountForm"><label for="rmEmail">Email</label><input type="email" id="rmEmail" autocomplete="email" required><label for="rmPassword">Password</label><input type="password" id="rmPassword" autocomplete="current-password" required><div class="account-buttons"><button class="btn" type="submit">Sign in</button><button class="btn light" id="accountCreate" type="button">Create account</button><button class="btn light" id="accountReset" type="button">Reset password</button></div></form>') + notice;
      const status = body.querySelector('[role=status]');
      status.textContent = message;
      async function perform(action) {
        const buttons = [...body.querySelectorAll('button')];
        buttons.forEach(b=>b.disabled=true);
        status.textContent='Working…';
        const started=performance.now();
        try { render(await action()); if(typeof recordClientApi==='function')recordClientApi('auth.account',performance.now()-started,true); } catch (err) { status.textContent=accountError(err); if(typeof recordClientApi==='function')recordClientApi('auth.account',performance.now()-started,false); if(typeof recordClientError==='function')recordClientError('account'); }
        finally {buttons.forEach(b=>b.disabled=false);}
      }
      if (user) {
        body.querySelector('#accountEmail').textContent=user.email || '';
        body.querySelector('#accountVerified').textContent=user.emailVerified?'Email verified':'Verify your email to secure your account.';
        body.querySelector('#accountVerify').hidden=user.emailVerified;
        body.querySelector('#accountRefresh').hidden=user.emailVerified;
        body.querySelector('#accountVerify').onclick=()=>perform(async()=>{await sdk.sendEmailVerification(user);return 'Verification email sent.';});
        body.querySelector('#accountRefresh').onclick=()=>perform(async()=>{await sdk.reload(user);await user.getIdToken(true);if(typeof trackVerification==='function')trackVerification(user);return 'Account refreshed.';});
        body.querySelector('#accountSignOut').onclick=()=>perform(async()=>{await sdk.signOut(auth);if(typeof exitCloud==='function')exitCloud(true);return 'Signed out.';});
      } else {
        const email = body.querySelector('#rmEmail');
        const password = body.querySelector('#rmPassword');
        body.querySelector('form').onsubmit=e=>{e.preventDefault();perform(async()=>{await sdk.signInWithEmailAndPassword(auth,email.value.trim(),password.value);return 'Signed in.';});};
        body.querySelector('#accountCreate').onclick=()=>{if(!email.reportValidity())return;if(password.value.length<8){status.textContent='Choose at least 8 characters.';return;}perform(async()=>{await sdk.createUserWithEmailAndPassword(auth,email.value.trim(),password.value);try{await sdk.sendEmailVerification(auth.currentUser);return 'Account created. Check your email to verify.';}catch{return 'Account created. Use resend verification to verify your email.';}});};
        body.querySelector('#accountReset').onclick=()=>{if(!email.reportValidity())return;perform(async()=>{try{await sdk.sendPasswordResetEmail(auth,email.value.trim());}catch(err){if(err?.code!=='auth/user-not-found')throw err;}return 'If an account exists, a reset email will be sent.';});};
      }
    }
    render();
  } catch {
    body.textContent = 'Sign-in service unavailable. Close this window and try again.';
  }
}
