/* YOUR.FACTORY — original fictional tuna cannery simulation. Money is integer cents. */
(function(root){
'use strict';
const TICKS=16, WEEKS=16, PRICE_MIN=220,PRICE_MAX=500,LINE_COST=220000,ENERGY=9;
const FINANCE=[
 {id:'self',name:'Bootstrap',cash:550000,debt:0,share:0},
 {id:'loan',name:'Bank loan',cash:850000,debt:300000,share:0},
 {id:'partner',name:'Local investor',cash:750000,debt:0,share:20}
];
const BUYERS=[{name:'Maya · Corner Market',weight:45},{name:'Eli · Family Grocer',weight:35},{name:'Rosa · River Foods',weight:20}];
const EVENTS=[
 {name:'Calm seas',line:'Rosa’s boats brought a steady catch.',tuna:100,tins:100,demand:100,price:100,jam:0},
 {name:'Rough waters',line:'The fishing fleet is late. Tuna is scarce and expensive.',tuna:65,tins:100,demand:100,price:130,jam:0},
 {name:'Lunchbox season',line:'Maya needs extra cans for her back-to-school promotion.',tuna:100,tins:100,demand:135,price:100,jam:0},
 {name:'Big catch',line:'Captain Rosa has more tuna than usual. Buy while it’s cheap.',tuna:145,tins:100,demand:105,price:78,jam:0},
 {name:'Tin shortage',line:'The packaging supplier lost a delivery. Empty cans are limited.',tuna:100,tins:62,demand:100,price:100,jam:0},
 {name:'Dana’s price war',line:'Dana is discounting her tuna. Watch your margin.',tuna:100,tins:100,demand:110,price:100,jam:0,rival:82},
 {name:'Maintenance alert',line:'Mina warns the filler may jam. Clear the line quickly.',tuna:100,tins:100,demand:100,price:100,jam:6},
 {name:'Festival orders',line:'River Foods has a big weekend order.',tuna:110,tins:100,demand:125,price:100,jam:0}
];
// Each career factory has its own recipe, market scale and shipping quota.
const LEVELS=Object.freeze([
 {name:'Tuna cannery',product:'Tuna cans',unit:'can',raw:'Tuna portions',pack:'Empty cans',rawRatio:1,packRatio:1,icon:'🥫',rawIcon:'🐟',packIcon:'⚪',machine:'Filler',finish:'Sealer',quota:1500,weeks:6,scale:1,unitCost:1},
 {name:'Lemonade bottling',product:'Lemonade bottles',unit:'bottle',raw:'Lemons',pack:'Bottles',rawRatio:2,packRatio:1,icon:'🍋',rawIcon:'🍋',packIcon:'🍾',machine:'Juicer & bottler',finish:'Capper',quota:3000,weeks:7,scale:1.7,unitCost:1.25},
 {name:'Rice mill',product:'Rice bags',unit:'bag',raw:'Paddy rice',pack:'Sacks',rawRatio:3,packRatio:1,icon:'🍚',rawIcon:'🌾',packIcon:'🛍️',machine:'Rice mill',finish:'Bagging line',quota:5000,weeks:8,scale:2.3,unitCost:1.5},
 {name:'Toy factory',product:'Toy kits',unit:'kit',raw:'Molded parts',pack:'Boxes',rawRatio:4,packRatio:1,icon:'🧸',rawIcon:'🧩',packIcon:'📦',machine:'Assembly bench',finish:'Boxer',quota:8000,weeks:9,scale:3.2,unitCost:2},
 {name:'Auto assembly',product:'Cars',unit:'car',raw:'Component sets',pack:'Shipping crates',rawRatio:5,packRatio:2,icon:'🚗',rawIcon:'⚙️',packIcon:'📦',machine:'Assembly robot',finish:'Finishing line',quota:12000,weeks:10,scale:4.3,unitCost:3}
].map(Object.freeze));
const CLASSIC=Object.freeze({...LEVELS[0],weeks:WEEKS,quota:0});
const rules=s=>s.career?LEVELS[s.career.level]:CLASSIC;
const scale=(s,x)=>Math.round(x*rules(s).scale);
const unitCost=(s,x)=>Math.round(x*rules(s).unitCost);
const bounds=s=>[unitCost(s,PRICE_MIN),unitCost(s,PRICE_MAX)];
const energy=s=>unitCost(s,ENERGY);
const STATIONS=['dock','prep','fill','seal','jam','inspect','dispatch'];
const sum=a=>a.reduce((x,y)=>x+y,0),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const copy=s=>JSON.parse(JSON.stringify(s)),pool=()=>({qty:0,cost:0});
function rand(seed,w,salt){let x=(seed^Math.imul(w+1,0x9e3779b1)^Math.imul(salt+1,0x85ebca6b))>>>0;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;return (x>>>0)/4294967296}
function event(s){const i=s.week===1?0:Math.floor(rand(s.seed,s.week,1)*EVENTS.length),e=EVENTS[i];if(!s.career||s.career.level===0)return e;
 const q=rules(s),labels=[
 ['Steady deliveries','Suppliers delivered '+q.raw.toLowerCase()+'.'],
 ['Supply disruption',q.raw+' are scarce and more expensive.'],
 ['Big retail order','Buyers need more '+q.product.toLowerCase()+'.'],
 ['Supplier surplus','Buy materials while prices are low.'],
 ['Packaging shortage',q.pack+' are limited this week.'],
 ['Dana’s price war','Dana slashed prices. Protect your margin.'],
 ['Maintenance alert','Mina warns of a possible jam.'],
 ['Rush orders','Buyers have extra orders this week.']];
 return {...e,name:labels[i][0],line:labels[i][1]};
}
function create(finance='self',seed=Date.now()>>>0){
 const f=FINANCE.find(x=>x.id===finance);if(!f)throw Error('Unknown financing');
 return {schema:1,seed:seed>>>0,finance,week:1,status:'playing',cash:f.cash,debt:f.debt,share:f.share,lines:1,staff:0,crew:['dock'],rep:42,price:380,inventory:{tuna:pool(),tins:pool(),wip:pool(),sealed:pool(),finished:pool()},purchased:{tuna:0,tins:0,cost:0},weekOpenCash:f.cash,weekOpenInventory:0,capex:0,hiring:0,productionCost:0,maintained:false,maintenance:0,rivalProfit:0,rivalRep:45,totalProfit:0,totalRevenue:0,produced:0,sold:0,history:[],shift:null};
}
function createCareer(finance='self',seed=Date.now()>>>0,level=0,completed=[]){
 const n=create(finance,seed),q=LEVELS[level];if(!q||completed.length!==level)throw Error('Invalid career level');
 n.career={level,completed:copy(completed)};const factor=q.scale*q.unitCost;
 n.cash=Math.round(n.cash*factor);n.debt=Math.round(n.debt*factor);n.weekOpenCash=n.cash;n.price=unitCost(n,n.price);return n;
}
function nextLevel(s){
 if(!s.career||s.status!=='won'||s.sold<rules(s).quota||s.totalProfit<=0||s.career.level>=LEVELS.length-1)return null;
 const record={level:s.career.level,name:rules(s).name,quota:rules(s).quota,sold:s.sold,profit:s.totalProfit,cash:s.cash,debt:s.debt,seed:s.seed,finance:s.finance,history:copy(s.history),remainingInventory:copy(s.inventory)};
 return createCareer(s.finance,(s.seed+Math.imul(s.career.level+1,0x9e3779b1))>>>0,s.career.level+1,[...s.career.completed,record]);
}
function book(s){return sum(Object.values(s.inventory).map(p=>p.cost))}
function add(p,q,c){p.qty+=q;p.cost+=c}
function take(p,q){if(!Number.isInteger(q)||q<0||q>p.qty)throw Error('Invalid inventory issue');const c=q===p.qty?p.cost:Math.round(p.cost*q/(p.qty||1));p.qty-=q;p.cost-=c;return c}
function capacity(s){return scale(s,34*s.lines+8*s.staff)}
function assigned(s,station){return s.crew.filter(x=>x===station).length}
function assign(s,worker,station){if(s.status!=='playing'||!Number.isInteger(worker)||worker<0||worker>=s.crew.length||!STATIONS.includes(station))return null;const n=copy(s);n.crew[worker]=station;return n}
function fixed(s){return unitCost(s,scale(s,28000+11000*s.lines+11500*s.staff))}
function rivalLines(s){return s.week>=9?3:s.week>=5?2:1}
function market(s){
 const e=event(s),rLines=rivalLines(s),q=rules(s),rPrice=unitCost(s,Math.round((360+Math.floor(rand(s.seed,s.week,2)*45))*(e.rival||100)/100));
 const tunaPrice=Math.max(1,Math.round(unitCost(s,Math.round((112+Math.floor(rand(s.seed,s.week,3)*38))*e.price/100))/q.rawRatio)),tinPrice=Math.max(1,Math.round(unitCost(s,Math.round((31+Math.floor(rand(s.seed,s.week,4)*14))*(e.tins<100?125:100)/100))/q.packRatio));
 const grossTuna=scale(s,Math.floor((1050+180*s.week+Math.floor(rand(s.seed,s.week,5)*300))*e.tuna/100))*q.rawRatio;
 const grossTins=scale(s,Math.floor((1280+195*s.week+Math.floor(rand(s.seed,s.week,6)*300))*e.tins/100))*q.packRatio;
 // Reserve the actual rival production allocation once; all player purchases draw the remainder.
 const rivalQty=Math.min(scale(s,430*rLines),Math.floor(grossTuna/q.rawRatio),Math.floor(grossTins/q.packRatio)),tunaSupply=grossTuna-rivalQty*q.rawRatio,tinSupply=grossTins-rivalQty*q.packRatio;
 return {event:e,rivalPrice:rPrice,rivalQty,grossTuna,grossTins,tuna:{price:tunaPrice,supply:tunaSupply,left:tunaSupply-s.purchased.tuna},tins:{price:tinPrice,supply:tinSupply,left:tinSupply-s.purchased.tins}};
}
function demand(s){const m=market(s),ratio=Math.pow(m.rivalPrice/s.price,1.4),total=Math.max(0,scale(s,Math.round((440+65*(s.week-1)+70*(s.lines-1))*(.72+s.rep/180)*ratio*m.event.demand/100)));
 const a=Math.floor(total*.45),b=Math.floor(total*.35);return [a,b,total-a-b]}
function quotePlan(s){const m=market(s),q=rules(s),wanted=Math.max(0,Math.min((capacity(s)+scale(s,6*(assigned(s,'prep')+assigned(s,'fill'))))*(TICKS-2),sum(demand(s))-s.inventory.finished.qty-s.inventory.wip.qty-s.inventory.sealed.qty)),needT=Math.max(0,wanted*q.rawRatio-s.inventory.tuna.qty),needC=Math.max(0,wanted*q.packRatio-s.inventory.tins.qty);
 const tuna=Math.min(needT,m.tuna.left),tins=Math.min(needC,m.tins.left);return {tuna,tins:capped(tins),cost:tuna*m.tuna.price+tins*m.tins.price}; function capped(n){return Math.max(0,n)}}
function buy(s,item,qty){if(s.status!=='playing'||!['tuna','tins'].includes(item)||!Number.isInteger(qty)||qty<=0||s.shift?.tick===TICKS)return null;const m=market(s)[item];const n=Math.min(qty,m.left,Math.floor(Math.max(0,s.cash)/m.price));if(n<=0)return null;const t=copy(s),cost=n*m.price;t.cash-=cost;t.purchased[item]+=n;t.purchased.cost+=cost;add(t.inventory[item],n,cost);return t}
function plan(s){if(s.shift||s.status!=='playing')return null;const q=quotePlan(s);if(!q.tuna&&!q.tins)return null;
 // Pair materials rather than consume cash on unusable excess. Reserve bills and energy.
 const m=market(s),r=rules(s),a=s.inventory.tuna.qty,b=s.inventory.tins.qty,available=Math.max(0,s.cash-fixed(s)-unitCost(s,scale(s,6000))),target=Math.min(Math.floor((a+q.tuna)/r.rawRatio),Math.floor((b+q.tins)/r.packRatio));let n=target;
 while(n>0&&Math.max(0,n*r.rawRatio-a)*m.tuna.price+Math.max(0,n*r.packRatio-b)*m.tins.price>available)n--;
 if(n<=0)return null;const t=Math.max(0,n*r.rawRatio-a),c=Math.max(0,n*r.packRatio-b);let next=copy(s);if(t)next=buy(next,'tuna',t)||next;if(c)next=buy(next,'tins',c)||next;return t||c?next:null}
function price(s,delta){if(s.shift||s.status!=='playing'||!Number.isInteger(delta))return null;const n=copy(s);n.price=clamp(s.price+delta,...bounds(s));return n}
function hire(s){if(s.shift||s.status!=='playing'||s.staff>=s.lines||s.cash<30000)return null;const n=copy(s);n.staff++;n.crew.push('seal');n.cash-=30000;n.hiring+=30000;return n}
function release(s){if(s.shift||s.status!=='playing'||s.staff===0)return null;const n=copy(s);n.staff--;n.crew.pop();return n}
function expand(s){const eligible=s.lines===1?s.week>=3&&s.rep>=60:s.week>=6&&s.rep>=75;if(s.shift||s.status!=='playing'||s.lines>=3||!eligible||s.cash<LINE_COST+60000)return null;const n=copy(s);n.lines++;n.cash-=LINE_COST;n.capex+=LINE_COST;return n}
function service(s){if(s.status!=='playing'||s.shift||s.maintained||s.cash<9000)return null;const n=copy(s);n.cash-=9000;n.maintenance+=9000;n.maintained=true;return n}
function start(s){if(s.status!=='playing'||s.shift)return null;const n=copy(s),orders=demand(n);n.shift={tick:0,orders,remaining:orders.slice(),byBuyer:[0,0,0],filled:0,sealed:0,inspected:0,sold:0,revenue:0,cogs:0,jam:0,interventions:0,rushTick:-1,inspectTick:-1,boostTick:-1,last:{fill:0,seal:0,inspect:0,ship:0}};return n}
function ship(n,limit){const sh=n.shift,qty=Math.min(limit,n.inventory.finished.qty,sum(sh.remaining));let left=qty;
 for(let i=0;i<sh.remaining.length;i++){const a=Math.min(left,sh.remaining[i]);sh.remaining[i]-=a;sh.byBuyer[i]+=a;left-=a}
 if(qty){sh.cogs+=take(n.inventory.finished,qty);sh.sold+=qty;n.sold+=qty;const cash=qty*n.price;sh.revenue+=cash;n.cash+=cash;n.totalRevenue+=cash}
 return qty;
}
function inspectBatch(n,limit){const qty=Math.min(limit,n.inventory.sealed.qty);if(qty){add(n.inventory.finished,qty,take(n.inventory.sealed,qty));n.shift.inspected+=qty;n.produced+=qty}return qty}
function tick(s){
 if(s.status!=='playing'||!s.shift||s.shift.tick>=TICKS)return null;const n=copy(s),sh=n.shift,cap=capacity(n),e=event(n),q=rules(n),power=energy(n);sh.tick++;
 // Three real stages, in reverse order so a batch cannot pass every machine in one pulse.
 const inspected=inspectBatch(n,Math.floor(cap*.75)+scale(n,12*assigned(n,'inspect')));
 const shipped=ship(n,Math.max(1,Math.floor(cap*.62))+scale(n,18*assigned(n,'dispatch')));
 const sealed=Math.min(n.inventory.wip.qty,cap+scale(n,8*assigned(n,'seal')));if(sealed){add(n.inventory.sealed,sealed,take(n.inventory.wip,sealed));sh.sealed+=sealed}
 if(!n.maintained&&e.jam===sh.tick)sh.jam=3;
 if(!n.maintained&&sh.tick===10&&rand(n.seed,n.week,8)<.27)sh.jam=Math.max(sh.jam,2);
 let filled=0;if(sh.jam)sh.jam--;else if(sh.tick<=TICKS-2){
  const fillCap=cap+scale(n,6*(assigned(n,'prep')+assigned(n,'fill'))+(sh.boostTick===sh.tick-1?12:0));
  filled=Math.max(0,Math.min(fillCap,Math.floor(n.inventory.tuna.qty/q.rawRatio),Math.floor(n.inventory.tins.qty/q.packRatio),Math.floor(Math.max(0,n.cash)/power)));
  if(filled){const c=take(n.inventory.tuna,filled*q.rawRatio)+take(n.inventory.tins,filled*q.packRatio)+filled*power;n.cash-=filled*power;n.productionCost+=filled*power;add(n.inventory.wip,filled,c);sh.filled+=filled;}
 }
 sh.last={fill:filled,seal:sealed,inspect:inspected,ship:shipped};return n;
}
function at(s,worker,station){return s.crew[worker]===station}
function clearJam(s,worker=0){if(!s.shift||s.shift.jam<=0||s.shift.tick>=TICKS||!['jam','fill'].includes(s.crew[worker]))return null;const n=copy(s);n.shift.jam=0;n.shift.interventions++;return n}
function boost(s,worker=0){if(!s.shift||s.shift.jam||s.shift.tick>=TICKS-2||s.shift.boostTick===s.shift.tick||!['prep','fill'].includes(s.crew[worker]))return null;const n=copy(s);n.shift.boostTick=n.shift.tick;return n}
function inspect(s,worker=0){if(!s.shift||s.shift.tick>=TICKS||s.shift.inspectTick===s.shift.tick||!at(s,worker,'inspect')||!s.inventory.sealed.qty)return null;const n=copy(s);n.shift.inspectTick=n.shift.tick;n.shift.last.inspect+=inspectBatch(n,capacity(n));return n}
function rush(s,worker=0){if(!s.shift||s.shift.tick>=TICKS||s.shift.rushTick===s.shift.tick||!at(s,worker,'dispatch')||!s.inventory.finished.qty||!sum(s.shift.remaining))return null;const n=copy(s);n.shift.rushTick=n.shift.tick;n.shift.last.ship+=ship(n,capacity(n));return n}
function rivalResult(s){const m=market(s),rLines=rivalLines(s),q=rules(s),orders=scale(s,Math.round((380+53*(s.week-1))*(.78+s.rivalRep/190)*Math.pow(s.price/m.rivalPrice,1.15)*m.event.demand/100)),sold=Math.min(m.rivalQty,orders);const revenue=sold*m.rivalPrice,cost=sold*(m.tuna.price*q.rawRatio+m.tins.price*q.packRatio+energy(s)),waste=(m.rivalQty-sold)*(m.tuna.price*q.rawRatio+m.tins.price*q.packRatio);return {sold,price:m.rivalPrice,operating:revenue-cost-waste-unitCost(s,scale(s,28000+11000*rLines)),rep:clamp(s.rivalRep+(sold>=orders?3:1),0,100)}}
function close(s){
 if(!s.shift||s.shift.tick!==TICKS||s.status!=='playing')return null;const n=copy(s),sh=n.shift,opening=n.weekOpenCash,openingBook=n.weekOpenInventory;
 const spoiled=Math.floor(n.inventory.tuna.qty*(n.career&&n.career.level>=3?.02:.08)),waste=take(n.inventory.tuna,spoiled),bills=fixed(n),interest=Math.round(n.debt*.01),principal=Math.min(n.debt,25000);
 const operating=sh.revenue-sh.cogs-waste-bills-n.hiring-n.maintenance,share=Math.round(Math.max(0,operating-interest)*n.share/100);
 n.cash-=bills+interest+principal+share;n.debt-=principal;n.totalProfit+=operating;
 const fulfilled=sh.orders.length&&sum(sh.orders)?sh.sold/sum(sh.orders):0;
 n.rep=clamp(n.rep+(fulfilled>=.95?5:fulfilled>=.75?3:fulfilled>=.5?1:-4)+(operating>0?1:0),0,100);
 const rival=rivalResult(n);n.rivalProfit+=rival.operating;n.rivalRep=rival.rep;
 const record={week:n.week,orders:sum(sh.orders),sold:sh.sold,filled:sh.filled,sealed:sh.sealed,inspected:sh.inspected,price:n.price,revenue:sh.revenue,cogs:sh.cogs,spoiled,waste,bills,hiring:n.hiring,maintenance:n.maintenance,interest,principal,share,capex:n.capex,procurement:n.purchased.cost,productionCost:n.productionCost,openingCash:opening,closingCash:n.cash,openingBook,closingBook:book(n),operating,rep:n.rep,lines:n.lines,rival};
 n.history.push(record);n.shift=null;n.week++;
 n.purchased={tuna:0,tins:0,cost:0};n.capex=0;n.hiring=0;n.maintenance=0;n.maintained=false;n.productionCost=0;n.weekOpenCash=n.cash;n.weekOpenInventory=book(n);
 if(n.cash<0)n.status='bankrupt';else if(n.career){if(n.sold>=rules(n).quota&&n.totalProfit>0)n.status='won';else if(n.week>rules(n).weeks)n.status='finished';}else if(n.week>WEEKS)n.status=n.lines===3&&n.rep>=85&&n.totalProfit>0&&n.totalProfit>n.rivalProfit?'won':'finished';return n;
}
function valid(s){return !!(s&&s.schema===1&&['playing','bankrupt','won','finished'].includes(s.status)&&Number.isInteger(s.cash)&&Number.isInteger(s.week)&&s.week>=1&&s.week<=17&&s.inventory&&['tuna','tins','wip','sealed','finished'].every(k=>Number.isInteger(s.inventory[k]?.qty)&&s.inventory[k].qty>=0&&Number.isInteger(s.inventory[k]?.cost)&&s.inventory[k].cost>=0)&&Array.isArray(s.crew)&&s.crew.length===s.staff+1&&s.crew.every(x=>STATIONS.includes(x))&&Array.isArray(s.history)&&(!s.career||(Number.isInteger(s.career.level)&&s.career.level>=0&&s.career.level<LEVELS.length&&s.week<=rules(s).weeks+1&&Array.isArray(s.career.completed)&&s.career.completed.length===s.career.level&&s.career.completed.every((r,i)=>r.level===i&&r.sold>=LEVELS[i].quota&&r.profit>0&&Array.isArray(r.history)))));}
const api={TICKS,WEEKS,PRICE_MIN,PRICE_MAX,LINE_COST,ENERGY,FINANCE,BUYERS,EVENTS,STATIONS,LEVELS,rules,bounds,create,createCareer,nextLevel,event,market,demand,quotePlan,buy,plan,price,capacity,assign,assigned,fixed,hire,release,expand,service,start,tick,clearJam,boost,inspect,rush,close,book,valid,sum};
root.FACTORY=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
