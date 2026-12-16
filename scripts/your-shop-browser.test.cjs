/* Rendered release gate. Requires Playwright and its installed browser binaries.
   npx playwright install chromium webkit
   node scripts/your-shop-browser.test.cjs chromium
   node scripts/your-shop-browser.test.cjs webkit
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
   await page.goto('http://127.0.0.1:'+server.address().port+'/games/your-shop/');
   const b=(name)=>page.getByRole('button',{name,exact:true});
   const tap=async name=>{const l=b(name);await l.scrollIntoViewIfNeeded();await l.tap()};
   const check=async(label)=>{const dims=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(dims.scroll<=dims.width+1,label+' horizontal overflow');
    for(const el of await page.locator('.main-ribbon button:visible, .bottom button:visible, .live-dock button:visible').all()){
     const box=await el.boundingBox();assert.ok(box&&box.width>=44&&box.height>=44,label+' undersized touch target');
    }};
   await page.locator('#campaignMode').selectOption('daily');await tap('Open my shop');await check('storefront');
   await tap('Team');await page.locator('[data-action="staff"][data-id="cashier"]').tap();await tap('Shop');
   await page.locator('[data-action="plan-product"][data-i="0"]').tap();await tap('Raise Sunshine Lemonade price');await tap('Restock all');
   await tap('Market');await check('market');await tap('Shop');
   await tap('Open doors');await check('live floor');await page.clock.runFor(1700);
   await tap('Pause');const record=await page.evaluate(()=>localStorage.getItem('your-shop-farm-to-fortune-v1'));
   await page.reload();assert.equal(await page.evaluate(()=>localStorage.getItem('your-shop-farm-to-fortune-v1')),record);
   await page.locator('[data-action="live-restock"]').tap();await tap('Resume');
   await tap('1× speed');await tap('2× speed');await page.clock.runFor(9000);
   assert.ok(await page.getByText('Week 1 complete',{exact:true}).isVisible());await tap('Plan week 2');await tap('Money');await page.locator('#pageView').selectOption('balance');assert.ok(await page.getByRole('heading',{name:'Balance sheet'}).isVisible());
   await tap('New game');await tap('Start new campaign');
   assert.ok(await page.getByText('Saved campaigns (1)',{exact:true}).isVisible());
   await tap('Open my shop');await page.locator('.topbar .home-link').tap();
   await page.waitForURL('http://127.0.0.1:'+server.address().port+'/');
   assert.deepEqual(errors,[]);console.log('PASS rendered touch, controls and saved shift',engine,width,height);
   if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,engine+'-'+width+'.png')})}
   await page.close();
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error('FAIL rendered browser gate:',e);process.exitCode=1}).finally(()=>server.close());
