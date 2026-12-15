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
const MAX_WEEKS=16, START_COST=6000, EXPAND_COST=8500;
const rnd=(n)=>{let x=Math.sin(n*917.713+73.12)*100000;return x-Math.floor(x)};
const round=n=>Math.round(n*100)/100;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
function eventFor(s){return EVENTS[Math.floor(rnd(s.seed+s.week*17)*EVENTS.length)]}
function create(finance='self',manager='diaz',seed=Math.floor(Math.random()*1e8)){
const f=FINANCE.find(x=>x.id===finance),m=MANAGERS.find(x=>x.id===manager);
if(!f||!m)throw Error('Invalid financing or manager');
return {version:1,seed,finance,manager,week:1,cash:f.cash-START_COST-800,debt:f.debt,share:f.share,stores:1,rep:42,profit:0,revenue:0,served:0,stock:PRODUCTS.map(()=>0),prices:PRODUCTS.map(p=>p.price),orders:PRODUCTS.map(()=>0),marketing:0,acceptEvent:false,status:'playing',history:[],upgrades:[],last:null};
}
function value(s){return round(s.cash+s.stock.reduce((a,x,i)=>a+x*PRODUCTS[i].cost,0)+s.stores*4500-s.debt)}
function budget(s){return round(s.orders.reduce((a,x,i)=>a+x*PRODUCTS[i].cost,0)+s.marketing+(s.acceptEvent?eventFor(s).cost:0))}
function overhead(s){return s.stores*(710+MANAGERS.find(m=>m.id===s.manager).wage)+(s.upgrades.includes('cold')?80:0)+(s.upgrades.includes('loyalty')?65:0)}
function estimate(s,i){const p=PRODUCTS[i],e=eventFor(s),m=MANAGERS.find(m=>m.id===s.manager);
const priceEffect=Math.pow(p.price/s.prices[i],1.45);
return Math.max(0,Math.round(p.demand*s.stores*m.bonus*(.78+s.rep/180)*(1+s.marketing/(s.marketing+450)*.34)*priceEffect*e.base*(s.acceptEvent?e.boost:1)*(i===0?(e.lemon||1):1)*(s.upgrades.includes('loyalty')?1.1:1)*(s.upgrades.includes('cold')&&i===0?1.17:1)));
}
function amend(s,kind,index,val){if(s.status!=='playing')return s;const n=structuredClone(s);if(kind==='price')n.prices[index]=round(clamp(Number(val),PRODUCTS[index].min,PRODUCTS[index].max));if(kind==='order')n.orders[index]=clamp(Math.round(Number(val)),0,3000);if(kind==='marketing')n.marketing=clamp(Math.round(Number(val)),0,600);if(kind==='event')n.acceptEvent=Boolean(val);return n}
function auto(s){const n=structuredClone(s);n.orders=PRODUCTS.map((p,i)=>Math.max(0,Math.ceil(estimate(n,i)*1.06)-n.stock[i]));while(budget(n)>n.cash&&n.orders.some(x=>x>0))n.orders=n.orders.map(x=>Math.floor(x*.9));return n}
function expand(s){if(s.status!=='playing'||s.stores>=3||s.rep<(s.stores===1?65:80)||s.cash<EXPAND_COST+2000||s.week-(s.lastExpansion||0)<3)return null;const n=structuredClone(s);n.cash-=EXPAND_COST;n.stores++;n.lastExpansion=n.week;return n}
const UPGRADES=[{id:'cold',name:'Cold storage',cost:1400,desc:'Lemonade demand +17%; spoilage reduced.'},{id:'loyalty',name:'Loyalty club',cost:2000,desc:'Demand +10% across all products.'}];
function upgrade(s,id){const u=UPGRADES.find(x=>x.id===id);if(!u||s.status!=='playing'||s.upgrades.includes(id)||s.cash<u.cost+1000)return null;const n=structuredClone(s);n.cash-=u.cost;n.upgrades.push(id);return n}
function metrics(s){return [{name:'Open 3 locations',current:s.stores,target:3},{name:'Reputation',current:s.rep,target:85},{name:'Business value',current:value(s),target:110000},{name:'Cumulative operating profit',current:s.profit,target:100000}]}
function advance(s){
if(s.status!=='playing'||budget(s)>s.cash+.0001)return null;
const n=structuredClone(s),e=eventFor(s),m=MANAGERS.find(m=>m.id===s.manager);
const sales=[],waste=[],costs=[],demand=[];let rev=0,cogs=0,wasteCost=0,units=0,totalDemand=0;
PRODUCTS.forEach((p,i)=>{
  const d=Math.round(estimate(s,i)*(.90+rnd(s.seed+s.week*311+i*43)*.20));
  demand[i]=d;const avail=s.stock[i]+s.orders[i];const sold=Math.min(d,avail);const left=avail-sold;
  const spoiled=Math.floor(left*(s.upgrades.includes('cold')?.04:(i===0||i===2?.14:.04)));
  sales[i]=sold;waste[i]=spoiled;costs[i]=round(sold*p.cost);rev+=sold*s.prices[i];cogs+=costs[i];wasteCost+=spoiled*p.cost;n.stock[i]=left-spoiled;units+=sold;totalDemand+=d;
});
const fixed=overhead(s),promo=s.marketing+(s.acceptEvent?e.cost:0),interest=round(s.debt*.01);
const operating=round(rev-cogs-wasteCost-fixed-promo);
const share=round(Math.max(0,operating)*s.share);
const principal=Math.min(s.debt,500);
n.cash=round(s.cash-budget(s)+rev-fixed-interest-share-principal);
n.debt=round(s.debt-principal);n.profit=round(s.profit+operating);n.revenue=round(s.revenue+rev);n.served+=units;
const fulfillment=totalDemand?units/totalDemand:0;
const change=m.reputation+(fulfillment>.92?2.4:fulfillment>.7?.4:-6*(1-fulfillment))+(s.acceptEvent?e.rep:0)-(units===0?4:0);
n.rep=round(clamp(s.rep+change,0,100));
const receipt={week:s.week,revenue:round(rev),cogs:round(cogs),wasteCost:round(wasteCost),fixed,promo,interest,share,principal,operating,net:round(operating-interest-share),cash:n.cash,stock:[...n.stock],sales,waste,demand,rep:n.rep,stores:n.stores,event:e.name};
n.last=receipt;n.history.push(receipt);n.week=s.week+1;n.orders=PRODUCTS.map(()=>0);n.acceptEvent=false;n.marketing=0;
if(n.cash<0)n.status='bankrupt';else if(n.week>MAX_WEEKS)n.status=metrics(n).every(g=>g.current>=g.target)?'won':'finished';
return n
}
root.SHOP={PRODUCTS,FINANCE,MANAGERS,UPGRADES,MAX_WEEKS,START_COST,EXPAND_COST,eventFor,create,value,budget,overhead,estimate,amend,auto,expand,upgrade,metrics,advance};if(typeof module!=='undefined')module.exports=root.SHOP;
})(globalThis);
