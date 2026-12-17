'use strict';
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'customer-preview');
const server=http.createServer((req,res)=>{try{let p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)&&p!==root)throw Error('invalid path');if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');res.setHeader('content-type','text/html; charset=utf-8');res.end(fs.readFileSync(p))}catch{res.statusCode=404;res.end('Not found')}});
let checks=0;async function check(predicate,message){assert(await predicate,message);checks++}
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const context=await browser.newContext({viewport:{width:1280,height:850}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/yci/customer/');await page.getByRole('heading',{name:'Sales overview',exact:true}).waitFor();
 await check(page.getByText('Company ledger connected',{exact:true}).isVisible(),'company connection visible');
 await page.getByRole('button',{name:'Customers',exact:true}).click();await page.getByRole('button',{name:'+ Add customer',exact:true}).click();
 await page.getByLabel('Company name').fill('Maple Corner Foods');await page.getByLabel('Contact name').fill('Riley Avery');await page.getByRole('button',{name:'Add customer',exact:true}).click();
 await check(page.getByText('Maple Corner Foods',{exact:true}).isVisible(),'customer saved');
 await page.getByRole('button',{name:'+ New opportunity',exact:true}).click();await page.locator('#dialog-form select[name=accountId]').selectOption({label:'Maple Corner Foods'});await page.getByLabel('Opportunity name').fill('Maple trial');await page.getByLabel('Quantity',{exact:true}).fill('1');await page.getByLabel('Unit price ($)').fill('4.25');await page.getByRole('button',{name:'Create opportunity',exact:true}).click();
 await check(page.getByRole('heading',{name:'Maple trial',exact:true}).isVisible(),'new opportunity in pipeline');
 const newCard=page.locator('.deal').filter({has:page.getByRole('heading',{name:'Maple trial',exact:true})});
 await newCard.getByRole('button',{name:'Advance',exact:true}).click();
 await check(page.locator('.lane').filter({has:page.getByRole('heading',{name:'Qualified',exact:true})}).getByRole('heading',{name:'Maple trial'}).isVisible(),'opportunity advances one stage');
 const card=page.locator('.deal').filter({has:page.getByRole('heading',{name:'First retail trial',exact:true})});await card.getByRole('button',{name:'Win order',exact:true}).click();await page.getByRole('button',{name:'Send order',exact:true}).click();
 await page.getByRole('heading',{name:'Customer orders',exact:true}).waitFor();await check(page.getByText('CRM-DEAL-1',{exact:true}).isVisible(),'order present in customer orders');
 const manager=await context.newPage();manager.on('pageerror',e=>errors.push(e.message));await manager.goto(origin+'/yci/console/');await manager.locator('nav button[data-tab="work"]').click();
 const mcard=manager.locator('.work-card').filter({hasText:'CRM-DEAL-1'});await check(mcard.isVisible(),'same order appears in actual management console');await mcard.getByRole('button',{name:'Approve',exact:true}).click();await mcard.getByRole('button',{name:'Fulfill sale',exact:true}).click();
 await page.reload();await page.getByRole('button',{name:'Orders',exact:true}).click();await check(page.getByText('Fulfilled',{exact:true}).isVisible(),'manager fulfillment reflected in customer workspace');
 await page.getByRole('button',{name:'Sales team',exact:true}).click();await check(page.getByText('$0.17',{exact:true}).isVisible(),'commission derived from fulfilled revenue');
 await page.getByRole('button',{name:'Follow-ups',exact:false}).click();const todo=page.locator('.tasks .list-row').filter({hasText:'Confirm purchase agreement'});await todo.getByRole('button',{name:'Complete',exact:true}).click();await check(page.locator('.tasks .list-row').filter({hasText:'Confirm purchase agreement'}).getByText('Completed',{exact:true}).isVisible(),'follow-up completes');
 await page.reload();await page.getByRole('button',{name:'Orders',exact:true}).click();await check(page.getByText('CRM-DEAL-1',{exact:true}).count().then(n=>n===1),'one order after reload');
 const state=JSON.parse(await page.evaluate(()=>localStorage.getItem('yci-console-001'))).state;
 await check(state.steps.filter(x=>x.action==='sales-order'&&x.order.id==='CRM-DEAL-1').length===1,'exactly one ledger order');
 await check(state.steps.filter(x=>x.action==='fulfill-sale'&&x.id==='CRM-DEAL-1').length===1,'exactly one fulfillment');
 await page.getByRole('button',{name:'Overview',exact:true}).click();await page.screenshot({path:'customer-preview/desktop.png',fullPage:true});
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const mp=await mobile.newPage();mp.on('pageerror',e=>errors.push(e.message));await mp.goto(origin+'/yci/customer/');await mp.getByRole('button',{name:'Pipeline',exact:true}).click();
 await check(await mp.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'no document horizontal overflow on mobile');
 await check(mp.getByRole('heading',{name:'Negotiation',exact:true}).count().then(n=>n===1),'mobile pipeline present');
 await mp.screenshot({path:'customer-preview/mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);checks++;console.log(JSON.stringify({result:'PASS',checks,order:'CRM-DEAL-1',sharedStateSteps:state.steps.length,desktop:1280,mobile:390},null,2));
 }finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1})
