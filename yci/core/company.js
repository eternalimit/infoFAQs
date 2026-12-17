/* YOUR.COMPANY reporting and explicit campaign capital transfers. */
(function(root,make){
'use strict';
if(typeof module==='object'&&module.exports)module.exports=make();
else root.CompanyHQ=make();
})(globalThis,function(){
'use strict';
const KEYS=Object.freeze({company:'yci-console-001',customer:'yci-customer-001',shop:'your-shop-farm-to-fortune-v1',factory:'your-factory-cannery-v1'});
const assert=(ok,m)=>{if(!ok)throw Error(m)};
const int=(n,label)=>{assert(Number.isSafeInteger(n),'Invalid '+label);return n};
const nonnegative=(n,label)=>{int(n,label);assert(n>=0,'Negative '+label);return n};
const sum=(nums,label)=>nums.reduce((a,b)=>int(a+b,label),0);
function cents(n,label){assert(typeof n==='number'&&Number.isFinite(n),'Invalid '+label);const c=Math.round(n*100);assert(Math.abs(n*100-c)<0.0001,'Invalid currency precision: '+label);return int(c,label)}
function sequential(history,week){
 assert(Array.isArray(history)&&history.length<=16&&week===history.length+1,'Unreconciled weeks');
 history.forEach((r,i)=>assert(r&&r.week===i+1,'Duplicate or missing settled week'));
 return history;
}
function period(history,money,units,unit,level){
 const records=history.map(r=>Object.freeze({unit,level,week:r.week,
  revenue:nonnegative(money(r.revenue,'revenue'),'revenue'),
  operating:money(r.operating,'operating profit'),delivered:units(r)}));
 return {weeks:records.length,revenue:sum(records.map(r=>r.revenue),'revenue'),
  operating:sum(records.map(r=>r.operating),'operating profit'),
  delivered:sum(records.map(r=>r.delivered),'units'),records:Object.freeze(records)};
}
function shop(s){
 assert(s&&s.version===1&&['playing','won','finished','bankrupt','lost'].includes(s.status),'Invalid shop campaign');
 const h=sequential(s.history,s.week);
 const p=period(h,cents,r=>{assert(Array.isArray(r.sales)&&r.sales.length===4,'Invalid retail sales');return sum(r.sales.map(v=>nonnegative(v,'units')),'retail units')},'Shop',null);
 assert(p.revenue===cents(s.revenue,'campaign revenue')&&p.operating===cents(s.profit,'campaign operating profit')&&p.delivered===s.served,'Shop totals do not reconcile');
 const profitable=h.filter(r=>r.operating>0&&r.sales.some(n=>n>0));
 return {...p,profitableWeeks:profitable.length,settledLocations:Math.max(1,...h.map(r=>nonnegative(r.stores,'settled locations'))),winningWeeks:profitable.filter(r=>Array.isArray(r.rivals)&&r.rivals.length===2&&r.rivals.every(v=>typeof v.operating==='number'&&Number.isFinite(v.operating)&&r.operating>v.operating)).length,week:s.week,status:s.status,cash:cents(s.cash,'shop cash'),locations:nonnegative(s.stores,'locations'),mode:s.challenge?'Daily challenge':'Career'};
}
function factory(s,G,Skills){
 assert(G.valid(s),'Invalid factory campaign');
 const completed=s.career?.completed||[],levels=completed.map((l,index)=>{
  const h=sequential(l.history,l.history.length+1);
  const p=period(h,int,r=>nonnegative(r.sold,'shipped units'),'Factory',index+1);
  assert(p.operating===l.profit&&p.delivered===l.sold,'Completed factory totals do not reconcile');
  return p;
 });
 const h=sequential(s.history,s.week);
 const p=period(h,int,r=>nonnegative(r.sold,'shipped units'),'Factory',s.career?s.career.level+1:1);
 const sh=s.shift;
 assert(p.operating===s.totalProfit&&p.revenue+(sh?nonnegative(sh.revenue,'open-shift revenue'):0)===s.totalRevenue&&p.delivered+(sh?nonnegative(sh.sold,'open-shift units'):0)===s.sold,'Current factory totals do not reconcile');
 for(const r of completed.flatMap(l=>l.history).concat(h)){
  for(const k of ['orders','sold','filled','inspected','procurement','openingBook','spoiled','cogs','waste','bills','hiring','maintenance'])nonnegative(r[k],k);
  for(const k of ['openingCash','closingCash'])int(r[k],k);
  assert(r.rival&&Number.isSafeInteger(r.rival.operating),'Invalid rival record');
  assert(r.operating===r.revenue-r.cogs-r.waste-r.bills-r.hiring-r.maintenance,'Factory operating profit does not reconcile');
 }
 const reports=completed.flatMap(l=>l.history).concat(h);
 const fulfilledProfitably=reports.filter(r=>r.orders>0&&r.sold*100>=r.orders*80&&r.operating>0&&r.closingCash>=0).length;
 levels.push(p);
 const skills=Skills.skillsProfile(s);
 return {records:Object.freeze(levels.flatMap(l=>l.records)),fulfilledProfitably,weeks:sum(levels.map(x=>x.weeks),'weeks'),revenue:sum(levels.map(x=>x.revenue),'revenue'),operating:sum(levels.map(x=>x.operating),'profit'),delivered:sum(levels.map(x=>x.delivered),'units'),week:s.week,status:s.status,level:s.career?s.career.level+1:1,mode:s.career?'Factory career':'Classic challenge',cash:int(s.cash,'factory cash'),skills:{total:skills.total,credentials:skills.credentials,values:skills.values.map(v=>({id:v.id,xp:v.xp,rank:v.rank,name:Skills.skillDefinitions.find(d=>d.id===v.id).name}))}};
}
function capture(read,deps){
 const {Y,C,G,Skills}=deps;
 function get(key,run,missing){try{const raw=read(key);return raw===null&&missing?{status:'missing'}:{status:'ok',value:run(raw),saved:raw!==null}}catch(e){return {status:'unavailable',reason:String(e.message||e)}}}
 let receipt;
 const company=get(KEYS.company,raw=>{
  const verified=C.verifyCompany(raw,Y);receipt=verified.receipt;
  const s=receipt.statements;assert(s.balanced,'Company books do not balance');
  for(const k of ['cash','inventory','revenue','operating','net','assets','liabilities','equity'])int(s[k],k);
  return {cash:s.cash,inventory:s.inventory,revenue:s.revenue,operating:s.operating,net:s.net,assets:s.assets,liabilities:s.liabilities,equity:s.equity,
   ledgerEntries:receipt.journal.length,salesOrders:(receipt.sales?.orders||[]).length,purchaseOrders:(receipt.replenishment?.orders||[]).length,balanced:true};
 });
 const customer=get(KEYS.customer,raw=>{
  assert(company.status==='ok','Company ledger is unavailable');
  const crm=C.validate(JSON.parse(raw)),s=C.stats(crm,receipt);
  for(const k of ['open','weighted','booked','realized'])nonnegative(s[k],k);
  return {accounts:crm.accounts.length,deals:crm.deals.length,open:s.open,weighted:s.weighted,booked:s.booked,realized:s.realized,won:s.won,followups:crm.tasks.filter(t=>!t.done).length};
 },true);
 return {company,customer,shop:get(KEYS.shop,raw=>shop(JSON.parse(raw)),true),factory:get(KEYS.factory,raw=>factory(JSON.parse(raw),G,Skills),true)};
}
const PENDING='your-zone-transfer-pending-v1';
function campaignKey(source,s){
 assert(s&&['shop','factory'].includes(source),'Invalid source campaign');
 const identity=source==='shop'?(s.campaignId||[s.seed,s.finance,s.manager,s.challenge||'career'].join(':')):[s.career?.completed?.[0]?.seed??s.seed,s.finance,s.career?'career':'classic'].join(':');
 return source+':'+identity;
}
function assertTransferSave(read,source,s){
 assert(read(PENDING)===null,'Finish the pending capital transfer in YOUR.COMPANY first');
 if(!s)return;
 const raw=read(KEYS.company);if(raw===null){assert(!s.integrationTransfer,"Campaign receipt has no matching company transaction");return;}
 const state=JSON.parse(raw).state;
 assert(Array.isArray(state?.steps),'Company records need recovery');
 const t=state.steps.find(x=>x.action==='campaign-capital'&&x.transfer.campaign===campaignKey(source,s))?.transfer;
 if(t)assert(s.integrationTransfer?.id===t.id&&s.integrationTransfer.amount===t.amount&&(source==='shop'?cents(s.cash,'cash'):s.cash)===t.after,'This campaign already transferred capital. Restore its post-transfer backup instead.');
 else assert(!s.integrationTransfer,'Campaign receipt has no matching company transaction');
}
function transferPlan(source,sourceRaw,companyRaw,amount,deps){
 const {Y,C,G,Skills}=deps,s=JSON.parse(sourceRaw);
 const r=source==='shop'?shop(s):source==='factory'?factory(s,G,Skills):null;
 assert(r&&(s.status==='won'||s.status==='finished')&&!s.shift,'Finish the campaign before transferring earned capital');
 assert(source!=='shop'||!s.challenge,'Daily challenges are not eligible for capital transfers');
 assert(source!=='factory'||!s.career||s.career.level===G.LEVELS.length-1,'Finish the full factory career first');
 assert(!s.integrationTransfer,'Campaign already transferred capital');
 const current=C.verifyCompany(companyRaw,Y),campaign=campaignKey(source,s);
 assert(!current.receipt.transfers.some(t=>t.campaign===campaign),'Campaign already transferred capital');
 const eligible=Math.min(r.cash,source==='factory'?s.totalProfit:r.operating);
 assert(Number.isSafeInteger(amount)&&amount>0&&amount<=eligible,'Amount exceeds earned, available capital');
 const evidence=Y.sha256(sourceRaw),t={id:Y.sha256(campaign),source,campaign,amount,before:r.cash,after:r.cash-amount,evidence};
 const next={...s,cash:source==='shop'?t.after/100:t.after,integrationTransfer:t};
 if(source==='factory')assert(G.valid(next),'Invalid resulting factory campaign');
 const step={action:'campaign-capital',transfer:t};
 const target=Y.workflow.transition(current.state,step);
 assert(target.receipt.statements.cash-current.receipt.statements.cash===amount&&target.receipt.statements.balanced,'Capital posting failed to reconcile');
 return {source,sourceBefore:sourceRaw,sourceAfter:JSON.stringify(next),companyBefore:companyRaw,step};
}
function recoverTransfer(storage,deps){
 const raw=storage.getItem(PENDING);assert(raw!==null,'No pending transfer');
 const {Y,C}=deps,record=JSON.parse(raw);
 assert(record.checksum===Y.sha256(JSON.stringify(record.plan)),'Transfer recovery checksum mismatch');
 const p=record.plan,t=p.step.transfer,key=KEYS[p.source];
 const expected=transferPlan(p.source,p.sourceBefore,p.companyBefore,t.amount,deps);
 assert(JSON.stringify(expected)===JSON.stringify(p),'Transfer recovery record does not reconcile');
 const current=storage.getItem(key);
 assert(current===p.sourceBefore||current===p.sourceAfter,'Source campaign changed; retain recovery record');
 let companyRaw=storage.getItem(KEYS.company),company=C.verifyCompany(companyRaw,Y);
 const existing=company.receipt.transfers.find(x=>x.id===t.id);
 if(existing)assert(JSON.stringify(existing)===JSON.stringify(t),'Conflicting company transfer');
 if(current===p.sourceBefore){storage.setItem(key,p.sourceAfter);assert(storage.getItem(key)===p.sourceAfter,'Source debit could not be verified')}
 if(!existing){
  const next=Y.workflow.transition(company.state,p.step);assert(storage.getItem(KEYS.company)===companyRaw,'Company changed; retry recovery');
  storage.setItem(KEYS.company,C.envelope(next.next,Y));
 }
 const posted=C.verifyCompany(storage.getItem(KEYS.company),Y).receipt.transfers.find(x=>x.id===t.id);
 assert(JSON.stringify(posted)===JSON.stringify(t)&&storage.getItem(key)===p.sourceAfter,'Transfer could not be reconciled; retain recovery record');
 storage.removeItem(PENDING);return t;
}
function startTransfer(storage,source,amount,deps){
 assert(storage.getItem(PENDING)===null,'Resolve the pending transfer first');
 const plan=transferPlan(source,storage.getItem(KEYS[source]),storage.getItem(KEYS.company),amount,deps);
 storage.setItem(PENDING,JSON.stringify({plan,checksum:deps.Y.sha256(JSON.stringify(plan))}));
 return recoverTransfer(storage,deps);
}
// Direct field actions: the same engines and company action log, no new currency or shadow economy.
const WORLD_LOCS=Object.freeze({
 shop:{name:'The Market',app:'YOUR.SHOP',link:'/games/your-shop/'},
 factory:{name:'The Works',app:'YOUR.FACTORY',link:'/games/your-factory/'},
 customer:{name:'Market Square',app:'YOUR.CUSTOMER',link:'/yci/customer/'},
 manager:{name:'Dispatch Office',app:'YOUR.MANAGER',link:'/yci/console/'},
 company:{name:'Town Hall',app:'YOUR.COMPANY',link:'?office=1'}
});
const fmt=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
function worldScene(read,loc,deps){
 const {Y,C,G,Skills,Shop}=deps;assert(WORLD_LOCS[loc],'Unknown town location');
 const a=(id,label,secondary=false)=>({id,label,secondary}),actions=[],facts=[],tiles=[];let title=WORLD_LOCS[loc].name,description='',progress=null;
 const pending=read(PENDING)!==null;
 if(loc==='shop'){
  const raw=read(KEYS.shop);
  if(raw===null){description='Your first shop is ready to open. Start with your own savings and a community-minded manager.';actions.push(a('open','Open my shop'));return {title,description,actions:pending?[]:actions,facts,tiles,progress,pending}}
  const s=Shop.hydrate(JSON.parse(raw)),r=shop(s);
  assert(Shop.FINANCE.some(f=>f.id===s.finance)&&Shop.MANAGERS.some(m=>m.id===s.manager)&&Array.isArray(s.stock)&&s.stock.length===4,'Shop campaign needs attention');
  facts.push(['Week',Math.min(s.week,16)+'/16'],['Cash',fmt(r.cash)],['Profit',fmt(r.operating)]);
  if(s.status!=='playing'){description='Campaign complete. Visit Town Hall to review your earned capital; manage or start another campaign in the shop office.'}
  else if(!s.shift){description='Get the shelves ready and open the doors for this week of trading.';actions.push(s.liveVersion>=2?a('open-shift','Stock shelves & open'):a('trade-week','Trade the week (classic)'));if(Shop.expand(s))actions.push(a('expand','Expand shop',true));}
  else{
   const sh=Shop.shiftStats(s);progress={now:s.shift.tick,max:Shop.SHIFT_TICKS,label:'Trading shift'};
   facts.push(['Sold',sh.sold],['In line',sh.queued],['Sales',fmt(Math.round(sh.revenue*100))]);
   tiles.push(...Shop.PRODUCTS.map((p,i)=>({icon:p.icon,name:p.name,value:s.shift.shelf[i],unit:'on shelf',max:Shop.shelfCapacity(s)})));
   if(s.shift.tick===Shop.SHIFT_TICKS){description='The shop is closed. Count the cash, settle the costs and secure the week’s result.';actions.push(a('close-shift','Close & count the week'))}
   else{description='Serve shoppers, refill shelves and keep the checkout moving.';actions.push(a('serve','Serve next customers'));if(Shop.refillShelves(s))actions.push(a('refill','Refill shelves',true));if(Shop.assistCheckout(s))actions.push(a('checkout','Help checkout',true));for(let i=0;i<Shop.PRODUCTS.length;i++)if(s.shift.shelf[i]<10&&Shop.restock(s,i,30))actions.push(a('restock-'+i,'Buy '+Shop.PRODUCTS[i].name,true))}
  }
 }else if(loc==='factory'){
  const raw=read(KEYS.factory);
  if(raw===null){description='Open your first production line. Turn materials into finished products and ship customer orders.';actions.push(a('open','Open my factory'));return {title,description,actions:pending?[]:actions,facts,tiles,progress,pending}}
  const s=JSON.parse(raw),r=factory(s,G,Skills);
  facts.push(['Week',s.week],['Cash',fmt(s.cash)],['Profit',fmt(r.operating)]);
  if(s.status!=='playing'){const next=G.nextLevel(s);description=next?'You met your quota. A new factory is ready to unlock.':'Campaign complete. Review earned capital at Town Hall.';if(next)actions.push(a('next-level','Unlock next factory'))}
  else if(!s.shift){description='Prepare the materials and crew before opening the production line.';if(G.plan(s))actions.push(a('plan','Order materials'));actions.push(a('start','Start production',actions.length>0));if(G.hire(s))actions.push(a('hire','Hire worker',true));if(G.expand(s))actions.push(a('expand','Expand line',true));if(G.service(s))actions.push(a('service','Service machines',true))}
  else{
   progress={now:s.shift.tick,max:G.TICKS,label:'Production shift'};
   tiles.push(...[['🧺','Raw materials','tuna'],['⚙️','In production','wip'],['📦','Sealed','sealed'],['✅','Ready to ship','finished']].map(([icon,name,k])=>({icon,name,value:s.inventory[k].qty,unit:'units'})));
   facts.push(['Shipped',s.shift.sold],['Orders left',G.sum(s.shift.remaining)]);
   if(s.shift.tick===G.TICKS){description='The shift is done. Close the books to record the week’s results.';actions.push(a('close','Close production week'))}
   else if(s.shift.jam){description='The line has jammed. Fix the machine and get production moving.';actions.push(a('jam','Clear the jam'));actions.push(a('tick','Wait for next pulse',true))}
   else{description='Run the production line. Move your worker to quality or dispatch when needed.';actions.push(a('tick','Run production pulse'));if(G.inspect(G.assign(s,0,'inspect')))actions.push(a('inspect','Inspect batch',true));if(G.rush(G.assign(s,0,'dispatch')))actions.push(a('ship','Dispatch goods',true));}
  }
 }else{
  const verified=C.verifyCompany(read(KEYS.company),Y),r=verified.receipt;
  if(loc==='customer'){
   const raw=read(KEYS.customer),crm=raw===null?C.seed(new Date().toISOString().slice(0,10)):C.validate(JSON.parse(raw));
   const d=crm.deals.find(d=>['Lead','Qualified','Proposal','Negotiation','Handoff pending'].includes(C.status(d,r)));
   if(d){const account=crm.accounts.find(a=>a.id===d.accountId),status=C.status(d,r);title=account.name;description=d.title+' · '+d.notes;
    facts.push(['Stage',status],['Product',C.product(d)],['Order',d.qty+' units · '+fmt(d.qty*d.unitPrice)]);
    if(status==='Negotiation'||status==='Handoff pending')actions.push(a('win:'+d.id,'Send order to Dispatch'));else actions.push(a('advance:'+d.id,({Lead:'Meet the buyer',Qualified:'Make an offer',Proposal:'Confirm the deal'})[status]));
   }else{description='All current customer opportunities have been handled. Meet another buyer in the customer office.'}
  }else if(loc==='manager'){
   const orders=[...(r.replenishment?.orders||[]).filter(o=>!['CANCELLED','STORED','QC_RESOLVED'].includes(o.status)).map(o=>({...o,kind:'purchase'})),...(r.sales?.orders||[]).filter(o=>!['CANCELLED','FULFILLED'].includes(o.status)).map(o=>({...o,kind:'sale'})),...(r.expenses?.orders||[]).filter(o=>!['CANCELLED','PAID'].includes(o.status)).map(o=>({...o,kind:'expense'}))];
   const o=orders[0];facts.push(['Open jobs',orders.length],['Company cash',fmt(r.statements.cash)]);
   if(!o){description='All assignments are complete. A new customer order will arrive here when you win it.'}
   else{title=o.kind==='sale'?'Customer delivery':o.kind==='purchase'?'Incoming stock':'Pay company bill';description=o.id+' · '+(o.sku?o.sku.slice(6)+' · '+o.qty+' units':o.category)+' · '+fmt(o.amount);
    facts.push(['Status',o.status.replaceAll('_',' ')]);
    const product=r.catalog.find(p=>'stock.'+p.sku===o.sku);
    if(o.status==='AWAITING_APPROVAL'){
     if(o.kind==='sale'&&product.available<o.qty){description+=' — stock is short. Request the missing units before approving.';actions.push(a('replenish:'+o.id,'Request missing stock'))}
     else actions.push(a('approve:'+o.kind+':'+o.id,'Approve assignment'));
    }else if(o.status==='APPROVED')actions.push(a('execute:'+o.kind+':'+o.id,o.kind==='sale'?'Deliver customer order':o.kind==='purchase'?'Receive delivery':'Pay bill'));
    else if(o.status==='RECEIVED')actions.push(a('inspect:'+o.id,'Inspect & accept all units'));
    else if(o.status==='QC_PASSED')actions.push(a('store:'+o.id,'Move goods to storage'));
    else if(o.status==='QC_HOLD'){description+=' — rejected units must be resolved in the dispatch office.'}
   }
  }else{
   const records=capture(read,deps),q=quests(records);
   description=q.next?'Your next milestone: '+q.next.title+'. '+q.next.target:'All business milestones earned. Keep growing your town!';
   facts.push(['Career',q.rank],['Milestones',q.completed+'/'+q.total],['Cash',fmt(r.statements.cash)],['Net income',fmt(r.statements.net)]);
   progress={now:q.completed,max:q.total,label:'Business career'};
   for(const source of ['shop','factory']){
    const raw=read(KEYS[source]);if(!raw)continue;
    try{const s=JSON.parse(raw),v=source==='shop'?shop(s):factory(s,G,Skills),max=Math.min(v.cash,source==='shop'?v.operating:s.totalProfit);if(max>0){transferPlan(source,raw,read(KEYS.company),max,deps);actions.push(a('capital:'+source+':'+max,'Transfer '+fmt(max)+' earned '+source+' capital',true))}}catch{}
   }
  }
 }
 return {title,description,facts,tiles,actions:pending?[]:actions,progress,pending};
}
function worldPerform(storage,loc,id,deps){
 const read=k=>storage.getItem(k),{Y,C,G,Shop}=deps;
 const scene=worldScene(read,loc,deps);assert(scene.actions.some(x=>x.id===id),'This action is no longer available; refresh the field');
 assert(read(PENDING)===null,'Resolve pending capital transfer in the company office');
 const key=KEYS[loc],raw=read(key);
 function save(k,before,next){assert(read(k)===before,'Records changed in another tab');storage.setItem(k,next);assert(read(k)===next,'Save could not be verified')}
 if(loc==='shop'||loc==='factory'){
  let s=raw===null?null:JSON.parse(raw),n;
  if(loc==='shop'){
   if(s)s=Shop.hydrate(s);
   if(id==='open'){n=Shop.enableLive(Shop.create('self','diaz'),3);n.campaignId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
   else if(id==='open-shift')n=Shop.startShift(Shop.auto(s));
   else if(id==='trade-week')n=Shop.advance(Shop.auto(s));
   else if(id==='serve')n=Shop.stepShift(s);
   else if(id==='refill')n=Shop.refillShelves(s);
   else if(id==='checkout')n=Shop.assistCheckout(s);
   else if(id==='close-shift')n=Shop.finishShift(s);
   else if(id==='expand')n=Shop.expand(s);
   else if(id.startsWith('restock-'))n=Shop.restock(s,Number(id.slice(8)),30);
   assert(n,'Shop action prevented by game rules');shop(n);
  }else{
   if(id==='open')n=G.createCareer('self');
   else if(id==='plan')n=G.plan(s);
   else if(id==='start')n=G.start(s);
   else if(id==='tick')n=G.tick(s);
   else if(id==='close')n=G.close(s);
   else if(id==='next-level')n=G.nextLevel(s);
   else if(id==='hire')n=G.hire(s);
   else if(id==='expand')n=G.expand(s);
   else if(id==='service')n=G.service(s);
   else if(id==='jam')n=G.clearJam(G.assign(s,0,'jam'));
   else if(id==='inspect')n=G.inspect(G.assign(s,0,'inspect'));
   else if(id==='ship')n=G.rush(G.assign(s,0,'dispatch'));
   assert(n&&G.valid(n),'Factory action prevented by game rules');
  }
  assertTransferSave(read,loc,n);save(key,raw,JSON.stringify(n));return 'Saved to '+WORLD_LOCS[loc].app;
 }
 const cr=read(KEYS.company),current=C.verifyCompany(cr,Y),r=current.receipt;
 if(loc==='customer'){
  const crm=raw===null?C.seed(new Date().toISOString().slice(0,10)):C.validate(JSON.parse(raw)),[verb,deal]=id.split(':'),d=crm.deals.find(x=>x.id===deal);
  if(verb==='advance'){const n=C.changeStage(crm,deal,C.STAGES[C.STAGES.indexOf(d.stage)+1],r);save(key,raw,JSON.stringify(n));return 'Customer relationship advanced'}
  const prepared=C.prepareWin(crm,deal,r),p=JSON.stringify(prepared);save(key,raw,p);
  const x=C.handoff(prepared,deal,current.state,Y);if(x.created)save(KEYS.company,cr,C.envelope(x.state,Y));save(key,p,JSON.stringify(x.crm));return 'Order sent to Dispatch Office';
 }
 if(loc==='company'){const [,source,amount]=id.split(':');const t=startTransfer(storage,source,Number(amount),deps);return 'Transferred '+fmt(t.amount)+' earned capital'}
 const [verb,kind,oid]=id.split(':');let step;
 if(verb==='approve'){const o=(kind==='sale'?r.sales:kind==='purchase'?r.replenishment:r.expenses).orders.find(o=>o.id===oid);step={action:'approve-'+kind,id:oid,fingerprint:o.fingerprint,approver:r.approver}}
 else if(verb==='execute')step={action:{sale:'fulfill-sale',purchase:'receive-purchase',expense:'pay-expense'}[kind],id:oid};
 else if(verb==='inspect'){const o=r.replenishment.orders.find(o=>o.id===kind);step={action:'inspect-purchase',id:kind,accepted:o.qty}}
 else if(verb==='store')step={action:'store-purchase',id:kind};
 else if(verb==='replenish'){const o=r.sales.orders.find(o=>o.id===kind),p=r.catalog.find(x=>'stock.'+x.sku===o.sku);step={action:'purchase-order',order:{id:'FIELD-PO-'+(current.state.steps.length+1),sku:p.sku,qty:o.qty-p.available,unitCost:p.policy.unitCost}}}
 assert(step,'Unknown field action');const x=Y.workflow.transition(current.state,step);save(KEYS.company,cr,C.envelope(x.next,Y));return 'Assignment recorded in company books';
}
// Career quests are derived from actual records, never stored or claimed by a click.
const tasks=[
 ['customer-order','First deal','Win a customer order.','customer','/yci/customer/',v=>v.booked>0,v=>v.booked>0?'Order booked':'Find a buyer'],
 ['customer-delivery','Deliver the promise','Approve and fulfill a booked order.','customer','/yci/console/',v=>v.realized>0,v=>v.realized>0?'Order delivered':'Ship the order'],
 ['shop-profit','Open for business','Close a profitable shop week.','shop','/games/your-shop/',v=>v.profitableWeeks>0,v=>v.profitableWeeks+' profitable weeks'],
 ['factory-delivery','Run the line','Ship 80% of orders in a profitable factory week.','factory','/games/your-factory/',v=>v.fulfilledProfitably>0,v=>v.fulfilledProfitably+' qualifying weeks'],
 ['shop-growth','Build a chain','Close a week with 2 shops and a profitable campaign.','shop','/games/your-shop/',v=>v.settledLocations>=2&&v.operating>0,v=>v.settledLocations+'/2 shops · '+(v.operating>0?'profitable':'profit needed')],
 ['factory-credentials','Lead the crew','Earn 6 factory business credentials.','factory','/games/your-factory/',v=>v.skills.credentials>=6,v=>v.skills.credentials+'/6 credentials'],
 ['shop-rivals','Beat the competition','Out-earn both rival shops in a profitable week.','shop','/games/your-shop/',v=>v.winningWeeks>0,v=>v.winningWeeks+' winning weeks'],
 ['factory-master','Master the business','Earn all 12 factory business credentials.','factory','/games/your-factory/',v=>v.skills.credentials===12,v=>v.skills.credentials+'/12 credentials']
];
function quests(r){
 const entries=tasks.map(([id,title,target,source,url,done,progress])=>{
  const a=r[source],available=a?.status==='ok',blocked=a?.status==='unavailable';
  return {id,title,target,url,done:available&&done(a.value),blocked,progress:available?progress(a.value):blocked?'Records unavailable':'Not started'};
 });
 const completed=entries.filter(x=>x.done).length;
 const ranks=['Entrepreneur','Associate','Operator','Supervisor','Director'];
 return {entries,completed,total:entries.length,rank:ranks[Math.floor(completed/2)],next:entries.find(x=>!x.done)||null};
}
return Object.freeze({KEYS,PENDING,shop,factory,capture,quests,campaignKey,assertTransferSave,transferPlan,startTransfer,recoverTransfer,WORLD_LOCS,worldScene,worldPerform});
});
