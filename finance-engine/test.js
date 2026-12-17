'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const f=require('./engine');
const c=x=>Math.round(x*100);
let checks=0;
function equal(a,b){assert.deepEqual(a,b);checks++}
function rejects(fn,pattern){assert.throws(fn,pattern);checks++}
function testLedger(){
  const events=[
    {id:'01',type:'fund',amount:100000},
    {id:'02',type:'borrow',amount:50000},
    {id:'03',type:'buy',sku:'tuna',qty:100,amount:10000},
    {id:'04',type:'buy',sku:'tin',qty:100,amount:3000},
    {id:'05',type:'produce',sku:'can',qty:80,inputs:[{sku:'tuna',qty:80},{sku:'tin',qty:80}],conversionCost:800},
    {id:'06',type:'sell',sku:'can',qty:60,amount:22800},
    {id:'07',type:'writeOff',sku:'can',qty:5},
    {id:'08',type:'expense',amount:1000},
    {id:'09',type:'interest',amount:500},
    {id:'10',type:'capex',amount:5000},
    {id:'11',type:'repay',amount:2000},
    {id:'12',type:'distribute',amount:500},
  ];
  const s=f.replay(events);
  equal(s.inventory,{tuna:{qty:20,cost:2000},tin:{qty:20,cost:600},can:{qty:15,cost:2100}});
  equal(f.statements(s),{cash:150000,revenue:22800,cogs:8400,waste:700,expenses:1000,interest:500,inventory:4700,equipment:5000,operating:12700,net:12200,assets:159700,liabilities:48000,equity:111700,balanced:true});
  equal(f.replay(JSON.parse(JSON.stringify(events))),s);
  for(const j of s.journal)equal(j.lines.reduce((n,x)=>n+x.debit-x.credit,0),0);
  const before=JSON.stringify(s);
  rejects(()=>f.apply(s,events[2]),/Duplicate/);
  rejects(()=>f.apply(s,{id:'13',type:'sell',sku:'can',qty:16,amount:1}),/Insufficient inventory/);
  rejects(()=>f.apply(s,{id:'13',type:'buy',sku:'can',qty:1,amount:999999}),/Insufficient cash/);
  rejects(()=>f.apply(s,{id:'13',type:'repay',amount:48001}),/exceeds debt/);
  rejects(()=>f.apply(s,{id:'13',type:'produce',sku:'other',qty:1,inputs:[{sku:'tuna',qty:1},{sku:'tin',qty:21}]}),/Insufficient inventory/);
  rejects(()=>f.apply(s,{id:'13',type:'buy',sku:'__proto__',qty:1,amount:1}),/Invalid SKU/);
  equal(JSON.stringify(s),before);
  equal(f.issue(f.pool(3,100),1),{pool:{qty:2,cost:67},cost:33});
  equal(f.issue(f.pool(2,67),2),{pool:{qty:0,cost:0},cost:67});
  rejects(()=>f.pool(0,1),/Cost without inventory/);
  rejects(()=>f.issue(f.pool(1,5),.5),/Invalid quantity/);
  rejects(()=>f.receive(f.pool(1,Number.MAX_SAFE_INTEGER),1,1),/Invalid total/);
  // Independent small-value oracle: arithmetic across every valid issue.
  for(let q=0;q<=24;q++)for(let cost=0;cost<=103;cost++){
    if(!q&&cost)continue;
    for(let n=0;n<=q;n++){
      const result=f.issue(f.pool(q,cost),n);
      const expected=q?Math.floor(cost*n/q+.5):0;
      equal(result,{pool:{qty:q-n,cost:cost-expected},cost:expected});
    }
  }
}
function testShop(S){
 let weeks=0;
 for(let seed=1;seed<=40;seed++)for(const finance of ['self','loan','partner'])for(const liveVersion of [0,3]){
   let s=S.create(finance,'diaz',seed);
   if(liveVersion)s=S.enableLive(s,liveVersion);
   while(s.status==='playing'){
     if(liveVersion&&s.week===1)s=S.staffChange(s,'cashier',true)||s;
     s=S.auto(s);
     const opening=s;
     let n;
     if(liveVersion){
       s=S.startShift(s);
       if(!s)break;
       while(s.shift.tick<S.SHIFT_TICKS)s=S.stepShift(S.refillShelves(s)||s);
       n=S.finishShift(s);
     }else n=S.advance(s);
     assert(n,'Shop close rejected');
     const r=n.last;
     for(let i=0;i<r.market.length;i++){
       const m=r.market[i],v=f.settleInventory({opening:f.pool(opening.stock[i],c(m.openingBook)),purchased:f.pool(m.filled,c(m.cost)),sold:r.sales[i],spoiled:r.waste[i]});
       equal(v,{closing:{qty:r.stock[i],cost:c(m.endingBook)},cogs:c(m.cogs),waste:c(m.spoilage)});
     }
     const d=f.closePeriod({openingCash:c(opening.cash)+c(r.hiringCost),openingDebt:c(opening.debt),openingBook:c(S.inventoryValue(opening)),revenue:c(r.revenue),cogs:c(r.cogs),waste:c(r.wasteCost),expenses:c(r.fixed)+c(r.promo)+c(r.hiringCost),procurement:c(r.procurement),principalLimit:50000,shareBps:Math.round(opening.share*10000),rateRounding:'legacy-dollar'});
     equal(d,{operating:c(r.operating),interest:c(r.interest),principal:c(r.principal),share:c(r.share),net:c(r.net),closingCash:c(n.cash),closingDebt:c(n.debt),closingBook:c(S.inventoryValue(n))});
     weeks++;s=n;
   }
 }
 return weeks;
}
function testFactory(F){
 let weeks=0;
 for(let seed=1;seed<=40;seed++)for(const finance of ['self','loan','partner'])for(const career of [false,true]){
   let s=career?F.createCareer(finance,seed):F.create(finance,seed);
   while(s.status==='playing'){
     if(s.week===1)s=F.hire(s)||s;
     if(s.week%3===1)s=F.service(s)||s;
     s=F.expand(s)||s;
     const opening=s;
     s=F.start(F.plan(s)||s);
     while(s.shift.tick<F.TICKS)s=F.tick(s);
     const n=F.close(s),r=n.history.at(-1);
     const d=f.closePeriod({openingCash:r.openingCash,openingDebt:opening.debt,openingBook:r.openingBook,revenue:r.revenue,cogs:r.cogs,waste:r.waste,expenses:r.bills+r.hiring+r.maintenance,procurement:r.procurement,production:r.productionCost,capex:r.capex,principalLimit:25000,shareBps:opening.share*100,shareAfterInterest:true});
     equal(d,{operating:r.operating,interest:r.interest,principal:r.principal,share:r.share,net:r.operating-r.interest-r.share,closingCash:r.closingCash,closingDebt:n.debt,closingBook:r.closingBook});
     weeks++;s=n;
   }
 }
 return weeks;
}
testLedger();
const baseline=process.argv[2];
const S=require(baseline?path.resolve(baseline,'shop.js'):'../games/your-shop/engine.js');
const F=require(baseline?path.resolve(baseline,'factory.js'):'../games/your-factory/engine.js');
const shop=testShop(S),factory=testFactory(F);
console.log(JSON.stringify({status:'PASS',assertions:checks,shopClosedWeeks:shop,factoryClosedWeeks:factory},null,2));
