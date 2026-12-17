'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const HQ=require('../yci/core/company.js'),C=require('../yci/core/customer.js'),Factory=require('../games/your-factory/engine.js'),Skills=require('../yci/core/factory-skills.js'),Shop=require('../games/your-shop/engine.js');
const financial=fs.readFileSync(require.resolve('../yci/core/financial.js'),'utf8');
const sandbox={window:{},TextEncoder,structuredClone};vm.createContext(sandbox);vm.runInContext(financial,sandbox);const Y=sandbox.window.YCI;
const deps={Y,C,G:Factory,Skills},K=HQ.KEYS,read=map=>HQ.capture(k=>map.get(k)??null,deps);
const baseline=Y.workflow.replay(Y.baseline.state);
test('single financial core is byte-identical to both previously deployed inline engines',()=>{
 assert.equal(crypto.createHash('sha256').update(financial).digest('hex'),'5fa656711f45ea18f7160cc78d5ca1bcb42b19fe44aaebae4804797d9b5a5074');
 for(const path of ['../yci/console/index.html','../yci/customer/index.html','../yci/company/index.html']){
  const html=fs.readFileSync(require.resolve(path),'utf8');assert.equal((html.match(/src="\/yci\/core\/financial\.js\?v=company-001"/g)||[]).length,1);assert.doesNotMatch(html,/const factories=\{/);
 }
 assert.equal(baseline.statements.balanced,true);
 const result=read(new Map());assert.equal(result.company.status,'ok');assert.equal(result.company.saved,false);assert.equal(result.company.value.cash,baseline.statements.cash);assert.equal(result.customer.status,'missing');assert.equal(result.shop.status,'missing');assert.equal(result.factory.status,'missing');
});
test('CRM -> approval -> fulfillment -> shared books; retries do not duplicate sales',()=>{
 let state=Y.baseline.state,crm=C.seed('2026-12-17');
 const orig=baseline.statements;
 crm=C.prepareWin(crm,'DEAL-1',baseline);
 const one=C.handoff(crm,'DEAL-1',state,Y);assert.equal(one.created,true);
 crm=one.crm;state=one.state;const id='CRM-DEAL-1';
 const again=C.handoff(crm,'DEAL-1',state,Y);assert.equal(again.created,false);assert.deepEqual(again.state,state);
 const order=one.receipt.sales.orders.find(o=>o.id===id);assert.equal(one.receipt.statements.revenue,orig.revenue);
 let approved=Y.workflow.transition(state,{action:'approve-sale',id,fingerprint:order.fingerprint,approver:'SIMULATION-OWNER'});
 const done=Y.workflow.transition(approved.next,{action:'fulfill-sale',id});
 assert.throws(()=>Y.workflow.transition(done.next,{action:'fulfill-sale',id}));
 const map=new Map([[K.company,C.envelope(done.next,Y)],[K.customer,JSON.stringify(crm)]]);
 const before=JSON.stringify([...map]);const r=read(map);
 assert.equal(r.company.status,'ok',r.company.reason);assert.equal(r.customer.status,'ok',r.customer.reason);
 assert.equal(r.company.value.revenue,orig.revenue+350);assert.equal(r.company.value.cash,orig.cash+350);assert.equal(r.customer.value.realized,350);
 assert.equal(r.company.value.balanced,true);assert.equal(JSON.stringify([...map]),before);
 assert.deepEqual(read(map),r);
 // A corrupted company envelope blocks both company/CRM, but never erases data.
 map.set(K.company,'{"checksum":"broken","state":{}}');const bad=read(map);
 assert.equal(bad.company.status,'unavailable');assert.equal(bad.customer.status,'unavailable');
});
function playShop(){
 let s=Shop.create('self','diaz',42);for(let i=0;i<3;i++)s=Shop.advance(Shop.auto(s));return s;
}
function playFactory(){
 let s=Factory.createCareer('self',42);
 const outcomes=[];
 for(let level=0;level<Factory.LEVELS.length;level++){
  while(s.status==='playing'){
   s=Factory.expand(s)||s;s=Factory.hire(s)||s;s=Factory.assign(s,0,'dispatch');
   for(let j=1;j<s.crew.length;j++)s=Factory.assign(s,j,j===1?'fill':'inspect');
   s=Factory.plan(s)||s;s=Factory.start(s);while(s.shift.tick<Factory.TICKS){
    if(s.shift.jam){s=Factory.assign(s,0,'jam');s=Factory.clearJam(s)||s;s=Factory.assign(s,0,'dispatch')}
    s=Factory.tick(s);
   }s=Factory.close(s);
  }
  assert.equal(s.status,'won');outcomes.push(s);if(level<Factory.LEVELS.length-1)s=Factory.nextLevel(s);
 }return {s,outcomes};
}
test('current shop and entire factory career are read-only performance; never company cash',()=>{
 const s=playShop(),{s:f,outcomes}=playFactory(),map=new Map([[K.shop,JSON.stringify(s)],[K.factory,JSON.stringify(f)]]);
 const before=JSON.stringify([...map]),r=read(map);assert.equal(r.shop.status,'ok',r.shop.reason);assert.equal(r.factory.status,'ok',r.factory.reason);
 assert.equal(r.shop.value.revenue,Math.round(s.revenue*100));assert.equal(r.shop.value.operating,Math.round(s.profit*100));
 assert.equal(r.factory.value.revenue,outcomes.reduce((a,b)=>a+b.totalRevenue,0));assert.equal(r.factory.value.operating,outcomes.reduce((a,b)=>a+b.totalProfit,0));
 assert.equal(r.factory.value.skills.total,1695);assert.equal(r.factory.value.skills.credentials,12);assert.equal(r.factory.value.level,5);
 assert.deepEqual(r.company.value,read(new Map()).company.value);assert.equal(JSON.stringify([...map]),before);assert.deepEqual(read(map),r);
 const bad=JSON.parse(map.get(K.shop));bad.history.push(bad.history[0]);map.set(K.shop,JSON.stringify(bad));assert.equal(read(map).shop.status,'unavailable');
 const altered=JSON.parse(map.get(K.factory));altered.history[0].operating++;map.set(K.factory,JSON.stringify(altered));assert.equal(read(map).factory.status,'unavailable');
});
test('open shifts are not counted as settled performance or skill XP',()=>{
 let s=Factory.createCareer('self',19);s=Factory.plan(s);s=Factory.assign(s,0,'dispatch');s=Factory.start(s);for(let i=0;i<8;i++)s=Factory.tick(s);
 const r=read(new Map([[K.factory,JSON.stringify(s)]]));assert.equal(r.factory.status,'ok',r.factory.reason);assert.equal(r.factory.value.weeks,0);assert.equal(r.factory.value.revenue,0);assert.equal(r.factory.value.operating,0);assert.equal(r.factory.value.skills.total,0);
});
test('storage denied or corrupted records are unavailable, not converted into fabricated zero balances',()=>{
 const r=HQ.capture(()=>{throw Error('storage denied')},deps);for(const k of Object.keys(r))assert.equal(r[k].status,'unavailable');
 const isolated=read(new Map([[K.factory,'not json'],[K.shop,'{}']]));assert.equal(isolated.company.status,'ok');assert.equal(isolated.shop.status,'unavailable');assert.equal(isolated.factory.status,'unavailable');
});
