const {test}=require('node:test'),assert=require('node:assert/strict');
const {Rush,director,isPrime,findHint,previewShot}=require('../games/your-engine-lab/rush.js');
const Y=require('../games/your-engine-lab/engine.js');
const primes=Array(10001).fill(true);primes[0]=primes[1]=false;for(let i=2;i*i<=10000;i++)if(primes[i])for(let j=i*i;j<=10000;j+=i)primes[j]=false;
test('independent sieve agrees on all level classifications; every prime clears in both journeys with real moving physics',()=>{
 let fights=0,shots=0;
 for(let n=1;n<=10000;n++){
  assert.equal(isPrime(n),primes[n]);assert.equal(director(n).primeBoss,primes[n]);
  if(!primes[n])continue;
  for(const genesis of [false,true]){
   const r=new Rush({startLevel:n,evolution:true,genesis,stats:{standard:true}}),b=r.engine.bodies.find(b=>b.primeBoss);
   assert.ok(b&&b.hp>=2);const pos={x:b.x,y:b.y};
   for(let t=0;t<60+n%180;t++)r.step();
   assert.ok(Math.hypot(b.x-pos.x,b.y-pos.y)>1);
   while(r.level===n&&!r.failed){
    let h=null;for(let t=0;t<1000&&!h;t++){if(r.ready&&t%12===0){const before=JSON.stringify(r);h=findHint(r);assert.equal(JSON.stringify(r),before);}if(!h)r.step();}
    const snapshot=JSON.stringify(r);assert.ok(h,'hint '+n);
    assert.ok(previewShot(r,h.angle,h.power,'normal',1200).length);assert.equal(JSON.stringify(r),snapshot);
    const phase=b.bossPhase;assert.ok(r.fire(h.angle,h.power));r.step();assert.notEqual(b.bossPhase,phase,'moves during shot');shots++;
    while(r.engine.shot&&r.level===n&&!r.failed)r.step();
   }
   assert.equal(r.failed,false,'failed '+n);assert.equal(r.level,n+1,'clear '+n);
   assert.ok(r.drain().some(e=>e.kind==='clear'&&e.primeBoss));fights++;
  }
 }
 assert.equal(fights,2458);console.log(fights+' prime boss wins; '+shots+' real shots');
});
test('boss cannot be cleared by waiting, retry starts fresh, and repeated misses exhaust ammo',()=>{
 const r=new Rush({startLevel:2,evolution:true,stats:{standard:true}});const b=r.engine.bodies.find(b=>b.primeBoss);
 for(let i=0;i<1200;i++)r.step();assert.equal(b.hp,2);assert.equal(r.level,2);
 while(!r.failed){while(!r.ready&&!r.failed)r.step();if(r.failed)break;assert.ok(r.fire(Math.PI,.1));while(r.engine.shot&&!r.failed)r.step();}
 assert.equal(r.ammo,0);assert.equal(r.level,2);
 const retry=new Rush({startLevel:2,evolution:true});assert.equal(retry.engine.bodies.find(b=>b.primeBoss).hp,2);assert.equal(retry.ammo,retry.ammoMax);
 assert.equal(Y.levelFor(2).name,'Split shot');
});
test('boss 67 has seven health, real shields, counterfire, enrage and a protected retry',()=>{
 const R=require('../games/your-engine-lab/rush.js'),r=new Rush({startLevel:67,evolution:true,stats:{standard:true}});
 const b=r.engine.bodies.find(b=>b.primeBoss);assert.equal(b.hp,7);
 assert.ok(R.bossDifficulty(67).health>R.bossDifficulty(23).health);
 // Prove shield and piercing rules through actual engine damage handling.
 b.bossAge=b.bossShieldPeriod-1;assert.ok(R.bossShielded(b));
 r.engine.launch(105,315,1440,0);r.engine.weapon='normal';r.engine.break(b,1000);assert.equal(b.hp,7);
 assert.ok(r.engine.drain().some(e=>e.kind==='bossShield'));
 r.engine.launch(105,315,1440,0);r.engine.weapon='pierce';r.engine.break(b,1000);assert.equal(b.hp,6);
 r.engine.break(b,1000);assert.equal(b.hp,6,'pierce cannot double hit the boss');
 b.bossAge=0;r.engine.launch(105,315,1440,0);r.engine.weapon='heavy';r.engine.break(b,1000);assert.equal(b.hp,4,'heavy uses two ammo for two health');
 r.engine.break(b,1000);assert.equal(b.hp,4,'heavy cannot repeatedly damage on one volley');
 // A real missed shot launches counterfire; idling without firing never injures the player.
 const miss=new Rush({startLevel:67,evolution:true,stats:{standard:true}});for(let i=0;i<600;i++)miss.step();assert.equal(miss.engine.integrity,4);
 for(let expected=3;expected>=0;expected--){
  for(let i=0;!miss.ready&&i<1000;i++)miss.step();assert.ok(miss.fire(-1.39,.1));
  for(let i=0;i<1000&&miss.engine.integrity>expected;i++)miss.step();
  assert.equal(miss.engine.integrity,expected);assert.ok(miss.drain().some(e=>e.kind==='counterHit'));
 }
 assert.equal(miss.failed,true);assert.ok(miss.ammo>0,'counterfire can actually defeat the player before ammo runs out');
 const intercepted=new Rush({startLevel:67,evolution:true,stats:{standard:true}});for(let i=0;i<600;i++)intercepted.step();assert.ok(intercepted.fire(Math.PI,.1));for(let i=0;i<1000&&(intercepted.engine.shot||intercepted.engine.counter);i++)intercepted.step();assert.equal(intercepted.engine.integrity,4);assert.ok(intercepted.drain().some(e=>e.kind==='counterBlocked'));
 const retry=new Rush({startLevel:67,evolution:true,stats:{standard:true}});assert.equal(retry.engine.integrity,4);
 let shots=0,previous=retry.engine.bodies[0].hp;
 while(retry.level===67&&!retry.failed){
  let h=null;for(let t=0;t<1000&&!h;t++){if(retry.ready&&t%12===0)h=findHint(retry);if(!h)retry.step();}assert.ok(h);
  const boss=retry.engine.bodies[0],before=boss.bossPhase;assert.ok(retry.fire(h.angle,1));retry.step();
  if(previous<=3)assert.ok(boss.bossPhase<before,'direction reverses during enrage');
  while(retry.engine.shot&&retry.level===67&&!retry.failed)retry.step();shots++;previous--;
 }
 assert.equal(retry.level,68);assert.equal(shots,7);assert.equal(retry.failed,false);
});
test('boss bounties scale and are credited once per accepted first clear',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),sandbox={module:{exports:{}}};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../games/your-engine-lab/app.js'),'utf8').split('/* RUSH application */')[0],sandbox);const P=sandbox.module.exports;
 const R=require('../games/your-engine-lab/rush.js');for(let n=2;n<=10000;n++)if(R.isPrime(n)){assert.equal(P.bossReward(n),R.bossDifficulty(n).bonus);assert.equal(P.bossReward(n,true),R.bossDifficulty(n,true).bonus);}
 const p=P.empty();p.completed=66;const event={kind:'clear',level:67,medals:3,points:100,targets:1,primeBoss:true,boss:true};const result=P.earnEngaged(p,[event],21000);
 assert.equal(result.bossBonus,27);assert.equal(p.primeBossClears,1);assert.equal(p.coins,P.payout(67)+27+3);assert.equal(P.earnEngaged(p,[event],21000).coins,0);
 assert.equal(P.bossReward(68),0);
});


