const {chromium,webkit}=require('playwright'), assert=require('assert/strict'), fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../games/your-engine-lab');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);try{res.writeHead(200,{'Content-Type':f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html'});res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;for(const name of [process.argv[2]||'chromium']){
const b=await ({chromium,webkit}[name]).launch({headless:true});
for(const mobile of [false,true]){
const ctx=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1250,height:900},hasTouch:mobile,isMobile:mobile});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText));
await p.goto(url);await p.locator('#launch').waitFor();assert.equal(await p.locator('#rush').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('#town').count(),0);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
fs.mkdirSync('engine-playtest',{recursive:true});await p.screenshot({path:'engine-playtest/'+name+'-rush-'+(mobile?'mobile':'desktop')+'.png',fullPage:true});
const aimAt=async(x,y)=>{const r=await p.locator('#arena').boundingBox();await p.locator('#arena').click({position:{x:x*r.width/960,y:y*r.height/560}})};
let initial=await p.locator('#targets').textContent();
for(let i=0;i<50;i++){
const target=await p.evaluate(()=>engine.bodies.filter(x=>YEngine.isTarget(x.type)).map(x=>({x:x.x,y:x.y}))[0]);
if(!target)continue;await aimAt(target.x,target.y);await p.locator('#launch').click();await p.waitForTimeout(320);if(Number((await p.locator('#wallet').textContent()).replaceAll(',',''))>=12)break;
}
assert.notEqual(await p.locator('#targets').textContent(),initial);assert.ok(Number((await p.locator('#wallet').textContent()).replaceAll(',',''))>0);
await p.locator('#upgradesOpen').click();assert.ok(await p.locator('#upgradeDialog').isVisible());const before=await p.evaluate(()=>JSON.parse(localStorage.getItem(RushProgress.KEY)));
assert.ok(before.coins>=12,'earn energy for an actual purchase');{await p.locator('[data-upgrade=guide]').click();const after=await p.evaluate(()=>JSON.parse(localStorage.getItem(RushProgress.KEY)));assert.equal(after.coins,before.coins-12);assert.equal(after.levels.guide,1);}
await p.locator('#upgradeClose').click();await p.locator('#sound').click();assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true');await p.locator('#sound').click();await p.locator('#restart').click();assert.equal(await p.locator('#shots').textContent(),'1');await p.reload();assert.equal(await p.locator('#rush').getAttribute('aria-pressed'),'true');assert.ok(Number((await p.locator('#recordScore').textContent()).replaceAll(',',''))>0);
await p.locator('#play').click();await p.locator('#arena').focus();await p.keyboard.press('Space');await p.locator('#overlay').waitFor({timeout:12000});assert.match(await p.locator('#resultTitle').textContent(),/cleared/i);await p.locator('#resultAction').click();assert.match(await p.locator('#levelLabel').textContent(),/LEVEL 2/);
await p.locator('#mapOpen').click();await p.locator('#practiceMode').check();await p.locator('#chapter').selectOption('100');await p.locator('#mapGrid button').last().click();assert.match(await p.locator('#levelLabel').textContent(),/10,000/);await p.locator('#previous').click();assert.match(await p.locator('#levelLabel').textContent(),/9,999/);await p.locator('#next').click();assert.match(await p.locator('#levelLabel').textContent(),/10,000/);
await p.locator('#build').click();await p.locator('#clear').click();await p.locator('#testPlay').click();assert.match(await p.locator('#status').textContent(),/at least/);await p.locator('[data-tool=target]').click();await aimAt(560,315);await p.locator('#save').click();await p.locator('#clear').click();await p.locator('#load').click();await p.locator('[data-tool=erase]').click();await aimAt(560,315);await p.locator('#undo').click();await p.locator('#testPlay').click();await p.locator('#arena').focus();await p.keyboard.press('Space');await p.locator('#overlay').waitFor({timeout:12000});await p.locator('#resultAction').click();assert.equal(await p.locator('#build').getAttribute('aria-pressed'),'true');await p.locator('#rush').click();assert.equal(await p.locator('#rush').getAttribute('aria-pressed'),'true');assert.deepEqual(errors,[]);
console.log(name+' '+(mobile?'mobile':'desktop')+' passed: run, upgrades, persistence, campaign, map, editor, sound and restart');await ctx.close();}
await b.close();}server.close();
})().catch(e=>{console.error(e);server.close();process.exit(1)})
