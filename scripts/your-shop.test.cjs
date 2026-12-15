const assert=require('node:assert/strict');
const G=require('../games/your-shop/engine.js');
let n=0;function test(name,fn){fn();console.log('PASS',name);n++}
test('financing and setup accounting',()=>{for(const f of G.FINANCE){let s=G.create(f.id,'diaz',1);assert.equal(s.cash,f.cash-6800);assert.equal(s.debt,f.debt);assert.equal(s.stores,1)}});
test('invalid financing rejected',()=>assert.throws(()=>G.create('bad','diaz',1)));
test('price / stock bounds',()=>{let s=G.create('self','diaz',1);s=G.amend(s,'price',0,999);assert.equal(s.prices[0],7);s=G.amend(s,'order',0,-14);assert.equal(s.orders[0],0)});
test('price affects demand',()=>{let s=G.create('self','diaz',1);let before=G.estimate(s,0);s=G.amend(s,'price',0,7);assert.ok(G.estimate(s,0)<before)});
test('promotion affects demand',()=>{let s=G.create('self','diaz',1);let before=G.estimate(s,0);s=G.amend(s,'marketing',0,600);assert.ok(G.estimate(s,0)>before)});
test('unaffordable orders blocked',()=>{let s=G.create('self','diaz',1);for(let i=0;i<4;i++)s=G.amend(s,'order',i,3000);s.cash=100;assert.equal(G.advance(s),null)});
test('sales, cash and debt reconciliation',()=>{let s=G.create('loan','diaz',99);s=G.auto(s);let t=G.advance(s);let r=t.last;assert.equal(t.cash,Math.round((s.cash-G.budget(s)+r.revenue-r.fixed-r.interest-r.share-r.principal)*100)/100);assert.equal(t.debt,s.debt-500);assert.equal(r.operating,Math.round((r.revenue-r.cogs-r.wasteCost-r.fixed-r.promo)*100)/100);assert.equal(t.week,2);for(let i=0;i<4;i++)assert.equal(s.stock[i]+r.market[i].filled,r.sales[i]+r.stock[i]+r.waste[i])});
test('expansion gated and assets updated',()=>{let s=G.create('self','diaz',1);assert.equal(G.expand(s),null);s.rep=80;s.week=5;s.cash=30000;let t=G.expand(s);assert.equal(t.stores,2);assert.equal(t.cash,21500);assert.equal(G.expand(t),null)});
test('upgrade cannot be duplicated',()=>{let s=G.create('self','diaz',1);let t=G.upgrade(s,'cold');assert.equal(t.cash,s.cash-1400);assert.equal(G.upgrade(t,'cold'),null)});
test('save round trip deterministic',()=>{let s=G.auto(G.create('partner','lee',433)),t=JSON.parse(JSON.stringify(s));assert.deepEqual(G.advance(s),G.advance(t))});
function adaptPrices(s){
 for(let i=0;i<G.PRODUCTS.length;i++){
   const p=G.PRODUCTS[i];let best=s.prices[i],bestScore=-Infinity;
   for(let price=p.min;price<=p.max;price+=.5){
     const t=G.amend(s,'price',i,price),demand=G.estimate(t,i);
     const q=G.quote(t,i,Math.max(0,Math.ceil(demand*1.06)-t.stock[i]));
     const sold=Math.min(demand,q.filled+t.stock[i]),score=sold*price-q.cost-(demand-sold)*2;
     if(score>bestScore){bestScore=score;best=price}
   }
   s=G.amend(s,'price',i,best);
 }
 return s;
}
test('complete victorious campaigns using market-adapted prices, all three financing options',()=>{for(const f of G.FINANCE){let s=G.create(f.id,'diaz',21);while(s.status==='playing'){s=G.expand(s)||s;s=G.amend(s,'event',0,true);s=G.amend(s,'marketing',0,200);s=adaptPrices(s);s=G.auto(s);s=G.advance(s)}assert.equal(s.status,'won',f.id);assert.equal(s.history.length,16);assert.ok(G.metrics(s).every(g=>g.current>=g.target));assert.equal(G.advance(s),null)}});
test('bankruptcy achievable',()=>{let s=G.create('self','park',7);while(s.status==='playing')s=G.advance(s);assert.equal(s.status,'bankrupt');assert.ok(s.cash<0)});
test('campaign can finish without winning',()=>{let s=G.create('self','lee',7);while(s.status==='playing'){s=G.auto(s);s=G.advance(s)}assert.equal(s.status,'finished');assert.equal(s.history.length,16);assert.equal(s.stores,1)});
test('Home is persistent in header and every game dialogue',()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const html=fs.readFileSync(path.join(__dirname,'../games/your-shop/index.html'),'utf8');
  const source=fs.readFileSync(path.join(__dirname,'../games/your-shop/game.js'),'utf8');
  assert.match(html,/<header[^>]*>[\s\S]*?<a class="home-link" href="\/" aria-label="Return to InfoFAQs home">Home<\/a>[\s\S]*?<\/header>/);
  assert.match(html,/\.topbar\{position:sticky;top:0;z-index:6\}/);
  assert.match(html,/\.modal-nav\{position:sticky;/);
  assert.match(html,/<script src="game\.js\?v=market-20261215-1"><\/script>/);
  const root={innerHTML:''};
  const box={window:{SHOP:G},document:{querySelector:()=>root,addEventListener:()=>{}},localStorage:{getItem:()=>null}};
  vm.createContext(box);
  assert.match(source,/render\(\);\s*$/);
  vm.runInContext(source.replace(/render\(\);\s*$/,''),box);
  vm.runInContext('state=G.advance(G.auto(G.create("self","diaz",123)));',box);
  for(const mode of ['setup','receipt','ending','help','reset']){
    vm.runInContext('overlay='+JSON.stringify(mode)+';renderModal()',box);
    assert.match(root.innerHTML,/<nav class="modal-nav"[^>]*><a class="home-link" href="\/" aria-label="Return to InfoFAQs home">InfoFAQs Home<\/a>/,mode);
    assert.equal(vm.runInContext('state.week',box),2,'home rendering cannot reset progress');
  }
});
const cents=x=>Math.round(x*100);
test('market reprices across weeks and is reproducible from same state',()=>{
 const s=G.create('self','diaz',21),prices=[];
 for(let w=1;w<=16;w++){s.week=w;const a=G.market(s,0),b=G.market(structuredClone(s),0);assert.deepEqual(a,b);prices.push(a.lowPrice)}
 assert.ok(new Set(prices).size>=5);
});
test('finite harvest reconciles rivals and offers for every market',()=>{
 for(let seed=0;seed<30;seed++)for(let w=1;w<=16;w++){
  const s=G.create('self','diaz',seed);s.week=w;
  for(let i=0;i<4;i++){
   const m=G.market(s,i);assert.equal(m.gross,m.competitorFilled+m.available);
   assert.equal(m.available,m.offers.reduce((sum,x)=>sum+x.quantity,0));
   assert.ok(m.competitorFilled<=m.outsideDemand);assert.ok(m.available>=0);
   assert.ok(m.offers[1].unitPrice>=m.offers[0].unitPrice);
  }
 }
});
test('cheapest tier clears first and extra quantity has higher marginal cost',()=>{
 const s=G.create('self','diaz',21),m=G.market(s,0),k=m.offers[0].quantity;
 assert.ok(k>0&&m.offers[1].quantity>0);
 const a=G.quote(s,0,k),b=G.quote(s,0,k+1);
 assert.equal(a.fills.length,1);assert.equal(b.fills.length,2);
 assert.equal(cents(b.cost-a.cost),cents(m.offers[1].unitPrice));
 assert.ok(b.average>=a.average);
});
test('market cannot overfill orders or charge for unavailable units',()=>{
 const s=G.create('self','diaz',21),m=G.market(s,0),q=G.quote(s,0,m.available+500);
 assert.equal(q.filled,m.available);assert.equal(q.short,500);assert.equal(q.filled+q.short,q.requested);
 assert.equal(cents(q.cost),q.fills.reduce((sum,f)=>sum+f.quantity*cents(f.unitPrice),0));
});
test('heavy purchases increase subsequent market pressure',()=>{
 const a=G.create('self','diaz',21),b=structuredClone(a);
 b.last={market:[{available:1000,filled:1000,lowPrice:1.25}]};
 assert.ok(G.market(b,0).lowPrice>G.market(a,0).lowPrice);
});
test('legacy campaign migrates inventory at prior book cost without changing funds or week',()=>{
 const s=G.create('loan','lee',21);s.stock=[14,10,6,1];s.week=7;delete s.stockValue;delete s.marketVersion;
 const t=G.hydrate(s);assert.deepEqual(t.stock,s.stock);assert.equal(t.week,7);
 assert.equal(t.cash,s.cash);assert.equal(t.debt,s.debt);
 assert.deepEqual(t.stockValue,s.stock.map((q,i)=>Math.round(q*G.PRODUCTS[i].cost*100)/100));
});
test('audit 16-week market receipts and weighted book values across 24 campaigns',()=>{
 let weeks=0;
 for(let seed=41;seed<49;seed++)for(const f of G.FINANCE){
  let s=G.create(f.id,'diaz',seed);
  while(s.status==='playing'){
   s=G.expand(s)||s;s=G.amend(s,'marketing',0,150);s=G.auto(s);
   const prior=structuredClone(s),t=G.advance(s);assert.ok(t);const r=t.last;
   assert.equal(cents(t.cash),cents(prior.cash-G.budget(prior)+r.revenue-r.fixed-r.interest-r.share-r.principal));
   assert.equal(cents(r.procurement),r.market.reduce((a,q)=>a+cents(q.cost),0));
   for(let i=0;i<4;i++){const q=r.market[i];assert.equal(prior.stock[i]+q.filled,r.sales[i]+r.waste[i]+r.stock[i]);
    assert.equal(cents(q.openingBook)+cents(q.cost),cents(q.cogs)+cents(q.spoilage)+cents(q.endingBook));assert.equal(cents(q.endingBook),cents(t.stockValue[i]));
    assert.ok(q.filled<=q.available&&q.filled<=q.requested&&t.stockValue[i]>=0)}
   s=t;weeks++;
  }
 }
 assert.equal(weeks,384);
});
test('wholesale market screen exposes rivals, supplier lots, and acquisition quotes',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const source=fs.readFileSync(path.join(__dirname,'../games/your-shop/game.js'),'utf8');
 const root={innerHTML:''},box={window:{SHOP:G},document:{querySelector:()=>root,addEventListener:()=>{}},localStorage:{getItem:()=>null}};
 vm.createContext(box);vm.runInContext(source.replace(/render\(\);\s*$/,''),box);
 const html=vm.runInContext('state=G.auto(G.create("self","diaz",21));marketPage()',box);
 assert.match(html,/Rival buy orders/);assert.match(html,/Riverbank Citrus Cooperative/);assert.match(html,/Available to YOUR.SHOP/);assert.match(html,/Purchase cost/);
 const cards=vm.runInContext('productCards()',box);assert.match(cards,/Wholesale from/);assert.match(cards,/average order cost/);
});
console.log(n+' checks passed');
