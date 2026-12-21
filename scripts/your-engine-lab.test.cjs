const {test}=require('node:test'), assert=require('node:assert/strict'), {Engine}=require('../games/your-engine-lab/engine.js');
function run(e,s=4){for(let i=0;i<s*120;i++)e.step(1/120);}
test('a striker transfers momentum and removes a target when impact passes threshold',()=>{let e=new Engine();e.add('target',450,315);e.launch(105,315,1300,0);run(e,2);assert.equal(e.score,1);assert.equal(e.remaining,0);assert.ok(e.drain().some(x=>x.kind==='hit'));});
test('a barrel produces a physical reaction and chained destructible targets',()=>{let e=new Engine();e.add('barrel',535,315);e.add('barrel',600,315);e.add('target',570,255);e.add('target',665,315);e.launch(105,315,1300,0);run(e,3);assert.equal(e.score,2);assert.equal(e.remaining,0);assert.equal(e.drain().filter(x=>x.kind==='blast').length,2);assert.ok(e.chain>=4);});
test('immovable wall stays at its original coordinate and striker rebounds',()=>{let e=new Engine();let b=e.add('wall',300,315);let a=e.launch(105,315,1300,0);run(e,.25);assert.equal(b.x,300);assert.equal(b.y,315);assert.ok(a.vx<0);});
test('reset restores initial state',()=>{let e=new Engine();e.add('target',450,315);e.launch(105,315,1300,0);run(e,2);assert.equal(e.score,1);e.reset([{type:'target',x:450,y:315}]);assert.equal(e.score,0);assert.equal(e.remaining,1);assert.equal(e.chain,0);assert.equal(e.events.length,0);});
test('damping and boundaries prevent runaway motion',()=>{let e=new Engine();let a=e.launch(105,315,-1500,-1000);run(e,12);assert.ok(a.x>=44&&a.x<=916&&a.y>=115&&a.y<=507);assert.equal(e.moving,false);});
const {LEVEL_COUNT,TYPES,isTarget,levelFor,certify,fireVerified}=require('../games/your-engine-lab/engine.js');
test('armored target survives one hit, loses shield, then breaks on second impact',()=>{const e=new Engine();e.reset([{type:'armored',x:450,y:315}]);const b=e.bodies[0];e.break(b,500);assert.equal(e.score,0);assert.equal(e.remaining,1);assert.equal(b.hp,1);assert.equal(e.drain()[0].kind,'armor');e.break(b,500);assert.equal(e.score,0);e.launch(105,315,1000,0);e.break(b,500);e.step(1/120);assert.equal(e.score,1);assert.equal(e.remaining,0);});
test('all 10,000 unique levels replay to a win; every chapter contains ten mechanical challenges', {timeout:240000},()=>{
 const seen=new Set(),bands=Array.from({length:10},()=>({targets:0,obstacles:0,bank:0,spare:0,shotsUsed:0})),chapters=Array.from({length:100},()=>({families:new Set(),targets:0,armored:0,barrels:0,banks:0,gates:0}));
 for(let n=1;n<=LEVEL_COUNT;n++){
  const l=levelFor(n);assert.ok(l,'level '+n);assert.equal(l.id,n);assert.equal(l.chapter,Math.ceil(n/100));assert.equal(l.family,(n-1)%10);
  const key=l.objects.map(o=>[o.type,o.x,o.y].join(':')).sort().join('|');assert.ok(!seen.has(key),'duplicate '+n);seen.add(key);
  const targets=l.objects.filter(o=>isTarget(o.type)).length,armored=l.objects.filter(o=>o.type==='armored').length,barrels=l.objects.filter(o=>o.type==='barrel').length,walls=l.objects.filter(o=>o.type==='wall').length;
  assert.ok(n===1?targets===1:targets>=2,'singleton '+n);
  if(l.family===3||l.family===8||l.family===9)assert.ok(armored>=1,'armor '+n);
  if(l.family===4||l.family===6||l.family===8||l.family===9)assert.ok(barrels>=1,'missing barrels '+n);
  if(l.family===6)assert.ok(barrels>=4,'no domino '+n);
  if(l.family===5||l.family===9){assert.ok(l.goals.some(g=>g.bank!==null)&&walls>=1,'no bank '+n);}
  if(l.family===7)assert.ok(walls>=2,'no gate '+n);
  for(let i=0;i<l.objects.length;i++){let a=l.objects[i];assert.ok(a.x>=240&&a.x<=885&&a.y>=125&&a.y<=500);for(let j=0;j<i;j++){let b=l.objects[j];assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=TYPES[a.type].r+TYPES[b.type].r);}}
  const sol=certify(l);assert.ok(sol&&sol.length<=l.shots,'unsolved '+n);
  const e=new Engine();e.reset(l.objects);let blast=0,shield=0,bankHit=0;for(const [idx,[a,p]] of sol.entries()){assert.ok(Number.isFinite(a)&&Math.abs(a)<=Math.PI);e.startShot(a,p);let st;do{st=e.advanceShot();for(const ev of e.drain()){if(ev.kind==='blast')blast++;if(ev.kind==='armor')shield++;}}while(st==='active');if(idx===0)bankHit=e.score;}
  assert.equal(e.remaining,0,'replay '+n);if(l.family===5||l.family===9)assert.ok(bankHit>0,'bank shot failed '+n);
  if(armored)assert.ok(shield>0,'no armor break '+n);if(l.family===4||l.family===6||l.family===9)assert.ok(blast>0,'no blast '+n);
  const b=bands[l.band];b.targets+=targets;b.obstacles+=l.objects.filter(o=>['wall','crate'].includes(o.type)).length;b.bank+=l.goals.some(g=>g.bank!==null);b.spare+=l.shots-l.par;b.shotsUsed+=sol.length;
  const ch=chapters[l.chapter-1];ch.families.add(l.family);ch.targets+=targets;ch.armored+=armored;ch.barrels+=barrels;ch.banks+=l.goals.some(g=>g.bank!==null);ch.gates+=l.family===7;
 }
 assert.equal(seen.size,10000);for(let i=1;i<10;i++){assert.ok(bands[i].targets>=bands[i-1].targets*.98);assert.ok(bands[i].obstacles>bands[i-1].obstacles);assert.ok(bands[i].spare<=bands[i-1].spare);}
 for(const ch of chapters){assert.equal(ch.families.size,10);assert.ok(ch.armored>=30);assert.ok(ch.barrels>=40);assert.equal(ch.banks,20);assert.equal(ch.gates,10);}
 assert.ok(bands[9].targets>bands[0].targets*3);assert.ok(bands[9].shotsUsed>bands[0].shotsUsed);
 assert.deepEqual(levelFor(10000),levelFor(10000));assert.throws(()=>levelFor(0));assert.throws(()=>levelFor(10001));console.log('Campaign audit: '+JSON.stringify(bands));
});

