const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{levelFor,certify}=require('../games/your-engine-lab/engine.js');
const {chromium,webkit}=require('playwright');
const {isPrime,isMastery,masteryBoard,certifyBoard}=require('../games/your-engine-lab/rush.js');
const root=path.resolve(__dirname,'../games/your-engine-lab');
const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;const file=pathname.startsWith('/yci/')||pathname.startsWith('/games/')?path.join(root,'../..',pathname):path.join(root,pathname==='/'?'index.html':pathname);try{const body=fs.readFileSync(file);res.writeHead(200,{'Content-Type':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html'});res.end(body);}catch{res.writeHead(404);res.end();}});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const name=process.argv[2]||'chromium';browser=await ({chromium,webkit}[name]).launch({headless:true,...(process.env.CHROMIUM_PATH&&name==='chromium'?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{})});
 for(const viewport of [{width:1200,height:850},{width:390,height:844}]){
 const page=await browser.newPage({viewport,hasTouch:viewport.width<500});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.locator("#menuOpen").click();await page.locator("#play").click();await page.locator('#levelLabel').filter({hasText:'LEVEL 1 / 10,000'}).waitFor();assert.ok(await page.locator('#next').isDisabled());
 const shot=async(solution)=>{const r=await page.locator('#arena').boundingBox();const portrait=await page.locator('#arena').getAttribute('data-orientation')==='portrait';const point=(x,y)=>portrait?{x:r.x+y*r.width/560,y:r.y+(1-x/960)*r.height}:{x:r.x+x*r.width/960,y:r.y+y*r.height/560};const start=point(240,315);const x=Math.round(start.x),y=Math.round(start.y);
 const before=Number(await page.locator('#shots').innerText()),touch=name==='chromium'&&viewport.width<500;
 const cdp=touch?await page.context().newCDPSession(page):null;
 if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 else{await page.mouse.move(x,y);await page.mouse.down();}
 // Moving bosses require the current trajectory at release, not a stale angle
 // sampled before pointer-down, browser queries and an eight-frame drag.
 // Hold a real pointer while waiting for a viable opening, then release it.
 let h=null;
 if(!solution){
  const handle=await page.waitForFunction(()=>outcome?{done:true}:YRush.findHint(rush),{}, {polling:'raf',timeout:10000});
  h=await handle.jsonValue();await handle.dispose();
  if(h.done){if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await cdp.detach();}else await page.mouse.up();return false;}
  solution=[h.angle,h.power];
 }
 const [a,p]=solution;
 // Certified directions use a 58-unit integer vector; retain full pull power.
 const k=Math.max(1,Math.ceil(105*(portrait?r.width/560:r.width/960)/58));
 const vx=p===1?Math.round(Math.cos(a)*58)*k:Math.cos(a)*85*p*(portrait?r.height/960:r.width/960);
 const vy=p===1?Math.round(Math.sin(a)*58)*k:Math.sin(a)*85*p*(portrait?r.width/560:r.height/560);
 const dx=Math.round(portrait?vy:vx),dy=Math.round(portrait?-vx:vy);
 if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-dx,y:y-dy}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
 else{await page.mouse.move(x-dx,y-dy,{steps:h?1:8});await page.mouse.up();}
 await page.waitForFunction(()=>document.querySelector('#status').textContent!=='Striker launched!',{},{timeout:15000});assert.equal(Number(await page.locator('#shots').innerText()),before-1,'gesture fired');return true;};
 const playLevel=async(n)=>{const original=await page.evaluate(n=>RushProgress.campaignBoardId(profile,n),n);let l=isMastery(n)?masteryBoard(n,false,true):levelFor(original),sol=isPrime(n)?null:certifyBoard(l);if(!isPrime(n)&&!isMastery(n))assert.equal(await page.evaluate(()=>current.id),original);assert.ok(isPrime(n)||sol);assert.match(await page.locator('#levelLabel').innerText(),new RegExp('LEVEL '+n.toLocaleString()+' / 10,000'));
  if(viewport.width===1200&&[1,2,3,4,5,6,7,8,9,10,1006,5007,10000].includes(n)){fs.mkdirSync('engine-playtest',{recursive:true});await page.screenshot({path:'engine-playtest/'+name+'-'+n+'.png'});}
  const start=Date.now();
  if(isPrime(n)){
   assert.ok(await page.evaluate(()=>activeCampaignBoss()&&rush.singleLevel&&rush.availableShots.length===1));
   assert.match(await page.locator('#title').innerText(),/Boss battle/);
   let attempts=0;while(!(await page.locator('#overlay').isVisible())&&attempts++<30){
    await page.waitForFunction(()=>outcome||(!rush.engine.shot&&rush.ready),{}, {timeout:12000});
    if(await page.locator('#overlay').isVisible())break;
    if(!await shot(null))break;await page.waitForFunction(()=>outcome||!rush.engine.shot,{}, {timeout:12000});
   }
   await page.locator('#overlay').waitFor({state:'visible',timeout:15000});assert.match(await page.locator('#resultTitle').innerText(),/Boss defeated!/,JSON.stringify(await page.evaluate(()=>({level:rush.level,ammo:rush.ammo,integrity:rush.engine.integrity,hp:rush.engine.bodies.find(b=>b.primeBoss)?.hp,launches:rush.launches}))));assert.equal(await page.locator('#targets').innerText(),'1 / 1');
   assert.equal(await page.evaluate(()=>rush.level),n);console.log('PLAYED',name,viewport.width,'Campaign boss',n,'real clear, independent checkpoint');return;
  }
  if(isMastery(n)){assert.ok(await page.evaluate(()=>activeCampaignMastery()&&engine.devices.length>0));assert.match(await page.locator('#title').innerText(),/Mastery/);}
  for(const [i,s] of sol.entries()){if(await page.locator('#overlay').isVisible())break;await shot(s);if(n===4&&i===0){assert.ok(!(await page.locator('#overlay').isVisible()),'armor must survive first launch');assert.equal(await page.locator('#targets').innerText(),'0 / 2','first shot must break shield without clearing target');}}
  await page.locator('#overlay').waitFor({state:'visible',timeout:15000});const result=await page.locator('#resultTitle').innerText();assert.ok(/cleared!|complete!/i.test(result),'level '+n+' failed: '+result);const count=await page.locator('#targets').innerText();const [cleared,total]=count.split(' / ').map(Number);assert.equal(cleared,total);console.log('PLAYED',name,viewport.width,'level',n,l.name,'targets',count,'shots used',l.shots-Number(await page.locator('#shots').innerText()),'ms',Date.now()-start);
 };
 // A deliberately wrong, low-power launch must not win. Restart and play from level 1.
 await shot([-.8,.15]);assert.equal(await page.locator('#targets').innerText(),'0 / 1');await page.locator('#menuOpen').click();await page.locator('#restart').click();
 for(let n=1;n<=10;n++){await playLevel(n);await page.locator('#resultAction').click();}
 assert.match(await page.locator('#levelLabel').innerText(),/LEVEL 11 /);assert.ok(await page.evaluate(()=>[2,3,5,7].every(n=>profile.modes.campaign.bossRecords[n]===3||profile.modes.campaign.bossRecords[n]>0)&&profile.completed===0&&profile.primeBossClears===0));
 await page.reload();await page.locator("#menuOpen").click();await page.locator("#play").click();assert.match(await page.locator('#levelLabel').innerText(),/LEVEL 11 /);
 const practice=async(n)=>{await page.locator('#mapOpen').click();await page.locator('#chapter').selectOption(String(Math.ceil(n/100)));const buttons=page.locator('#mapGrid button');assert.equal(await buttons.count(),100);await page.locator('#practiceMode').check();await buttons.nth((n-1)%100).click();assert.match(await page.locator('#levelLabel').innerText(),/PRACTICE/);};
 for(const n of (viewport.width===1200?[12,24,36,101,1006,2508,5007,7504,9999,10000]:[12,24,36,1006,5007,10000])){await practice(n);await playLevel(n);}
 await page.locator('#retry').click();assert.equal(await page.locator('#shots').innerText(),String(levelFor(10000).shots));
 await page.locator('#menuOpen').click();await page.locator('#build').click();const editor=async(id)=>{await page.locator('#editorOpen').click();await page.locator(id).click();};await editor('#clear');assert.equal(await page.locator('#targets').innerText(),'0 / 0');
 const r=await page.locator('#arena').boundingBox();const rot=await page.locator('#arena').getAttribute('data-orientation')==='portrait';await page.mouse.click(rot?r.x+r.width*315/560:r.x+r.width*450/960,rot?r.y+r.height*(1-450/960):r.y+r.height*315/560);assert.equal(await page.locator('#targets').innerText(),'0 / 1');
 await editor('#save');await editor('#clear');await editor('#load');assert.equal(await page.locator('#targets').innerText(),'0 / 1');await editor('#testPlay');await shot([0,1]);await page.locator('#resultTitle').filter({hasText:'Yard cleared!'}).waitFor();
 await page.locator('#resultAction').click();
 // Place every expanded inventory item with the actual editor and save it in a second slot.
 const placeAt=async(x,y)=>{const box=await page.locator('#arena').boundingBox(),rot=await page.locator('#arena').getAttribute('data-orientation')==='portrait';await page.mouse.click(rot?box.x+box.width*y/560:box.x+box.width*x/960,rot?box.y+box.height*(1-x/960):box.y+box.height*y/560);};
 const openDetails=async(id)=>{if(!await page.locator(id).evaluate(el=>el.open))await page.locator(id+' summary').click();};
 const choose=async(type)=>{await page.locator('#editorOpen').click();await page.locator('[data-tool='+type+']').click();};
 await page.locator('#editorOpen').click();
 assert.equal(await page.locator('#buildInventory button canvas').count(),20);
 assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#buildInventory canvas')].every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0))));
 const checkEditor=()=>page.evaluate(()=>{const d=document.querySelector('#editorDialog'),h=d.querySelector('.mapHeader').getBoundingClientRect(),f=d.querySelector('.buildFooter').getBoundingClientRect(),r=d.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&h.top>=r.top&&f.bottom<=r.bottom+1&&d.scrollWidth<=d.clientWidth+1;});
 assert.ok(await checkEditor(),'Build header and footer visible');
 await page.locator('#editorTools').evaluate(el=>el.scrollTop=el.scrollHeight);assert.ok(await checkEditor(),'Build header and footer remain visible after scroll');
 const oldView=page.viewportSize();for(const size of [{width:320,height:568},{width:844,height:390}]){await page.setViewportSize(size);assert.ok(await checkEditor(),'Build dialog fits '+size.width+'x'+size.height);}await page.setViewportSize(oldView);
 await page.locator('#editorClose').click();
 await editor('#clear');
 await choose('target');await placeAt(450,315);await choose('duplicate');await placeAt(450,315);await placeAt(650,315);assert.equal(await page.evaluate(()=>layout.length),2);
 await choose('move');await placeAt(650,315);await placeAt(740,315);assert.equal(await page.evaluate(()=>layout[1].x),740);
 await editor('#undo');assert.equal(await page.evaluate(()=>layout[1].x),650);await editor('#redo');assert.equal(await page.evaluate(()=>layout[1].x),740);
 await page.locator('#editorOpen').click();await openDetails('#buildSharing');await page.locator('#exportBuild').click();const share=await page.locator('#buildCode').inputValue();await page.locator('#clear').click();
 await page.locator('#editorOpen').click();await openDetails('#buildSharing');await page.locator('#buildCode').fill(share);await page.locator('#importBuild').click();assert.equal(await page.evaluate(()=>layout.length),2);
 await editor('#clear');
 const inventory=['moving','guardian','boss','movingWall','angled','rotating','bumper','portal','trap','mine','power','health','ammo','portal'];
 for(let i=0;i<inventory.length;i++){await choose(inventory[i]);await placeAt(260+(i%5)*130,170+Math.floor(i/5)*145);}
 assert.equal(await page.evaluate(()=>layout.length),inventory.length);
 assert.deepEqual(await page.evaluate(()=>layout.map(o=>o.type)),inventory);
 await choose('edit');await placeAt(520,170);await page.locator('#buildhealth').fill('9');await page.locator('#buildspeed').selectOption('2');await page.locator('#buildsize').selectOption('1.5');await page.locator('#buildattack').uncheck();await page.locator('#applyBuild').click();
 assert.ok(await page.evaluate(()=>layout.find(o=>o.type==='boss').health===9&&layout.find(o=>o.type==='boss').size===1.5&&engine.bodies.find(b=>b.primeBoss).hp===9));
 await page.locator('#editorOpen').click();await openDetails('#buildArenaSettings');await page.locator('#buildAmmo').fill('20');await page.locator('#buildIntegrity').fill('7');await page.locator('#buildSlot').selectOption('1');await page.locator('#save').click();
 await editor('#clear');await editor('#load');assert.equal(await page.evaluate(()=>layout.length),inventory.length);assert.equal(await page.locator('#shots').innerText(),'20');
 await page.reload();assert.ok(await page.evaluate(()=>layout.length===14&&profile.modes.build.slot===1&&profile.modes.build.slots[1].settings.integrity===7&&profile.modes.build.slots[0].yard.length===1));
 await editor('#clear');await choose('target');await placeAt(730,240);await choose('portal');await placeAt(320,315);await choose('portal');await placeAt(520,240);
 // Portal configuration uses the real custom engine. The target is off the direct firing line.
 await editor('#testPlay');assert.ok(await page.evaluate(()=>activeBuildTest()&&rush.availableShots.length===5&&rush.engine.integrity===7));for(const kind of ['heavy','split','pierce','pulse','normal']){await page.locator('#shotCycle').click();assert.equal(await page.locator('#shotCycle').getAttribute('data-shot'),kind);}await shot([0,1]);await page.locator('#resultTitle').filter({hasText:'Yard cleared!'}).waitFor();assert.equal(await page.evaluate(()=>profile.modes.build.clears),2);await page.locator('#resultAction').click();
 await editor('#clear');await choose('boss');await placeAt(650,315);await choose('edit');await placeAt(650,315);await page.locator('#buildhealth').fill('1');await page.locator('#buildshield').uncheck();await page.locator('#buildattack').uncheck();await page.locator('#applyBuild').click();
 await editor('#testPlay');assert.ok(await page.evaluate(()=>engine.bodies.find(b=>b.primeBoss).hp===1));for(let n=0;n<6&&!await page.locator('#overlay').isVisible();n++){await page.waitForFunction(()=>outcome||(!rush.engine.shot&&rush.ready));if(!await shot(null))break;await page.waitForFunction(()=>outcome||!rush.engine.shot);}await page.locator('#resultTitle').filter({hasText:'Yard cleared!'}).waitFor();assert.equal(await page.evaluate(()=>profile.modes.build.clears),3);assert.ok(await page.evaluate(()=>profile.completed===0&&profile.genesisCompleted===0&&profile.modes.campaign.checkpoint===11));await page.locator('#resultAction').click();
 console.log(name,viewport.width,'PASS: all 13 new inventory types, boss settings, 8-slot persistence, real portal and boss clears, all 5 selectable shots and isolated Build progress');
 await page.locator('#menuOpen').click();await page.locator('#play').click();await page.reload();await page.locator("#menuOpen").click();await page.locator("#play").click();assert.match(await page.locator('#levelLabel').innerText(),/LEVEL 11 /);assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.close();console.log(name,viewport.width,'PASS: launch, unlock, reload, map, practice, restart, editor save/load/test');
 }
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
