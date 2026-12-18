'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const HQ=require('../yci/core/company.js'),C=require('../yci/core/customer.js'),Factory=require('../games/your-factory/engine.js'),Skills=require('../yci/core/factory-skills.js'),Shop=require('../games/your-shop/engine.js');
const financial=fs.readFileSync(require.resolve('../yci/core/financial.js'),'utf8');
const sandbox={window:{},TextEncoder,structuredClone};vm.createContext(sandbox);vm.runInContext(financial,sandbox);const Y=sandbox.window.YCI;
const deps={Y,C,G:Factory,Skills},K=HQ.KEYS,read=map=>HQ.capture(k=>map.get(k)??null,deps);
const baseline=Y.workflow.replay(Y.baseline.state);
test('shared financial core is pinned to QC and policy revision',()=>{
 assert.equal(crypto.createHash('sha256').update(financial).digest('hex'),'f0a3d099a5d42b3ae81724dd63c4a3cd3f4e4bfa16fff0447bd04995890d6ad5');
 for(const path of ['../yci/console/index.html','../yci/customer/index.html','../yci/company/index.html']){
  const html=fs.readFileSync(require.resolve(path),'utf8');assert.equal((html.match(/src="\/yci\/core\/financial\.js\?v=company-006-catalog"/g)||[]).length,1);assert.doesNotMatch(html,/const factories=\{/);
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

test('all eight career jobs require independently played evidence; no claims, elapsed time or new currency',()=>{
 const map=new Map(),q=()=>HQ.quests(read(map));
 const before=q();assert.equal(before.completed,0);assert.equal(before.next.id,'customer-order');assert.equal(before.rank,'Entrepreneur');
 let crm=C.prepareWin(C.seed('2026-12-17'),'DEAL-1',baseline);
 map.set(K.customer,JSON.stringify(crm));assert.equal(q().completed,0,'pending order not booked');
 const one=C.handoff(crm,'DEAL-1',Y.baseline.state,Y);crm=one.crm;
 map.set(K.customer,JSON.stringify(crm));map.set(K.company,C.envelope(one.state,Y));assert.equal(q().completed,1);assert.equal(q().next.id,'customer-delivery');
 const ord=one.receipt.sales.orders.find(o=>o.id==='CRM-DEAL-1');
 const approved=Y.workflow.transition(one.state,{action:'approve-sale',id:ord.id,fingerprint:ord.fingerprint,approver:'SIMULATION-OWNER'});
 map.set(K.company,C.envelope(approved.next,Y));assert.equal(q().completed,1,'approval is not delivery');
 const done=Y.workflow.transition(approved.next,{action:'fulfill-sale',id:ord.id});
 map.set(K.company,C.envelope(done.next,Y));assert.equal(q().completed,2);assert.equal(q().next.id,'shop-profit');
 let s=Shop.enableLive(Shop.create('self','diaz',21),3);
 map.set(K.shop,JSON.stringify(s));assert.equal(q().completed,2);
 while(s.status==='playing'){
  s=Shop.expand(s)||s;s=Shop.upgrade(s,'cold')||s;s=Shop.upgrade(s,'loyalty')||s;s=Shop.staffChange(s,'cashier',true)||s;s=Shop.staffChange(s,'stocker',true)||s;
  s=Shop.amend(s,'event',0,true);s=Shop.amend(s,'marketing',0,200);
  for(let i=0;i<Shop.PRODUCTS.length;i++){const p=Shop.PRODUCTS[i];let best=s.prices[i],score=-Infinity;for(let price=p.min;price<=p.max;price+=.5){const t=Shop.amend(s,'price',i,price),d=Shop.estimate(t,i),x=Shop.quote(t,i,Math.max(0,Math.ceil(d*1.06)-t.stock[i])),sold=Math.min(d,x.filled+t.stock[i]),v=sold*price-x.cost-(d-sold)*2;if(v>score){score=v;best=price}}s=Shop.amend(s,'price',i,best)}
  s=Shop.startShift(Shop.auto(s));while(s.shift.tick<Shop.SHIFT_TICKS){s=Shop.stepShift(s);s=Shop.assistCheckout(s)||s} s=Shop.finishShift(s);
 }
 assert.equal(s.status,'won');map.set(K.shop,JSON.stringify(s));assert.equal(q().completed,5);
 const f=Factory.createCareer('self',42);map.set(K.factory,JSON.stringify(f));assert.equal(q().completed,5);assert.equal(Skills.nextAssignment(f).xpNeeded,20);
 let idle=Factory.start(f);while(idle.shift.tick<Factory.TICKS)idle=Factory.tick(idle);idle=Factory.close(idle);map.set(K.factory,JSON.stringify(idle));assert.equal(q().completed,5);
 const played=playFactory().s;map.set(K.factory,JSON.stringify(played));assert.equal(Skills.nextAssignment(played),null);
 const raw=JSON.stringify([...map]),result=q();assert.equal(result.completed,8);assert.equal(result.next,null);assert.equal(result.rank,'Director');assert.deepEqual(q(),result);assert.equal(JSON.stringify([...map]),raw);
 map.set(K.factory,'broken');const blocked=q();assert.equal(blocked.completed,5);assert.equal(blocked.next.blocked,true);
 console.log('Complete 8/8 career milestones with settled customer, shop and factory evidence; idle shift earns none.');
});

test('shared closed-week records reconcile to each game without touching company books',()=>{
 const S=Shop.advance(Shop.auto(Shop.create('self','diaz',42)));
 const F=playFactory().s;
 const map=new Map([[K.shop,JSON.stringify(S)],[K.factory,JSON.stringify(F)]]);
 const before=JSON.stringify([...map]),r=read(map);
 assert.equal(r.shop.status,'ok');assert.equal(r.factory.status,'ok');
 assert.equal(r.shop.value.records.length,1);
 assert.deepEqual(r.shop.value.records[0],{unit:'Shop',level:null,week:1,revenue:Math.round(S.history[0].revenue*100),operating:Math.round(S.history[0].operating*100),delivered:S.history[0].sales.reduce((a,b)=>a+b,0)});
 const rows=r.factory.value.records;
 assert.deepEqual([...new Set(rows.map(x=>x.level))],[1,2,3,4,5]);
 assert.equal(new Set(rows.map(x=>x.level+':'+x.week)).size,rows.length);
 for(const a of [r.shop.value,r.factory.value]){
  assert.equal(a.records.length,a.weeks);
  for(const key of ['revenue','operating','delivered'])assert.equal(a.records.reduce((sum,x)=>sum+x[key],0),a[key]);
 }
 const active=Factory.start(Factory.createCareer('self',42));
 map.set(K.factory,JSON.stringify(active));
 assert.deepEqual(read(map).factory.value.records,[]);
 assert.deepEqual(r.company.value,read(new Map()).company.value);
 map.set(K.factory,JSON.stringify(F));
 assert.equal(JSON.stringify([...map]),before);
});
test('M03: authorized partial QC disposition returns or scraps only rejected units, with no duplicate posting',()=>{
 for(const disposition of ['return','scrap']){
  let state=Y.baseline.state,id='AUDIT-QC-1';const before=Y.workflow.replay(state);const go=step=>{const t=Y.workflow.transition(state,step);state=t.next;return t.receipt};
  let r=go({action:'purchase-order',order:{id,qty:3,unitCost:150}});const o=r.replenishment.orders.find(x=>x.id===id);
  go({action:'approve-purchase',id,fingerprint:o.fingerprint,approver:'SIMULATION-OWNER'});go({action:'receive-purchase',id});r=go({action:'inspect-purchase',id,accepted:2});
  assert.equal(r.replenishment.held,3);
  assert.throws(()=>go({action:'resolve-purchase-qc',id,disposition,approver:'BAD'}));
  r=go({action:'resolve-purchase-qc',id,disposition,approver:'SIMULATION-OWNER'});
  assert.equal(r.replenishment.held,0);assert.equal(r.stored.qty,before.stored.qty+2);
  assert.equal(r.stored.cost,before.stored.cost+300);assert.equal(r.statements.cash,before.statements.cash-(disposition==='return'?300:450));
  assert.equal(r.statements.waste,before.statements.waste+(disposition==='scrap'?150:0));assert.equal(r.statements.balanced,true);
  assert.throws(()=>go({action:'resolve-purchase-qc',id,disposition,approver:'SIMULATION-OWNER'}));
 }
});
test('M08: policy survives replay/export and invalid policies are rejected',()=>{
 const next={reorderPoint:3,targetStock:6,unitCost:175};
 const t=Y.workflow.transition(Y.baseline.state,{action:'update-policy',policy:next});
 const restored=C.verifyCompany(C.envelope(t.next,Y),Y).receipt;
 assert.equal(JSON.stringify(restored.policy),JSON.stringify(next));
 assert.equal(Y.replenishment.plan(restored,restored.policy).targetStock,6);
 assert.throws(()=>Y.workflow.transition(t.next,{action:'update-policy',policy:{...next,targetStock:2}}));
});
test('M05/M06/M09/M13: profile, opportunity, tasks, roster and backup transitions',()=>{
 const original=C.seed('2026-12-17');let s=C.updateAccount(original,'AC-1',{...original.accounts[0],contact:'Updated contact'});
 assert.equal(s.accounts[0].contact,'Updated contact');assert.equal(s.history[0].before.contact,original.accounts[0].contact);
 const d=s.deals[1];s=C.updateDeal(s,d.id,{...d,qty:'3',price:'4.25'},baseline);assert.equal(s.deals[1].unitPrice,425);
 let won=C.prepareWin(s,'DEAL-1',baseline);assert.throws(()=>C.updateDeal(won,'DEAL-1',{...s.deals[0],qty:'2',price:'4.00'},baseline));
 s=C.updateTask(s,'TASK-4',{subject:'New subject',due:'2026-12-31'});s=C.completeTask(s,'TASK-4');s=C.taskAction(s,'TASK-4','reopen');assert.equal(s.tasks[0].done,false);s=C.taskAction(s,'TASK-4','delete');assert.equal(s.tasks.length,2);
 s=C.addRep(s,'New Rep','12.34');assert.ok(C.reps(s).includes('New Rep'));s=C.removeRep(s,'New Rep');assert.throws(()=>C.removeRep(s,'Alex Morgan'));
 const b=C.backup(s,Y);assert.deepEqual(C.restoreBackup(b,Y,baseline),s);assert.throws(()=>C.restoreBackup({...b,checksum:'wrong'},Y,baseline));
 const h=C.handoff(won,'DEAL-1',Y.baseline.state,Y);assert.throws(()=>C.restoreBackup(b,Y,h.receipt));assert.deepEqual(C.restoreBackup(C.backup(h.crm,Y),Y,h.receipt),h.crm);
});
test('M12: completed shop and factory campaigns debit earned cash and post matching equity, not revenue',()=>{
 let s=playShop();while(s.status==='playing')s=Shop.advance(Shop.auto(s));
 const f=playFactory().s;
 const map=new Map([[K.shop,JSON.stringify(s)],[K.factory,JSON.stringify(f)]]);
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const before=read(map).company.value;
 assert.throws(()=>HQ.transferPlan('shop',JSON.stringify(playShop()),null,100,deps),/Finish/);
 assert.throws(()=>HQ.startTransfer(storage,'shop',Number.MAX_SAFE_INTEGER,deps),/exceeds/);
 const a=HQ.startTransfer(storage,'shop',500,deps);
 assert.equal(JSON.parse(map.get(K.shop)).cash,s.cash-5);
 assert.equal(a.before-a.after,500);
 assert.throws(()=>HQ.startTransfer(storage,'shop',100,deps),/already/);
 assert.throws(()=>HQ.assertTransferSave(storage.getItem,'shop',s),/already transferred/);
 HQ.assertTransferSave(storage.getItem,'shop',JSON.parse(map.get(K.shop)));
 const b=HQ.startTransfer(storage,'factory',100,deps);
 assert.equal(JSON.parse(map.get(K.factory)).cash,f.cash-100);
 const after=read(map).company.value;
 assert.equal(after.cash,before.cash+600);assert.equal(after.equity,before.equity+600);assert.equal(after.revenue,before.revenue);assert.equal(after.balanced,true);
 const receipt=C.verifyCompany(map.get(K.company),Y).receipt;
 assert.deepEqual(JSON.parse(JSON.stringify(receipt.transfers)),[a,b]);assert.equal(receipt.journal.filter(j=>j.event.id.startsWith('capital:')).length,2);
 assert.equal(storage.getItem(HQ.PENDING),null);
});
test('M12: interruption between debit and credit is recoverable without duplicated debit or posting',()=>{
 let s=playShop();while(s.status==='playing')s=Shop.advance(Shop.auto(s));
 const map=new Map([[K.shop,JSON.stringify(s)]]);let fail=true;
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail&&k===K.company)throw Error('Injected storage failure');map.set(k,v)},removeItem:k=>map.delete(k)};
 assert.throws(()=>HQ.startTransfer(storage,'shop',250,deps),/Injected/);
 assert.equal(JSON.parse(map.get(K.shop)).cash,s.cash-2.5);assert.ok(map.has(HQ.PENDING));assert.equal(read(map).company.value.cash,baseline.statements.cash);
 assert.throws(()=>HQ.assertTransferSave(storage.getItem,'shop',null),/pending/);
 fail=false;const t=HQ.recoverTransfer(storage,deps);
 assert.equal(t.amount,250);assert.equal(read(map).company.value.cash,baseline.statements.cash+250);assert.equal(JSON.parse(map.get(K.shop)).cash,s.cash-2.5);assert.equal(map.has(HQ.PENDING),false);
 assert.throws(()=>HQ.recoverTransfer(storage,deps),/No pending/);
});
test('M14: a registered second SKU makes a complete purchase-to-customer sale with configured local approval identity',()=>{
 let state=Y.baseline.state,receipt=Y.workflow.replay(state);
 const apply=step=>{const result=Y.workflow.transition(state,step);state=result.next;receipt=result.receipt;return receipt};
 const rejects=(step,pattern)=>assert.throws(()=>Y.workflow.transition(state,step),pattern);
 const rice=receipt.catalog.find(x=>x.sku==='rice'),before=receipt.statements;
 apply({action:'register-product',product:{sku:'beans',name:'Beans'}});
 rejects({action:'register-product',product:{sku:'beans',name:'Duplicate'}},/duplicate/);
 rejects({action:'sales-order',order:{id:'BAD-SKU',sku:'not-registered',qty:1,unitPrice:150}},/Unknown product/);
 apply({action:'set-approver',name:'Named Manager'});
 apply({action:'update-policy',sku:'beans',policy:{reorderPoint:3,targetStock:8,unitCost:125}});
 assert.equal(receipt.policy.targetStock,5);
 assert.equal(Y.replenishment.plan(receipt,receipt.catalog.find(x=>x.sku==='beans').policy,'beans').targetStock,8);
 apply({action:'purchase-order',order:{id:'BEANS-PO',sku:'beans',qty:4,unitCost:125}});
 const po=receipt.replenishment.orders.find(o=>o.id==='BEANS-PO');
 rejects({action:'approve-purchase',id:po.id,approver:'SIMULATION-OWNER',fingerprint:po.fingerprint},/approval/);
 apply({action:'approve-purchase',id:po.id,approver:'Named Manager',fingerprint:po.fingerprint});
 apply({action:'receive-purchase',id:po.id});apply({action:'inspect-purchase',id:po.id,accepted:4});apply({action:'store-purchase',id:po.id});
 let crm=C.seed('2026-12-17');
 const d=crm.deals[0];crm=C.updateDeal(crm,d.id,{title:d.title,sku:'beans',qty:'2',price:'3.50',owner:d.owner,close:d.close,notes:d.notes},receipt);
 crm=C.prepareWin(crm,d.id,receipt);const h=C.handoff(crm,d.id,state,Y);state=h.state;receipt=h.receipt;crm=h.crm;
 const sale=receipt.sales.orders.find(o=>o.id==='CRM-DEAL-1');assert.equal(sale.sku,'stock.beans');
 apply({action:'approve-sale',id:sale.id,approver:'Named Manager',fingerprint:sale.fingerprint});
 assert.equal(receipt.catalog.find(x=>x.sku==='beans').reserved,2);assert.equal(receipt.catalog.find(x=>x.sku==='rice').reserved,rice.reserved);
 apply({action:'fulfill-sale',id:sale.id});assert.equal(C.status(crm.deals[0],receipt),'Fulfilled');
 assert.equal(receipt.catalog.find(x=>x.sku==='beans').qty,2);assert.equal(receipt.catalog.find(x=>x.sku==='rice').qty,rice.qty);
 assert.equal(receipt.statements.cash,before.cash+200);assert.equal(receipt.statements.revenue,before.revenue+700);assert.equal(receipt.statements.inventory,before.inventory+250);assert.equal(receipt.statements.balanced,true);
 assert.equal(receipt.sales.orders.find(o=>o.id===sale.id).approvedBy,'Named Manager');
 assert.equal(C.verifyCompany(C.envelope(state,Y),Y).receipt.approver,'Named Manager');
 const wrong=JSON.parse(JSON.stringify(crm));wrong.deals[0].sku='rice';wrong.deals[0].submission.sku='rice';assert.throws(()=>C.status(wrong.deals[0],receipt),/conflicts/);
});
test('playable town performs actual engine actions and shared SOP transitions across all five systems',()=>{
 const d={...deps,Shop},m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const scene=loc=>HQ.worldScene(storage.getItem,loc,d),act=(loc,id)=>HQ.worldPerform(storage,loc,id,d);
 assert.equal(scene('shop').actions[0].id,'open');assert.equal(m.size,0,'visiting a location must be read-only');
 act('shop','open');assert.equal(JSON.parse(m.get(K.shop)).liveVersion,3);act('shop','open-shift');
 const before=JSON.parse(m.get(K.shop));act('shop','serve');assert.deepEqual(JSON.parse(m.get(K.shop)),Shop.stepShift(before));
 for(let i=1;i<Shop.SHIFT_TICKS;i++){if(scene('shop').actions.some(a=>a.id==='refill'))act('shop','refill');act('shop','serve')}
 act('shop','close-shift');assert.equal(JSON.parse(m.get(K.shop)).history.length,1);assert.throws(()=>act('shop','close-shift'),/no longer/);
 act('factory','open');act('factory','plan');act('factory','start');for(let i=0;i<Factory.TICKS;i++){if(scene('factory').actions.some(a=>a.id==='jam'))act('factory','jam');act('factory','tick')}
 act('factory','close');assert.equal(JSON.parse(m.get(K.factory)).history.length,1);
 const companyBefore=read(m).company.value;
 assert.equal(scene('customer').actions[0].id,'win:DEAL-1');act('customer','win:DEAL-1');assert.equal(scene('manager').actions[0].id,'approve:sale:CRM-DEAL-1');
 act('manager','approve:sale:CRM-DEAL-1');act('manager','execute:sale:CRM-DEAL-1');
 assert.equal(C.status(JSON.parse(m.get(K.customer)).deals[0],C.verifyCompany(m.get(K.company),Y).receipt),'Fulfilled');
 assert.equal(read(m).company.value.revenue,companyBefore.revenue+350);assert.equal(read(m).company.value.balanced,true);assert.ok(scene('company').facts.some(([k,v])=>k==='Milestones'&&v!=='0/8'));
 const old=JSON.stringify([...m]);assert.throws(()=>act('manager','execute:sale:CRM-DEAL-1'),/no longer/);assert.equal(JSON.stringify([...m]),old);
});
test('town shortage follows purchase, approval, receipt, inspection, storage and sale; no invented inventory',()=>{
 const d={...deps,Shop},m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 let crm=C.seed('2026-12-17'),deal=crm.deals[0];crm=C.updateDeal(crm,deal.id,{title:deal.title,qty:'3',price:'3.50',owner:deal.owner,close:deal.close,notes:deal.notes},baseline);m.set(K.customer,JSON.stringify(crm));
 const act=(loc,id)=>HQ.worldPerform(storage,loc,id,d),scene=loc=>HQ.worldScene(storage.getItem,loc,d);
 act('customer','win:DEAL-1');assert.match(scene('manager').actions[0].id,/^replenish:/);
 for(let i=0;i<7;i++){const a=scene('manager').actions[0];assert.ok(a,'SOP action missing');act('manager',a.id)}
 assert.equal(read(m).customer.value.realized,1050);assert.equal(read(m).company.value.balanced,true);
});
test('legacy retail campaign remains on original rules when played from the town',()=>{
 const d={...deps,Shop},s=Shop.create('self','diaz',12),map=new Map([[K.shop,JSON.stringify(s)]]),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 assert.equal(HQ.worldScene(storage.getItem,'shop',d).actions[0].id,'trade-week');
 HQ.worldPerform(storage,'shop','trade-week',d);assert.deepEqual(JSON.parse(map.get(K.shop)),Shop.advance(Shop.auto(Shop.hydrate(s))));
});
