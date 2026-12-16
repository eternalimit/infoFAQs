const assert=require('node:assert/strict'),G=require('../games/your-factory/engine.js');
let count=0;const test=(name,f)=>{f();count++;console.log('PASS',name)};
const run=(s,fn=()=>{})=>{s=G.start(s);while(s.shift.tick<G.TICKS){s=fn(s)||s;s=G.tick(s)}return G.close(s)};
const workerAction=(s,k,f)=>{s=G.assign(s,0,k)||s;return f(s,0)||s};
function accounting(r){assert.equal(r.closingCash,r.openingCash-r.procurement-r.productionCost-r.capex-r.hiring-r.maintenance+r.revenue-r.bills-r.interest-r.principal-r.share);assert.equal(r.closingBook,r.openingBook+r.procurement+r.productionCost-r.cogs-r.waste);assert.equal(r.operating,r.revenue-r.cogs-r.waste-r.bills-r.hiring-r.maintenance)}
test('three financing options and starts with independent empty materials',()=>{for(const f of G.FINANCE){const s=G.create(f.id,42);assert.equal(s.cash,f.cash);assert.equal(s.debt,f.debt);assert.equal(G.book(s),0);assert.deepEqual(s.crew,['dock']);assert.ok(G.valid(s))}});
test('market reserves finite real rival lots, quotes reprice and cannot overfill',()=>{for(let seed=1;seed<40;seed++)for(let w=1;w<=16;w++){let s=G.create('self',seed);s.week=w;const m=G.market(s);assert.equal(m.grossTuna,m.tuna.supply+m.rivalQty);assert.equal(m.grossTins,m.tins.supply+m.rivalQty);assert.deepEqual(G.market(s),G.market(JSON.parse(JSON.stringify(s))));s=G.buy(s,'tuna',999999)||s;assert.ok(s.purchased.tuna<=m.tuna.supply);assert.equal(G.market(s).tuna.left,m.tuna.supply-s.purchased.tuna);assert.equal(s.inventory.tuna.cost,s.purchased.tuna*m.tuna.price)}});
test('price changes demand; cannot reprice while a contract is active',()=>{let s=G.create('self',42),d=G.sum(G.demand(s));let n=G.price(s,25);assert.ok(G.sum(G.demand(n))<d);assert.equal(G.price(G.start(s),25),null)});
test('plan buys matched ingredients with reserve',()=>{let s=G.create('self',42),n=G.plan(s);assert.ok(n.inventory.tuna.qty>0);assert.equal(n.inventory.tuna.qty,n.inventory.tins.qty);assert.ok(n.cash>=G.fixed(s));assert.equal(s.inventory.tuna.qty,0);assert.equal(G.book(n),s.cash-n.cash)});
test('physical stage progression: fill -> seal -> inspect -> dispatch',()=>{let s=G.start(G.plan(G.create('self',42)));s=G.tick(s);assert.ok(s.inventory.wip.qty>0);assert.equal(s.inventory.sealed.qty,0);assert.equal(s.sold,0);s=G.tick(s);assert.ok(s.inventory.sealed.qty>0);assert.equal(s.sold,0);s=G.tick(s);assert.ok(s.produced>0&&s.sold>0);assert.ok(s.shift.sealed<=s.shift.filled);assert.ok(s.shift.inspected<=s.shift.sealed);assert.ok(s.shift.sold<=s.shift.inspected)});
test('worker assignment physically changes production and is isolated',()=>{const s=G.start(G.plan(G.create('self',42)));const n=G.assign(s,0,'fill');assert.equal(s.crew[0],'dock');assert.equal(n.crew[0],'fill');assert.ok(G.tick(n).shift.filled>G.tick(s).shift.filled);assert.equal(G.assign(s,99,'fill'),null);assert.equal(G.assign(s,0,'fake'),null);assert.equal(G.boost(s),null);assert.ok(G.boost(n));assert.equal(G.boost(G.boost(n)),null)});
test('manual QA and truck dispatch conserve book and quantities, reject duplicate or wrong station',()=>{let s=G.start(G.plan(G.create('self',42)));s=G.tick(G.tick(s));assert.equal(G.inspect(s),null);s=G.assign(s,0,'inspect');const old=G.book(s),q=s.inventory.sealed.qty;s=G.inspect(s);assert.equal(G.book(s),old);assert.ok(s.inventory.sealed.qty<q);assert.equal(G.inspect(s),null);assert.equal(G.rush(s),null);s=G.assign(s,0,'dispatch');const before=s.cash,qty=s.inventory.finished.qty;s=G.rush(s);assert.ok(s.cash>before);assert.ok(s.inventory.finished.qty<qty);assert.equal(G.rush(s),null)});
test('maintenance event jams and worker clears; serviced line avoids it',()=>{let seed=0,s;do{ s=G.create('self',seed++);s.week=2;}while(G.event(s).jam!==6);let a=G.start(G.plan(s)),b=G.start(G.plan(G.service(s)));for(let i=0;i<6;i++){a=G.tick(a);b=G.tick(b)}assert.ok(a.shift.jam);assert.equal(b.shift.jam,0);assert.equal(G.clearJam(a),null);a=G.assign(a,0,'jam');assert.equal(G.clearJam(a).shift.jam,0)});
test('buy during shift respects supply, cash, and records',()=>{let s=G.start(G.create('self',42));s=G.buy(s,'tuna',100);s=G.buy(s,'tins',100);while(s.shift.tick<G.TICKS)s=G.tick(s);const next=G.close(s);accounting(next.history[0]);assert.equal(G.close(s).history.length,1);assert.equal(G.close(next),null)});
test('staff hiring, release and expansion gated',()=>{let s=G.create('self',42);assert.equal(G.expand(s),null);s=G.hire(s);assert.equal(s.crew.length,2);assert.equal(G.hire(s),null);assert.equal(G.release(s).staff,0);s.week=3;s.rep=60;let e=G.expand(s);assert.equal(e.lines,2);assert.equal(e.cash,s.cash-G.LINE_COST);assert.equal(G.expand(e),null);assert.equal(G.hire(G.start(e)),null)});
test('save restoration deterministic and negative cash failure reachable',()=>{let s=G.start(G.plan(G.create('self',42)));for(let i=0;i<5;i++)s=G.tick(s);assert.deepEqual(G.tick(s),G.tick(JSON.parse(JSON.stringify(s))));let n=G.create('self',7);n.cash=100;n.weekOpenCash=100;n=run(n);assert.equal(n.status,'bankrupt');assert.ok(n.cash<0);accounting(n.history[0])});
test('complete 16-week campaigns with genuine production and all ledgers reconcile',()=>{for(const f of G.FINANCE){let s=G.create(f.id,42),initial=s.cash;while(s.status==='playing'){s=G.expand(s)||s;if(s.staff<s.lines&&s.cash>450000)s=G.hire(s)||s;for(let i=1;i<s.crew.length;i++)s=G.assign(s,i,i%2?'dispatch':'inspect');s=G.assign(s,0,'fill');s=G.plan(s)||s;s=run(s,t=>{t=workerAction(t,'jam',G.clearJam);t=workerAction(t,'inspect',G.inspect);t=workerAction(t,'dispatch',G.rush);return workerAction(t,'fill',G.boost)});accounting(s.history.at(-1));}
 assert.equal(s.status,'won');assert.equal(s.week,17);assert.equal(s.lines,3);assert.equal(s.history.length,16);assert.ok(s.rep>=85&&s.totalProfit>s.rivalProfit);assert.equal(s.totalRevenue,G.sum(s.history.map(x=>x.revenue)));assert.equal(s.cash,initial+G.sum(s.history.map(x=>x.closingCash-x.openingCash)));assert.equal(s.produced,G.sum(s.history.map(x=>x.inspected)));assert.equal(s.sold,G.sum(s.history.map(x=>x.sold)));console.log(f.id,{profit:s.totalProfit,rival:s.rivalProfit,served:s.sold});}});
