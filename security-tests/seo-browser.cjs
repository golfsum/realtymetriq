/* Public SEO tool browser regression: no external network or customer data. */
const {chromium}=require('playwright'),{spawn}=require('child_process'),assert=require('node:assert/strict');
const port=38220,base='http://127.0.0.1:'+port,server=spawn(process.execPath,['dev-server.mjs'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
(async()=>{let browser;try{
 await new Promise(r=>setTimeout(r,600));browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
 const overflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+page.url());
 await page.goto(base+'/real-estate-qr-code-generator.html');await page.locator('#qrURL').fill('javascript:alert(1)');await page.getByRole('button',{name:'Generate QR code'}).click();assert(await page.locator('#downloadPNG').isDisabled());
 await page.locator('#qrURL').fill('https://example.invalid/property-1');await page.getByRole('button',{name:'Generate QR code'}).click();await page.locator('#qrPreview').waitFor();assert(await page.locator('#downloadPNG').isEnabled());
 for(const format of ['PNG','SVG']){const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download '+format}).click()]);assert.equal(download.suggestedFilename(),'realtymetriq-qr.'+format.toLowerCase());assert.equal(await download.failure(),null);}
 await page.locator('#qrURL').fill('https://user:pass@example.invalid/');await page.getByRole('button',{name:'Generate QR code'}).click();assert(await page.locator('#downloadPNG').isDisabled());await overflow();
 await page.goto(base+'/real-estate-contact-qr-code.html');await page.locator('#contactName').fill('Example Agent');await page.locator('#contactPhone').fill('520-555-0100');await page.locator('#contactEmail').fill('example@example.invalid');await page.getByRole('button',{name:'Generate contact QR'}).click();assert(await page.locator('#downloadSVG').isEnabled());await overflow();
 await page.goto(base+'/print-dpi-calculator.html');await page.getByRole('button',{name:'Calculate print pixels'}).click();assert.equal(await page.locator('#toolResult').textContent(),'2,738 × 3,638 pixels');await overflow();
 await page.goto(base+'/real-estate-sign-cost-calculator.html');await page.locator('#unitCost').fill('12');await page.locator('#shipping').fill('10');await page.getByRole('button',{name:'Calculate estimated total'}).click();assert.equal(await page.locator('#toolResult').textContent(),'$70.00');await overflow();
 await page.goto(base+'/real-estate-listing-marketing-checklist.html');await page.locator('input[type=checkbox]').first().check();assert.equal(await page.locator('#toolResult').textContent(),'1 of 12 complete');const [checklist]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download my checklist'}).click()]);assert.equal(checklist.suggestedFilename(),'realtymetriq-listing-marketing-checklist.txt');await overflow();
 await page.goto(base+'/real-estate-marketing-tracker-template.html');const [csv]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download free CSV'}).click()]);assert.equal(csv.suggestedFilename(),'realtymetriq-campaign-tracker.csv');await overflow();
 await page.goto(base+'/open-house-sign-in-sheet.html');assert.equal(await page.locator('.seo-sheet tbody tr').count(),10);await overflow();
 await page.goto(base+'/#template/s9');await page.locator('#dialogtitle').waitFor();assert(await page.evaluate(()=>Array.from(document.querySelectorAll('input')).some(x=>x.value==='FOR SALE BY OWNER')));await overflow();
 const sitemap=await (await page.request.get(base+'/sitemap.xml')).text();const urls=[...sitemap.matchAll(/<loc>https:\/\/realtymetriq\.com([^<]*)<\/loc>/g)].map(m=>m[1]);assert.equal(urls.length,43);assert.equal(new Set(urls).size,urls.length);
 for(const path of urls){await page.goto(base+path);assert.equal(await page.locator('h1').count()>0,true,'Missing H1 '+path);assert(!await page.locator('meta[name=robots][content*=noindex]').count(),path);await overflow();}
 const comparisonPaths=urls.filter(p=>p.startsWith('/realtymetriq-vs-'));
 assert.equal(comparisonPaths.length,9);
 for(const path of comparisonPaths){
  await page.goto(base+path);
  assert.equal(await page.locator('h1').count(),1,path);
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://realtymetriq.com'+path);
  assert(await page.locator('.rm-comparison tbody tr').count()>=5,path);
  assert(await page.locator('.rm-sources a[href^="https://"]').count()>=1,path);
  assert(await page.locator('.rm-comparison td[data-label]').count()>=10,path);
  await overflow();
  await page.setViewportSize({width:320,height:700});await overflow();
  await page.setViewportSize({width:1440,height:900});await overflow();
  await page.setViewportSize({width:390,height:844});
 }
 for(const path of ['/real-estate-marketing-services.html','/real-estate-marketing-platform-comparison.html']){
  await page.goto(base+path);assert(await page.locator('.seo-card a').count()>=9,path);await overflow();
 }
  assert.deepEqual(errors,[]);console.log('PASS: both QR tools, downloads, URL validation, print calculator, cost math, CSV, checklist, FSBO deep link, all 43 mobile sitemap pages, 9 comparison tables at 320/390/1440 widths, and both directories.');
 }finally{await browser?.close();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
