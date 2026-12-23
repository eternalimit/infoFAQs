const assert=require('node:assert/strict'),{chromium,webkit}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../games/your-engine-lab'),name=process.argv[2]||'chromium';
const out='crease-mode-playtest';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);try{res.writeHead(200,{'Content-Type':f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html'});res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await ({chromium,webkit}[name]).launch({headless:true});const url='http://127.0.0.1:'+server.address().port;
 for(const [width,height,mobile] of [[1024,768,false],[390,844,true],[844,390,true],[320,568,true]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url);
  await p.waitForFunction(()=>document.querySelector('#modeName').textContent==='RUSHSHOT');
  const base=await p.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('rushshot-')||k.startsWith('your-engine-')).filter(([k])=>!k.includes('crease')));
  const click=async(s)=>mobile?p.locator(s).tap():p.locator(s).click();
  await click('#menuOpen');assert.equal(await p.locator('#creaseMode').count(),1);await click('#creaseMode');assert.equal(await p.locator('#modeName').textContent(),'CREASE');
  await p.waitForFunction(()=>creaseDiagnostics()&&!creaseDiagnostics().incoming);let d=await p.evaluate(()=>creaseDiagnostics());assert.equal(d.wave,1);assert.equal(d.prepared,2);assert.equal(d.center.x,480);
  await p.screenshot({path:out+'/'+name+'-'+width+'x'+height+'-level1.png'});
  const before=d.bodies[0];await p.waitForFunction(b=>{const d=creaseDiagnostics(),a=d.bodies[0];return Math.hypot(a.x-b.x,a.y-b.y)>2;},before);
  // Primary firing gesture follows the actual moving target using viewport-relative coordinates.
  async function fire(){
   const diag=await p.evaluate(()=>creaseDiagnostics()),b=diag.bodies.find(x=>x.type==='target'||x.primeBoss),canvas=p.locator('#arena'),rect=await canvas.boundingBox(),portrait=await canvas.getAttribute('data-orientation')==='portrait';
   const angle=Math.atan2(b.y-315,b.x-480)+.015,dx=Math.cos(angle)*85,dy=Math.sin(angle)*85;
   const point=(x,y)=>portrait?{x:rect.x+y/560*rect.width,y:rect.y+(1-x/960)*rect.height}:{x:rect.x+x/960*rect.width,y:rect.y+y/560*rect.height};
   const a=point(480,315),z=point(480-dx,315-dy);
   if(mobile&&name==='chromium'){const session=await context.newCDPSession(p);await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[z]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await session.detach();}
   else{await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(z.x,z.y);await p.mouse.up();}
  }
  await fire();await p.waitForFunction(()=>creaseDiagnostics().wave===2,undefined,{timeout:15000});
  await p.waitForFunction(()=>!creaseDiagnostics().incoming);d=await p.evaluate(()=>creaseDiagnostics());assert.ok(d.bodies.some(x=>x.primeBoss));assert.equal(d.completed,1);
  const boss=d.bodies.find(x=>x.primeBoss);await p.waitForFunction(b=>{const a=creaseDiagnostics().bodies.find(x=>x.primeBoss);return a&&Math.hypot(a.x-b.x,a.y-b.y)>3;},boss);
  await p.screenshot({path:out+'/'+name+'-'+width+'x'+height+'-boss.png'});
  await p.waitForFunction(()=>creaseDiagnostics().zoneQueue===0);const ledger=await p.evaluate(()=>new Promise((resolve,reject)=>{const db=indexedDB.open('your-zone-engine-lab-crease-v1',1);db.onerror=()=>reject(db.error);db.onsuccess=()=>{const d=db.result,tx=d.transaction(['eventhouse','lakehouse','inventory','movements','balances']),s={};for(const n of tx.objectStoreNames){const req=tx.objectStore(n).getAll();req.onsuccess=()=>s[n]=req.result;}tx.oncomplete=()=>{d.close();resolve(s);};tx.onerror=()=>reject(tx.error);};}));assert.equal(ledger.eventhouse.length,1);assert.equal(ledger.lakehouse.length,1);assert.equal(ledger.inventory[0].sourceEvent,ledger.eventhouse[0].id);assert.equal(ledger.balances[0].quantity,1);
  await p.reload();await p.waitForFunction(()=>creaseDiagnostics()?.wave===2);assert.equal((await p.evaluate(()=>creaseDiagnostics())).completed,1);
  const after=await p.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('rushshot-')||k.startsWith('your-engine-')).filter(([k])=>!k.includes('crease')));assert.deepEqual(after,base);
  await click('#menuOpen');await click('#rush');assert.equal(await p.locator('#modeName').textContent(),'RUSHSHOT');assert.equal(await p.evaluate(()=>creaseDiagnostics()),null);
  await click('#menuOpen');await click('#play');assert.equal(await p.locator('#modeName').textContent(),'CAMPAIGN');await click('#menuOpen');await click('#creaseMode');await p.waitForFunction(()=>creaseDiagnostics()?.wave===2);assert.equal((await p.evaluate(()=>creaseDiagnostics())).completed,1);
  assert.deepEqual(errors,[]);console.log('PASS',name,width,height,'Crease moving target, wave, moving boss, ledger, reload, mode isolation',mobile&&name==='chromium'?'native touch drag':mobile?'native menu taps and mouse drag fallback':'mouse drag');await context.close();
 }
}finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
