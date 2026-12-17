/* Rendered iPhone-sized touch gate. No public-site writes. */
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium,webkit}=require('playwright');
const browserName=process.argv[2]||'chromium',root=path.resolve(__dirname,'..'),SAVE='your-factory-cannery-v1';
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp'}[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await ({chromium,webkit}[browserName]).launch({headless:true});
try{for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]]){
 const page=await b.newPage({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install({time:new Date('2026-12-16T12:00:00Z')});
 const url='http://127.0.0.1:'+server.address().port+'/games/your-factory/';await page.goto(url);
 await page.evaluate(()=>{localStorage.setItem('your-shop-farm-to-fortune-v1','{"shop":"preserved"}');localStorage.setItem('your-factory-outlet-v1','{"outlet":"preserved"}')});
 await page.reload();const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE);
 const button=(a,more='')=>page.locator('button[data-act="'+a+'"]'+more).first();
 const tap=async(a,more='')=>{await button(a,more).tap()};
 const move=async id=>{await tap('station','[data-id="'+id+'"]');await page.clock.runFor(600)};
 const visibleQuick=async a=>{assert.ok(await button(a).evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('#context-panel').getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom+1}),a+' requires scrolling')};
 const fit=async label=>{const d=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));assert.ok(d.s<=d.w+1,label+' horizontal overflow');assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=window.innerHeight+1),label+' page scroll');const board=await page.locator('.board').boundingBox(),footer=await page.locator('.bottom').boundingBox();assert.ok(board&&board.y>=0&&board.y+board.height<=height&&footer&&footer.y+footer.height<=height+1,label+' board or footer off screen');
 for(const el of await page.locator('.hotspot:visible,.nav button:visible,.bottom button:visible,.actions button:visible').all()){const box=await el.boundingBox();assert.ok(box&&box.width>=44&&box.height>=44,label+' undersized touch target')}};
 await tap('start-game');await fit('board');assert.ok(await button('plan').evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('#context-panel').getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom}), 'recommended stock must be visible without scrolling');assert.equal(await page.locator('.hotspot').count(),7);assert.ok(await page.locator('.board').evaluate(async e=>{const img=new Image();img.src=getComputedStyle(e).backgroundImage.slice(5,-2);await img.decode();return img.naturalWidth>0}));
 await tap('menu');await tap('help');assert.equal(await page.locator('.guide li').count(),3);await tap('dismiss');
 const menuSave=await state();await tap('tab','[data-id="machines"]');assert.ok(await page.locator('.board').isVisible());await tap('tab','[data-id="market"]');await tap('tab','[data-id="supply-detail"]');await fit('supply details');await tap('tab','[data-id="market"]');assert.deepEqual(await state(),menuSave);await tap('plan');assert.ok((await state()).inventory.tuna.qty>0);await move('fill');await visibleQuick('boost');assert.equal((await state()).crew[0],'fill');assert.match(await page.locator('#worker-0').getAttribute('style'),/left:59%/);
 await tap('start-shift');await page.clock.runFor(3200);await tap('pause');assert.ok((await state()).inventory.sealed.qty>0);
 const rawBook=await state();await move('inspect');await visibleQuick('inspect');const inspected=await state();assert.ok(inspected.inventory.finished.qty>0);assert.equal(inspected.crew[0],'inspect');assert.equal(inspected.inventory.sealed.cost+inspected.inventory.finished.cost,rawBook.inventory.sealed.cost+rawBook.inventory.finished.cost);
 const cash=inspected.cash;await move('dispatch');await visibleQuick('dispatch');assert.ok((await state()).cash>cash);assert.equal((await state()).crew[0],'dispatch');
 await fit('live board');await tap('tab','[data-id="money"]');await tap('tab','[data-id="orders"]');assert.ok(await page.getByText('Maya · Corner Market').isVisible());await fit('orders submenu');await tap('tab','[data-id="money"]');await tap('tab','[data-id="ledger"]');await fit('money');
 const save=await state();await page.reload();assert.deepEqual(await state(),save);assert.match(await button('pause').innerText(),/Resume/);
 await tap('pause');await page.clock.runFor(30000);assert.equal((await state()).shift.tick,16);await tap('close-week');assert.equal((await state()).week,2);assert.ok(await page.getByText('Week 1 complete',{exact:true}).isVisible());assert.ok(await page.getByText('IFFY · Acting manager',{exact:true}).isVisible());assert.ok(await page.getByText('Beat Dana in week 2',{exact:true}).isVisible());assert.ok(await page.locator('.manager-brief').isVisible());await tap('dismiss');
 await tap('tab','[data-id="team"]');await tap('hire');assert.equal((await state()).crew.length,2);const managerBefore=await state();await tap('ask-manager');assert.ok(await page.getByText('Mina · Shift manager',{exact:true}).isVisible());assert.deepEqual(await state(),managerBefore);const speak=button('speak-manager');if(await speak.count()){await page.evaluate(()=>{window.__spoken='';window.speechSynthesis.speak=u=>{window.__spoken=u.text}});await speak.tap();assert.match(await page.evaluate(()=>window.__spoken),/Dana/);assert.deepEqual(await state(),managerBefore)}await tap('dismiss');await tap('worker','[data-i="1"]');await move('inspect');assert.equal((await state()).crew[1],'inspect');
 await tap('menu');await tap('new');await tap('new-confirm');assert.equal(await state(),null);await tap('restore','[data-i="0"]');assert.equal((await state()).week,2);
 // A seeded test fixture guarantees the jam event, then uses actual board controls.
 await page.evaluate(k=>{let seed=0,s;do{s=window.FACTORY.create('self',seed++);s.week=2}while(window.FACTORY.event(s).jam!==6);s=window.FACTORY.plan(s);localStorage.setItem(k,JSON.stringify(s))},SAVE);
 await page.reload();await tap('start-shift');await page.clock.runFor(9200);await tap('pause');assert.ok((await state()).shift.jam>0);assert.ok(await page.locator('.hotspot.jammed').isVisible());await move('jam');await visibleQuick('clear');assert.equal((await state()).shift.jam,0);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('your-shop-farm-to-fortune-v1')).shop),'preserved');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('your-factory-outlet-v1')).outlet),'preserved');assert.deepEqual(errors,[]);
 // Play each quota in the real engine, then use the rendered phone interface to unlock its next board.
 const career=await page.evaluate(()=>{const G=window.FACTORY;let s=G.createCareer('self',42),wins=[];while(s){while(s.status==='playing'){s=G.expand(s)||s;s=G.hire(s)||s;s=G.assign(s,0,'dispatch');for(let i=1;i<s.crew.length;i++)s=G.assign(s,i,i===1?'fill':'inspect');s=G.plan(s)||s;s=G.start(s);while(s.shift.tick<G.TICKS){if(s.shift.jam){s=G.assign(s,0,'jam');s=G.clearJam(s)||s;s=G.assign(s,0,'dispatch')}s=G.tick(s)}s=G.close(s)}if(s.status!=='won')throw Error('Career missed quota');wins.push(s);s=G.nextLevel(s)}return wins});
 assert.equal(career.length,5);
 for(let i=0;i<4;i++){
  await page.evaluate(({key,campaign})=>localStorage.setItem(key,JSON.stringify(campaign)),{key:SAVE,campaign:career[i]});await page.reload();
  assert.ok(await page.getByText('Quota achieved!',{exact:false}).isVisible());await tap('next-level');
  assert.equal((await state()).career.level,i+1);assert.equal((await state()).career.completed.length,i+1);
  assert.ok(await page.locator('.board.level-'+(i+1)).isVisible());assert.ok(await page.locator('.factory-scenery').isVisible());await fit('career level '+(i+2));
  await tap('plan');await move('fill');await tap('start-shift');await page.clock.runFor(1700);await tap('pause');assert.ok((await state()).shift.filled>0);
  const snapshot=await state();await page.reload();assert.deepEqual(await state(),snapshot);
 }
 await page.evaluate(({key,campaign})=>localStorage.setItem(key,JSON.stringify(campaign)),{key:SAVE,campaign:career[4]});await page.reload();assert.ok(await page.getByText('Factory empire champion!',{exact:false}).isVisible());
 assert.deepEqual(errors,[]);
 if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,browserName+'-'+width+'.png')})}
 console.log('PASS',browserName,width,height,'interactive artwork, movement, production, QA, truck dispatch, jam, save isolation');await page.close()
}}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