test('poor planning is costly and cannot create inventory or revenue',()=>{let s=G.create('self',42);while(s.status==='playing')s=run(s);assert.equal(s.status,'bankrupt');assert.equal(s.sold,0);assert.equal(s.produced,0);assert.ok(s.totalProfit<0)});
console.log(count+' core checks passed');
test('career recipes, finite actual material lots, and higher quotas for all five factories',()=>{
 for(let i=0;i<G.LEVELS.length;i++){
  const q=G.LEVELS[i],s=G.createCareer('self',42,i,G.LEVELS.slice(0,i).map((r,j)=>({level:j,sold:r.quota,profit:1,history:[]}))),m=G.market(s);
  if(i)assert.ok(q.quota>G.LEVELS[i-1].quota);
  assert.equal(m.grossTuna,m.tuna.supply+m.rivalQty*q.rawRatio);assert.equal(m.grossTins,m.tins.supply+m.rivalQty*q.packRatio);
  assert.equal(G.nextLevel(s),null);
  const planned=G.plan(s);assert.equal(planned.inventory.tuna.qty/q.rawRatio,planned.inventory.tins.qty/q.packRatio);
  let t=G.start(planned);const prior=G.book(t);t=G.tick(t);assert.equal(planned.inventory.tuna.qty-t.inventory.tuna.qty,t.shift.filled*q.rawRatio);assert.equal(planned.inventory.tins.qty-t.inventory.tins.qty,t.shift.filled*q.packRatio);assert.equal(G.book(t),prior+t.productionCost);
 }
});
test('twelve complete careers, all 60 factory runs reconcile and unlock only after real quotas',()=>{
 for(const f of G.FINANCE)for(const seed of [1,42,123,1234]){
  let s=G.createCareer(f.id,seed),completed=0;
  while(s){const q=G.rules(s);assert.ok(G.valid(s));assert.equal(s.career.completed.length,completed);
   while(s.status==='playing'){
    assert.equal(G.nextLevel(s),null);s=G.expand(s)||s;s=G.hire(s)||s;s=G.assign(s,0,'dispatch');
    for(let i=1;i<s.crew.length;i++)s=G.assign(s,i,i===1?'fill':'inspect');
    s=G.plan(s)||s;s=run(s,t=>{if(t.shift.jam){t=workerAction(t,'jam',G.clearJam);t=G.assign(t,0,'dispatch')}return t});
    accounting(s.history.at(-1));assert.ok(G.valid(s));assert.equal(s.sold,G.sum(s.history.map(r=>r.sold)));assert.equal(s.totalProfit,G.sum(s.history.map(r=>r.operating)));
    assert.ok(s.status!=='won'||s.sold>=q.quota&&s.totalProfit>0);
   }
   assert.equal(s.status,'won',q.name);assert.ok(s.sold>=q.quota);assert.ok(s.week-1<=q.weeks);
   const restored=JSON.parse(JSON.stringify(s));assert.deepEqual(G.nextLevel(restored),G.nextLevel(s));
   const next=G.nextLevel(s);completed++;if(next){assert.equal(G.book(next),0);assert.equal(next.sold,0);assert.deepEqual(next.career.completed.at(-1).history,s.history);assert.equal(next.career.completed.at(-1).sold,s.sold)}s=next;
  }assert.equal(completed,5);
 }
});
test('missed quota or bankruptcy cannot unlock levels',()=>{
 let s=G.createCareer('loan',42);while(s.status==='playing')s=run(s);assert.notEqual(s.status,'won');assert.equal(G.nextLevel(s),null);
 s=G.createCareer('self',42);s.cash=s.weekOpenCash=0;s=run(s);assert.equal(s.status,'bankrupt');assert.equal(G.nextLevel(s),null);
});
console.log(count+' total core checks passed');