test('Level 31 remains the original benchmark; first eight new encounters have distinct tactics',()=>{
 const R=require('../games/your-engine-lab/rush.js'),a=new Rush({startLevel:31,evolution:true});
 assert.equal(a.engine.bodies.find(b=>b.primeBoss).hp,5);
 assert.equal(a.board.bossDifficulty.tactic,null);
 assert.equal(a.board.shots,9);
 assert.deepEqual([37,41,43,47,53,59,61,67].map(n=>R.bossDifficulty(n).tactic.name),
 ['Blitz','Bulwark','Crossfire','Ambush','Rampage','Ironclad','Phantom','Champion']);
 assert.ok(R.bossDifficulty(41).shieldClosed>R.bossDifficulty(37).shieldClosed);
 assert.ok(R.bossDifficulty(59).shieldClosed>R.bossDifficulty(53).shieldClosed);
 assert.ok(R.bossDifficulty(37).tactic.charge<.72);
});
test('curved counterfire actually moves off the direct line and reaches launcher; pulse costs three rounds',()=>{
 const r=new Rush({startLevel:43,evolution:true,stats:{standard:true}});
 assert.ok(r.fire(-1.39,.1));
 for(let i=0;i<200&&r.engine.counter?.state!=='flight';i++)r.step();
 const c=r.engine.counter;assert.equal(c.state,'flight');assert.notEqual(c.curve,0);
 for(let i=0;i<50;i++)r.step();
 const t=c.flightAge/c.duration;
 assert.ok(Math.abs(c.y-(c.startY+(315-c.startY)*t))>10);
 for(let i=0;i<400&&r.engine.integrity===4;i++)r.step();assert.equal(r.engine.integrity,3);
 const p=new Rush({startLevel:37,evolution:true}),b=p.engine.bodies.find(b=>b.primeBoss);
 const ammo=p.ammo;assert.ok(p.fire(0,1,'pulse'));assert.equal(p.ammo,ammo-3);
 p.engine.break(b,1000);assert.equal(b.hp,3);
 p.engine.break(b,1000);assert.equal(b.hp,3);
 assert.equal(p.engine.counter,null);
});


