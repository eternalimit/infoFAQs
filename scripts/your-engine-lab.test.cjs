const {test}=require('node:test'), assert=require('node:assert/strict'), {Engine}=require('../games/your-engine-lab/engine.js');
function run(e,s=4){for(let i=0;i<s*120;i++)e.step(1/120);}
test('a striker transfers momentum and removes a target when impact passes threshold',()=>{let e=new Engine();e.add('target',450,315);e.launch(105,315,1300,0);run(e,2);assert.equal(e.score,1);assert.equal(e.remaining,0);assert.ok(e.drain().some(x=>x.kind==='hit'));});
test('a barrel produces a physical reaction and chained destructible targets',()=>{let e=new Engine();e.add('barrel',535,315);e.add('barrel',600,315);e.add('target',570,255);e.add('target',665,315);e.launch(105,315,1300,0);run(e,3);assert.equal(e.score,2);assert.equal(e.remaining,0);assert.equal(e.drain().filter(x=>x.kind==='blast').length,2);assert.ok(e.chain>=4);});
test('immovable wall stays at its original coordinate and striker rebounds',()=>{let e=new Engine();let b=e.add('wall',300,315);let a=e.launch(105,315,1300,0);run(e,.25);assert.equal(b.x,300);assert.equal(b.y,315);assert.ok(a.vx<0);});
test('reset restores initial state',()=>{let e=new Engine();e.add('target',450,315);e.launch(105,315,1300,0);run(e,2);assert.equal(e.score,1);e.reset([{type:'target',x:450,y:315}]);assert.equal(e.score,0);assert.equal(e.remaining,1);assert.equal(e.chain,0);assert.equal(e.events.length,0);});
test('damping and boundaries prevent runaway motion',()=>{let e=new Engine();let a=e.launch(105,315,-1500,-1000);run(e,12);assert.ok(a.x>=44&&a.x<=916&&a.y>=115&&a.y<=507);assert.equal(e.moving,false);});
const {LEVEL_COUNT,TYPES,levelFor,certify,fireVerified}=require('../games/your-engine-lab/engine.js');
test('10,000 unique deterministic levels are within bounds and independently replay to a win', {timeout:180000},()=>{
 const seen=new Set(),bands=Array.from({length:10},()=>({targets:0,obstacles:0,bank:0,spare:0}));
 for(let n=1;n<=LEVEL_COUNT;n++){
  const l=levelFor(n);assert.ok(l,'level '+n);assert.equal(l.id,n);assert.equal(l.chapter,Math.ceil(n/100));
  const key=l.objects.map(o=>[o.type,o.x,o.y].join(':')).sort().join('|');assert.ok(!seen.has(key),'duplicate '+n);seen.add(key);
  for(let i=0;i<l.objects.length;i++){let a=l.objects[i];assert.ok(a.x>=240&&a.x<=885&&a.y>=125&&a.y<=500);for(let j=0;j<i;j++){let b=l.objects[j];assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=TYPES[a.type].r+TYPES[b.type].r);}}
  const sol=certify(l);assert.ok(sol&&sol.length<=l.shots,'unsolved '+n);
  const e=new Engine();e.reset(l.objects);for(const [a,p] of sol){assert.ok(Math.abs(a)<Math.PI/2);fireVerified(e,a,p);}assert.equal(e.remaining,0,'replay '+n);
  const b=bands[l.band];b.targets+=l.objects.filter(o=>o.type==='target').length;b.obstacles+=l.objects.filter(o=>['wall','crate'].includes(o.type)).length;b.bank+=l.goals.some(g=>g.bank!==null);b.spare+=l.shots-l.par;
 }
 assert.equal(seen.size,10000);for(let i=1;i<10;i++){assert.ok(bands[i].targets>=bands[i-1].targets*.98);assert.ok(bands[i].obstacles>bands[i-1].obstacles);assert.ok(bands[i].spare<=bands[i-1].spare);}
 assert.ok(bands.slice(3).every(b=>b.bank>0));assert.deepEqual(levelFor(10000),levelFor(10000));assert.throws(()=>levelFor(0));assert.throws(()=>levelFor(10001));console.log('Campaign audit: '+JSON.stringify(bands));
});
