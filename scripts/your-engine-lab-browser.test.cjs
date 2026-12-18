const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{levelFor,certify}=require('../games/your-engine-lab/engine.js');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'../games/your-engine-lab');
const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;const file=path.join(root,pathname==='/'?'index.html':pathname);try{const body=fs.readFileSync(file);res.writeHead(200,{'Content-Type':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html'});res.end(body);}catch{res.writeHead(404);res.end();}});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const name=process.argv[2]||'chromium';browser=await ({chromium,webkit}[name]).launch({headless:true,...(process.env.CHROMIUM_PATH&&name==='chromium'?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{})});
 for(const viewport of [{width:1200,height:850},{width:390,height:844}]){
 const page=await browser.newPage({viewport,hasTouch:viewport.width<500});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.locator('#levelLabel').filter({hasText:'LEVEL 1 / 10,000'}).waitFor();assert.ok(await page.locator('#next').isDisabled());
 const shot=async([a,p])=>{const r=await page.locator('#arena').boundingBox();const x=r.x+r.width*105/960,y=r.y+r.height*315/560;const dx=Math.cos(a)*95*p*r.width/960,dy=Math.sin(a)*95*p*r.height/560;
 if(name==='chromium'&&viewport.width<500){const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-dx,y:y-dy}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
 else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-dx,y-dy,{steps:8});await page.mouse.up();}
 await page.waitForFunction(()=>document.querySelector('#status').textContent!=='Striker launched!',{},{timeout:15000});};
 for(const s of certify(levelFor(1)))await shot(s);
 await page.locator('#resultTitle').filter({hasText:'Yard cleared!'}).waitFor();assert.equal(await page.locator('#next').isDisabled(),false);await page.locator('#resultAction').click();assert.match(await page.locator('#levelLabel').innerText(),/LEVEL 2 /);
 await page.reload();assert.match(await page.locator('#levelLabel').innerText(),/LEVEL 2 /);
 await page.locator('#mapOpen').click();await page.locator('#chapter').selectOption('100');assert.equal(await page.locator('#mapGrid button').count(),100);assert.ok(await page.locator('#mapGrid button').last().isDisabled());
 await page.locator('#practiceMode').check();await page.locator('#mapGrid button').last().click();assert.match(await page.locator('#levelLabel').innerText(),/PRACTICE · LEVEL 10,000/);assert.ok(await page.locator('#next').isDisabled());
 await page.locator('#restart').click();assert.equal(await page.locator('#shots').innerText(),String(levelFor(10000).shots));
 await page.locator('#build').click();await page.locator('#clear').click();assert.equal(await page.locator('#targets').innerText(),'0 / 0');
 const r=await page.locator('#arena').boundingBox();await page.mouse.click(r.x+r.width*450/960,r.y+r.height*315/560);assert.equal(await page.locator('#targets').innerText(),'0 / 1');
 await page.locator('#save').click();await page.locator('#clear').click();await page.locator('#load').click();assert.equal(await page.locator('#targets').innerText(),'0 / 1');await page.locator('#testPlay').click();await shot([0,1]);await page.locator('#resultTitle').filter({hasText:'Yard cleared!'}).waitFor();
 await page.locator('#resultAction').click();await page.locator('#play').click();await page.reload();assert.match(await page.locator('#levelLabel').innerText(),/LEVEL 2 /);assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.close();console.log(name,viewport.width,'PASS: launch, unlock, reload, map, practice, restart, editor save/load/test');
 }
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
