const assert=require('node:assert/strict'),pw=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const engine=process.argv[2]||'chromium';assert.ok(['chromium','webkit'].includes(engine));
const out=process.env.CREASE_ARTIFACTS||'crease-playtest';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const server=http.createServer((req,res)=>{let rel=(req.url==='/'?'index.html':req.url.split('?')[0].replace(/^\//,''));const file=path.resolve(__dirname,rel);if(!file.startsWith(__dirname+path.sep)){res.statusCode=403;return res.end();}try{const b=fs.readFileSync(file);res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.html')?'text/html':'text/plain');res.setHeader('Cache-Control','no-store');res.end(b);}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await pw[engine].launch(engine==='chromium'?{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}:{});
  const url='http://127.0.0.1:'+server.address().port+'/',errors=[];
  async function ready(p){p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>window.creaseDiagnostics?.().prepared===40&&creaseDiagnostics().savedCount>0,undefined,{timeout:30000});}
  const desktop=await browser.newContext({viewport:{width:1024,height:768}}),p=await desktop.newPage();await ready(p);await p.locator('#pause').click();await p.waitForFunction(()=>!document.querySelector('#resume').disabled);
  // Exercise real IndexedDB independently of the game, not a mock or localStorage.
  const indexed=await p.evaluate(async()=>{
   const S=CreaseStorage.IndexedWorldStore,s=await S.open(indexedDB,'crease-test-'+Date.now()),meta={seed:'test',version:1,ox:0,oy:0,player:{x:1,y:1,vx:0,vy:0,angle:0},salvage:0,distance:0,hull:100};
   let raw=JSON.stringify({...meta,chunks:[['2,2',[]],['-1,0',[{id:'migrated',hp:1}]]]});
   const legacy={getItem:()=>raw,removeItem:()=>{raw=null;}};
   await s.migrate(legacy);if(raw!==null)throw Error('Legacy save not cleared after commit');
   if((await s.chunk('test','-1,0'))[0].id!=='migrated')throw Error('Legacy migration failed');
   const changes=new Map(Array.from({length:5000},(_,i)=>[i+',0',[{id:'entity-'+i,hp:1}]]));await s.commit({...meta,distance:123},changes);
   const count=await s.count(),last=await s.chunk('test','4999,0');if(last[0].id!=='entity-4999')throw Error('Indexed lookup failed');
   await s.commit({...meta,distance:124},new Map([['4999,0',null]]));
   let aborted=false;try{await s.commit({...meta,distance:999},new Map([['will-abort',()=>{}]]));}catch{aborted=true;}
   const prior=await s.meta();if(!aborted||prior.distance!==124||await s.chunk('test','4999,0')!==null)throw Error('Atomic abort/delete failed');
   s.close();return {count,aborted,distance:prior.distance,migrated:true};
  });assert.equal(indexed.count,5002);assert.equal(indexed.aborted,true);console.log('INDEXED DATABASE',engine,JSON.stringify(indexed));await p.locator('#resume').click();
  await p.screenshot({path:path.join(out,engine+'-desktop.png')});
  let a=await p.evaluate(()=>creaseDiagnostics());await p.keyboard.down('d');await p.mouse.move(950,384);await p.mouse.down();
  await p.waitForFunction(()=>creaseDiagnostics().distance>180&&creaseDiagnostics().stats.shots>0,undefined,{timeout:18000});await p.keyboard.up('d');await p.mouse.up();
  let b=await p.evaluate(()=>creaseDiagnostics());assert.ok(b.distance>a.distance+100);assert.equal(b.active,9);assert.ok(b.cache<=49);assert.equal(b.storageProblem,null);
  await p.locator('#pause').click();await p.waitForFunction(()=>document.querySelector('#overlayText').textContent==='Your world is saved on this device.'||document.querySelector('#overlayTitle').textContent==='Ship disabled');
  let saved=await p.evaluate(()=>creaseDiagnostics().lastSaved);assert.ok(saved.distance>=b.distance);
  await p.reload();await p.waitForFunction(()=>window.creaseDiagnostics?.().savedCount>0&&creaseDiagnostics().prepared===40);
  let after=await p.evaluate(()=>creaseDiagnostics());assert.ok(after.distance>=saved.distance);assert.ok(Math.abs(after.ox-saved.ox)<=1);assert.ok(after.salvage>=saved.salvage);assert.equal(after.storageProblem,null);
  await p.locator('#pause').click();await p.locator('#resume').click();assert.ok(!(await p.locator('#overlay').isVisible()));console.log('DESKTOP',engine,JSON.stringify({after:b,restored:after}));await desktop.close();
  for(const [width,height] of [[390,844],[844,390],[320,568]]){
   const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await context.newPage();await ready(page);
   const x=width*.22,y=height*.62,ax=width*.72;
   if(engine==='chromium'){
    const cdp=await context.newCDPSession(page),touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',[{x,y,id:1},{x:ax,y,id:2}]);await touch('touchMove',[{x:x+49,y,id:1},{x:ax+30,y,id:2}]);
    await page.waitForFunction(()=>creaseDiagnostics().distance>220&&creaseDiagnostics().stats.shots>=2&&creaseDiagnostics().stats.rebases>0,undefined,{timeout:18000});await touch('touchEnd',[]);
   }else{
    // WebKit supports genuine touchscreen taps. Playwright has no WebKit
    // multi-touch drag API, so sustain independent pointer streams as well.
    await page.touchscreen.tap(ax,y);assert.equal(await page.locator('#hint').evaluate(el=>el.style.opacity),'0');
    const send=(type,id,cx,cy)=>page.dispatchEvent('#game',type,{pointerId:id,pointerType:'touch',isPrimary:id===11,clientX:cx,clientY:cy,buttons:type==='pointerup'?0:1,bubbles:true,cancelable:true});
    await send('pointerdown',11,x,y);await send('pointerdown',12,ax,y);await send('pointermove',11,x+49,y);await send('pointermove',12,ax+30,y);
    await page.waitForFunction(()=>creaseDiagnostics().distance>220&&creaseDiagnostics().stats.shots>=2&&creaseDiagnostics().stats.rebases>0,undefined,{timeout:18000});await send('pointerup',11,x+49,y);await send('pointerup',12,ax+30,y);
   }
   let d=await page.evaluate(()=>creaseDiagnostics());assert.ok(d.distance>220);assert.ok(d.stats.shots>=2);assert.equal(d.active,9);assert.ok(d.objects<=256&&d.cache<=49);assert.equal(d.storageProblem,null);assert.ok(d.stats.rebases>0);assert.ok(d.stats.preparedHits>0);
   const layout=await page.evaluate(()=>({w:innerWidth,h:innerHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,rects:[...document.querySelectorAll('.buttons button,.pill,.bottom .panel')].map(b=>{let r=b.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})}));
   assert.ok(layout.sw<=width&&layout.sh<=height,JSON.stringify(layout));for(const [l,t,r,b] of layout.rects)assert.ok(l>=0&&t>=0&&r<=width+.5&&b<=height+.5,JSON.stringify(layout));
   await page.screenshot({path:path.join(out,engine+'-'+width+'x'+height+'.png')});
   await page.locator('#pause').click();await page.waitForFunction(()=>!document.querySelector('#resume').disabled);let checkpoint=await page.evaluate(()=>creaseDiagnostics().lastSaved);assert.ok(checkpoint.distance>=d.distance);
   await page.reload();await page.waitForFunction(()=>window.creaseDiagnostics?.().savedCount>0&&creaseDiagnostics().prepared===40);let restored=await page.evaluate(()=>creaseDiagnostics());assert.ok(restored.distance>=checkpoint.distance);assert.equal(restored.storageProblem,null);
   console.log('MOBILE',engine,width,height,JSON.stringify({distance:d.distance,shots:d.stats.shots,rebases:d.stats.rebases,preparedHits:d.stats.preparedHits,cache:d.cache,restored:restored.distance}));
   await context.close();
  }
  assert.deepEqual(errors,[]);console.log('BROWSER PASS',engine,'desktop, 3 mobile viewports, active motion/fire, IndexedDB migration, 5000 saved records, atomic abort, reload, no page errors.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