test('PDMS v2 exact guarded campaign permutation preserves prime/mastery/milestones and chapter boundaries',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),R=require('../games/your-engine-lab/rush.js'),box={module:{exports:{}}};
 vm.createContext(box);vm.runInContext(fs.readFileSync(require.resolve('../games/your-engine-lab/app.js'),'utf8').split('/* RUSH application */')[0],box);
 const P=box.module.exports,p=P.empty(),ids=Array.from({length:10000},(_,i)=>P.campaignBoardId(p,i+1));
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(ids)).digest('hex'),'b47251c3ce0bbfc2dcee7f605d737c1bd6be6cf8475fd3803b9f577b862a2eff');
 assert.equal(new Set(ids).size,10000);
 for(let n=1;n<=10000;n++){const id=ids[n-1];assert.equal(Math.ceil(id/100),Math.ceil(n/100));if(n===1||R.isPrime(n)||R.isMastery(n)||n%10===0)assert.equal(id,n);else assert.ok(!R.isPrime(id)&&!R.isMastery(id));}
 const storage={data:{},getItem(k){return this.data[k]||null;},setItem(k,v){this.data[k]=v;}};
 for(const count of [0,1,10,63,99,100,101,999,1000,4999,9998,9999,10000]){
  const old=P.empty();delete old.modes.campaign.orderThrough;for(let n=1;n<=count;n++)old.modes.campaign.records[n]=3;old.modes.campaign.checkpoint=Math.min(count+1,10000);old.coins=1234;old.completed=5;
  storage.data[P.KEY]=JSON.stringify(old);const migrated=P.load(storage),through=Math.min(count+1,10000);assert.equal(migrated.modes.campaign.orderThrough,through);assert.equal(P.campaignCount(migrated),count);assert.equal(migrated.coins,1234);assert.equal(migrated.completed,5);
  const expected=Array.from({length:10000},(_,i)=>P.campaignBoardId(migrated,i+1));assert.equal(new Set(expected).size,10000);
  for(let n=1;n<=10000;n++){const id=expected[n-1];assert.equal(Math.ceil(id/100),Math.ceil(n/100));if(n<=through||R.isPrime(n)||R.isMastery(n)||n%10===0)assert.equal(id,n);}
  P.save(storage,migrated);const restored=P.load(storage);assert.equal(restored.modes.campaign.orderThrough,through);assert.deepEqual(Array.from({length:10000},(_,i)=>P.campaignBoardId(restored,i+1)),expected);
 }
 delete storage.data[P.KEY];storage.data[P.CAMPAIGN_KEY]=JSON.stringify({1:3,2:2,3:1});const legacy=P.load(storage);assert.equal(legacy.modes.campaign.orderThrough,4);assert.equal(P.campaignCount(legacy),3);assert.equal(P.campaignBoardId(legacy,4),4);
});
