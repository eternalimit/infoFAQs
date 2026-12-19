const {test}=require('node:test'),assert=require('node:assert/strict');
const Y=require('../games/your-engine-lab/engine.js'),{Rush,MAX_STRIKERS,COOLDOWN}=require('../games/your-engine-lab/rush.js'),T=require('../games/your-engine-lab/town.js');
const H=require('../yci/core/company.js'),C=require('../yci/core/customer.js'),G=require('../games/your-factory/engine.js'),Shop=require('../games/your-shop/engine.js'),Skills=require('../yci/core/factory-skills.js');
// The actual browser financial bundle does not export a CommonJS API; evaluate its
// checked-in source in an isolated VM as it would run in the browser.
const vm=require('node:vm'),fs=require('node:fs');const sandbox={TextEncoder,Uint8Array,ArrayBuffer,console};sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../yci/core/financial.js'),'utf8'),sandbox);const deps={Y:sandbox.YCI,C,G,Shop,Skills};
function step(r,n){for(let i=0;i<n;i++)r.step()}
test('unlimited overlapping launches, deterministic stepping, strict cooldown and bounded bodies',()=>{
 const a=new Rush(),b=new Rush();
 for(const r of [a,b]){assert.ok(r.fire(-.28,1));assert.ok(!r.fire(.35,1));step(r,COOLDOWN);assert.ok(r.fire(.25,1));assert.equal(r.engine.bodies.filter(b=>b.type==='striker').length,2);
  for(let i=0;i<12000;i++){if(i%24===0)r.fire(Math.sin(i*.014)*.8,1);r.step();assert.ok(r.engine.bodies.filter(b=>b.type==='striker').length<=MAX_STRIKERS);assert.ok(r.engine.bodies.length<=80);}
 }
 assert.deepEqual(a.engine.bodies,b.engine.bodies);assert.equal(a.points,b.points);assert.equal(a.wave,b.wave);assert.ok(a.launches>30);assert.ok(a.points>0);
});
test('wave advancement preserves moving strikers and spawns a real next board without reset',()=>{
 const r=new Rush();const l=Y.levelFor(r.level);
 for(const [a,p] of Y.certify(l)){assert.ok(r.fire(a,p));step(r,720);}
 assert.ok(r.wave>1);assert.ok(r.points>=100);assert.ok(r.engine.remaining>0);
 const a=new Rush();a.fire(0,1);step(a,COOLDOWN);const striker=a.engine.bodies.find(b=>b.type==='striker');for(const b of a.engine.bodies)if(Y.isTarget(b.type))a.engine.break(b,1000);a.step();assert.equal(a.wave,2);assert.ok(a.engine.bodies.some(b=>b.id===striker.id));
});
test('town routes all four operational apps through actual SOPs, company ledger reconciles, stale work fails safely',async()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const locks={request:async(name,opts,fn)=>fn({name})};let results=[];
 let get=loc=>T.getJobs(H,storage,deps).find(j=>j.loc===loc&&j.id);let run=async loc=>{let j=get(loc);assert.ok(j,loc);results.push(await T.perform(H,storage,deps,locks,j));return j};
 let shop=await run('shop');await assert.rejects(T.perform(H,storage,deps,locks,shop),/changed/);
 await run('factory');
 for(let i=0;i<4;i++)await run('customer');
 // Customer handoff may have existing stock or require procurement; run actual actions.
 for(let i=0;i<12;i++){let j=get('manager');if(!j)break;await T.perform(H,storage,deps,locks,j);}
 const verified=C.verifyCompany(storage.getItem(H.KEYS.company),deps.Y);
 assert.ok(verified.receipt.statements.balanced);
 assert.ok(verified.receipt.sales.orders.length>0);
 assert.ok(verified.receipt.sales.orders.some(o=>o.status==='FULFILLED'));
 assert.ok(storage.getItem(H.KEYS.shop));assert.ok(storage.getItem(H.KEYS.factory));assert.ok(storage.getItem(H.KEYS.customer));
 assert.ok(!storage.getItem(H.PENDING));
 await assert.rejects(T.perform(H,storage,deps,{request:async(n,o,f)=>f(null)},get('shop')),/Another app/);
 assert.ok(results.some(x=>x.includes('Shop')||x.includes('YOUR.SHOP')));
});
test('town-driven trading and production complete a shift and preserve reconciled separate books', async()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)},locks={request:async(n,o,f)=>f({})};
 const execute=async(loc)=>{const job=T.getJobs(H,storage,deps).find(j=>j.loc===loc&&j.id);assert.ok(job,loc);await T.perform(H,storage,deps,locks,job);return job.id};
 for(const loc of ['shop','factory']){
  const actions=[];for(let i=0;i<80;i++){actions.push(await execute(loc));if(actions.at(-1)==='close-shift'||actions.at(-1)==='close')break;}
  console.log(loc,actions.join(','));
  assert.ok(actions.some(x=>x==='close-shift'||x==='close'),loc+' did not close');
 }
 const sh=H.shop(JSON.parse(storage.getItem(H.KEYS.shop))),fa=H.factory(JSON.parse(storage.getItem(H.KEYS.factory)),G,Skills);
 assert.equal(sh.weeks,1);assert.equal(fa.weeks,1);console.log('In-game operating amounts (cents)',sh.operating,fa.operating);
 const c=C.verifyCompany(storage.getItem(H.KEYS.company),deps.Y);
 assert.ok(c.receipt.statements.balanced);assert.equal(c.receipt.transfers.length,0);
});
test('each district has an independently accessible direct shot at full power',()=>{
 const store={getItem:()=>null};const jobs=T.getJobs(H,store,deps); // baseline is three districts
 const positions=[...jobs.filter(j=>j.id).map(j=>({loc:j.loc,x:j.x,y:j.y})),{loc:'manager',x:700,y:465}];
 for(const target of positions){const e=new Y.Engine();for(const j of positions)e.add('target',j.x,j.y,{job:j.loc});e.startShot(Math.atan2(target.y-315,target.x-105),1);for(let n=0;n<240;n++){e.advanceShot();let breaks=e.drain().filter(x=>x.kind==='break');if(breaks.length){assert.equal(breaks[0].id,positions.indexOf(target)+1);assert.ok(Math.hypot(breaks[0].x-target.x,breaks[0].y-target.y)<15,target.loc+' intercepted');break;}if(n===239)assert.fail('Missed '+target.loc);}}
});