test('boss follow-ups are ready on impact without magazine or cooldown delay',()=>{
 const R=require('../games/your-engine-lab/rush.js'),r=new Rush({startLevel:31,evolution:true});
 const boss=r.engine.bodies.find(b=>b.primeBoss);
 for(let hit=0;hit<3;hit++){
  let hint=null;for(let i=0;i<1000&&!hint;i++){if(r.ready&&i%12===0)hint=R.findHint(r);if(!hint)r.step();}
  assert.ok(hint);const ammo=r.ammo,hp=boss.hp;assert.ok(r.fire(hint.angle,hint.power));
  for(let i=0;i<300&&boss.hp===hp;i++)r.step();
  assert.equal(boss.hp,hp-1);assert.equal(r.ammo,ammo-1);
  assert.equal(r.engine.shot,null);assert.equal(r.reloading,false);assert.equal(r.ready,true);
 }
 assert.ok(!r.drain().some(e=>e.kind==='reload'));
});
test('follow-up while shield counterfire is active does not cancel or restart the attack',()=>{
 const r=new Rush({startLevel:31,evolution:true}),boss=r.engine.bodies.find(b=>b.primeBoss);
 assert.ok(r.fire(0,1));const counter=r.engine.counter;boss.bossAge=boss.bossShieldPeriod-1;
 r.engine.break(boss,1000);assert.ok(r.engine.drain().some(e=>e.kind==='bossShield'));
 r.step();assert.equal(r.ready,true);assert.equal(r.engine.counter,counter);
 const age=counter.age,ammo=r.ammo;assert.ok(r.fire(0,1));assert.equal(r.engine.counter,counter);assert.equal(counter.age,age);assert.equal(r.ammo,ammo-1);
});


test('every prime in both journeys accepts immediate overlapping shots without resetting counterfire',()=>{
 let fights=0;
 for(let n=2;n<=10000;n++)if(primes[n])for(const genesis of [false,true]){
  const r=new Rush({startLevel:n,evolution:true,genesis,stats:{standard:true}}),ammo=r.ammo,tick=r.tick;
  assert.ok(r.fire(-.9,.2),'first launch '+n);
  const c=r.engine.counter,first=r.engine.bodies.find(b=>b.type==='striker');
  assert.equal(r.ready,true,'ready during first flight '+n);assert.ok(r.fire(.9,.2),'follow-up '+n);
  const active=r.engine.bodies.filter(b=>b.type==='striker'&&!b.dead);
  assert.equal(active.length,2);assert.ok(active.includes(first));assert.notEqual(active[0].volleyId,active[1].volleyId);
  assert.equal(r.ammo,ammo-2);assert.equal(r.tick,tick);assert.equal(r.engine.counter,c);assert.equal(r.reloading,false);
  fights++;
 }
 assert.equal(fights,2458);console.log(fights+' boss arenas passed immediate overlapping fire');
});
test('overlapping heavy and standard volleys retain their own damage and retire independently',()=>{
 const r=new Rush({startLevel:67,evolution:true}),boss=r.engine.bodies.find(b=>b.primeBoss);
 assert.ok(r.fire(0,1,'heavy'));const heavy=r.engine.bodies.find(b=>b.type==='striker');
 assert.ok(r.fire(.1,1));const normal=r.engine.bodies.find(b=>b.type==='striker'&&b!==heavy);
 const hp=boss.hp;r.engine.break(boss,1000,heavy);assert.equal(boss.hp,hp-2);assert.equal(heavy.dead,true);assert.equal(normal.dead,false);
 r.engine.break(boss,1000,heavy);assert.equal(boss.hp,hp-2);
 r.engine.break(boss,1000,normal);assert.equal(boss.hp,hp-3);assert.equal(normal.dead,true);
});

