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
 assert.ok(r.wave>1);assert.ok(r.points>=200);assert.ok(r.engine.remaining>0);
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

test('Rush rewards, upgrades and saves are isolated from engine and town ledger',()=>{
 const folder=require('node:path').resolve(__dirname,'../games/your-engine-lab');
 const app=fs.readFileSync(folder+'/app.js','utf8'),html=fs.readFileSync(folder+'/index.html','utf8');
 assert.ok(!/id="town"|town\.js|\/yci\/core\//.test(html));
 const sandbox={module:{exports:{}}};vm.createContext(sandbox);vm.runInContext(app.split('/* RUSH application */')[0],sandbox);const P=sandbox.module.exports,p=P.empty();
 const events=Array.from({length:5},()=>({kind:'break',type:'target',chain:2}));
 assert.equal(P.earn(p,events,1000,2).coins,20);assert.equal(p.coins,20);assert.equal(P.earn(p,[],1000,2).coins,0);
 assert.ok(P.buy(p,'guide'));assert.equal(P.guide(p),240);assert.equal(p.coins,8);assert.ok(!P.buy(p,'guide'));
 p.coins=1000;for(let i=0;i<3;i++)assert.ok(P.buy(p,'charge'));assert.equal(P.cooldown(p),12);assert.ok(!P.buy(p,'charge'));assert.ok(P.buy(p,'skin'));assert.ok(!P.buy(p,'skin'));
 let val;const store={getItem:()=>val,setItem:(_,v)=>val=v};assert.ok(P.save(store,p));assert.equal(JSON.stringify(P.load(store)),JSON.stringify(p));assert.equal(P.normalize({coins:-2,levels:{charge:99}}).levels.charge,3);
});
