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
    for(let t=0;!r.ready&&t<700;t++)r.step();
    const snapshot=JSON.stringify(r),h=findHint(r);assert.ok(h,'hint '+n);assert.equal(JSON.stringify(r),snapshot);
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
