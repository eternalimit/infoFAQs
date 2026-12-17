/* YOUR.COMPANY read-only reporting adapter, schema 1.
   Canonical company books are YCI's replayed ledger; separate game campaigns
   supply settled operating reports and earned skills, never cash postings. */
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
return Object.freeze({KEYS,shop,factory,capture,quests});
});
