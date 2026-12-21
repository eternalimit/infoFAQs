const {test}=require('node:test'),assert=require('node:assert/strict');
const Y=require('../games/your-engine-lab/engine.js'),{Rush,MAX_STRIKERS,COOLDOWN,SHOTS,ammoFor}=require('../games/your-engine-lab/rush.js'),T=require('../games/your-engine-lab/town.js');
const H=require('../yci/core/company.js'),C=require('../yci/core/customer.js'),G=require('../games/your-factory/engine.js'),Shop=require('../games/your-shop/engine.js'),Skills=require('../yci/core/factory-skills.js');
// The actual browser financial bundle does not export a CommonJS API; evaluate its
// checked-in source in an isolated VM as it would run in the browser.
const vm=require('node:vm'),fs=require('node:fs');const sandbox={TextEncoder,Uint8Array,ArrayBuffer,console};sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../yci/core/financial.js'),'utf8'),sandbox);const deps={Y:sandbox.YCI,C,G,Shop,Skills};
function step(r,n){for(let i=0;i<n;i++)r.step()}
test('finite ammo, cooldown, deterministic overlapping launches and failure after final shot settles',()=>{
 const a=new Rush(),b=new Rush();
 for(const r of [a,b]){assert.equal(r.ammo,2);assert.ok(r.fire(-1,1));assert.ok(!r.fire(-1,1));assert.equal(r.ammo,1);step(r,COOLDOWN);assert.ok(r.fire(-1,1));assert.equal(r.ammo,0);assert.equal(r.engine.bodies.filter(b=>b.type==='striker').length,2);assert.ok(!r.fire(0,1));assert.equal(r.failed,false);step(r,900);assert.ok(r.failed);assert.ok(!r.ready);assert.equal(r.level,1);assert.equal(r.drain().filter(e=>e.kind==='failed').length,1);}
 assert.deepEqual(a.engine.bodies,b.engine.bodies);assert.equal(a.points,b.points);assert.equal(a.launches,2);
});
test('successful last shot refills only next board, discards old bodies, and emits accurate medals',()=>{
 const r=new Rush();assert.ok(r.fire(-1,1));step(r,900);assert.ok(r.fire(0,1));assert.equal(r.ammo,0);let count=0;while(r.level===1&&!r.failed&&count++<1000)r.step();assert.equal(r.level,2);assert.equal(r.failed,false);assert.equal(r.ammo,Y.levelFor(2).shots);assert.ok(r.engine.bodies.every(b=>b.type!=='striker'));const clear=r.drain().find(e=>e.kind==='clear');assert.equal(clear.spent,2);assert.equal(clear.medals,2);
});
test('special shots consume exact ammo and change real velocity vectors/mass; no spend on blocked shots',()=>{
 const h=new Rush();assert.ok(h.fire(0,1,'heavy'));assert.equal(h.ammo,0);assert.equal(h.engine.bodies.find(b=>b.type==='striker').m,3.75);assert.ok(!h.fire(0,1,'heavy'));step(h,900);assert.equal(h.level,2);const s=new Rush();assert.ok(s.fire(0,1,'split'));assert.equal(s.ammo,0);const shots=s.engine.bodies.filter(b=>b.type==='striker');assert.equal(shots.length,2);assert.ok(shots[0].vy<0&&shots[1].vy>0);assert.equal(shots[0].m,1.875);assert.ok(!s.fire(0,1,'unknown'));const r=new Rush();assert.ok(r.fire(-1,1));step(r,COOLDOWN);assert.ok(!r.fire(0,1,'split'));assert.equal(r.ammo,1);assert.ok(!r.fire(0,0,'normal'));assert.equal(r.ammo,1);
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
  if(u.id==='capacity'){assert.ok(after.capacity>before.capacity);assert.equal(ammoFor(Y.levelFor(9999),after.capacity-8)+ammoFor(Y.levelFor(10000),after.capacity-8),ammoFor(Y.levelFor(9999),before.capacity-8)+ammoFor(Y.levelFor(10000),before.capacity-8)+1);}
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

test('actual finite-ammo RUSH replay clears every one of the 10,000 boards using certified standard shots',()=>{
 const r=new Rush({stats:{standard:true}});let fired=0,targets=0,energy=0;const p=P.empty();for(let n=1;n<=10000;n++){
  assert.equal(r.level,n);const board=Y.levelFor(n),solution=Y.certify(board);assert.ok(solution&&solution.length<=r.ammoMax,'certificate '+n);targets+=r.engine.remaining;
  for(const [angle,power] of solution){if(r.level!==n||r.complete)break;assert.ok(r.fire(angle,power),'launch '+n);fired++;let ticks=0;while(r.level===n&&!r.complete&&r.engine.shot&&!r.failed){r.step();if(++ticks>660)assert.fail('settle '+n);}assert.equal(r.failed,false,'failed '+n);while(r.level===n&&!r.complete&&!r.ready){r.step();if(++ticks>700)assert.fail('cooldown '+n);}}
  assert.equal(r.complete||r.level===n+1,true,'actual clear '+n);const es=r.drain();const clear=es.filter(e=>e.kind==='clear');assert.equal(clear.length,1,'clear count '+n);assert.ok(clear[0].spent<=board.shots);assert.ok(clear[0].medals>=2);energy+=P.earn(p,es).coins;
 }assert.equal(targets,78306);assert.equal(fired,35387);assert.equal(p.completed,10000);assert.equal(energy,720450);assert.equal(r.complete,true);assert.ok(!r.fire(0,1));assert.ok(p.medals>=20000);console.log('ACTUAL finite-ammo RUSH:',fired,'shots,',targets,'targets, 10000 clears,',p.medals,'stars,',p.perfectClears,'perfect');
});


test('early Rush cover retains certified finite-ammo routes and actual hint hits',()=>{
 const {evolvedBoard,findHint,certifyBoard}=require('../games/your-engine-lab/rush.js');
 for(let n=1;n<=1000;n++){const board=evolvedBoard(n),count=board.objects.filter(o=>o.type==='wall'||o.type==='crate').length;assert.ok(count>=(n===1?0:n<=5?2:n<=15?3:4),'early cover '+n);assert.ok(certifyBoard(board),'solvable '+n);
 if(n<=100){const rush=new Rush({startLevel:n,evolution:true,stats:{standard:true}}),before=rush.engine.remaining;let hint=null;for(let t=0;t<1000&&!hint;t++){if(rush.ready&&t%12===0)hint=findHint(rush);if(!hint)rush.step();}assert.ok(hint,'hint '+n);assert.ok(rush.fire(hint.angle,hint.power));let armor=0;while(rush.engine.shot&&rush.level===n){rush.step();armor+=rush.drain().filter(e=>e.kind==='armor').length;}assert.ok(rush.level>n||rush.engine.remaining<before||armor,'actual hint hit '+n);}}
});

test('Genesis early boards retain certified finite-ammo solutions after added cover',()=>{
 const {evolvedBoard,certifyBoard}=require('../games/your-engine-lab/rush.js');
 for(let n=1;n<=1000;n++){const b=evolvedBoard(n,true),count=b.objects.filter(o=>o.type==='wall'||o.type==='crate').length;assert.ok(count>=(n===1?0:n<=5?2:n<=15?3:4),'Genesis cover '+n);assert.ok(certifyBoard(b),'Genesis certificate '+n);if(n%10===0)assert.ok(b.bossTarget);}
});
test('early ricochet, moving targets, guardians and unlocks use live mechanics',()=>{
 const {evolvedBoard,director,findHint}=require('../games/your-engine-lab/rush.js');
 const ricochet=evolvedBoard(33);assert.equal(ricochet.name,'Ricochet challenge');assert.ok(ricochet.goals.some(g=>g.bank!==null));assert.ok(Y.certify(ricochet));
 const moving=new Rush({startLevel:6,evolution:true});const target=moving.engine.bodies.find(b=>b.patrol);assert.ok(target);const y=target.y;step(moving,120);assert.notEqual(target.y,y);
 assert.ok(!director(4).patrols);for(let n=10;n<=1000;n+=10)assert.ok(evolvedBoard(n).bossTarget,'guardian '+n);
 for(const [n,kind,expected] of [[14,'pierce',false],[15,'pierce',true],[34,'pulse',false],[35,'pulse',true]]){const r=new Rush({startLevel:n,evolution:true});assert.equal(r.availableShots.includes(kind),expected);const p=P.empty();p.completed=n-1;assert.equal(P.isUnlocked(p,kind),expected);}
});
test('daily objective rewards, perfect bonuses and consecutive-day streaks persist without duplicate payouts',()=>{
 const p=P.empty();const clear=n=>({kind:'clear',level:n,medals:3,targets:4,points:n*100,boss:n%10===0});
 const a=P.earnEngaged(p,[clear(1),clear(2),clear(3)],21000);assert.equal(a.dailyBonus,25);assert.equal(a.skill,3);assert.equal(p.daily.streak,1);assert.equal(P.earnEngaged(p,[clear(3)],21000).coins,0);
 assert.equal(P.earnEngaged(p,[clear(4),clear(5)],21001).dailyBonus,30);assert.equal(P.earnEngaged(p,[clear(6),clear(7)],21002).dailyBonus,35);assert.equal(p.daily.streak,3);
 const restored=P.normalize(JSON.parse(JSON.stringify(p)));assert.equal(restored.daily.streak,3);assert.equal(P.earnEngaged(restored,[clear(8)],21001).dailyBonus,0);assert.equal(P.earnEngaged(restored,[clear(9),clear(10)],21005).dailyBonus,25);assert.equal(restored.daily.streak,1);assert.equal(restored.guardianClears,1);assert.equal(P.normalize({version:2,completed:120}).guardianClears,1);
});

test('shared profile migrates legacy Rush, Campaign and Build saves without resetting any progress',()=>{
 const raw={version:2,completed:12,coins:100,levels:{guide:1,skin:1}},yard=[{type:'target',x:560,y:315}],data={[P.KEY]:JSON.stringify(raw),[P.CAMPAIGN_KEY]:JSON.stringify({1:3,2:2}),[P.YARD_KEY]:JSON.stringify(yard)};
 const storage={getItem:k=>data[k],setItem:(k,v)=>data[k]=v};const p=P.load(storage);
 assert.equal(p.completed,12);assert.equal(p.coins,100);assert.equal(p.levels.guide,1);assert.equal(p.skinEquipped,true);assert.equal(P.campaignCount(p),2);assert.equal(p.modes.campaign.checkpoint,3);assert.equal(JSON.stringify(p.modes.build.draft),JSON.stringify(yard));assert.equal(JSON.stringify(p.modes.build.saved),JSON.stringify(yard));
 assert.equal(P.campaignClear(p,3,3),11);assert.equal(P.campaignClear(p,3,3),0);assert.equal(p.completed,12);assert.equal(P.dailyBoardClear(p,21000,2),30);assert.equal(P.dailyBoardClear(p,21000,3),0);assert.equal(P.dailyBoardClear(p,21001,3),35);assert.equal(P.dailyBoardClear(p,21000,3),0);assert.equal(p.modes.daily.streak,2);assert.equal(P.campaignCount(p),3);P.buildResult(p,true,3);assert.equal(p.modes.build.clears,1);assert.equal(p.coins,176);
 p.modes.active='build';P.save(storage,p);assert.equal(JSON.stringify(P.load(storage)),JSON.stringify(p));assert.equal(P.load(storage).modes.active,'build');
});
test('Campaign progress unlocks shared gear while mode checkpoints remain isolated; daily boards are certified',()=>{
 const p=P.empty();for(let n=1;n<=34;n++)assert.equal(P.campaignClear(p,n,3),11);assert.equal(p.completed,0);assert.equal(P.accessLevel(p),34);assert.ok(P.isUnlocked(p,'pulse'));assert.ok(P.buy(p,'guide'));assert.ok(P.equipShot(p,'pulse'));
 const r=new Rush({evolution:true,stats:{...P.stats(p),unlockLevel:P.accessLevel(p)+1}});assert.ok(r.availableShots.includes('pulse'));assert.equal(r.level,1);assert.equal(P.campaignCount(p),34);
 const ids=new Set();for(let day=21000;day<21365;day++){const id=P.dailyBoardId(day);assert.ok(id>=2&&id<=100);ids.add(id);assert.ok(Y.certify(Y.levelFor(id)));}
 assert.ok(ids.size>=80);
});

// Gameplay feel regression: real early combo and physics-based aim preview.
require('./rushshot-fun.test.cjs');
require('./rushshot-prime-boss.test.cjs');

