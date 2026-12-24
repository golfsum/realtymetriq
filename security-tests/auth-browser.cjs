/* Local-only UI lifecycle regression; Firebase SDK imports are intercepted. No email or account changes in production. */
const {chromium}=require('playwright'),{spawn}=require('child_process'),assert=require('node:assert/strict');
const port=38217,server=spawn(process.execPath,['dev-server.mjs'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
(async()=>{let b;try{
 await new Promise(r=>setTimeout(r,600));
 b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const page=await b.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.gstatic.com/firebasejs/*/firebase-app.js',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:'export const getApps=()=>[];export const initializeApp=()=>({});export const getApp=()=>({});'}));
 await page.route('https://www.gstatic.com/firebasejs/*/firebase-auth.js',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:
 `const auth={currentUser:null,authStateReady:async()=>{},app:{}};const callbacks=[];const notify=()=>callbacks.forEach(f=>f(auth.currentUser)); const account=(email)=>({uid:'test-user',email,emailVerified:false,getIdToken:async()=> 'local-fixture'});let created=null;
 export const getAuth=()=>auth,browserSessionPersistence={},setPersistence=async()=>{};
 export const onAuthStateChanged=(a,f)=>{callbacks.push(f);f(a.currentUser);return()=>{}};
 export async function createUserWithEmailAndPassword(a,email,password){created={email,password};a.currentUser=account(email);notify();}
 export async function signInWithEmailAndPassword(a,email,password){if(created?.email!==email||created?.password!==password)throw {code:'auth/invalid-credential'};a.currentUser=account(email);notify();}
 export async function sendEmailVerification(){window.__verification=(window.__verification||0)+1}
 export async function reload(u){u.emailVerified=!!window.__verified}
 export async function sendPasswordResetEmail(a,email){window.__reset=email}
 export async function signOut(a){a.currentUser=null;notify()}`}));
 await page.route('https://**/*',r=>r.request().url().includes('www.gstatic.com/firebasejs/')?r.fallback():r.abort());
 await page.goto('http://127.0.0.1:'+port+'/#app/overview');
 await page.locator('#appbar').getByRole('button',{name:'Account',exact:true}).click();
 const dialog=page.locator('#accountDialog');await dialog.locator('#rmEmail').fill('local@example.invalid');
 await dialog.locator('#rmPassword').fill('short');await dialog.getByRole('button',{name:'Create account'}).click();
 await dialog.getByRole('status').getByText('Choose at least 8 characters.').waitFor();
 await dialog.locator('#rmPassword').fill('local-test-password');await dialog.getByRole('button',{name:'Create account'}).click();
 await dialog.getByRole('status').getByText('Account created.',{exact:false}).waitFor();
 assert.equal(await page.evaluate(()=>window.__verification),1);
 await dialog.getByRole('button',{name:'Resend verification email'}).click();await dialog.getByRole('status').getByText('Verification email sent.').waitFor();
 assert.equal(await page.evaluate(()=>window.__verification),2);
 await page.evaluate(()=>window.__verified=true);await dialog.getByRole('button',{name:'Refresh verification'}).click();
 await dialog.getByText('Email verified',{exact:true}).waitFor();
 await dialog.getByRole('button',{name:'Sign out'}).click();await dialog.locator('#rmEmail').waitFor();
 await dialog.locator('#rmEmail').fill('local@example.invalid');await dialog.locator('#rmPassword').fill('wrong');await dialog.getByRole('button',{name:'Sign in',exact:true}).click();
 await dialog.getByRole('status').getByText('The email or password is incorrect.').waitFor();
 await dialog.locator('#rmPassword').fill('local-test-password');await dialog.getByRole('button',{name:'Sign in',exact:true}).click();
 await dialog.getByRole('status').getByText('Signed in.').waitFor();await dialog.getByRole('button',{name:'Sign out'}).click();
 await dialog.locator('#rmEmail').fill('local@example.invalid');await dialog.getByRole('button',{name:'Reset password'}).click();
 await dialog.getByRole('status').getByText('If an account exists, a reset email will be sent.').waitFor();
 assert.equal(await page.evaluate(()=>window.__reset),'local@example.invalid');assert.deepEqual(errors,[]);
 console.log('PASS: signup, password validation, resend, verification refresh, incorrect credentials, sign-in, sign-out, reset under production CSP (mock SDK).');
 }finally{await b?.close();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