const folder=require('node:path').resolve(__dirname,'../games/your-engine-lab');
const app=fs.readFileSync(folder+'/app.js','utf8'),html=fs.readFileSync(folder+'/index.html','utf8');
const progressSandbox={module:{exports:{}}};vm.createContext(progressSandbox);vm.runInContext(app.split('/* RUSH application */')[0],progressSandbox);const P=progressSandbox.module.exports;
test('10,000-level journey visits every certified board, awards first clears exactly once and terminates',()=>{
 const p=P.empty(),r=new Rush();let revenue=0,spent=0,targets=0,upgrades=0;
 assert.ok(!/id="town"|town\.js|\/yci\/core\//.test(html));
 for(let n=1;n<=10000;n++){
  assert.equal(r.level,n);const board=Y.levelFor(n);assert.deepEqual(r.engine.bodies.map(b=>({type:b.type,x:b.x,y:b.y})),board.objects.map(b=>({type:b.type,x:b.x,y:b.y})));
  r.drain();const count=r.engine.remaining;targets+=count;
  for(const b of [...r.engine.bodies])if(Y.isTarget(b.type)&&!b.dead){while(!b.dead){r.engine.shotSerial++;r.engine.break(b,1000);}}
  r.step();const es=r.drain(),expected=(12+Math.floor((n-1)/100))*(1+(n%10===0?1:0)+(n%100===0?5:0)+(n%1000===0?20:0));
  assert.equal(P.earn(p,es).coins,expected);assert.equal(P.earn(p,es).coins,0);assert.equal(p.completed,n);revenue+=expected;
  for(const u of P.upgrades){const t=P.next(p,u.id);if(t?.gate===n){assert.ok(p.coins>=t.cost,'unaffordable at '+n);assert.ok(P.buy(p,u.id));spent+=t.cost;upgrades++;}else if(t&&t.gate>n){assert.equal(P.buy(p,u.id),false);}}
  assert.equal(p.coins,revenue-spent);assert.equal(r.complete,n===10000);if(n===16)assert.ok(upgrades<10,'early upgrades exhausted');
  if(n%100===0){let data;const storage={getItem:()=>data,setItem:(_,v)=>data=v};assert.ok(P.save(storage,p));assert.equal(JSON.stringify(P.load(storage)),JSON.stringify(p));}
 }
 assert.equal(targets,78306);assert.equal(upgrades,50);assert.equal(P.earnedPower(p),50);assert.equal(p.totalTargets,targets);assert.equal(p.journeyScore,r.points);assert.equal(p.completed,10000);assert.equal(r.ready,false);assert.equal(r.fire(0,1),false);
 assert.ok(P.buy(p,'skin'));assert.equal(p.coins,revenue-spent-35);assert.equal(P.earn(p,[{kind:'clear',level:10001,points:0,targets:0}]).coins,0);
 assert.equal(new Rush({startLevel:10000,points:p.journeyScore,complete:true,stats:P.stats(p)}).complete,true);
 console.log('Journey economy: '+targets+' targets · '+revenue+' earned · '+spent+' power spend · 50/50 purchased by level 9900 · '+p.coins+' remaining after skin');
});
test('each individual upgrade changes actual launch, capacity, cooldown, or rail preview; legacy save migrates',()=>{
 const p=P.empty();p.completed=10000;p.coins=10000000;let checked=0;
 for(const u of P.upgrades){for(let i=0;i<10;i++){
  const before=P.stats(p);assert.ok(P.buy(p,u.id));const after=P.stats(p);checked++;
  const r=new Rush({startLevel:10000,stats:after});assert.ok(r.fire(0,1));const b=r.engine.bodies.find(x=>x.type==='striker');
  assert.equal(r.nextLaunch-r.tick,after.cooldown);assert.ok(Math.abs(b.vx-1440*after.speed)<1e-9);assert.equal(b.m,after.mass);
  if(u.id==='guide'){assert.ok(after.guide>before.guide);assert.ok(P.railPath(0,after.guide).length>P.railPath(0,before.guide).length);}
  if(u.id==='charge')assert.ok(after.cooldown<before.cooldown);
  if(u.id==='force')assert.ok(after.speed>before.speed);
  if(u.id==='mass')assert.ok(after.mass>before.mass);
  if(u.id==='capacity'){assert.ok(after.capacity>before.capacity);for(let n=1;n<after.capacity;n++){r.tick=r.nextLaunch;assert.ok(r.fire(.1,1));}r.tick=r.nextLaunch;assert.equal(r.ready,false);assert.equal(r.fire(.1,1),false);}
  assert.ok(P.railPath(-Math.PI/2,after.guide).every(q=>q.x>=44-1e-6&&q.x<=916+1e-6&&q.y>=115-1e-6&&q.y<=507+1e-6));
 }assert.equal(P.buy(p,u.id),false);}
 assert.equal(checked,50);p.control=true;assert.equal(P.stats(p).speed,1);assert.equal(P.stats(p).mass,2.5);const r=new Rush({stats:P.stats(p)});assert.ok(r.fire(0,1));assert.equal(r.engine.bodies.find(x=>x.type==='striker').vx,1440);
 const legacy={coins:321,highScore:9999,highWave:16,totalTargets:90,levels:{guide:3,charge:3,skin:1}};const storage={getItem:k=>k===P.LEGACY_KEY?JSON.stringify(legacy):null};const m=P.load(storage);
 assert.equal(m.completed,0);assert.equal(m.legacyWave,16);assert.equal(m.coins,321);assert.equal(m.highScore,9999);assert.equal(m.levels.guide,3);assert.equal(m.levels.charge,3);assert.equal(m.levels.skin,1);
 assert.equal(P.earn(m,[{kind:'break',type:'target',chain:12}]).coins,0);assert.equal(P.earn(m,[{kind:'clear',level:2,points:500,targets:1}]).coins,0);assert.equal(P.buy(m,'force'),false);
 assert.equal(P.normalize({version:2,completed:99999,coins:-2,levels:{charge:99}}).completed,10000);assert.equal(P.normalize({version:2,levels:{charge:99}}).levels.charge,10);
});
test('early, middle and endgame deterministic Rush shots at baseline and max power',()=>{
 for(const n of [1,100,1000,5000,9900,10000])for(const stats of [{},{cooldown:5,capacity:18,speed:1.4,mass:4.5}]){
  const runs=[new Rush({startLevel:n,stats}),new Rush({startLevel:n,stats})];
  for(let t=0;t<800;t++){for(const r of runs){if(t%30===0&&r.ready){const b=r.engine.bodies.find(b=>Y.isTarget(b.type));if(b)r.fire(Math.atan2(b.y-315,b.x-105),1);}r.step();}assert.deepEqual(runs[0].engine.bodies,runs[1].engine.bodies);assert.deepEqual(runs[0].drain(),runs[1].drain());}assert.equal(runs[0].points,runs[1].points);
 }
});
