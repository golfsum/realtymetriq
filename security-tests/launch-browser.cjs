/* Browser smoke: local server and synthetic fixture, no customer data. */
const {chromium}=require('playwright'),{spawn}=require('child_process'),assert=require('node:assert/strict');
const port=38219,base='http://127.0.0.1:'+port,server=spawn(process.execPath,['dev-server.mjs'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
(async()=>{let b;try{
 await new Promise(r=>setTimeout(r,500));b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const page=await b.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**/*',r=>r.abort());
 const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow: '+page.url());
 await page.goto(base+'/qr-demo.html');await page.locator('#demoStats strong').first().waitFor();let total=await page.locator('#demoStats strong').first().textContent();
 await page.selectOption('#demoDays','7');assert.notEqual(await page.locator('#demoStats strong').first().textContent(),total);assert.equal(await page.locator('#demoChart meter').count(),7);
 await page.selectOption('#demoProduct','Yard sign');await page.selectOption('#demoGroup','variant');assert.equal(await page.locator('#demoComparison .demo-bar-row').count(),2);await noOverflow();
 await page.goto(base+'/#app/overview');await page.getByText('0 of 3 workspace setup steps complete.').waitFor();await noOverflow();
 await page.goto(base+'/#app/brand');await page.locator('#bkbrand').fill('Example Realty');await page.locator('#bkname').fill('Test Agent');await page.locator('#bkphone').fill('520-555-0101');await page.locator('#bkemail').fill('agent@example.invalid');await page.locator('#bkwebsite').fill('https://example.invalid');await page.getByRole('button',{name:'Save brand kit'}).click();
 await page.getByText('Brand kit updated in this workspace.').waitFor();await page.goto(base+'/#app/templates');await page.getByRole('button',{name:'Customize Agent Portrait'}).click();
 assert(await page.evaluate(()=>Array.from(document.querySelectorAll('input')).some(x=>x.value.includes('Test Agent'))),'Brand not applied to template');
 const id='test-property-fixture-1234',agentId='test-agent-fixture-123456';
 await page.route('**/api/public/property/'+id,r=>r.fulfill({json:{property:{id,address:'100 Example Way',city:'Tucson, AZ',price:'$400,000',status:'For sale',beds:'3',baths:'2',area:'1800',description:'Synthetic property fixture.',links:[{label:'Example listing',url:'https://example.invalid/listing'}]},agent:{id:agentId,name:'Test Agent',brokerage:'Example Realty',phone:'520-555-0101',email:'agent@example.invalid'}}}));
 await page.goto(base+'/property.html?id='+id);await page.getByRole('heading',{name:'100 Example Way'}).waitFor();await page.getByRole('button',{name:'♡ Save property'}).click();await page.getByRole('button',{name:'Remove saved property'}).waitFor();await noOverflow();
 await page.setViewportSize({width:1280,height:800});assert.equal(await page.locator('.property-layout').evaluate(el=>getComputedStyle(el).display),'grid');await noOverflow();
 for(const slug of ['real-estate-yard-signs','real-estate-flyers','real-estate-business-cards','real-estate-qr-tracking']){await page.goto(base+'/'+slug+'.html');assert.equal(await page.locator('h1').count(),1);assert((await page.locator('link[rel=canonical]').getAttribute('href')).endsWith(slug+'.html'));}
 assert((await (await page.request.get(base+'/sitemap.xml')).text()).includes('real-estate-yard-signs.html'));assert.deepEqual(errors,[]);
 console.log('PASS: QR demo filtering; mobile onboarding; brand reuse; property save and responsive layout; guide pages and sitemap.');
 }finally{await b?.close();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
