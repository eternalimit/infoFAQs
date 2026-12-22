const {test}=require('node:test'),assert=require('node:assert/strict'),Y=require('../games/rushshot-multi/engine.js'),R=require('../games/rushshot-multi/rush.js');
const settle=e=>{let n=0;while(e.shot&&n++<800){e.advanceShot();e.drain();}assert(n<800);};
test('all 10,000 boards retain a finite-ammo certified route with multi enabled',()=>{let shots=0;for(let n=1;n<=10000;n++){const b=Y.levelFor(n),route=Y.certify(b);assert(route,'certified board '+n);const e=new Y.Engine();e.reset(b.objects);e.configureBattery(n);for(const [a,p] of route){if(!e.remaining)break;e.launchCannon(e.battery[0],a,p);shots++;settle(e);}assert.equal(e.remaining,0,'board '+n);assert(route.length<=b.shots);assert(e.battery.length>=3);}console.log('10,000 finite-ammo wins; '+shots+' cannon shots');});
test('each of 10,000 levels spawns two separate flanking volleys and advances the live physics',()=>{let hits=0;for(let n=1;n<=10000;n++){const b=Y.levelFor(n),e=new Y.Engine();e.reset(b.objects);e.configureBattery(n);const target=e.bodies.find(x=>Y.isTarget(x.type));for(const i of [1,2]){const p=e.battery[i];e.launchCannon(p,Math.atan2(target.y-p.y,target.x-p.x),1);}const balls=e.bodies.filter(x=>x.type==='striker');assert.equal(balls.length,2);assert.equal(new Set(balls.map(x=>x.volleyId)).size,2);assert.notEqual(balls[0].y,balls[1].y);for(let t=0;t<120;t++)e.step(R.DT);hits+=e.drain().filter(x=>x.kind==='hit').length;assert(e.bodies.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)));}assert(hits>0);console.log('20,000 flanking launches, '+hits+' collisions');});
test('ten types have real behavior, cooldowns, finite ammo, boss counter targets selected pad',()=>{assert.equal(Object.keys(Y.CANNONS).length,10);for(const type of Object.keys(Y.CANNONS)){const s=new R.Rush({startLevel:31,evolution:true,multi:true});const p=s.engine.battery[1];p.type=type;assert(R.fireFrom(s,1,.2,1));assert(!R.fireFrom(s,1,.2,1));assert.equal(s.ammo,s.ammoMax-1);assert.equal(s.engine.counter.targetY,p.y);assert(R.canFireFrom(s,2));assert(R.fireFrom(s,2,-.2,1));for(let t=0;t<190;t++)s.step();assert(s.ammo>=0);assert(s.engine.bodies.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)));}const s=new R.Rush({startLevel:3000,evolution:true,multi:true});assert.equal(s.engine.battery.length,6);while(s.ammo){let found=false;for(let i=0;i<s.engine.battery.length;i++)if(R.fireFrom(s,i,0,1)){found=true;break;}if(!found)s.step();if(s.failed||s.complete)break;}assert(s.ammo>=0);});
test('gravity gathers, mortar bursts, scatter and twin generate separate projectiles, plasma penetrates',()=>{for(const type of ['gravity','mortar','scatter','twin','plasma']){const e=new Y.Engine();e.reset([{type:'target',x:450,y:315},{type:'target',x:515,y:315}]);e.configureBattery(1);e.battery[0].type=type;e.launchCannon(e.battery[0],0,1);if(type==='scatter'||type==='twin')assert.equal(e.bodies.filter(x=>x.type==='striker').length,type==='scatter'?5:2);for(let t=0;t<150;t++)e.step(R.DT);if(type==='gravity')assert(e.drain().some(x=>x.kind==='gravity'));if(type==='mortar'||type==='plasma')assert(e.remaining<2);}});
test('mastery, custom and nonstop sessions retain independent batteries',()=>{for(const n of [12,24,100,1000,3000,9999,10000]){const s=new R.Rush({startLevel:n,evolution:true,multi:true,nonstop:true});assert(R.fireFrom(s,1,0,1));assert(R.fireFrom(s,2,0,1));for(let t=0;t<200;t++)s.step();assert(s.ammo<=s.ammoMax);}const s=new R.ArenaSession([{type:'target',x:700,y:315}],{multi:true,ammo:2});assert(R.fireFrom(s,1,0,1));assert(R.fireFrom(s,2,0,1));assert(!R.fireFrom(s,0,0,1));assert.equal(s.ammo,0);});
test('every real prime boss and mastery level accepts independent pad launches in Rush and Genesis',()=>{let fights=0,masteries=0;for(let n=1;n<=10000;n++){if(!R.isPrime(n)&&!R.isMastery(n))continue;for(const genesis of [false,true]){const r=new R.Rush({startLevel:n,evolution:true,genesis,multi:true,stats:{standard:true}});const ammo=r.ammo,tick=r.tick;assert(R.fireFrom(r,1,.2,.5));const counter=r.engine.counter;assert(R.fireFrom(r,2,-.2,.5));assert.equal(r.ammo,ammo-2);assert.equal(r.tick,tick);assert.equal(r.engine.counter,counter);assert.equal(new Set(r.engine.bodies.filter(b=>b.type==='striker').map(b=>b.volleyId)).size,2);if(r.board.primeBoss)fights++;else masteries++;for(let t=0;t<60;t++)r.step();assert(r.engine.integrity>=0&&r.engine.integrity<=4);}}assert.equal(fights,2458);console.log(fights+' boss arenas and '+masteries+' mastery arenas with independent cannon launches');});

test('Rush and Genesis have a fixed shared wave allowance, no mid-wave refill, and explicit failure',()=>{
 for(const genesis of [false,true]){
  const r=new R.Rush({evolution:true,genesis,multi:true,nonstop:false});
  const allowance=r.ammoMax;
  assert.equal(r.ammo,allowance);
  assert(R.fireFrom(r,0,Math.PI/2,.1));
  assert.equal(r.ammo,allowance-1);
  // Changing upgrade stats must not refill an active wave either.
  r.configure({capacity:18});
  assert.equal(r.ammoMax,allowance);
  assert.equal(r.ammo,allowance-1);
  for(let t=0;t<800;t++)r.step();
  assert.equal(r.level,1);assert.equal(r.ammo,allowance-1);
  assert(R.fireFrom(r,0,-Math.PI/2,.1));
  assert.equal(r.ammo,0);
  assert(!R.fireFrom(r,1,0,1));assert(!r.canFire());
  for(let t=0;t<1600;t++)r.step();
  assert.equal(r.level,1);assert.equal(r.ammo,0);assert(r.failed);
  assert.equal(r.drain().filter(e=>e.kind==='failed'&&e.reason==='ammo').length,1);
  const retry=new R.Rush({evolution:true,genesis,multi:true,nonstop:false});
  assert(R.fireFrom(retry,0,0,1));
  for(let t=0;t<800&&retry.level===1;t++)retry.step();
  assert.equal(retry.level,2);assert.equal(retry.ammo,retry.ammoMax);assert.equal(retry.spent,0);
  assert.equal(retry.engine.bodies.filter(b=>b.type==='striker').length,0);
 }
});
