const assert=require('node:assert/strict'),pw=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const engine=process.argv[2]||'chromium';assert.ok(['chromium','webkit'].includes(engine));
const out=process.env.CREASE_ARTIFACTS||'crease-playtest';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const server=http.createServer((req,res)=>{const rel=req.url==='/'?'index.html':req.url.split('?')[0].replace(/^\//,''),file=path.resolve(__dirname,rel);if(!file.startsWith(__dirname+path.sep)){res.statusCode=403;return res.end();}try{const b=fs.readFileSync(file);res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.html')?'text/html':'text/plain');res.setHeader('Cache-Control','no-store');res.end(b);}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await pw[engine].launch(engine==='chromium'?{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}:{});
  const url='http://127.0.0.1:'+server.address().port+'/',errors=[];
  const ready=async p=>{p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>window.creaseDiagnostics?.()?.savedCount>0,undefined,{timeout:30000});};
  const diag=p=>p.evaluate(()=>creaseDiagnostics());
  async function aim(p,mobile){const d=await diag(p),b=d.targets[0],rect=await p.locator('#game').boundingBox();assert.ok(b);const x=rect.x+d.screen.x+(b.x-d.center.x)*d.screen.scale,y=rect.y+d.screen.y+(b.y-d.center.y)*d.screen.scale;if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);}
  async function firstWave(p,mobile){let initial=await diag(p);assert.equal(initial.wave,1);assert.equal(initial.stock,0);assert.equal(initial.prepared,3);assert.deepEqual(initial.center,{x:600,y:600});await p.waitForFunction(()=>creaseDiagnostics().phase==='active',{},{timeout:20000});await aim(p,mobile);await p.waitForFunction(()=>creaseDiagnostics().wave===2&&creaseDiagnostics().stock===1,{},{timeout:12000});let d=await diag(p);assert.equal(d.shots,1);assert.equal(d.problem,null);assert.deepEqual(d.center,initial.center);return d;}
  const desktop=await browser.newContext({viewport:{width:1024,height:768}}),p=await desktop.newPage();await ready(p);
  const indexed=await p.evaluate(async()=>{
   const S=CreaseStorage,W=CreaseWorld,s=await S.ZoneStore.open(indexedDB,'crease-test-'+Date.now()),w=new W.World(W.initial('test','test'));while(w.s.phase==='approach')w.advance();w.fire(w.current.items[0].theta);while(w.s.wave===1)w.advance();const event=w.takeEvents()[0],state={...w.snapshot(),revision:0};let a=await s.commit(state,[event]);if(a.accepted!==1||a.totals['target fragments']!==1)throw Error('Receipt failed');
   let b=await s.commit({...state,revision:1},[event]);if(b.accepted!==0||b.totals['target fragments']!==1)throw Error('Replay duplicated receipt');
   let aborted=false;try{await s.commit({...state,revision:2},[{...event,id:'invalid'}]);}catch{aborted=true;}if(!aborted||(await s.checkpoint()).revision!==1||await s.count('eventhouse')!==1)throw Error('Failed rollback');
   let stale=false;try{await s.commit({...state,revision:1},[]);}catch{stale=true;}if(!stale)throw Error('Stale writer accepted');
   const first=await s.trace(event.id);if(first.package.sourceEvent!==first.event.id||first.row.sourceEntity!==first.event.entity||first.receipt.quantity!==1)throw Error('Trace mismatch');
   await s.movePackage(event.id,'STOCK','putaway');await s.movePackage(event.id,'STOCK','putaway');await s.issuePackage(event.id,1,'issue');await s.issuePackage(event.id,1,'issue');let after=await s.trace(event.id),balance=await s.totals();
   if(after.package.quantity!==0||balance['target fragments']!==0||await s.count('movements')!==3||after.movements.map(m=>m.kind).join(',')!=='goods receipt,warehouse task,goods issue')throw Error('Warehouse accounting mismatch');
   s.close();return {receipt:true,duplicateBlocked:true,aborted,stale,trace:true,warehouse:true};
  });console.log('REAL INDEXEDDB',engine,JSON.stringify(indexed));
  await p.waitForFunction(()=>creaseDiagnostics().phase==='active');await p.screenshot({path:path.join(out,engine+'-desktop-active.png')});
  await firstWave(p,false);await p.locator('#warehouse').click();await p.locator('#trace').getByText(/Wave 1/).waitFor();assert.match(await p.locator('#trace').innerText(),/RECEIVING/);await p.locator('#putAway').click();await p.waitForFunction(()=>document.querySelector('#trace').textContent.includes('STOCK'));await p.locator('#closeWarehouse').click();
  await p.locator('#pause').click();await p.waitForFunction(()=>document.querySelector('#saveState').textContent==='Saved to this device');const before=await diag(p);await p.reload();await p.waitForFunction(()=>window.creaseDiagnostics?.()?.savedCount>0);const restored=await diag(p);assert.equal(restored.seed,before.seed);assert.equal(restored.runId,before.runId);assert.equal(restored.stock,1);assert.equal(restored.wave,2);assert.equal(restored.shots,1);assert.equal(restored.problem,null);await desktop.close();
  for(const [width,height] of [[390,844],[844,390],[320,568]]){
   const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await context.newPage();await ready(page);
   await page.waitForFunction(()=>creaseDiagnostics().phase==='active');await page.screenshot({path:path.join(out,engine+'-'+width+'x'+height+'-active.png')});
   await firstWave(page,true);await page.locator('#warehouse').tap();await page.locator('#trace').getByText(/Wave 1/).waitFor();await page.screenshot({path:path.join(out,engine+'-'+width+'x'+height+'-warehouse.png')});await page.locator('#closeWarehouse').tap();
   const bounds=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,vw:innerWidth,vh:innerHeight,buttons:[...document.querySelectorAll('header button,footer button')].map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};})}));
   assert.equal(bounds.w,bounds.vw);assert.equal(bounds.h,bounds.vh);for(const b of bounds.buttons)assert.ok(b.x>=0&&b.y>=0&&b.right<=bounds.vw+1&&b.bottom<=bounds.vh+1);
   await page.locator('#pause').tap();await page.waitForFunction(()=>document.querySelector('#saveState').textContent==='Saved to this device');await page.reload();await page.waitForFunction(()=>window.creaseDiagnostics?.()?.savedCount>0);const d=await diag(page);assert.equal(d.wave,2);assert.equal(d.stock,1);assert.equal(d.problem,null);console.log('TOUCH PLAY / RELOAD',engine,width,height,JSON.stringify({wave:d.wave,shots:d.shots,stock:d.stock,center:d.center}));await context.close();
  }
  assert.deepEqual(errors,[]);console.log('PASS',engine,'actual collision, touch, storage, lineage, warehouse, layout and reload');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
