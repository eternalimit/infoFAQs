(function(root){
'use strict';
const PRODUCTS=[
{id:'lemonade',name:'Sunshine Lemonade',icon:'🍋',source:'Riverbank citrus growers',cost:1.25,price:4.5,min:3,max:7,demand:220,color:'#f5c64e'},
{id:'rice',name:'Delta Rice Bowls',icon:'🍚',source:'Yolo rice farms',cost:2.2,price:6,min:4,max:9,demand:164,color:'#f0d9a4'},
{id:'bites',name:'Little Sprout Bites',icon:'🌱',source:'Local grain & produce',cost:1.8,price:5,min:3,max:8,demand:145,color:'#a1c27c'},
{id:'lemon',name:'Lemon Pantry Jars',icon:'🍯',source:'West Sacramento orchards',cost:2.8,price:7.5,min:5,max:11,demand:105,color:'#f3a772'}
];
const FINANCE=[
{id:'self',name:'Bootstrap',cash:22000,debt:0,share:0,desc:'Your savings. No debt, no profit sharing.'},
{id:'loan',name:'Bank loan',cash:34000,debt:12000,share:0,desc:'$12,000 loan. $500 principal per week + 1% weekly interest.'},
{id:'partner',name:'Local investor',cash:40000,debt:0,share:.18,desc:'More capital. Share 18% of positive weekly operating profit.'}
];
const MANAGERS=[
{id:'lee',name:'Jamie Lee',role:'The cost controller',wage:360,bonus:1.00,reputation:0.5,desc:'Low overhead and dependable service.'},
{id:'diaz',name:'Alex Diaz',role:'The community builder',wage:490,bonus:1.09,reputation:2.5,desc:'More shoppers and stronger reputation.'},
{id:'park',name:'Morgan Park',role:'The retail veteran',wage:620,bonus:1.22,reputation:1.5,desc:'Higher customer capacity and demand.'}
];
const EVENTS=[
{name:'Farmers market weekend',text:'A neighborhood market is drawing families downtown.',offer:'Book a tasting booth',cost:180,boost:1.22,rep:2,base:1.06},
{name:'Early heat wave',text:'Warm weather brings a rush for cold drinks.',offer:'Set up an outdoor cooler',cost:100,boost:1.16,rep:1,base:1.04,lemon:1.35},
{name:'Local school fundraiser',text:'The community is raising money for school supplies.',offer:'Sponsor the event',cost:250,boost:1.12,rep:5,base:.98},
{name:'Rainy forecast',text:'Walk-in traffic could be slower this week.',offer:'Run free pickup promotion',cost:130,boost:1.15,rep:1,base:.8},
{name:'Grower harvest glut',text:'Local growers are promoting the season’s harvest.',offer:'Host a farm-to-shop display',cost:100,boost:1.18,rep:2,base:1.08},
{name:'New competitor',text:'A nearby grocer is offering aggressive discounts.',offer:'Launch a loyalty event',cost:180,boost:1.17,rep:2,base:.86},
{name:'Community festival',text:'The weekend festival will bring extra foot traffic.',offer:'Join the festival map',cost:200,boost:1.25,rep:2,base:1.1},
{name:'Quiet trading week',text:'An ordinary week is a chance to build loyal regulars.',offer:'Offer a sample station',cost:100,boost:1.13,rep:2,base:1}
];
const RIVALS=[
{id:'delta',name:'Delta Discount',approach:'Low prices, high volume',priceFactor:.88,startCash:15500},
{id:'orchard',name:'Orchard Select',approach:'Premium goods, loyal customers',priceFactor:1.10,startCash:20500}
];
const MAX_WEEKS=16, START_COST=6000, EXPAND_COST=8500, COMPETITION_VERSION=2;
const rnd=(n)=>{let x=Math.sin(n*917.713+73.12)*100000;return x-Math.floor(x)};
const round=n=>Math.round(n*100)/100;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
function eventFor(s){return EVENTS[Math.floor(rnd(s.seed+s.week*17)*EVENTS.length)]}
function create(finance='self',manager='diaz',seed=Math.floor(Math.random()*1e8),competitionVersion=COMPETITION_VERSION){
const f=FINANCE.find(x=>x.id===finance),m=MANAGERS.find(x=>x.id===manager);
if(!f||!m||![1,2].includes(competitionVersion))throw Error('Invalid financing, manager, or competition version');
return {version:1,seed,finance,manager,week:1,cash:f.cash-START_COST-800,debt:f.debt,share:f.share,stores:1,rep:42,profit:0,revenue:0,served:0,stock:PRODUCTS.map(()=>0),stockValue:PRODUCTS.map(()=>0),marketVersion:1,competitionVersion,rivals:RIVALS.map(r=>({id:r.id,cash:r.startCash,stores:1,rep:r.id==='delta'?42:58,profit:0,revenue:0,prices:PRODUCTS.map(p=>round(p.price*r.priceFactor)),last:null,...(competitionVersion===2?{stock:PRODUCTS.map(()=>0),stockValue:PRODUCTS.map(()=>0)}:{})})),prices:PRODUCTS.map(p=>p.price),orders:PRODUCTS.map(()=>0),marketing:0,acceptEvent:false,status:'playing',history:[],upgrades:[],last:null};
}
// Deterministic simulated wholesale exchange. Every week growers offer finite lots,
// outside buyers consume stock, and the remaining supply is repriced for market pressure.
// Names and conditions are fictional; no real supplier or live commodity feed is implied.
const GROWERS=[
  ['Riverbank Citrus Cooperative','Delta Citrus Exchange'],
  ['Yolo Rice Cooperative','Valley Grain Exchange'],
  ['Little Valley Produce Cooperative','Delta Grain & Produce Exchange'],
  ['West Sacramento Orchard Cooperative','Riverbank Pantry Exchange']
];
function hydrate(s){
  const n=structuredClone(s);
  // Legacy saves valued every remaining unit at the original fixed input cost.
  if(!Array.isArray(n.stockValue)||n.stockValue.length!==PRODUCTS.length)
    n.stockValue=n.stock.map((q,i)=>round(q*PRODUCTS[i].cost));
  n.marketVersion=1;
  return n;
}
function stockBook(s,i){return Array.isArray(s.stockValue)?s.stockValue[i]:round(s.stock[i]*PRODUCTS[i].cost)}
function inventoryValue(s){return round(PRODUCTS.reduce((sum,p,i)=>sum+stockBook(s,i),0))}
// Rival retail offers are set before the player plans orders. Existing campaigns
// without competitionVersion continue on their original rules.
function rivalsFor(s,i){
  if(![1,2].includes(s.competitionVersion)||!Array.isArray(s.rivals))return [];
  const p=PRODUCTS[i],e=eventFor(s);
  return s.rivals.map((r,j)=>{
    const profile=RIVALS[j];
    if(r.cash<=0)return {id:r.id,name:profile.name,price:r.prices[i],orders:0,stores:r.stores,rep:r.rep,...(s.competitionVersion===2?{demand:0,openingStock:r.stock[i]}:{})};
    const price=r.prices[i],demand=Math.max(0,Math.round(p.demand*r.stores*(.78+r.rep/190)*Math.pow(p.price/price,1.25)*e.base*(.86+.22*rnd(s.seed+s.week*211+i*73+j*193))));
    if(s.competitionVersion===2){
      // Carry stock before placing fresh orders. Budget each product at the upper
      // bound of the same two wholesale quotes, so procurement cannot overdraw cash.
      const openingStock=r.stock[i],orders=Math.min(Math.max(0,demand-openingStock),Math.floor(r.cash/(PRODUCTS.length*p.cost*2.3)));
      return {id:r.id,name:profile.name,price,orders,stores:r.stores,rep:r.rep,demand,openingStock};
    }
    return {id:r.id,name:profile.name,price,orders:Math.min(demand,Math.floor(r.cash/(PRODUCTS.length*p.cost*1.25))),stores:r.stores,rep:r.rep};
  });
}
function retailPressure(s,i){
  const p=PRODUCTS[i],offers=rivalsFor(s,i).filter(r=>r.orders>0||(s.competitionVersion===2&&r.demand>0&&r.openingStock>0));
  if(!offers.length)return 1;
  const weights=offers.reduce((sum,r)=>sum+r.stores,0);
  const rivalPrice=offers.reduce((sum,r)=>sum+r.price*r.stores,0)/weights;
  // A close substitute steals traffic when YOUR.FACTORY is expensive; value pricing
  // can win it back, but cannot manufacture unlimited customers.
  return clamp(Math.pow(rivalPrice/s.prices[i],.42)*(1-.035*Math.max(0,weights-2)),.68,1.13);
}
function dailySeed(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('Invalid challenge date');return Number(day.replace(/-/g,''));}
function daily(day){const s=create('self','diaz',dailySeed(day));s.challenge=day;return s;}
function weeklyForecast(s,i){
 const q=quote(s,i),purchase=q.average??q.lowPrice,available=s.stock[i]+q.filled;
 const demand=estimate(s,i),sold=Math.min(demand,available);
 const blended=available?(stockBook(s,i)+q.cost)/available:purchase;
 return {demand,sold,missed:Math.max(0,demand-sold),left:Math.max(0,available-sold),margin:round(sold*(s.prices[i]-blended))};
}
function market(s,i){
  const p=PRODUCTS[i],week=s.week,seed=s.seed,e=eventFor(s),group=(i===0||i===3)?0:i;
  const weather=rnd(seed+week*139+group*811);
  const season=.95+.13*Math.sin((week+group*2)*Math.PI/8);
  const harvestEvent=e.name==='Grower harvest glut'?1.28:e.name==='Rainy forecast'?.86:e.name==='Early heat wave'&&group===0?.84:1;
  const harvestFactor=(.76+weather*.36)*season*harvestEvent;
  const gross=Math.max(0,Math.floor(p.demand*11.5*harvestFactor));
  const rivalOrders=rivalsFor(s,i);
  const baseline=Math.round(p.demand*(2.7+1.6*rnd(seed+week*271+i*229))*(e.name==='New competitor'?1.24:e.name==='Farmers market weekend'?1.12:1));
  // Named competitors and independent buyers share the finite harvest, before our order.
  const outsideDemand=rivalOrders.length?Math.round(baseline*.51)+rivalOrders.reduce((a,r)=>a+r.orders,0):baseline;
  const competitorFilled=Math.min(gross,outsideDemand),available=gross-competitorFilled;
  const pressure=gross?outsideDemand/gross:1.5;
  const prior=s.last?.market?.[i],carry=prior?.available?Math.min(1,prior.filled/prior.available):0;
  const factor=clamp(.66+.67*pressure+.10*carry+.12*(1-harvestFactor),.68,1.9);
  const tierShare=.52+.16*rnd(seed+week*419+i*317),firstQty=Math.floor(available*tierShare);
  const first=round(Math.max(.25,p.cost*factor));
  const second=round(first*(1.12+.08*rnd(seed+week*499+i*557)));
  const previous=prior?.lowPrice??p.cost;
  let alloc=competitorFilled;
  const rivals=rivalOrders.map(r=>{
    const filled=Math.min(alloc,Math.floor(r.orders*(outsideDemand?competitorFilled/outsideDemand:0)));alloc-=filled;
    if(s.competitionVersion!==2)return {...r,filled};
    // Competing buyers get their allocated share of both published supplier tiers.
    // Named rivals pay the same unit quotes as the player; no fictional fixed cost.
    const cheap=Math.floor(filled*tierShare),expensive=filled-cheap;
    const fills=[{supplier:GROWERS[i][0],quantity:cheap,unitPrice:first},{supplier:GROWERS[i][1],quantity:expensive,unitPrice:second}].filter(f=>f.quantity>0);
    const cost=fills.reduce((a,f)=>a+f.quantity*Math.round(f.unitPrice*100),0)/100;
    return {...r,filled,cost,fills};
  });
  return {product:p.id,gross,outsideDemand,competitorFilled,available,pressure,harvestFactor,rivals,
    condition:available===0?'Sold out':pressure>.66?'Tight supply':pressure<.45?'Abundant harvest':'Balanced',
    lowPrice:first,priceChange:round(first-previous),
    offers:[{supplier:GROWERS[i][0],quantity:firstQty,unitPrice:first},{supplier:GROWERS[i][1],quantity:available-firstQty,unitPrice:second}]};
}
function quote(s,i,requested=s.orders[i]){
  const m=market(s,i);let remaining=Math.max(0,Math.floor(Number(requested)||0)),cost=0;
  const original=remaining,fills=[];
  for(const offer of m.offers){
    const quantity=Math.min(remaining,offer.quantity);
    if(quantity>0){fills.push({...offer,quantity});cost+=Math.round(offer.unitPrice*100)*quantity;remaining-=quantity}
  }
  const filled=original-remaining;
  return {...m,requested:original,filled,short:remaining,cost:cost/100,average:filled?round(cost/100/filled):null,fills};
}
function value(s){return round(s.cash+inventoryValue(s)+s.stores*4500-s.debt)}
function orderCost(s){return round(PRODUCTS.reduce((sum,p,i)=>sum+quote(s,i).cost,0))}
function budget(s){return round(orderCost(s)+s.marketing+(s.acceptEvent?eventFor(s).cost:0))}
const STAFF=[{id:'cashier',name:'Cashier',hire:220,wage:180,desc:'Adds 25 checkouts per traffic pulse, per shop.'},{id:'stocker',name:'Stock clerk',hire:320,wage:150,desc:'Refills shelves automatically and reorders low inventory during trading, subject to cash and supply.'}];
function staffWages(s){return s.liveVersion>=2?STAFF.reduce((a,r)=>a+(s.staff?.[r.id]||0)*r.wage*s.stores,0):0}
function staffChange(s,id,hire){const role=STAFF.find(r=>r.id===id);if(!role||!(s.liveVersion>=2)||s.shift||s.status!=='playing'||Boolean(s.staff?.[id])===hire)return null;const cost=hire?role.hire*s.stores:0;if(s.cash<cost)return null;const n=structuredClone(s);n.staff={...n.staff,[id]:hire?1:0};n.cash=round(n.cash-cost);if(hire){n.staffHiring=round((n.staffHiring||0)+cost)}return n}
function enableLive(s,version=2){if(s.status!=='playing'||s.shift||s.liveVersion>=2||![2,3].includes(version))return null;const n=hydrate(s);n.liveVersion=version;n.staff={cashier:0,stocker:0};return n}
function overhead(s){return staffWages(s)+s.stores*(710+MANAGERS.find(m=>m.id===s.manager).wage)+(s.upgrades.includes('cold')?80:0)+(s.upgrades.includes('loyalty')?65:0)}
function estimate(s,i){const p=PRODUCTS[i],e=eventFor(s),m=MANAGERS.find(m=>m.id===s.manager);
const priceEffect=Math.pow(p.price/s.prices[i],1.45);
return Math.max(0,Math.round(p.demand*s.stores*m.bonus*(.78+s.rep/180)*(1+s.marketing/(s.marketing+450)*.34)*priceEffect*e.base*(s.acceptEvent?e.boost:1)*(i===0?(e.lemon||1):1)*(s.upgrades.includes('loyalty')?1.1:1)*(s.upgrades.includes('cold')&&i===0?1.17:1)*retailPressure(s,i)));
}
function amend(s,kind,index,val){if(s.status!=='playing'||s.shift)return s;const n=structuredClone(s);if(kind==='price')n.prices[index]=round(clamp(Number(val),PRODUCTS[index].min,PRODUCTS[index].max));if(kind==='order')n.orders[index]=clamp(Math.round(Number(val)),0,3000);if(kind==='marketing')n.marketing=clamp(Math.round(Number(val)),0,600);if(kind==='event')n.acceptEvent=Boolean(val);return n}
function auto(s){if(s.shift)return s;const n=structuredClone(s);n.orders=PRODUCTS.map((p,i)=>Math.min(market(n,i).available,Math.max(0,Math.ceil(estimate(n,i)*1.06)-n.stock[i])));while(budget(n)>n.cash&&n.orders.some(x=>x>0))n.orders=n.orders.map(x=>Math.floor(x*.9));return n}
function expand(s){if(s.shift||s.status!=='playing'||s.stores>=3||s.rep<(s.stores===1?65:80)||s.cash<EXPAND_COST+2000||s.week-(s.lastExpansion||0)<3)return null;const n=structuredClone(s);n.cash-=EXPAND_COST;n.stores++;n.lastExpansion=n.week;return n}
const UPGRADES=[{id:'cold',name:'Cold storage',cost:1400,desc:'Lemonade demand +17%; spoilage reduced.'},{id:'loyalty',name:'Loyalty club',cost:2000,desc:'Demand +10% across all products.'}];
function upgrade(s,id){const u=UPGRADES.find(x=>x.id===id);if(!u||s.shift||s.status!=='playing'||s.upgrades.includes(id)||s.cash<u.cost+1000)return null;const n=structuredClone(s);n.cash-=u.cost;n.upgrades.push(id);return n}
function ranking(s){
 return [{id:'player',name:'YOUR.FACTORY',profit:s.profit,stores:s.stores},...(s.rivals||[]).map((r,j)=>({id:r.id,name:RIVALS[j].name,profit:r.profit,stores:r.stores}))].sort((a,b)=>b.profit-a.profit||b.stores-a.stores||a.id.localeCompare(b.id));
}
function metrics(s){if([1,2].includes(s.competitionVersion)&&s.rivals?.length){
 return [{name:'Open 3 locations',current:s.stores,target:3},{name:'Reputation',current:s.rep,target:85},{name:'Lead rival operating profit',current:s.profit,target:round(Math.max(0,...s.rivals.map(r=>r.profit))+.01)}];
 }return [{name:'Open 3 locations',current:s.stores,target:3},{name:'Reputation',current:s.rep,target:85},{name:'Business value',current:value(s),target:110000},{name:'Cumulative operating profit',current:s.profit,target:100000}]}
// A shift compresses one trading week into 18 deterministic traffic pulses.
// Customers reserve stock while in line, pay their quoted price at checkout,
// and return unsold goods to shelves if they abandon the queue.
const SHIFT_TICKS=18;
const TRAFFIC=[.62,.85,1.02,1.22,1.46,1.36,1.08,.86,.70,.86,1.02,1.30,1.55,1.42,1.12,.95,.70,.56];
const TRAFFIC_TOTAL=TRAFFIC.reduce((a,b)=>a+b,0);
const sum=a=>a.reduce((x,y)=>x+y,0);
function startShift(s){
 if(s.status!=='playing'||s.shift||budget(s)>s.cash+.0001)return null;
 const n=hydrate(s),purchases=PRODUCTS.map((p,i)=>quote(s,i));
 n.shift={version:1,tick:0,clerk:false,staffCost:0,assistTick:-1,purchases,initialStock:s.stock.map((q,i)=>q+purchases[i].filled),shelf:s.stock.map((q,i)=>q+purchases[i].filled),queue:[],demand:PRODUCTS.map(()=>0),sales:PRODUCTS.map(()=>0),revenueCents:PRODUCTS.map(()=>0),stockouts:PRODUCTS.map(()=>0),abandoned:PRODUCTS.map(()=>0),lastArrivals:0,lastServed:0,lastMissed:0};
 if(n.liveVersion>=2)n.shift.restocked=PRODUCTS.map(()=>0);
 if(n.liveVersion>=3){const sh=n.shift;sh.backroom=sh.initialStock.map(q=>Math.max(0,q-shelfCapacity(n)));sh.shelf=sh.initialStock.map(q=>Math.min(q,shelfCapacity(n)));sh.refilled=PRODUCTS.map(()=>0);}
 return n;
}
// v3: sellable shelves are finite. The inventory book remains a single weighted-average
// pool; moving between shelf and backroom is not a purchase or an expense.
function shelfCapacity(s){return 60*s.stores}
function refillShelves(s,index=null){
 if(s.liveVersion<3||!s.shift?.backroom||s.shift.tick>=SHIFT_TICKS||s.status!=='playing'||(index!==null&&!PRODUCTS[index]))return null;
 const n=structuredClone(s),sh=n.shift;let moved=0;
 for(const i of PRODUCTS.keys()){if(index!==null&&index!==i)continue;const qty=Math.min(sh.backroom[i],Math.max(0,shelfCapacity(n)-sh.shelf[i]));sh.backroom[i]-=qty;sh.shelf[i]+=qty;sh.refilled[i]+=qty;moved+=qty;}
 return moved?n:null;
}
function checkout(sh,limit){
 let done=0;
 while(limit>0&&sh.queue.length){
  const first=sh.queue[0],n=Math.min(limit,first.qty);
  sh.sales[first.i]+=n;sh.revenueCents[first.i]+=n*first.priceCents;
  first.qty-=n;limit-=n;done+=n;
  if(!first.qty)sh.queue.shift();
 }
 return done;
}
function expire(sh,all=false,cap=Infinity){
 let gone=0;
 sh.queue=sh.queue.filter(q=>{
  if(!all&&sh.tick-q.at<3)return true;
  const room=Math.min(q.qty,Math.max(0,cap-sh.shelf[q.i]));sh.shelf[q.i]+=room;if(sh.backroom)sh.backroom[q.i]+=q.qty-room;sh.abandoned[q.i]+=q.qty;gone+=q.qty;return false;
 });
 return gone;
}
function shiftCapacity(s){
 const base=s.manager==='park'?55:s.manager==='diaz'?48:43;
 return s.stores*(base+(s.shift?.clerk?25:0)+(s.liveVersion>=2&&s.staff?.cashier?25:0));
}
function procurement(s){return round(sum(s.shift.purchases.map(q=>q.cost)))}
function shiftCash(s){return round(s.cash-procurement(s)-s.marketing-(s.acceptEvent?eventFor(s).cost:0)+sum(s.shift.revenueCents)/100-s.shift.staffCost)}
function restockQuote(s,i,requested=50){
 if(!s.shift||!PRODUCTS[i])return null;
 const q=s.shift.purchases[i],count=Number.isFinite(requested)?clamp(Math.floor(requested),0,3000):0;
 let left=count,costCents=0;
 const fills=q.offers.map(o=>{const already=q.fills.filter(f=>f.supplier===o.supplier).reduce((a,f)=>a+f.quantity,0);
 const quantity=Math.min(left,Math.max(0,o.quantity-already));left-=quantity;costCents+=quantity*Math.round(o.unitPrice*100);return {...o,quantity}}).filter(f=>f.quantity);
 return {requested:count,filled:count-left,cost:costCents/100,fills};
}
function restock(s,i,quantity=50){
 if(!(s.liveVersion>=2)||!s.shift||s.shift.tick>=SHIFT_TICKS||s.status!=='playing')return null;
 const extra=restockQuote(s,i,quantity);if(!extra||!extra.filled||extra.cost>shiftCash(s))return null;
 const n=structuredClone(s),sh=n.shift,q=sh.purchases[i];
 q.requested+=extra.requested;q.filled+=extra.filled;q.short=q.requested-q.filled;q.cost=round(q.cost+extra.cost);q.average=round(q.cost/q.filled);
 for(const f of extra.fills){const hit=q.fills.find(o=>o.supplier===f.supplier);if(hit)hit.quantity+=f.quantity;else q.fills.push(f)}
 if(sh.backroom)sh.backroom[i]+=extra.filled;else sh.shelf[i]+=extra.filled;sh.initialStock[i]+=extra.filled;sh.restocked[i]+=extra.filled;
 return n;
}
function autoClerk(s){
 if(!(s.liveVersion>=2)||!s.staff?.stocker||!s.shift||s.shift.tick>=SHIFT_TICKS)return s;
 let n=s;if(s.liveVersion>=3)n=refillShelves(n)||n;
 for(let i=0;i<PRODUCTS.length;i++){
 const remaining=SHIFT_TICKS-n.shift.tick;const daily=Math.ceil(estimate(n,i)/SHIFT_TICKS);
 const available=n.shift.shelf[i]+(n.shift.backroom?.[i]||0);
 if(available<daily&&remaining>0){
 const count=Math.max(0,Math.min(daily*remaining, daily*3)-available);
 const q=restockQuote(n,i,count);
 // Leave cash for upcoming bills whenever possible.
 if(q?.filled&&shiftCash(n)-q.cost>=overhead(n)+Math.min(n.debt,500)+n.debt*.01)n=restock(n,i,count)||n;
 }}
 if(s.liveVersion>=3)n=refillShelves(n)||n;return n;
}
function stepShift(s){
 if(!s.shift||s.shift.tick>=SHIFT_TICKS||s.status!=='playing')return null;
 const n=structuredClone(autoClerk(s)),sh=n.shift,step=sh.tick;
 sh.tick++;sh.lastArrivals=0;sh.lastServed=0;sh.lastMissed=expire(sh,false,sh.backroom?shelfCapacity(n):Infinity);
 for(const i of PRODUCTS.keys()){
  // The total weekly traffic follows demand, with peaks and quieter intervals;
  // repricing during the shift changes subsequent arrivals, not prior purchases.
  const factor=TRAFFIC[step]/TRAFFIC_TOTAL;
  const expected=estimate(n,i)*factor*(.90+rnd(s.seed+s.week*311+i*43)*.20);
  const qty=Math.max(0,Math.floor(expected+rnd(s.seed+s.week*971+i*113+step*41)));
  sh.demand[i]+=qty;sh.lastArrivals+=qty;
  const inStock=Math.min(qty,sh.shelf[i]);
  sh.shelf[i]-=inStock;sh.stockouts[i]+=qty-inStock;sh.lastMissed+=qty-inStock;
  if(inStock)sh.queue.push({i,qty:inStock,priceCents:Math.round(n.prices[i]*100),at:sh.tick});
 }
 sh.lastServed=checkout(sh,shiftCapacity(n));
 if(sh.tick===SHIFT_TICKS)sh.lastMissed+=expire(sh,true,sh.backroom?shelfCapacity(n):Infinity);
 return n;
}
function shiftPrice(s,i,delta){
 if(!s.shift||s.shift.tick>=SHIFT_TICKS||!PRODUCTS[i]||!Number.isFinite(delta))return null;
 const n=structuredClone(s),p=PRODUCTS[i];n.prices[i]=round(clamp(n.prices[i]+delta,p.min,p.max));return n;
}
function hireClerk(s){
 if(!s.shift||s.shift.clerk||s.shift.tick>=SHIFT_TICKS)return null;
 const cost=180*s.stores;
 if(round(shiftCash(s)-overhead(s))<cost)return null;
 const n=structuredClone(s);n.shift.clerk=true;n.shift.staffCost=cost;return n;
}
function assistCheckout(s){
 if(!s.shift||s.shift.tick>=SHIFT_TICKS||s.shift.assistTick===s.shift.tick||!s.shift.queue.length)return null;
 const n=structuredClone(s);n.shift.assistTick=n.shift.tick;n.shift.lastServed+=checkout(n.shift,12*s.stores);return n;
}
function shiftStats(s){
 const sh=s.shift;if(!sh)return null;
 return {queued:sh.queue.reduce((a,q)=>a+q.qty,0),sold:sum(sh.sales),revenue:sum(sh.revenueCents)/100,missed:sum(sh.stockouts)+sum(sh.abandoned),arrived:sum(sh.demand),capacity:shiftCapacity(s),cash:shiftCash(s)};
}
function finishShift(s){
 if(!s.shift||s.shift.tick!==SHIFT_TICKS||s.status!=='playing')return null;
 return advance(s,s.shift);
}
// One inventory accounting rule for every shop in competition version 2:
// opening book + purchases = cost of goods sold + spoilage + ending book.
function inventorySettlement(i,openingUnits,openingBook,filled,purchaseCost,sold,cold=false){
 const available=openingUnits+filled,left=available-sold,spoiled=Math.floor(left*(cold?.04:(i===0||i===2?.14:.04)));
 const bookCents=Math.round(openingBook*100)+Math.round(purchaseCost*100);
 const soldCents=available?Math.round(bookCents*sold/available):0,wasteCents=left?Math.round((bookCents-soldCents)*spoiled/left):0;
 return {openingUnits,openingBook,filled,purchaseCost,sold,spoiled,stock:left-spoiled,cogs:soldCents/100,spoilage:wasteCents/100,endingBook:(bookCents-soldCents-wasteCents)/100};
}
function advance(s,live=null){
if(s.status!=='playing'||(s.liveVersion>=2&&!s.shift)||budget(s)>s.cash+.0001||(s.shift&&(!live||live!==s.shift||live.tick!==SHIFT_TICKS)))return null;
const n=hydrate(s),e=eventFor(s),m=MANAGERS.find(m=>m.id===s.manager);
const sales=[],waste=[],costs=[],demand=[],marketReceipt=[];let rev=0,cogs=0,wasteCost=0,units=0,totalDemand=0;
PRODUCTS.forEach((p,i)=>{
  const d=live?live.demand[i]:Math.round(estimate(s,i)*(.90+rnd(s.seed+s.week*311+i*43)*.20));
  const purchase=live?live.purchases[i]:quote(s,i),openingBook=stockBook(s,i);
  demand[i]=d;const avail=s.stock[i]+purchase.filled,sold=live?live.sales[i]:Math.min(d,avail);
  const booked=inventorySettlement(i,s.stock[i],openingBook,purchase.filled,purchase.cost,sold,s.upgrades.includes('cold'));
  sales[i]=sold;waste[i]=booked.spoiled;costs[i]=booked.cogs;rev+=live?live.revenueCents[i]/100:sold*s.prices[i];
  cogs+=booked.cogs;wasteCost+=booked.spoilage;n.stock[i]=booked.stock;n.stockValue[i]=booked.endingBook;
  marketReceipt[i]={...purchase,openingBook,endingBook:n.stockValue[i],cogs:booked.cogs,spoilage:booked.spoilage};
  units+=sold;totalDemand+=d;
});
const fixed=overhead(s)+(live?live.staffCost:0),promo=s.marketing+(s.acceptEvent?e.cost:0),purchaseCost=live?procurement(s):orderCost(s),interest=round(s.debt*.01);
const operating=round(rev-cogs-wasteCost-fixed-promo-(s.staffHiring||0));
const share=round(Math.max(0,operating)*s.share);
const principal=Math.min(s.debt,500);
n.cash=round(s.cash-purchaseCost-promo+rev-fixed-interest-share-principal);
n.debt=round(s.debt-principal);n.profit=round(s.profit+operating);n.revenue=round(s.revenue+rev);n.served+=units;
const fulfillment=totalDemand?units/totalDemand:0;
const change=m.reputation+(fulfillment>.92?2.4:fulfillment>.7?.4:-6*(1-fulfillment))+(s.acceptEvent?e.rep:0)-(units===0?4:0);
n.rep=round(clamp(s.rep+change,0,100));
const receipt={week:s.week,revenue:round(rev),cogs:round(cogs),wasteCost:round(wasteCost),fixed,promo,interest,share,principal,operating,net:round(operating-interest-share),cash:n.cash,stock:[...n.stock],stockValue:[...n.stockValue],market:marketReceipt,procurement:purchaseCost,hiringCost:s.staffHiring||0,sales,waste,demand,rep:n.rep,stores:n.stores,event:e.name};
if(n.competitionVersion===1&&Array.isArray(n.rivals)){
  n.rivals=n.rivals.map((r,j)=>{
    const profile=RIVALS[j];let sales=0,revenue=0,procurement=0,missed=0;
    for(let i=0;i<PRODUCTS.length;i++){
      const q=marketReceipt[i],offer=q.rivals.find(x=>x.id===r.id);
      if(!offer)continue;
      const actual=Math.max(0,Math.round(offer.orders*clamp(Math.pow(s.prices[i]/offer.price,.20),.80,1.15)*(.90+rnd(s.seed+s.week*73+i*97+j*113)*.20)));
      const sold=Math.min(offer.filled,actual);
      sales+=sold;missed+=Math.max(0,actual-sold);revenue+=sold*offer.price;procurement+=offer.filled*q.lowPrice;
    }
    const operating=round(revenue-procurement-(r.cash>0?1000*r.stores:0));
    const cash=round(r.cash+operating),growth=cash>=23000&&r.stores<3&&s.week>=r.stores*4;
    const stores=r.stores+(growth?1:0),nextCash=round(cash-(growth?8500:0));
    const rep=round(clamp(r.rep+(sales>0?1:0)-(missed>sales*.25?2:0),0,100));
    const prices=PRODUCTS.map((p,i)=>{
      const q=marketReceipt[i],move=clamp((s.prices[i]-r.prices[i])*.13,-.22,.22);
      const anchor=p.price*profile.priceFactor,noise=(rnd(s.seed+(s.week+1)*991+i*257+j*331)-.5)*.22;
      return round(clamp(Math.max(q.lowPrice*1.8,r.prices[i]*.60+anchor*.40+move+noise),p.min,p.max));
    });
    return {...r,cash:nextCash,stores,rep,prices,profit:round(r.profit+operating),revenue:round(r.revenue+revenue),last:{sales,revenue:round(revenue),procurement:round(procurement),operating,expanded:growth}};
  });
  receipt.rivals=n.rivals.map(r=>({id:r.id,stores:r.stores,profit:r.profit,...r.last}));
}else if(n.competitionVersion===2&&Array.isArray(n.rivals)){
  n.rivals=n.rivals.map((r,j)=>{
    const profile=RIVALS[j],inventory=[];let sales=0,revenueCents=0,procurementCents=0,cogsCents=0,wasteCents=0,missed=0;
    for(let i=0;i<PRODUCTS.length;i++){
      const q=marketReceipt[i],offer=q.rivals.find(x=>x.id===r.id);
      const actual=Math.max(0,Math.round(offer.demand*clamp(Math.pow(s.prices[i]/offer.price,.20),.80,1.15)*(.90+rnd(s.seed+s.week*73+i*97+j*113)*.20)));
      const sold=Math.min(r.stock[i]+offer.filled,actual);
      const item=inventorySettlement(i,r.stock[i],r.stockValue[i],offer.filled,offer.cost,sold);
      inventory.push({product:PRODUCTS[i].id,demand:actual,...item,fills:offer.fills});
      sales+=sold;missed+=Math.max(0,actual-sold);revenueCents+=sold*Math.round(offer.price*100);
      procurementCents+=Math.round(offer.cost*100);cogsCents+=Math.round(item.cogs*100);wasteCents+=Math.round(item.spoilage*100);
    }
    const revenue=revenueCents/100,procurement=procurementCents/100,cogs=cogsCents/100,wasteCost=wasteCents/100,fixed=r.cash>0?1000*r.stores:0;
    const operating=round(revenue-cogs-wasteCost-fixed);
    const cash=round(r.cash+revenue-procurement-fixed),growth=cash>=23000&&r.stores<3&&s.week>=r.stores*4;
    const stores=r.stores+(growth?1:0),nextCash=round(cash-(growth?8500:0));
    const rep=round(clamp(r.rep+(sales>0?1:0)-(missed>sales*.25?2:0),0,100));
    const prices=PRODUCTS.map((p,i)=>{
      const q=marketReceipt[i],move=clamp((s.prices[i]-r.prices[i])*.13,-.22,.22);
      const anchor=p.price*profile.priceFactor,noise=(rnd(s.seed+(s.week+1)*991+i*257+j*331)-.5)*.22;
      return round(clamp(Math.max(q.lowPrice*1.8,r.prices[i]*.60+anchor*.40+move+noise),p.min,p.max));
    });
    return {...r,cash:nextCash,stores,rep,prices,profit:round(r.profit+operating),revenue:round(r.revenue+revenue),stock:inventory.map(x=>x.stock),stockValue:inventory.map(x=>x.endingBook),last:{sales,revenue,procurement,cogs,wasteCost,fixed,operating,expanded:growth,cash:nextCash,inventory}};
  });
  receipt.rivals=n.rivals.map(r=>({id:r.id,stores:r.stores,profit:r.profit,...r.last}));
}
if(live){receipt.live={ticks:live.tick,clerk:live.clerk,staffCost:live.staffCost,restocked:live.restocked||PRODUCTS.map(()=>0),...(live.backroom?{refilled:[...live.refilled],closingShelves:[...live.shelf],closingBackroom:[...live.backroom]}:{}),stockouts:[...live.stockouts],abandoned:[...live.abandoned],revenueCents:[...live.revenueCents]};delete n.shift;}
delete n.staffHiring;n.last=receipt;n.history.push(receipt);n.week=s.week+1;n.orders=PRODUCTS.map(()=>0);n.acceptEvent=false;n.marketing=0;
if(n.cash<0)n.status='bankrupt';else if(n.week>MAX_WEEKS)n.status=metrics(n).every(g=>g.current>=g.target)?'won':'finished';
return n
}
root.FACTORY={PRODUCTS,FINANCE,MANAGERS,UPGRADES,MAX_WEEKS,START_COST,EXPAND_COST,COMPETITION_VERSION,RIVALS,eventFor,create,daily,dailySeed,rivalsFor,retailPressure,weeklyForecast,ranking,hydrate,market,quote,stockBook,inventoryValue,orderCost,value,budget,overhead,estimate,amend,auto,expand,upgrade,metrics,advance,STAFF,staffChange,staffWages,enableLive,shelfCapacity,refillShelves,restockQuote,restock,SHIFT_TICKS,startShift,stepShift,shiftPrice,hireClerk,assistCheckout,shiftStats,finishShift};if(typeof module!=='undefined')module.exports=root.FACTORY;
})(globalThis);
