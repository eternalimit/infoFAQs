/* Rendered mobile handoff. Runs only against a loopback server and new browser context. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,webkit}=require('playwright'),G=require('../games/your-factory/engine.js'),Shop=require('../games/your-shop/engine.js');
const root=path.resolve(__dirname,'..'),engine=process.argv[2]||'chromium';
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;const file=path.resolve(root,'.'+p+(p.endsWith('/')?'index.html':''));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp'}[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await ({chromium,webkit}[engine]).launch({headless:true,...(engine==='chromium'&&process.env.HQ_CHROMIUM_PATH?{executablePath:process.env.HQ_CHROMIUM_PATH}: {})});
try{
 const base='http://127.0.0.1:'+server.address().port;
 for(const [width,height] of [[320,568],[390,844],[430,932]]){
  // Default game: a full 18-move touch challenge, actual workflow receipts, resume and isolation.
  const cc=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true}),cp=await cc.newPage(),ce=[];cp.on('pageerror',e=>ce.push(e.message));
  await cp.goto(base+'/yci/company/');await cp.locator('#chain-screen').waitFor();
  assert.equal(await cp.locator('#world').isVisible(),false);
  assert.equal(await cp.locator('#zc-offers button').count(),3);
  const chainInitial=await cp.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));assert.deepEqual(chainInitial,{});
  // One purchase and one delivery, then prove a reload replays the same save.
  await cp.locator('#zc-stock button').first().tap();await cp.waitForFunction(()=>document.getElementById('zc-reward').textContent.includes('items stocked'));
  await cp.locator('#zc-offers button:not(:disabled)').first().tap();await cp.waitForFunction(()=>document.getElementById('zc-reward').textContent.includes('profit!'));
  const chainBefore=await cp.locator('#zc-profit').innerText(),delivered=await cp.locator('#zc-delivered').innerText();
  await cp.reload();await cp.waitForFunction(()=>document.getElementById('zc-reward').textContent.includes('resumed'));
  assert.equal(await cp.locator('#zc-profit').innerText(),chainBefore);assert.equal(await cp.locator('#zc-delivered').innerText(),delivered);
  for(let i=2;i<18;i++){
   const available=cp.locator('#zc-offers button:not(:disabled)');
   if(await available.count())await available.first().tap();else await cp.locator('#zc-stock button:not(:disabled)').nth(i%3).tap();
   await cp.waitForFunction(n=>JSON.parse(localStorage.getItem('your-zone-chain-challenge-v1')).moves.length===n,i+1);
   await cp.waitForFunction(()=>!document.querySelectorAll('#zc-stock button:disabled').length||document.getElementById('zc-moves').textContent==='Shift complete');
  }
  await cp.getByText('Shift complete',{exact:true}).waitFor();
  assert.equal(await cp.locator('#zc-balance').innerText(),'Books balanced ✓');
  assert.ok(Number((await cp.locator('#zc-profit').innerText()).replace('$',''))>0);
  assert.ok(Number((await cp.locator('#zc-shop').innerText()).replaceAll(',',''))>0);
  assert.ok(Number((await cp.locator('#zc-factory').innerText()).replaceAll(',',''))>0);
  assert.deepEqual(await cp.evaluate(()=>Object.keys(localStorage)),['your-zone-chain-challenge-v1']);
  assert.ok(await cp.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  assert.deepEqual(ce,[]);await cc.close();console.log('PASS',engine,width+'x'+height,'full 18-move chain challenge, isolated save, actual engine settlement, reload and balanced books');
  // New-player visual field: play without exposing administrative buttons.
  const live=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true}),lp=await live.newPage(),le=[];
  lp.on('pageerror',e=>le.push(e.message));await lp.goto(base+'/yci/company/?world=1');
  const obj=k=>lp.locator('[data-object="'+k+'"]'),dest=k=>lp.locator('.world-field-nav [data-place="'+k+'"]');
  const ready=()=>lp.waitForFunction(()=>document.getElementById('play-stage').getAttribute('aria-busy')==='false');
  await obj('door').waitFor();assert.equal(await lp.locator('#field-actions').isVisible(),false);
  assert.equal(await lp.evaluate(()=>localStorage.length),0);
  await obj('door').tap();await lp.waitForFunction(()=>JSON.parse(localStorage.getItem('your-shop-farm-to-fortune-v1'))?.shift?.tick>=1,{},{timeout:15000});
  assert.ok(await lp.evaluate(()=>JSON.parse(localStorage.getItem('your-shop-farm-to-fortune-v1')).shift.shelf.some(n=>n<60)));
  await ready();await obj('stockroom').tap();await lp.waitForFunction(()=>document.querySelector('.play-pop')?.textContent?.includes('Shelves stocked')||[...document.querySelectorAll('.play-pop')].some(e=>e.textContent.includes('Shelves stocked')));
  await ready();await dest('factory').tap();await obj('switch').tap();await lp.waitForFunction(()=>JSON.parse(localStorage.getItem('your-factory-cannery-v1'))?.shift?.tick>=1,{},{timeout:15000});
  assert.ok(await lp.evaluate(()=>JSON.parse(localStorage.getItem('your-factory-cannery-v1')).inventory.wip.qty>0));
  await ready();await dest('customer').tap();await obj('buyer').tap();await lp.waitForFunction(()=>JSON.parse(localStorage.getItem('yci-customer-001'))?.deals?.[0]?.submission?.status==='confirmed');
  await ready();await dest('manager').tap();await obj('truck').tap();await lp.waitForFunction(()=>Customer.verifyCompany(localStorage.getItem('yci-console-001'),YCI).receipt.sales?.orders.find(o=>o.id==='CRM-DEAL-1')?.status==='FULFILLED');
  await ready();await dest('company').tap();await lp.waitForFunction(()=>document.getElementById('field-facts').innerText.includes('2/8'));
  assert.ok(await lp.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  await obj('hall').tap();await lp.waitForURL('**/yci/company/?office=1');assert.equal(await lp.locator('#ledger-status').innerText(),'Books balanced');
  assert.deepEqual(le,[]);await live.close();console.log('PASS',engine,width+'x'+height,'visual scene, automatic shifts, physical interactions, order fulfilled and books balanced');
  const fieldCtx=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true}),field=await fieldCtx.newPage(),fieldErrors=[];
  field.on('pageerror',e=>fieldErrors.push(e.message));
  await field.goto(base+'/yci/company/?manual=1');
  await field.locator('#world').waitFor();assert.equal(await field.locator('#office').isVisible(),false);
  assert.equal(await field.locator('.town-map img').evaluate(img=>img.complete&&img.naturalWidth>0),true);
  const place=k=>field.locator('.town-map button[data-place="'+k+'"]').tap();
  const act=id=>field.locator('#field-actions button[data-field-action="'+id+'"]').tap();
  const raw=k=>field.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
  assert.equal(await field.evaluate(()=>localStorage.length),0,'Town view must not create game state');
  await act('open');await field.locator('#field-actions button[data-field-action="open-shift"]').waitFor();
  await act('open-shift');await field.locator('#field-actions button[data-field-action="serve"]').waitFor();
  await act('serve');await field.waitForFunction(()=>JSON.parse(localStorage.getItem('your-shop-farm-to-fortune-v1'))?.shift?.tick===1);
  await field.waitForFunction(()=>document.getElementById('field-bar').value===1);
  assert.equal((await raw('your-shop-farm-to-fortune-v1')).liveVersion,3);
  await place('factory');await act('open');await field.locator('#field-actions button[data-field-action="plan"]').waitFor();
  await act('plan');await field.waitForFunction(()=>(JSON.parse(localStorage.getItem('your-factory-cannery-v1'))?.inventory?.tuna?.qty||0)>0);
  await act('start');await field.locator('#field-actions button[data-field-action="tick"]').waitFor();await act('tick');
  await field.waitForFunction(()=>JSON.parse(localStorage.getItem('your-factory-cannery-v1'))?.shift?.tick===1);
  await field.waitForFunction(()=>document.getElementById('field-bar').value===1);
  await place('customer');await act('win:DEAL-1');await field.waitForFunction(()=>JSON.parse(localStorage.getItem('yci-customer-001'))?.deals?.[0]?.submission?.status==='confirmed');
  await place('manager');await act('approve:sale:CRM-DEAL-1');await field.locator('#field-actions button[data-field-action="execute:sale:CRM-DEAL-1"]').waitFor();await act('execute:sale:CRM-DEAL-1');
  await field.waitForFunction(()=>Customer.verifyCompany(localStorage.getItem('yci-console-001'),YCI).receipt.sales?.orders.find(o=>o.id==='CRM-DEAL-1')?.status==='FULFILLED');
  await place('company');await field.getByText('Milestones',{exact:true}).waitFor();assert.match(await field.locator('#field-facts').innerText(),/2\/8/);
  assert.ok(await field.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'Town horizontal overflow');
  for(const el of await field.locator('.town-map button,.world-field-nav button,.world-act').all()){const d=await el.boundingBox();if(d)assert.ok(d.height>=44&&d.width>=44,'Town touch target too small')}
  await field.reload();assert.equal((await raw('your-shop-farm-to-fortune-v1')).shift.tick,1);assert.equal((await raw('your-factory-cannery-v1')).shift.tick,1);assert.deepEqual(fieldErrors,[]);
  await field.locator('.world-office:visible').tap();await field.waitForURL('**/yci/company/?office=1');await field.locator('#office').waitFor({state:'visible'});assert.equal(await field.locator('#office').isVisible(),true);await fieldCtx.close();
  console.log('PASS',engine,width+'x'+height,'playable town, actual shop/factory shifts, customer handoff, dispatch and company office');
  const ctx=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true});const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/yci/company/?office=1');await page.waitForFunction(()=>document.getElementById('ledger-status').textContent==='Opening books');
  const snapshot=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))));
  const read=()=>page.locator('#revenue').innerText(),initial=await read();assert.equal(await page.locator('#customer-value').innerText(),'Not started');
  assert.equal(await page.locator('#quest-title').innerText(),'First deal');assert.equal(await page.locator('#quest-count').innerText(),'0/8 jobs complete');const initialStorage=await snapshot();await page.locator('#refresh').tap();assert.deepEqual(await snapshot(),initialStorage);
  await page.locator('#quest-action').tap();await page.waitForURL('**/yci/customer/');
  assert.ok(await page.getByRole('link',{name:'Company HQ ›'}).isVisible());
  await page.locator('button[data-tab="pipeline"]').tap();await page.locator('button[data-action="win"][data-id="DEAL-1"]').tap();await page.getByRole('button',{name:'Send order',exact:true}).tap();
  await page.getByText('CRM-DEAL-1',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>!!localStorage.getItem('yci-console-001')),true);
  await page.getByRole('link',{name:'Company HQ ›'}).tap();await page.waitForURL('**/yci/company/');await page.locator('.world-office:visible').tap();await page.waitForURL('**/yci/company/?office=1');assert.equal(await read(),initial);assert.equal(await page.locator('#quest-title').innerText(),'Deliver the promise');assert.equal(await page.locator('#quest-count').innerText(),'1/8 jobs complete');
  await page.locator('#quest-action').tap();await page.waitForURL('**/yci/console/');await page.locator('nav button[data-tab="work"]').tap();
  await page.locator('button[data-action="approve"][data-id="CRM-DEAL-1"]').tap();await page.locator('button[data-action="execute"][data-id="CRM-DEAL-1"]').tap();
  await page.getByRole('link',{name:'Company HQ ›'}).tap();await page.waitForURL('**/yci/company/');await page.locator('.world-office:visible').tap();await page.waitForURL('**/yci/company/?office=1');
  const expected='$'+(Number(initial.replace(/[^0-9.]/g,''))+3.50).toFixed(2);assert.equal(await read(),expected);assert.equal(await page.locator('#quest-title').innerText(),'Open for business');assert.equal(await page.locator('#quest-count').innerText(),'2/8 jobs complete');assert.equal(await page.locator('#ledger-status').innerText(),'Books balanced');
  const f=G.createCareer('self',7),s=Shop.advance(Shop.auto(Shop.create('self','diaz',42)));
  await page.evaluate(({s,f})=>{localStorage.setItem('your-shop-farm-to-fortune-v1',JSON.stringify(s));localStorage.setItem('your-factory-cannery-v1',JSON.stringify(f))},{s,f});
  await page.locator('#refresh').tap();assert.match(await page.locator('#shop-sub').innerText(),/1 settled week/);assert.equal(await page.locator('#skill-value').innerText(),'0/12 credentials');assert.equal(await read(),expected);
  await page.locator('#operating-details > summary').tap();
  assert.equal(await page.locator('#operating-rows .detailrow').count(),2);
  const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n);
  assert.equal(await page.locator('#operating-rows .detailrow').first().innerText(),'Shop · Week 1\n'+money(s.history[0].revenue)+' sales / '+money(s.history[0].operating)+' profit');
  assert.match(await page.locator('#operating-rows .detailrow').last().innerText(),/Factory\s+No closed weeks/);
  assert.equal(await page.locator('#operating-history').isVisible(),false);
  let six=s;while(six.history.length<6)six=Shop.advance(Shop.auto(six));
  await page.evaluate(v=>localStorage.setItem('your-shop-farm-to-fortune-v1',JSON.stringify(v)),six);
  await page.locator('#refresh').tap();
  assert.equal(await page.locator('#operating-rows .detailrow:visible').count(),2);
  assert.match(await page.locator('#operating-rows').innerText(),/Shop · Week 6/);
  assert.equal(await page.locator('#operating-history-rows .detailrow:visible').count(),0);
  const plusMinus=()=>page.locator('#operating-history-label').evaluate(el=>getComputedStyle(el,'::after').content.replace(/["']/g,''));
  assert.equal(await plusMinus(),'+');
  await page.getByText('Earlier weeks (5)',{exact:true}).tap();
  assert.equal(await plusMinus(),'−');
  assert.equal(await page.locator('#operating-history-rows .detailrow:visible').count(),5);
  assert.match(await page.locator('#operating-history-rows .detailrow').last().innerText(),/Shop · Week 1/);
  await page.locator('#refresh').tap();
  assert.equal(await page.locator('#operating-history-rows .detailrow:visible').count(),5);
  await page.locator('#operating-details > summary').tap();
  await page.locator('#quest-details summary').tap();assert.equal(await page.locator('#quest-rows .detailrow').count(),8);await page.locator('#quest-details summary').tap();await page.locator('#skills-link').tap();assert.equal(await page.locator('#skill-rows .detailrow').count(),6);const after=await snapshot();await page.reload();assert.deepEqual(await snapshot(),after);assert.equal(await read(),expected);
  const bounds=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>{const q=e.getBoundingClientRect();return q.right>document.documentElement.clientWidth+1||q.left< -1}).map(e=>({tag:e.tagName,id:e.id,cls:e.className,right:Math.round(e.getBoundingClientRect().right)})).slice(0,12)}));assert.ok(bounds.scroll<=bounds.width+1,'HQ horizontal overflow '+JSON.stringify(bounds));
  for(const el of await page.locator('main a,main button,summary').all()){const d=await el.boundingBox();if(d)assert.ok(d.height>=44,'Small touch target '+await el.innerText())}
  // Remediation browser gate: CRM lifecycle, ordered detail, durable policy, and live queue refresh.
  await page.goto(base+'/yci/customer/');
  await page.locator('button[data-tab="accounts"]').tap();
  await page.locator('button[data-action="profile"][data-id="AC-1"]').first().tap();
  await page.locator('dialog input[name="contact"]').fill('Audit contact');
  await page.locator('#dialog-submit').tap();assert.match(await page.locator('.account').first().innerText(),/Audit contact/);
  await page.locator('button[data-tab="pipeline"]').tap();
  await page.locator('button[data-action="detail"][data-id="DEAL-2"]').tap();
  await page.locator('dialog input[name="qty"]').fill('1');await page.locator('#dialog-submit').tap();
  const manager=await ctx.newPage();await manager.goto(base+'/yci/console/');await manager.locator('nav button[data-tab="work"]').tap();
  await page.locator('button[data-action="advance"][data-id="DEAL-2"]').tap();
  await page.locator('button[data-action="advance"][data-id="DEAL-2"]').tap();
  await page.locator('button[data-action="win"][data-id="DEAL-2"]').tap();await page.getByRole('button',{name:'Send order',exact:true}).tap();
  await manager.locator('button[data-action="approve"][data-id="CRM-DEAL-2"]').waitFor();assert.match(await manager.locator('#order-CRM-DEAL-2').innerText(),/Riverbend Pantry/);
  await page.locator('a[href="/yci/console/?order=CRM-DEAL-2"]').tap();await page.waitForURL('**/yci/console/?order=CRM-DEAL-2');assert.equal(await page.locator('.work-card').count(),1);
  await manager.locator('nav button[data-tab="inventory"]').tap();await manager.locator('input[name="target"]').fill('6');await manager.getByRole('button',{name:'Update policy'}).tap();await manager.getByText('Manager policy updated',{exact:false}).waitFor();await manager.reload();await manager.locator('nav button[data-tab="inventory"]').tap();assert.equal(await manager.locator('input[name="target"]').inputValue(),'6');await manager.close();
  // Complete a real retail career, transfer via rendered controls, and verify actual ledgers.
  let finished=six;while(finished.status==='playing')finished=Shop.advance(Shop.auto(finished));
  await page.goto(base+'/yci/company/?office=1');
  await page.evaluate(v=>localStorage.setItem('your-shop-farm-to-fortune-v1',JSON.stringify(v)),finished);
  await page.locator('#refresh').tap();
  await page.locator('#capital-details summary').tap();
  await page.locator('#capital-amount').fill('5.00');
  const starting=await page.locator('#cash').innerText();
  const accept=d=>d.accept();page.on('dialog',accept);
  await page.locator('#capital-transfer').tap();
  if(await page.evaluate(()=>!!navigator.locks)){
   await page.getByText('Transfer reconciled:',{exact:false}).waitFor();
   const records=await page.evaluate(()=>({source:JSON.parse(localStorage.getItem('your-shop-farm-to-fortune-v1')),target:Customer.verifyCompany(localStorage.getItem('yci-console-001'),YCI).receipt,pending:localStorage.getItem(CompanyHQ.PENDING)}));
   assert.equal(records.source.cash,finished.cash-5);assert.equal(records.target.transfers.length,1);assert.equal(records.target.transfers[0].amount,500);assert.equal(records.pending,null);
   assert.equal(await page.locator('#cash').innerText(),money(Number(starting.replace(/[^0-9.]/g,''))+5));assert.equal(await read(),expected);
   await page.locator('#capital-transfer').tap();await page.getByText('Campaign already transferred capital').waitFor();
  }else await page.getByText('This browser does not support safe concurrent transfers').waitFor();
  page.off('dialog',accept);
  // M14: register another SKU and manager identity through actual controls, then purchase and sell it.
  await page.goto(base+'/yci/console/');await page.locator('nav button[data-tab="inventory"]').tap();
  await page.locator('#new-product input[name="sku"]').fill('beans');await page.locator('#new-product input[name="name"]').fill('Beans');
  await page.getByRole('button',{name:'Add product',exact:true}).tap();await page.getByText('Product added',{exact:false}).waitFor();
  await page.locator('#stock-product').selectOption('beans');await page.locator('#manager-identity input[name="name"]').fill('Audit Manager');
  await page.getByRole('button',{name:'Save approver',exact:true}).tap();await page.getByText('Approver saved',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Draft recommended purchase'}).tap();
  assert.equal(await page.locator('#assignment select[name="sku"]').inputValue(),'beans');
  await page.locator('#assignment input[name="qty"]').fill('4');await page.getByRole('button',{name:'Create purchase order',exact:true}).tap();
  const po=page.locator('.work-card').filter({hasText:/beans.*each/});await po.getByRole('button',{name:'Approve',exact:true}).tap();await po.getByRole('button',{name:'Receive stock',exact:true}).tap();await po.getByRole('button',{name:'Inspect',exact:true}).tap();await po.getByRole('button',{name:'Move to storage',exact:true}).tap();
  await page.getByText('Moved to stock',{exact:false}).waitFor();
  await page.goto(base+'/yci/customer/');await page.locator('button[data-tab="pipeline"]').tap();
  await page.locator('button[data-action="detail"][data-id="DEAL-3"]').tap();await page.locator('dialog select[name="sku"]').selectOption('beans');await page.locator('dialog input[name="qty"]').fill('2');await page.locator('#dialog-submit').tap();
  for(let i=0;i<3;i++)await page.locator('button[data-action="advance"][data-id="DEAL-3"]').tap();
  await page.locator('button[data-action="win"][data-id="DEAL-3"]').tap();await page.getByRole('button',{name:'Send order',exact:true}).tap();
  await page.locator('a[href="/yci/console/?order=CRM-DEAL-3"]').tap();
  const sale=page.locator('#order-CRM-DEAL-3');await sale.getByRole('button',{name:'Approve',exact:true}).tap();await sale.getByRole('button',{name:'Fulfill sale',exact:true}).tap();await page.getByText('Sale fulfilled',{exact:false}).waitFor();
  assert.match(await sale.innerText(),/Audit Manager/);
  const end=await page.evaluate(()=>Customer.verifyCompany(localStorage.getItem('yci-console-001'),YCI).receipt);
  assert.equal(end.catalog.find(p=>p.sku==='beans').qty,2);assert.equal(end.sales.orders.find(o=>o.id==='CRM-DEAL-3').sku,'stock.beans');assert.equal(end.statements.balanced,true);

  assert.deepEqual(errors,[]);await ctx.close();console.log('PASS',engine,width+'x'+height,'real order handoff, approve, fulfill, ledger reconciliation, isolated campaigns, reload and touch targets');
 }
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
