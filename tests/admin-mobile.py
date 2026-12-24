"""Local-only responsive smoke test; requires Python Playwright and Chromium (CHROMIUM_PATH optional). Firebase calls are intercepted; no live customer data or writes."""
import threading, http.server, functools, os
from pathlib import Path
from playwright.sync_api import sync_playwright
directory=Path(__file__).resolve().parent.parent/'dist'
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(directory)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)
auth_js="""const user={uid:'test123',email:'admin-test@example.test',emailVerified:true};function loadAccountAuth(){const auth={currentUser:window.__deny==='guest'?null:user,app:{}};return Promise.resolve({auth,sdk:{onAuthStateChanged:(a,fn)=>{queueMicrotask(()=>fn(a.currentUser));},signOut:async(a)=>{a.currentUser=null;},reload:async()=>{},}})}function accountError(){return 'Test auth error'}"""
fs_js="""export function getFirestore(){return {}};export function doc(db,c,id){return {c,id}};
export async function getDocFromServer(){return {exists:()=>true,data:()=>({enabled:window.__deny!=='denied'})}};
export function collection(db,c){return {c}};export function query(base,...args){return base};export function where(){return {}};export function orderBy(){return {}};export function limit(){return {}};
export async function getDocsFromServer(q){const date={toDate:()=>new Date()};let d={};if(q.c==='userActivity')d={lastSeen:date,firstSeen:date,verified:true};else if(q.c==='launchInquiries')d={name:'Sample only',email:'test@example.test',interest:'print',message:'A long unbroken text '+ 'x'.repeat(240),createdAt:date};else if(q.c==='shipmentOrders')d={uid:'test123',product:'Test shipment with a longer name',status:'shipped',supplier:'Test vendor',tracking:'1234567890',carrier:'UPS',updatedAt:date};else return {docs:[]};return {docs:[{id:'TEST-123',data:()=>d}]}}"""
def make(browser,w,h,deny=''):
 ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600,device_scale_factor=1)
 ctx.add_init_script("window.__deny="+repr(deny))
 ctx.route('**/account.js',lambda r:r.fulfill(content_type='application/javascript',body=auth_js))
 ctx.route('**/firebase-firestore.js',lambda r:r.fulfill(content_type='application/javascript',body=fs_js,headers={'Access-Control-Allow-Origin':'*'}))
 ctx.route('**/api/public/capabilities',lambda r:r.fulfill(json={'visitorMetrics':True,'leadCapture':True}))
 return ctx,ctx.new_page()
def no_overflow(page,label):
 size=page.evaluate('({w:document.documentElement.scrollWidth,viewport:innerWidth})')
 assert size['w']<=size['viewport']+1,(label,size)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
 for w,h in [(320,740),(390,844),(768,1024),(1024,768),(1440,900)]:
  ctx,pg=make(b,w,h); errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.goto(base+'/admin.html?view=inquiries');pg.locator('#dashboard').wait_for(state='visible');pg.wait_for_function("document.querySelector('#pageTitle').textContent==='Inquiries'");pg.locator('#tableWrap td').first.wait_for()
  no_overflow(pg,f'admin inquiries {w}')
  if w<=900:
   pg.locator('#menu').click();assert pg.locator('#menu').get_attribute('aria-expanded')=='true';pg.keyboard.press('Escape');assert pg.locator('#menu').get_attribute('aria-expanded')=='false';pg.locator('#menu').click();
  pg.locator('#adminSidebar a[href="shipping.html?mode=admin"]').click();pg.locator('#workspaceShip').wait_for(state='visible');pg.locator('#shipList .ship-record').wait_for();no_overflow(pg,f'shipping {w}');pg.locator('#newShipment').click();pg.locator('#shipDialog').wait_for(state='visible');assert pg.locator('#shipDialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1');pg.locator('#shipClose').click()
  if w<=900:pg.locator('#menu').click()
  if w==390:pg.wait_for_timeout(350);pg.screenshot(path=str(Path(os.environ.get('TMPDIR','/tmp'))/'rm-mobile-nav.png'))
  pg.locator('#adminSidebar a[href="admin.html?view=users"]').click();pg.locator('#dashboard').wait_for(state='visible');pg.wait_for_function("document.querySelector('#pageTitle').textContent==='Users'");no_overflow(pg,f'users {w}')
  if w<=900:pg.locator('#menu').click()
  pg.locator('[data-view="suppliers"]').click();pg.locator('#spProduct').wait_for();no_overflow(pg,f'suppliers {w}')
  if w==390:pg.wait_for_timeout(350);pg.screenshot(path=str(Path(os.environ.get('TMPDIR','/tmp'))/'rm-mobile-admin.png'),full_page=True)
  assert not errors,errors
  ctx.close()
 for deny in ['guest','denied']:
  ctx,pg=make(b,390,844,deny);pg.goto(base+'/shipping.html?mode=admin');pg.wait_for_function("document.querySelector('#gateMessage').textContent.length>0");assert pg.locator('#adminSidebar').is_hidden();assert pg.locator('#workspaceShip').is_hidden();no_overflow(pg,'denied shipping');ctx.close()
 ctx,pg=make(b,390,844);pg.goto(base+'/shipping.html');pg.locator('#workspaceShip').wait_for(state='visible');assert pg.locator('#adminSidebar').is_hidden();assert pg.locator('#shipPublicHeader').is_visible();no_overflow(pg,'customer shipping');ctx.close()
 b.close()
 print('PASS: 5 widths, admin reports, mobile menu & Escape, cross-page shipping navigation, suppliers, denied/guest and customer shipping')
