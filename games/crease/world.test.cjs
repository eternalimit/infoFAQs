const test=require('node:test'),assert=require('node:assert/strict'),W=require('./world.js'),S=require('./storage.js'),Y=require('./rushshot-original.js');
const make=()=>new W.World(W.initial('test-seed','test-run'));
const activate=w=>{while(w.s.phase==='approach')w.advance();};
const hit=(w,b)=>{assert.ok(w.fire(Math.atan2(b.y-W.CENTER,b.x-W.CENTER)));const n=w.s.wave;for(let t=0;t<150&&w.s.wave===n;t++)w.advance();};
test('all 10,000 original seeded layouts become deterministic radial wave recipes',()=>{
 let count=0;
 for(let i=1;i<=10000;i++){
  const r=W.recipe('seed',i),b=Y.levelFor(i);
  assert.equal(r.items.length,b.objects.length);assert.equal(r.items.filter(o=>o.type==='armored').length,b.objects.filter(o=>o.type==='armored').length);
  assert.equal(new Set(r.items.map(o=>o.key)).size,r.items.length);assert.deepEqual(r,W.recipe('seed',i));
  for(let j=0;j<r.items.length;j++){const a=r.items[j],p=W.located(a,W.RADIUS);assert.ok(Math.abs(Math.hypot(p.x-W.CENTER,p.y-W.CENTER)+a.offset-W.RADIUS)<1e-8);if(j>0){const q=W.located(r.items[j-1],W.RADIUS);assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>a.offset+r.items[j-1].offset);}}
  count+=r.items.length;
 }
 assert.equal(W.recipe('seed',10001).level,1);assert.equal(W.recipe('seed',10001).cycle,1);assert.notDeepEqual(W.recipe('seed',1).items,W.recipe('seed2',1).items);console.log('verified recipes: 10000, objects:',count);
});
test('outside approach has no active physics; it activates exactly at crease radius',()=>{
 const w=make();assert.equal(w.prepared.length,W.PREPARED);assert.equal(w.engine.bodies.length,0);assert.equal(w.fire(0),false);assert.throws(()=>w.activate(),/not reached/);
 while(w.s.radius-W.RADIUS>W.DT*185){w.advance();assert.equal(w.engine.bodies.length,0);assert.equal(w.pending.length,0);}
 activate(w);assert.equal(w.s.radius,W.RADIUS);assert.equal(w.engine.bodies.length,1);assert.equal(w.s.wave,1);
 for(let i=0;i<1200;i++)w.advance();assert.equal(w.s.wave,1);
});
test('real Rushshot collision destroys the diameter and releases next wave; no destroyed physical object persisted',()=>{
 const w=make();activate(w);hit(w,w.engine.bodies[0]);assert.equal(w.s.wave,2);assert.equal(w.s.phase,'approach');assert.equal(w.snapshot().bodies.length,0);
 const e=w.takeEvents();assert.equal(e.length,1);assert.equal(e[0].kind,'destroyed');assert.ok(e[0].impact>225);assert.equal(e[0].entity,'1:0');assert.ok(!('x' in e[0]));assert.equal(w.prepared[0].wave,2);assert.ok(w.s.radius>W.RADIUS);
 const restored=new W.World(w.snapshot());assert.deepEqual(restored.snapshot(),w.snapshot());assert.equal(restored.pending.length,0);
});
test('actual collisions on 300 continuous waves, no arbitrary clear, conservation of source IDs',()=>{
 const w=make();let destroyed=0,shots=0;const ids=new Set();
 for(let wave=1;wave<=300;wave++){
  activate(w);const expected=w.current.items.filter(i=>Object.hasOwn(W.MATERIAL,i.type)).length;
  for(let tries=0;tries<100&&w.s.wave===wave;tries++){
   const targets=w.engine.bodies.filter(b=>Object.hasOwn(W.MATERIAL,b.type)).sort((a,b)=>Math.hypot(a.x-W.CENTER,a.y-W.CENTER)-Math.hypot(b.x-W.CENTER,b.y-W.CENTER));
   const b=targets[tries%targets.length];assert.ok(w.fire(Math.atan2(b.y-W.CENTER,b.x-W.CENTER)+(tries>20?Math.sin(tries)*.05:0)));shots++;
   for(let i=0;i<150&&w.s.wave===wave;i++)w.advance();
  }
  assert.equal(w.s.wave,wave+1,'wave '+wave+' did not clear');
  const events=w.takeEvents();assert.equal(events.length,expected,'wave '+wave+' event conservation');
  for(const e of events){assert.ok(!ids.has(e.id));ids.add(e.id);assert.equal(S.normalize(e).quantity,1);destroyed++;}w.takeEffects();
  assert.equal(w.snapshot().bodies.length,0);assert.equal(w.prepared.length,3);
 }
 console.log('replayed 300 waves:',shots,'real shots;',destroyed,'distinct destruction receipts');
});
test('warehouse receipt, transfer and goods issue conserve quantity and immutable lineage',()=>{
 const w=make();activate(w);hit(w,w.engine.bodies[0]);const e=w.takeEvents()[0],row=S.normalize(e),p=S.receipt(row);assert.equal(p.quantity,1);assert.equal(p.sourceEvent,e.id);assert.equal(p.sourceEntity,e.entity);
 assert.throws(()=>S.issue(p,1),/Invalid/);const stock=S.transfer(p,'STOCK');assert.equal(stock.quantity,p.quantity);const consumed=S.issue(stock,1);assert.equal(consumed.quantity,0);assert.equal(consumed.sourceEvent,p.sourceEvent);assert.throws(()=>S.issue(consumed,1),/Invalid/);
 assert.throws(()=>S.normalize({...e,id:'fake'}),/Invalid/);assert.throws(()=>S.normalize({...e,objectType:'wall'}),/Invalid/);
});
test('save active moving bodies and armor state exactly; restore without replaying destroyed entities',()=>{
 const w=make();activate(w);w.fire(0);for(let i=0;i<20;i++)w.advance();const snap=w.snapshot(),restored=new W.World(snap);assert.deepEqual(restored.snapshot(),snap);for(let i=0;i<90;i++){w.advance();restored.advance();}assert.deepEqual(restored.snapshot(),w.snapshot());
});
if(process.env.CREASE_FULL_REPLAY==='1')test('every source level independently clears through actual collisions with seeded radial placement',{timeout:540000},()=>{
 const summary={waves:0,shots:0,destroyed:0};
 for(let n=1;n<=10000;n++){
  const state=W.initial('release-echo','run');state.wave=n;const w=new W.World(state);activate(w);
  const expected=w.remaining;
  for(let tries=0;tries<240&&w.s.wave===n;tries++){
   const objs=w.engine.bodies.filter(b=>Object.hasOwn(W.MATERIAL,b.type)).sort((a,b)=>Math.hypot(a.x-W.CENTER,a.y-W.CENTER)-Math.hypot(b.x-W.CENTER,b.y-W.CENTER));
   const b=objs[tries%objs.length];if(w.fire(Math.atan2(b.y-W.CENTER,b.x-W.CENTER)+(tries>20?Math.sin(tries)*.05:0)))summary.shots++;
   for(let i=0;i<150&&w.s.wave===n;i++)w.advance();
  }
  assert.equal(w.s.wave,n+1,'wave '+n+' did not clear');summary.waves++;
  const events=w.takeEvents();assert.equal(events.length,expected,'event conservation at '+n);assert.equal(new Set(events.map(e=>e.id)).size,expected);summary.destroyed+=events.length;
  if(n%1000===0)console.log('FULL REPLAY',JSON.stringify(summary));
 }
});
