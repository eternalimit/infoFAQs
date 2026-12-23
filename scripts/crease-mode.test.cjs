const test=require('node:test'),assert=require('node:assert/strict'),Y=require('../games/your-engine-lab/engine.js'),R=require('../games/your-engine-lab/rush.js');
const ready=r=>{let i=0;while(r.incoming&&i++<600)r.step();assert.equal(r.incoming,null);};
const advance=(r,n=120)=>{for(let i=0;i<n&&!r.failed&&!r.complete;i++)r.step();};
test('Crease uses original Rush and a fixed launcher; only approaching wave is inactive',()=>{
 const r=new R.Rush({evolution:true,crease:true,seed:'test'});assert.equal(r.wave,1);assert.equal(r.engine.bodies.length,0);assert.equal(r.future.length,2);assert.equal(r.canFire(),false);
 const outside=r.incoming.radius;advance(r,10);assert.ok(r.incoming.radius<outside);assert.equal(r.engine.bodies.length,0);ready(r);
 assert.equal(r.engine.crease.x,480);assert.equal(r.engine.crease.y,315);const b=r.engine.bodies[0],old={x:b.x,y:b.y};advance(r,30);assert.ok(Math.hypot(b.x-old.x,b.y-old.y)>2);assert.equal(r.wave,1);
 const a=Math.atan2(b.y-315,b.x-480)+.018;assert.ok(r.fire(a,1));assert.equal(r.engine.bodies.find(b=>b.type==='striker').x,480);for(let i=0;i<300&&r.wave===1;i++)r.step();
 assert.equal(r.wave,2);assert.ok(r.incoming);const events=r.drain(),destruction=events.filter(e=>e.kind==='break');assert.equal(destruction.length,1);assert.equal(destruction[0].sourceEntity,'1:1');assert.equal(events.filter(e=>e.kind==='clear').length,1);
});
test('every selected prime has the original boss health, shield and attack flags and moves inside the crease',()=>{
 for(const n of [2,3,5,11,31,53,101,257,1009,9973]){
  const r=new R.Rush({startLevel:n,evolution:true,crease:true,seed:'boss'});assert.ok(r.board.primeBoss);ready(r);const b=r.engine.bodies.find(b=>b.primeBoss),d=R.bossDifficulty(n);assert.equal(b.hp,d.health);assert.equal(b.bossShield,d.shield);assert.equal(b.bossAttack,d.attack);
  const old={x:b.x,y:b.y};advance(r,90);assert.ok(Math.hypot(b.x-old.x,b.y-old.y)>1);assert.ok(Math.hypot(b.x-480,b.y-315)+b.r<=r.engine.crease.radius);assert.equal(r.wave,n);
 }
});
test('real first boss defeated using existing heavy shots and correct launcher',()=>{
 const r=new R.Rush({startLevel:2,evolution:true,crease:true,seed:'boss',stats:{unlockLevel:2}});ready(r);
 let shots=0;for(let i=0;i<1000&&r.wave===2&&!r.failed;i++){if(r.canFire('heavy')){const b=r.engine.bodies.find(b=>b.primeBoss);const t=(Math.hypot(b.x-480,b.y-315)-b.r-15)/1100,p=b.bossPhase+t*b.bossSpeed;const x=b.bossX+Math.cos(p)*b.bossRX,y=b.bossY+Math.sin(p)*b.bossRY;r.fire(Math.atan2(y-315,x-480),1,'heavy');shots++;}r.step();}
 assert.equal(r.wave,3);assert.ok(shots>0);assert.ok(r.drain().some(e=>e.kind==='clear'&&e.primeBoss));
});
test('circle containment, normal mode remains original origin and behavior',()=>{
 const c=new R.Rush({evolution:true,crease:true});ready(c);c.fire(Math.PI,1);for(let i=0;i<200;i++){c.step();for(const b of c.engine.bodies)assert.ok(Math.hypot(b.x-480,b.y-315)+b.r<=c.engine.crease.radius+1e-7);}
 const normal=new R.Rush({evolution:true});assert.equal(normal.crease,false);assert.equal(normal.incoming,undefined);assert.equal(normal.engine.bodies[0].x,Y.levelFor(1).objects[0].x);assert.ok(normal.fire(0,1));assert.equal(normal.engine.bodies.find(b=>b.type==='striker').x,105);
});
test('prepared levels deterministic and source type counts preserved; representative dense layouts fit',()=>{
 for(const n of [1,2,3,4,7,10,20,50,100,501,1000,1001,2500,5000,7500,9999,10000]){
  const a=new R.Rush({startLevel:n,evolution:true,crease:true,seed:'same'}),b=new R.Rush({startLevel:n,evolution:true,crease:true,seed:'same'});
  assert.deepEqual(a.incoming,b.incoming);assert.equal(a.incoming.bodies.length+a.incoming.devices.length,a.board.objects.length);assert.ok(a.future.length<=2);
  ready(a);const all=[...a.engine.bodies,...(a.engine.devices||[])];for(let i=0;i<all.length;i++){const x=all[i];assert.ok(Math.hypot(x.x-480,x.y-315)+x.r<=a.engine.crease.radius+1e-6);for(let j=0;j<i;j++){const y=all[j];assert.ok(Math.hypot(x.x-y.x,x.y-y.y)>=x.r+y.r-1e-6);}}
 }
});
test('attack boss counterfire targets center, not the old launcher on left',()=>{
 const r=new R.Rush({startLevel:31,evolution:true,crease:true,seed:'counter',stats:{unlockLevel:31}});ready(r);
 const b=r.engine.bodies.find(b=>b.primeBoss);assert.ok(b.bossAttack);const a=Math.atan2(b.y-315,b.x-480)+Math.PI/2;assert.ok(r.fire(a,1));let fired=false,hit=false;
 for(let i=0;i<360;i++){r.step();for(const e of r.drain()){if(e.kind==='counterLaunch')fired=true;if(e.kind==='counterHit'){assert.equal(e.x,480);assert.equal(e.y,315);hit=true;}}if(hit)break;}
 assert.ok(fired);assert.ok(hit||r.engine.counter===null);
});

test('Crease bosses enter without a jump, retain original path patterns, and roam inward in the playable radius',()=>{
 for(const n of [2,3,5,11,31,53,101,257,1009,9973]){
  const r=new R.Rush({startLevel:n,evolution:true,crease:true,seed:'smooth-entry'});ready(r);
  const b=r.engine.bodies.find(b=>b.primeBoss),p={x:b.x,y:b.y},boundary=r.engine.crease.radius;
  assert.equal(b.bossPattern,n%3);r.step();assert.ok(Math.hypot(b.x-p.x,b.y-p.y)<1,'visible activation jump at '+n);
  let min=Infinity,max=0;for(let i=0;i<2400;i++){r.step();const d=Math.hypot(b.x-480,b.y-315);min=Math.min(min,d);max=Math.max(max,d);assert.ok(d+b.r<=boundary+1e-6);assert.ok(d>=b.r+25);}
  assert.ok(max-min>40,'forced fixed-radius orbit at '+n);
  const original=new R.Rush({startLevel:n,evolution:true});const o=original.engine.bodies.find(b=>b.primeBoss);assert.equal(o.creaseBossEntry,undefined);assert.equal(o.bossX,650);assert.equal(o.bossPattern,n%3);
 }
});
