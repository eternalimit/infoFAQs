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
  const ctx=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true});const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/yci/company/');await page.waitForFunction(()=>document.getElementById('ledger-status').textContent==='Opening books');
  const snapshot=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))));
  const read=()=>page.locator('#revenue').innerText(),initial=await read();assert.equal(await page.locator('#customer-value').innerText(),'Not started');
  assert.equal(await page.locator('#quest-title').innerText(),'First deal');assert.equal(await page.locator('#quest-count').innerText(),'0/8 jobs complete');const initialStorage=await snapshot();await page.locator('#refresh').tap();assert.deepEqual(await snapshot(),initialStorage);
  await page.locator('#quest-action').tap();await page.waitForURL('**/yci/customer/');
  assert.ok(await page.getByRole('link',{name:'Company HQ ›'}).isVisible());
  await page.locator('button[data-tab="pipeline"]').tap();await page.locator('button[data-action="win"][data-id="DEAL-1"]').tap();await page.getByRole('button',{name:'Send order',exact:true}).tap();
  await page.getByText('CRM-DEAL-1',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>!!localStorage.getItem('yci-console-001')),true);
  await page.getByRole('link',{name:'Company HQ ›'}).tap();await page.waitForURL('**/yci/company/');assert.equal(await read(),initial);assert.equal(await page.locator('#quest-title').innerText(),'Deliver the promise');assert.equal(await page.locator('#quest-count').innerText(),'1/8 jobs complete');
  await page.locator('#quest-action').tap();await page.waitForURL('**/yci/console/');await page.locator('nav button[data-tab="work"]').tap();
  await page.locator('button[data-action="approve"][data-id="CRM-DEAL-1"]').tap();await page.locator('button[data-action="execute"][data-id="CRM-DEAL-1"]').tap();
  await page.getByRole('link',{name:'Company HQ ›'}).tap();await page.waitForURL('**/yci/company/');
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
  await page.goto(base+'/yci/company/');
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
