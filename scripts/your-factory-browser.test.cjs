/* Rendered release gate. Requires Playwright and its installed browser binaries.
   npx playwright install chromium webkit
   node scripts/your-factory-browser.test.cjs chromium
   node scripts/your-factory-browser.test.cjs webkit
   No live-site writes. This serves the exact checked out game on loopback. */
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const playwright=require('playwright');
const engine=process.argv[2]||'chromium',root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await playwright[engine].launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{
  for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install({time:new Date('2026-12-15T12:00:00')});
   await page.goto('http://127.0.0.1:'+server.address().port+'/games/your-factory/');
   const b=(name)=>page.getByRole('button',{name,exact:true});
   const tap=async name=>{const l=b(name);await l.scrollIntoViewIfNeeded();await l.tap();if(name.startsWith('Visit '))await page.clock.runFor(1800)};
   const check=async(label)=>{const dims=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(dims.scroll<=dims.width+1,label+' horizontal overflow');
    for(const el of await page.locator('.main-ribbon button:visible, .bottom button:visible, .live-dock button:visible, .live-side button:visible, .live-side select:visible, .phantom-toggle:visible, .story-bulletin:visible, button.story-character:visible, .world-interior button:visible, .world-controls button:visible, .town-building:visible, .town-compare button:visible, .town-back:visible, .town-visit button:visible, .town-arrival button:visible').all()){
     const box=await el.boundingBox();assert.ok(box&&box.width>=44&&box.height>=44,label+' undersized touch target');
    }};
   // A factory campaign must never read or overwrite the shop campaign.
   await page.evaluate(()=>localStorage.setItem('your-shop-farm-to-fortune-v1','{"sentinel":"shop save remains untouched"}'));
   await page.reload();
   assert.match(await page.title(),/YOUR\.FACTORY/);
   await page.locator('#campaignMode').selectOption('daily');await tap('Start my factory');await check('storefront');assert.ok(await page.getByText('Opening plan ready',{exact:true}).isVisible());assert.equal(await page.locator('#pageView').count(),1);
   const beforeNarration=await page.evaluate(()=>localStorage.getItem('your-factory-outlet-v1'));
   assert.equal(await page.locator('.factory-milestones .pending').count(),3);
   await tap('How to play');assert.equal(await page.locator('.factory-quick-guide li').count(),3);await tap('Back to game');
   await page.locator('.factory-news > summary').tap();
   assert.ok(await page.getByRole('region',{name:'Neighborhood story'}).isVisible());
   await tap('Review Maya Ortiz’s favorite product');assert.ok(await b('Raise Sunshine Lemonade price').isVisible());await tap('Outlet');
   await page.locator('.factory-news > summary').tap();await tap('Compare Dana’s rival prices');assert.ok(await b('Set order').isVisible());await tap('Outlet');
   await page.locator('.factory-news > summary').tap();await page.locator('.story-cast summary').tap();assert.ok(await page.getByText('Eli Chen',{exact:true}).isVisible());await page.locator('.story-cast summary').tap();
   assert.equal(await page.evaluate(()=>localStorage.getItem('your-factory-outlet-v1')),beforeNarration);
   assert.ok(await page.getByRole('region',{name:'The Invisible Hand'}).isVisible());
   await tap('Hide Invisible Hand');assert.equal(await page.locator('#phantom-message-opening').isVisible(),false);
   await page.reload();assert.equal(await page.locator('#phantom-message-opening').isVisible(),false);
   await tap('Show Invisible Hand');assert.ok(await page.locator('#phantom-message-opening').isVisible());
   assert.equal(await page.evaluate(()=>localStorage.getItem('your-factory-outlet-v1')),beforeNarration);
   await tap('Town');await check('town planning');assert.equal(await page.locator('.town-building').count(),9);
   const avatar=page.locator('#townAvatar');assert.ok(await avatar.isVisible());assert.equal(await avatar.getAttribute('data-col'),'1');
   assert.equal(await page.locator('[data-action="town-step"],[data-action="town-enter"]').count(),0);
   assert.equal(await page.locator('.town-building').first().evaluate(el=>getComputedStyle(el).userSelect||getComputedStyle(el).webkitUserSelect),'none');
   const walkTo=async(i,d)=>{const path=page.locator('.town-path[data-i="'+i+'"][data-d="'+d+'"]');await path.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));await path.tap();await page.clock.runFor(1800);assert.equal(await avatar.getAttribute('data-col'),String(i));assert.equal(await avatar.getAttribute('data-row'),String(d));};
   await walkTo(2,0);await walkTo(3,1);
   await tap('Visit Orchard Select');assert.ok(await page.getByRole('heading',{name:'Orchard Select',exact:true}).isVisible());await tap('‹ Back to town');assert.equal(await avatar.getAttribute('data-col'),'3');assert.equal(await avatar.getAttribute('data-row'),'1');
   await page.keyboard.press('ArrowLeft');await page.clock.runFor(250);assert.equal(await avatar.getAttribute('data-col'),'2');const crossing=page.locator('.town-path[data-i="4"][data-d="1"]');await crossing.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));await crossing.tap();await page.clock.runFor(1800);assert.equal(await avatar.getAttribute('data-col'),'4');assert.equal(await avatar.getAttribute('data-row'),'1');
   await b('Visit Yolo Crossing').tap();assert.ok(await avatar.isVisible());assert.equal(await avatar.getAttribute('data-walking'),'true');await tap('Outlet');await page.clock.runFor(1800);assert.ok(await page.getByText('Opening plan ready',{exact:true}).isVisible());assert.equal(await avatar.count(),0);await tap('Town');assert.equal(await avatar.getAttribute('data-col'),'1');
   await page.emulateMedia({reducedMotion:'reduce'});await b('Visit Delta Discount').tap();assert.ok(await page.getByRole('heading',{name:'Delta Discount',exact:true}).isVisible());await tap('‹ Back to town');await page.emulateMedia({reducedMotion:'no-preference'});
   assert.equal(await page.evaluate(()=>localStorage.getItem('your-factory-outlet-v1')),beforeNarration);

   await tap('Visit Delta Discount');await check('rival storefront');assert.ok(await page.getByRole('heading',{name:'Delta Discount',exact:true}).isVisible());assert.equal(await page.locator('.town-compare button').count(),4);
   await tap('Review your Delta Rice Bowls price');assert.ok(await b('Raise Delta Rice Bowls price').isVisible());await tap('Town');await tap('Visit Orchard Select');await tap('‹ Back to town');await tap('Visit Yolo Crossing');assert.ok(await b('Open location · $8,500').isDisabled());await tap('‹ Back to town');await tap('Visit River District');assert.ok(await page.getByText('Open Yolo Crossing first.',{exact:true}).isVisible());await tap('‹ Back to town');
   await tap('Visit Market square');await check('town square');await tap('‹ Back to town');await tap('Visit Back office');assert.ok(await page.getByText('Performance',{exact:true}).isVisible());await tap('Town');await tap('Visit Farm exchange');assert.ok(await b('Set order').isVisible());await b('Walk back outside').evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));await tap('Walk back outside');assert.equal(await avatar.getAttribute('data-col'),'3');assert.equal(await avatar.getAttribute('data-row'),'0');await tap('Visit YOUR.FACTORY');assert.equal(await page.evaluate(()=>localStorage.getItem('your-factory-outlet-v1')),beforeNarration);
   await tap('Team');await page.locator('[data-action="staff"][data-id="cashier"]').tap();await tap('Outlet');
   await page.locator('[data-action="plan-product"][data-i="0"]').tap();await tap('Raise Sunshine Lemonade price');await tap('Restock all');
   await tap('Market');await check('market');await tap('Set order');assert.ok(await page.getByRole('button',{name:'Raise Sunshine Lemonade price'}).isVisible());await tap('Outlet');assert.ok(await page.getByText('Opening plan ready',{exact:true}).isVisible());
   await tap('Open doors');await check('live floor');assert.ok(await page.locator('.world-interior').isVisible());assert.equal(await page.locator('.world-interior .world-shelf').count(),4);assert.ok(await page.locator('.world-interior #liveRefill').isVisible());assert.ok(await page.locator('.world-interior #liveAssist').isVisible());assert.ok(await b('Check Maya Ortiz’s favorite product').isVisible());assert.ok(await page.locator('#storyLiveLine').isVisible());assert.ok(await page.locator('#nextMove').isVisible());assert.equal(await page.locator('#nextMove').count(),1);assert.ok(await page.locator('.world-interior').evaluate(e=>['#shopAisle','#queuePeople','#liveRefill','#liveAssist'].every(id=>e.querySelector(id))));await page.clock.runFor(1700);
   const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('your-factory-outlet-v1')));
   await tap('Pause');const pre=await state();assert.equal(pre.liveVersion,3);assert.equal(pre.competitionVersion,2);assert.ok(pre.shift.backroom.some(Boolean));
   const packageCount=await page.locator('.world-shelf').evaluateAll(shelves=>shelves.map(s=>s.querySelectorAll('.world-package[data-stocked="true"]').length));assert.deepEqual(packageCount,pre.shift.shelf.map(n=>Math.ceil(8*n/(60*pre.stores))));
   const selectedBefore=await state();await b('Select Delta Rice Bowls shelf').tap();assert.equal(await page.locator('#liveProductName').innerText(),'Delta Rice Bowls');assert.deepEqual(await state(),selectedBefore);await b('Select Sunshine Lemonade shelf').tap();await tap('Resume');
   assert.ok(pre.shift.lastArrivals>0);assert.ok(await page.locator('#arrivalWalkers .walker').count()>0);
   assert.ok(await page.locator('#exitWalkers .walker').count()>0);
   const walking=await page.evaluate(()=>{
    const before=localStorage.getItem('your-factory-outlet-v1');
    const figure=document.querySelector('#arrivalWalkers .walker'), animation=figure.getAnimations().find(a=>a.animationName==='shop-enter')||figure.getAnimations()[0];
    if(!animation||!animation.effect)return null;
    const when=animation.currentTime, timing=animation.effect.getTiming();
    animation.currentTime=timing.delay+Number(timing.duration)*.2;const left=figure.getBoundingClientRect().left;
    animation.currentTime=timing.delay+Number(timing.duration)*.7;const right=figure.getBoundingClientRect().left;
    animation.currentTime=when;return {left,right,animation:getComputedStyle(figure).animationName,stateUnchanged:before===localStorage.getItem('your-factory-outlet-v1')};
   });
   assert.ok(walking&&walking.animation==='shop-enter'&&walking.right>walking.left+10,'shoppers must visibly cross the aisle');
   assert.ok(walking.stateUnchanged,'visual movement cannot change the account or inventory state');

   await tap('Pause');await page.locator('#liveRefill').tap();const filled=await state();assert.deepEqual(pre.shift.purchases,filled.shift.purchases);assert.ok(filled.shift.refilled.some(Boolean));assert.deepEqual(await page.locator('.world-shelf').evaluateAll(shelves=>shelves.map(s=>s.querySelectorAll('.world-package[data-stocked="true"]').length)),filled.shift.shelf.map(n=>Math.ceil(8*n/(60*filled.stores))));await tap('Resume');
   await tap('Market');await check('live market');await page.locator('#liveMarketProduct').selectOption('1');assert.match(await page.locator('#nextMove').innerText(),/Delta Rice Bowls/);assert.equal(await page.locator('#nextMove').count(),1);await page.locator('#liveMarketQuantity').selectOption('100');
   const beforeBuy=await state();await page.locator('#liveMarketBuy').tap();const bought=await state();assert.ok(bought.shift.purchases[1].filled>beforeBuy.shift.purchases[1].filled);assert.ok((await page.locator('#nextMove').innerText()).includes((bought.shift.purchases[1].available-bought.shift.purchases[1].filled).toLocaleString('en-US')));
   const tick=bought.shift.tick;await page.clock.runFor(1600);assert.ok((await state()).shift.tick>tick);
   await tap('Town');await check('live town');assert.equal(await page.locator('.town-building').count(),9);const townTick=(await state()).shift.tick;await page.clock.runFor(1600);assert.ok((await state()).shift.tick>townTick);
   await tap('Pause');const townSnapshot=await state();await tap('Visit Delta Discount');await check('live rival');assert.ok(await page.getByRole('heading',{name:'Delta Discount',exact:true}).isVisible());await tap('Review your Delta Rice Bowls price');assert.equal(await page.locator('#liveProductName').innerText(),'Delta Rice Bowls');assert.deepEqual(await state(),townSnapshot);await tap('Town');await tap('Visit Yolo Crossing');assert.ok(await b('Open location · $8,500').isDisabled());await tap('‹ Back to town');await tap('Visit Farm exchange');assert.ok(await page.locator('#liveMarketBuy').isVisible());assert.deepEqual(await state(),townSnapshot);await tap('Resume');

   await tap('Money');await check('live money');assert.ok(await page.getByRole('heading',{name:'Trading this week'}).isVisible());await tap('Team');await check('live team');assert.ok(await page.getByRole('heading',{name:'Team on duty'}).isVisible());await tap('Outlet');
   await tap('Pause');const storyBefore=await state();await tap('Check Maya Ortiz’s favorite product');assert.deepEqual(await state(),storyBefore);assert.match(await page.locator('#nextMove').innerText(),/Time stands still/);assert.equal(await page.locator('#shopAisle').getAttribute('data-paused'),'true');
   assert.equal(await page.locator('#arrivalWalkers .walker').first().evaluate(e=>getComputedStyle(e).animationPlayState),'paused');
   await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('#arrivalWalkers .walker').first().evaluate(e=>getComputedStyle(e).animationName),'none');await page.emulateMedia({reducedMotion:'no-preference'});
   const record=await page.evaluate(()=>localStorage.getItem('your-factory-outlet-v1'));
   await page.reload();assert.equal(await page.evaluate(()=>localStorage.getItem('your-factory-outlet-v1')),record);
   await page.locator('[data-action="live-restock"]').tap();await tap('Resume');
   await tap('1× speed');await tap('2× speed');await page.clock.runFor(9000);
   assert.ok(await page.getByText('Week 1 complete',{exact:true}).isVisible());assert.ok(await page.getByRole('region',{name:'Weekly story outcome'}).isVisible());await page.locator('#receiptView').selectOption('rank');
   assert.ok(await page.getByRole('heading',{name:'Rival accounting this week'}).isVisible());
   const rivalBook=page.locator('.rival-accounting details').first();await rivalBook.locator('summary').tap();assert.ok(await rivalBook.getByText('Ending inventory book',{exact:true}).isVisible());
   const settled=await state();assert.ok(settled.last.rivals.every(r=>Array.isArray(r.inventory)&&r.inventory.length===4));await tap('Plan week 2');await tap('Money');await page.locator('#pageView').selectOption('balance');assert.ok(await page.getByRole('heading',{name:'Balance sheet'}).isVisible());
   await tap('New game');await tap('Start new campaign');
   assert.ok(await page.getByText('Saved campaigns (1)',{exact:true}).isVisible());
   await tap('Start my factory');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('your-shop-farm-to-fortune-v1')).sentinel),'shop save remains untouched');await page.locator('.topbar .home-link').tap();
   await page.waitForURL('http://127.0.0.1:'+server.address().port+'/');
   assert.deepEqual(errors,[]);console.log('PASS interactive world objects, actual shelf depletion/refill, movement, pause, live market, touch and restored shift',engine,width,height);
   if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,engine+'-'+width+'.png')})}
   await page.close();
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error('FAIL rendered browser gate:',e);process.exitCode=1}).finally(()=>server.close());