test('every boss supports two overlapping real shots and resolves combat without extra ammo or damage leaks',()=>{
 let battles=0,shots=0;
 for(let n=2;n<=10000;n++)if(primes[n])for(const genesis of [false,true]){
  const r=new Rush({startLevel:n,evolution:true,genesis,stats:{standard:true}});
  assert.ok(r.fire(-.9,.2));shots++;for(let i=0;i<12;i++)r.step();assert.ok(r.ready);
  const first=r.engine.bodies.find(b=>b.type==='striker');assert.ok(first);
  assert.ok(r.fire(.9,.2));shots++;assert.ok(r.engine.bodies.includes(first));
  for(let i=0;i<400&&(r.engine.shot||r.engine.counter)&&!r.failed;i++)r.step();
  assert.ok(r.engine.integrity>=0&&r.engine.integrity<=4);assert.equal(r.ammo,r.ammoMax-2);
  assert.ok(!r.failed);assert.ok(r.ready);battles++;
 }
 assert.equal(battles,2458);assert.equal(shots,4916);
 console.log(battles+' boss arenas; '+shots+' real overlapping shots');
});


test('Campaign has a single-level independent boss at all 1229 prime levels; real standard-shot clears',()=>{
 const R=require('../games/your-engine-lab/rush.js'),fs=require('node:fs'),vm=require('node:vm'),box={module:{exports:{}}};vm.createContext(box);vm.runInContext(fs.readFileSync(require.resolve('../games/your-engine-lab/app.js'),'utf8').split('/* RUSH application */')[0],box);const P=box.module.exports,p=P.empty();let clears=0,shots=0;
 for(let n=1;n<=10000;n++){
  if(!primes[n]){assert.equal(Y.levelFor(n).primeBoss,undefined);P.campaignClear(p,n,3);continue;}
  const r=new Rush({startLevel:n,singleLevel:true,stats:{standard:true}});assert.ok(r.board.primeBoss);assert.deepEqual(r.availableShots,['normal']);assert.ok(!r.canFire('heavy'));
  while(!r.complete&&!r.failed){let h;for(let t=0;t<1000&&!h;t++){if(r.ready&&t%12===0)h=R.findHint(r);if(!h)r.step();}assert.ok(h,'Campaign hint '+n);assert.ok(r.fire(h.angle,h.power));shots++;while(r.engine.shot&&!r.complete&&!r.failed)r.step();}
  assert.ok(r.complete&&!r.failed,'Campaign clear '+n);assert.equal(r.level,n);assert.equal(r.engine.remaining,0);
  const clear=r.drain().find(e=>e.kind==='clear');assert.equal(clear.level,n);assert.ok(clear.primeBoss);const before=p.coins;assert.ok(P.campaignBossClear(p,n,clear.medals)>0);assert.equal(P.campaignBossClear(p,n,clear.medals),0);assert.ok(p.coins>before);clears++;
 }
 assert.equal(clears,1229);assert.equal(P.campaignCount(p),10000);assert.equal(Object.keys(p.modes.campaign.bossRecords).length,1229);assert.equal(p.completed,0);assert.equal(p.genesisCompleted,0);assert.equal(p.primeBossClears,0);assert.equal(p.modes.daily.clears,0);assert.equal(p.modes.build.clears,0);console.log(clears+' Campaign boss wins; '+shots+' real standard shots');
});
test('existing Campaign saves preserve progress; boss rewards are independent and cannot be farmed',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),box={module:{exports:{}}};vm.createContext(box);vm.runInContext(fs.readFileSync(require.resolve('../games/your-engine-lab/app.js'),'utf8').split('/* RUSH application */')[0],box);const P=box.module.exports,p=P.empty();P.campaignClear(p,1,3);P.campaignClear(p,2,3);const clean=P.normalize(p);assert.equal(clean.modes.campaign.records[2],3);assert.equal(Object.keys(clean.modes.campaign.bossRecords).length,0);assert.equal(P.campaignBossClear(clean,2,3),P.bossReward(2));assert.equal(P.campaignBossClear(clean,2,3),0);assert.equal(P.campaignBossClear(clean,7,3),0);assert.equal(P.normalize(clean).modes.campaign.bossRecords[2],3);assert.equal(clean.completed,0);assert.equal(clean.genesisCompleted,0);assert.equal(clean.modes.daily.clears,0);assert.equal(clean.modes.build.clears,0);
});
