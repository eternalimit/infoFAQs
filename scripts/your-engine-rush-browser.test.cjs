const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium,webkit}=require('playwright');
const {levelFor,certify}=require('../games/your-engine-lab/engine.js');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;let file=path.join(root,pathname==='/'?'/games/your-engine-lab/index.html':pathname);if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');try{const body=fs.readFileSync(file);res.writeHead(200,{'Content-Type':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html'});res.end(body);}catch{res.writeHead(404);res.end();}});
(async()=>{let browser;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/games/your-engine-lab/';
 const name=process.argv[2]||'chromium';browser=await ({chromium,webkit}[name]).launch({headless:true});
 for(const viewport of [{width:1200,height:850},{width:390,height:844}]){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<500,reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.url()+' '+r.status());});
  await page.goto(url);await page.locator('#rush').click();
  await page.locator('#title').filter({hasText:'Endless Rush'}).waitFor();
  const shot=async(a,p=1)=>{const r=await page.locator('#arena').boundingBox();const mobile=viewport.width<500,x=Math.round(r.x+r.width*(mobile?175:105)/960),y=Math.round(r.y+r.height*315/560),mul=mobile?1:2,dx=Math.round(Math.cos(a)*58*p)*mul,dy=Math.round(Math.sin(a)*58*p)*mul;
   if(name==='chromium'&&mobile){const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-dx,y:y-dy}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-dx,y-dy,{steps:4});await page.mouse.up();}
  };
  const sol=certify(levelFor(2));await shot(...sol[0]);await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.activeStrikers)>=1);
  await page.waitForTimeout(270);await shot(...sol[1]);await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.activeStrikers)>=2,{},{timeout:3000});
  // The first board can be cleared with additional launches if simultaneous motion affects the second aim.
  for(let i=0;i<5&&Number(await page.locator('#shots').innerText())===1;i++){await page.waitForTimeout(900);await shot(...sol[i%sol.length]);}
  await page.waitForFunction(()=>Number(document.querySelector('#shots').textContent)>=2,{},{timeout:10000});
  assert.ok(Number((await page.locator('#targets').innerText()).replaceAll(',',''))>=200);assert.equal(await page.locator('#overlay').isVisible(),false);
  fs.mkdirSync('engine-playtest',{recursive:true});await page.screenshot({path:'engine-playtest/'+name+'-rush-'+viewport.width+'.png'});
  await page.locator('#town').click();await page.locator('#title').filter({hasText:'Town deliveries'}).waitFor();
  const fireAt=async(x,y)=>{const before=Number(await page.locator('#shots').innerText());await shot(Math.atan2(y-315,x-105));await page.waitForFunction(n=>Number(document.querySelector('#shots').textContent)>n,before,{timeout:10000});};
  await fireAt(490,175);assert.ok((await page.locator('#townReceipt').innerText()).includes('YOUR.SHOP'));
  await fireAt(700,245);assert.ok((await page.locator('#townReceipt').innerText()).includes('YOUR.FACTORY'));
  for(let i=0;i<4;i++)await fireAt(490,350);
  // Existing CRM stages and manager approvals are exercised by the physical target.
  for(let i=0;i<6;i++){const available=await page.locator('#townJobs .jobCard').filter({hasText:'Dispatch'}).count();if(!available)break;await fireAt(700,465);}
  assert.ok(await page.evaluate(()=>{const H=CompanyHQ,C=Customer,Y=YCI;let r=C.verifyCompany(localStorage.getItem(H.KEYS.company),Y).receipt;return r.statements.balanced&&r.sales.orders.some(o=>o.status==='FULFILLED')&&!!localStorage.getItem(H.KEYS.shop)&&!!localStorage.getItem(H.KEYS.factory)&&!!localStorage.getItem(H.KEYS.customer)}));
  await page.screenshot({path:'engine-playtest/'+name+'-town-'+viewport.width+'.png'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#play').click();assert.match(await page.locator('#levelLabel').innerText(),/LEVEL 1 /);assert.equal(await page.locator('#targets').innerText(),'0 / 1');
  assert.deepEqual(errors,[]);await page.close();console.log(name,viewport.width,'PASS overlapping launches, seamless waves, physical town SOPs, journal, layout, campaign return');
 }
}finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
