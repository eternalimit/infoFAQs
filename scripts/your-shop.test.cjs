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
  assert.match(html,/\.app-header\{position:sticky;top:0;z-index:6/);
  assert.match(html,/\.modal-nav\{position:sticky;/);
  assert.match(html,/<script src="game\.js\?v=playable-20261217-3-quests-recovery"><\/script>/);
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
test('How to Play uses campaign-specific labels and explains tap-to-walk without changing the save',()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const source=fs.readFileSync(path.join(__dirname,'../games/your-shop/game.js'),'utf8');
  const root={innerHTML:''};
  let writes=0;
  const box={window:{SHOP:G},document:{querySelector:()=>root,addEventListener:()=>{}},localStorage:{getItem:()=>null,setItem:()=>writes++}};
  vm.createContext(box);
  vm.runInContext(source.replace(/render\(\);\s*$/,''),box);
  for(const [setup,modern,town,competition] of [
    ['state=null',true,true,true],
    ['state=G.enableLive(G.create("self","diaz",123),3)',true,true,true],
    ['state=G.enableLive(G.create("self","diaz",123),2)',true,false,true],
    ['state=G.create("self","diaz",123);delete state.competitionVersion;delete state.rivals',false,false,false],
  ]){
    vm.runInContext(setup,box);
    const before=vm.runInContext('JSON.stringify(state)',box);
    const guide=vm.runInContext('help()',box);
    assert.ok(guide.includes('<strong>'+(modern?'Team':'Empire')+'</strong>'));
    assert.ok(guide.includes('<strong>'+(modern?'Money':'Finance')+'</strong>'));
    assert.equal(guide.includes('Tap a building to walk inside'),town);
    assert.equal(guide.includes('Tap <strong>Outside</strong>'),town);
    assert.equal(guide.includes('higher than both rivals'),competition);
    assert.equal(guide.includes('$110,000'),!competition);
    assert.equal(vm.runInContext('JSON.stringify(state)',box),before);
  }
  assert.equal(writes,0);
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
 const s=G.create('loan','lee',21);delete s.competitionVersion;delete s.rivals;s.stock=[14,10,6,1];s.week=7;delete s.stockValue;delete s.marketVersion;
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
 assert.match(html,/Rival buy orders/);assert.match(html,/Riverbank Citrus Cooperative/);assert.match(html,/Available to YOUR.SHOP/);assert.doesNotMatch(html,/Yolo Rice Cooperative/);const summary=vm.runInContext('tab="market";viewByTab.market="orders";marketPage()',box);assert.match(summary,/Purchase cost/);
 const cards=vm.runInContext('productCards()',box);assert.match(cards,/Wholesale from/);assert.match(cards,/average order cost/);
});

test('legacy saves retain original economic results and four victory targets',()=>{
 const s=G.create('loan','lee',123);delete s.competitionVersion;delete s.rivals;
 const t=G.advance(G.auto(G.hydrate(s)));
 assert.equal(t.cash,27984.70);assert.equal(t.debt,11500);assert.equal(t.profit,1448.46);
 assert.deepEqual(t.stock,[16,0,14,2]);assert.deepEqual(t.stockValue,[16.64,0,22.12,5]);assert.equal(t.rep,44.9);
 assert.equal(G.metrics(t).length,4);assert.equal(t.rivals,undefined);
});
test('daily challenge is repeatable with identical capital, manager and economy',()=>{
 const a=G.daily('2026-12-15'),b=G.daily('2026-12-15'),c=G.daily('2026-12-16');
 assert.deepEqual(a,b);assert.notEqual(a.seed,c.seed);assert.equal(a.finance,'self');assert.equal(a.manager,'diaz');assert.deepEqual(G.advance(G.auto(a)),G.advance(G.auto(b)));
});
test('rival decisions alter player demand, and rival store expansion puts pressure on harvests',()=>{
 const s=G.create('self','diaz',21),t=structuredClone(s);for(const r of t.rivals)r.prices[0]=G.PRODUCTS[0].min;
 assert.ok(G.estimate(t,0)<G.estimate(s,0));
 for(const r of t.rivals){r.stores=3;r.cash=100000}
 assert.ok(G.market(t,0).outsideDemand>G.market(s,0).outsideDemand);
 assert.ok(G.market(t,0).available<G.market(s,0).available);
});
test('rival profit, purchases, growth and cash reconcile across entire careers',()=>{
 let weeks=0;
 for(const seed of [1,7,21,41,20261215]){
 let s=G.create('self','diaz',seed);
 while(s.status==='playing'){
  const t=G.advance(G.auto(s));assert.ok(t);const receipt=t.last;
  for(const m of receipt.market){
   assert.equal(m.gross,m.available+m.competitorFilled);
   assert.ok(m.rivals.reduce((a,r)=>a+r.filled,0)<=m.competitorFilled);
   for(const r of m.rivals)assert.ok(r.filled<=r.orders);
  }
  for(const [j,r] of t.rivals.entries()){
   const old=s.rivals[j],last=r.last;
   assert.equal(cents(r.cash),cents(old.cash+last.revenue-last.procurement-last.fixed-(last.expanded?8500:0)));
   assert.equal(cents(last.operating),cents(last.revenue-last.cogs-last.wasteCost-last.fixed));
   assert.equal(cents(r.profit),cents(old.profit+last.operating));
   assert.equal(cents(last.procurement),receipt.market.reduce((a,m)=>a+cents(m.rivals.find(q=>q.id===r.id).cost),0));
   assert.ok(cents(last.procurement)<=cents(Math.max(0,old.cash)));
   for(let i=0;i<4;i++){
    const q=last.inventory[i],offer=receipt.market[i].rivals.find(x=>x.id===r.id),available=old.stock[i]+offer.filled,book=cents(old.stockValue[i])+cents(offer.cost);
    assert.equal(q.openingUnits,old.stock[i]);assert.equal(cents(q.openingBook),cents(old.stockValue[i]));assert.equal(q.filled,offer.filled);
    assert.equal(offer.fills.reduce((a,f)=>a+f.quantity,0),offer.filled);assert.equal(offer.fills.reduce((a,f)=>a+f.quantity*cents(f.unitPrice),0),cents(offer.cost));
    for(const fill of offer.fills)assert.equal(fill.unitPrice,receipt.market[i].offers.find(x=>x.supplier===fill.supplier).unitPrice);
    assert.equal(available,q.sold+q.spoiled+q.stock);assert.equal(q.stock,r.stock[i]);assert.equal(cents(q.endingBook),cents(r.stockValue[i]));
    const cogs=available?Math.round(book*q.sold/available):0,left=available-q.sold,waste=Math.floor(left*(i===0||i===2?.14:.04));
    assert.equal(q.spoiled,waste);assert.equal(cents(q.cogs),cogs);assert.equal(cents(q.spoilage),left?Math.round((book-cogs)*waste/left):0);
    assert.equal(book,cents(q.cogs)+cents(q.spoilage)+cents(q.endingBook));
   }
   assert.equal(cents(last.cogs),last.inventory.reduce((a,q)=>a+cents(q.cogs),0));assert.equal(cents(last.wasteCost),last.inventory.reduce((a,q)=>a+cents(q.spoilage),0));
   assert.equal(r.stores,old.stores+(last.expanded?1:0));assert.ok(r.stores<=3);
  }
  assert.deepEqual(G.ranking(t).map(x=>x.profit),G.ranking(t).map(x=>x.profit).sort((a,b)=>b-a));
  s=t;weeks++;
 }
 assert.ok(s.rivals.some(r=>r.stores>1));
 }
 assert.equal(weeks,80);
});
test('new competitors sell carried inventory without re-buying it or disappearing from demand',()=>{
 const s=G.create('self','diaz',21);assert.equal(s.competitionVersion,2);
 s.rivals[0].stock[0]=1200;s.rivals[0].stockValue[0]=1200;
 const offer=G.market(s,0).rivals.find(r=>r.id==='delta');assert.equal(offer.orders,0);assert.equal(offer.filled,0);assert.ok(offer.demand>0);
 const higher=structuredClone(s);higher.rivals[0].prices[0]=G.PRODUCTS[0].max;assert.ok(G.estimate(s,0)<G.estimate(higher,0));
 const t=G.advance(G.auto(s)),r=t.rivals[0].last.inventory[0];
 assert.equal(r.filled,0);assert.equal(r.purchaseCost,0);assert.ok(r.sold>0);assert.ok(r.stock>0);assert.ok(r.endingBook>0);assert.equal(cents(r.cogs),r.sold*100);
 assert.equal(cents(r.openingBook),cents(r.cogs)+cents(r.spoilage)+cents(r.endingBook));
});
test('frozen historical rule sets reproduce exact baseline 16-week receipts',()=>{
 const hash=require('node:crypto');
 const expected=[['legacy',0,0,'06f0981e58ef40027fe38a1b8535ac49385584fa0bb6da6ef8dfaf54729cfbbb'],['competition1',1,0,'f90201e6d4daae5479d470df1557787b63313e24832156ff32d5810dd8d235d5'],['competition1-live3',1,3,'5eae999247f72ebc1ac2609f200fe4187ee10e4a87b0ec2bce7af0f6e604e51c']];
 for(const [name,comp,live,digest] of expected){
  let s=G.create('loan','diaz',21,1);if(!comp){delete s.competitionVersion;delete s.rivals}if(live)s=G.enableLive(s,live);
  const records=[];while(s.status==='playing'){
   s=G.expand(s)||s;s=G.amend(s,'event',0,true);s=G.amend(s,'marketing',0,100);s=G.auto(s);
   if(live){s=G.startShift(s);while(s.shift.tick<G.SHIFT_TICKS){s=G.stepShift(s);s=G.assistCheckout(s)||s;s=G.refillShelves(s)||s;}s=G.finishShift(s)}else s=G.advance(s);
   records.push(s);
  }
  assert.equal(records.length,16);assert.equal(hash.createHash('sha256').update(JSON.stringify(records)).digest('hex'),digest,name);
 }
});
test('victory requires beating both rivals as well as stores and reputation',()=>{
 let s=G.create('self','diaz',21);s.stores=3;s.rep=90;s.profit=10000;
 s.rivals[0].profit=11000;assert.ok(!G.metrics(s).every(g=>g.current>=g.target));
 s.profit=11000;assert.ok(!G.metrics(s).every(g=>g.current>=g.target));
 s.profit=11000.01;assert.ok(G.metrics(s).every(g=>g.current>=g.target));
});
test('forecast reacts to a price and order change without mutating the campaign',()=>{
 const s=G.create('self','diaz',21),prior=structuredClone(s),before=G.weeklyForecast(s,0);
 assert.equal(before.sold,0);const n=G.amend(s,'order',0,100),after=G.weeklyForecast(n,0);
 assert.ok(after.sold>0);assert.ok(after.margin>0);assert.deepEqual(s,prior);
 assert.ok(G.weeklyForecast(G.amend(n,'price',0,7),0).demand<after.demand);
});
test('ribbons show one product, setup and receipts use dropdowns, market stays reachable after completion',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const source=fs.readFileSync(path.join(__dirname,'../games/your-shop/game.js'),'utf8'),root={innerHTML:''},box={window:{SHOP:G},document:{querySelector:()=>root,addEventListener:()=>{}},localStorage:{getItem:()=>null}};
 vm.createContext(box);vm.runInContext(source.replace(/render\(\);\s*$/,''),box);
 const ui=x=>vm.runInContext(x,box);
 ui('state=G.auto(G.create("self","diaz",21));tab="floor";renderRibbon()');assert.match(root.innerHTML,/class="main-ribbon"/);assert.doesNotMatch(root.innerHTML,/<select/);assert.match(root.innerHTML,/Market/);assert.match(ui("subRibbon()"),/<select id="pageView"/);
 let html=ui('viewByTab.floor="1";floor()');assert.match(html,/Delta Rice Bowls/);assert.doesNotMatch(html,/Sunshine Lemonade/);assert.match(html,/Likely sales/);
 html=ui('viewByTab.floor="promotion";floor()');assert.match(html,/Weekly promotion/);assert.doesNotMatch(html,/Sunshine Lemonade/);
 html=ui('tab="market";viewByTab.market="1";marketPage()');assert.match(html,/Yolo Rice Cooperative/);assert.doesNotMatch(html,/Riverbank Citrus Cooperative/);assert.match(html,/Delta Discount/);
 html=ui('tab="finance";viewByTab.finance="balance";financePage()');assert.match(html,/Balance sheet/);assert.doesNotMatch(html,/Performance/);
 html=ui('tab="empire";viewByTab.empire="location1";empire()');assert.match(html,/Yolo Crossing/);assert.doesNotMatch(html,/River District/);
 html=ui('setup()');assert.match(html,/<select id="campaignMode"/);assert.match(html,/<select id="financeChoice"/);
 html=ui('state=G.advance(state);receiptView="wholesale";receipt()');assert.match(html,/Actual wholesale purchases/);assert.match(html,/Receipt details/);
 html=ui('receiptView="rank";receipt()');assert.match(html,/Orchard Select/);
 ui('state.status="finished";tab="market";renderRibbon()');assert.match(root.innerHTML,/Market/);
 html=ui('viewByTab.market="1";marketPage()');assert.match(html,/Week 1 wholesale settlement/);assert.match(html,/Delta Rice Bowls/);
});

test('sticky header has separate 48px touch targets and no dropdown',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'../games/your-shop/index.html'),'utf8');
 const src=fs.readFileSync(path.join(__dirname,'../games/your-shop/game.js'),'utf8');
 assert.match(html,/\.main-ribbon button\{min-height:48px;min-width:48px/);
 assert.match(html,/\.sub-ribbon select,\.sub-ribbon \.secondary\{min-height:48px/);
 assert.match(src,/subRibbon\(\)\}\$\{content\}/);assert.match(src,/friendly\?[^\n]*subRibbon\(\)/);
});

test('live shift locks orders and refuses premature or duplicate settlement',()=>{
 const s=G.auto(G.create('self','diaz',21)),n=G.startShift(s);assert.ok(n.shift);assert.equal(n.cash,s.cash);
 assert.equal(G.startShift(n),null);assert.equal(G.advance(n),null);assert.equal(G.finishShift(n),null);
 assert.deepEqual(G.amend(n,'order',0,0),n);assert.deepEqual(G.auto(n),n);assert.equal(G.expand(n),null);assert.equal(G.upgrade(n,'cold'),null);
 let t=n;while(t.shift.tick<G.SHIFT_TICKS)t=G.stepShift(t);
 assert.equal(G.stepShift(t),null);const closed=G.finishShift(t);assert.ok(closed);assert.equal(closed.shift,undefined);assert.equal(closed.week,s.week+1);assert.equal(G.finishShift(closed),null);
});
test('live shift conserves shoppers, reserved stock and cents on every pulse',()=>{
 for(let seed=1;seed<=12;seed++){
 let prior=G.create('loan','diaz',seed);prior=G.amend(prior,'marketing',0,200);prior=G.auto(prior);
 let s=G.startShift(prior);for(let pulse=0;pulse<G.SHIFT_TICKS;pulse++){
  s=G.stepShift(s);if(pulse===3)s=G.shiftPrice(s,0,.5);if(pulse===4)s=G.hireClerk(s)||s;s=G.assistCheckout(s)||s;const sh=s.shift;
  for(let i=0;i<4;i++){
   const queued=sh.queue.filter(q=>q.i===i).reduce((a,q)=>a+q.qty,0);
   assert.equal(sh.initialStock[i],sh.shelf[i]+sh.sales[i]+queued);
   assert.equal(sh.demand[i],sh.sales[i]+sh.stockouts[i]+sh.abandoned[i]+queued);
   assert.ok(sh.shelf[i]>=0&&sh.revenueCents[i]>=0);
  }
 }
 const t=G.finishShift(s),r=t.last,sh=s.shift;
 assert.equal(cents(r.revenue),sh.revenueCents.reduce((a,b)=>a+b,0));
 assert.equal(cents(t.cash),cents(prior.cash-G.budget(prior)+r.revenue-r.fixed-r.interest-r.share-r.principal));
 assert.equal(cents(r.operating),cents(r.revenue-r.cogs-r.wasteCost-r.fixed-r.promo));
 assert.equal(r.fixed,G.overhead(prior)+sh.staffCost);assert.equal(sh.queue.length,0);
 for(let i=0;i<4;i++){
  const q=r.market[i];assert.equal(sh.shelf[i],r.stock[i]+r.waste[i]);
  assert.equal(prior.stock[i]+q.filled,r.sales[i]+r.stock[i]+r.waste[i]);
  assert.equal(cents(q.openingBook)+cents(q.cost),cents(q.cogs)+cents(q.spoilage)+cents(q.endingBook));
  assert.equal(r.demand[i],r.sales[i]+r.live.stockouts[i]+r.live.abandoned[i]);
 }
 }
});
test('cashier and manual checkout change throughput under high traffic',()=>{
 let a=G.create('partner','diaz',21);a.rep=95;a.stores=2;a=G.amend(a,'marketing',0,600);a=G.amend(a,'event',0,true);
 for(let i=0;i<4;i++)a=G.amend(a,'price',i,G.PRODUCTS[i].min);
 const base=G.startShift(G.auto(a));let slow=base,staff=G.hireClerk(base),help=base;
 assert.ok(staff);assert.equal(staff.shift.staffCost,360);assert.equal(G.hireClerk(staff),null);
 while(slow.shift.tick<G.SHIFT_TICKS){slow=G.stepShift(slow);staff=G.stepShift(staff);help=G.stepShift(help);const n=G.assistCheckout(help);if(n){assert.equal(G.assistCheckout(n),null);help=n}}
 assert.ok(G.shiftStats(staff).sold>G.shiftStats(slow).sold);
 assert.ok(G.shiftStats(help).sold>G.shiftStats(slow).sold);
 assert.ok(G.shiftStats(staff).missed<G.shiftStats(slow).missed);
});
test('repricing preserves prices for customers already waiting and changes future receipts',()=>{
 let s=G.create('partner','lee',21);s.rep=98;s.marketing=600;s.acceptEvent=true;
 for(let i=0;i<4;i++)s=G.amend(s,'price',i,G.PRODUCTS[i].min);
 let t=G.startShift(G.auto(s));while(!t.shift.queue.length&&t.shift.tick<G.SHIFT_TICKS)t=G.stepShift(t);
 assert.ok(t.shift.queue.length);const i=t.shift.queue[0].i,old=t.shift.queue.map(x=>x.priceCents),n=G.shiftPrice(t,i,.5);
 assert.deepEqual(n.shift.queue.map(x=>x.priceCents),old);assert.ok(n.prices[i]>t.prices[i]);
 assert.deepEqual(n.shift.revenueCents,t.shift.revenueCents);
});
test('interrupted shift resumes deterministically from serialized state',()=>{
 let s=G.startShift(G.auto(G.daily('2026-12-15')));for(let i=0;i<7;i++)s=G.stepShift(s);
 let t=G.hydrate(JSON.parse(JSON.stringify(s)));assert.deepEqual(s,t);
 while(s.shift.tick<G.SHIFT_TICKS){s=G.stepShift(s);t=G.stepShift(t)}
 assert.deepEqual(G.finishShift(s),G.finishShift(t));
});
test('empty shelves and absent products create missed sales without phantom revenue',()=>{
 let s=G.startShift(G.create('self','diaz',21));while(s.shift.tick<G.SHIFT_TICKS)s=G.stepShift(s);
 const st=G.shiftStats(s),r=G.finishShift(s).last;assert.equal(st.sold,0);assert.equal(st.revenue,0);assert.equal(st.missed,st.arrived);assert.equal(r.revenue,0);assert.equal(r.sales.reduce((a,b)=>a+b,0),0);
});
test('a full live career can win without bypassing service or settlement',()=>{
 let s=G.create('self','diaz',21);while(s.status==='playing'){
 s=G.expand(s)||s;s=G.upgrade(s,'cold')||s;s=G.upgrade(s,'loyalty')||s;
 s=G.amend(s,'event',0,true);s=G.amend(s,'marketing',0,200);s=adaptPrices(s);s=G.startShift(G.auto(s));
 while(s.shift.tick<G.SHIFT_TICKS){s=G.stepShift(s);const st=G.shiftStats(s);if(st.queued>st.capacity*.65&&!s.shift.clerk)s=G.hireClerk(s)||s;s=G.assistCheckout(s)||s}
 s=G.finishShift(s);
 }assert.equal(s.status,'won');assert.equal(s.history.length,16);assert.ok(s.history.every(r=>r.live.ticks===G.SHIFT_TICKS));
});

test('upgrade preserves existing cash, prices, inventory, debt and financial history',()=>{
 const old=G.advance(G.auto(G.create('loan','diaz',21))),n=G.enableLive(old);
 for(const k of ['cash','week','stock','stockValue','debt','profit','history','prices','rivals','competitionVersion'])assert.deepEqual(n[k],old[k],k);
 assert.equal(n.liveVersion,2);assert.equal(G.advance(n),null);assert.equal(G.enableLive(n),null);
});
test('permanent staff cost and payroll carry across weeks; hiring cost is expensed once',()=>{
 const prior=G.enableLive(G.create('loan','diaz',21));
 let s=G.staffChange(prior,'cashier',true);assert.ok(s);assert.equal(s.cash,prior.cash-220);assert.equal(G.overhead(s),G.overhead(prior)+180);
 assert.equal(G.staffChange(s,'cashier',true),null);
 let t=G.startShift(G.auto(s));assert.equal(G.shiftStats(t).capacity,G.shiftStats(G.startShift(G.auto(prior))).capacity+25);
 while(t.shift.tick<G.SHIFT_TICKS)t=G.stepShift(t);
 const n=G.finishShift(t),r=n.last;
 assert.equal(r.hiringCost,220);assert.equal(cents(r.operating),cents(r.revenue-r.cogs-r.wasteCost-r.fixed-r.promo-r.hiringCost));
 assert.equal(cents(n.cash),cents(s.cash-r.procurement-r.promo+r.revenue-r.fixed-r.interest-r.share-r.principal));
 assert.equal(n.staffHiring,undefined);assert.equal(n.staff.cashier,1);
 const released=G.staffChange(n,'cashier',false);assert.equal(G.overhead(released),G.overhead(n)-180);
});
test('live restock consumes remaining supplier supply, respects funds, and reconciles actual book value',()=>{
 for(let seed=1;seed<=12;seed++){
  const prior=G.enableLive(G.create('loan','diaz',seed));let s=G.startShift(prior);
  for(let pulse=0;pulse<G.SHIFT_TICKS;pulse++){
   if(pulse<12){for(let i=0;i<4;i++){const old=s.shift.purchases[i],q=G.restockQuote(s,i,100),t=G.restock(s,i,100);if(t){assert.equal(t.shift.purchases[i].filled,old.filled+q.filled);assert.equal(cents(G.shiftStats(s).cash-G.shiftStats(t).cash),cents(q.cost));s=t}}}
   s=G.stepShift(s);s=G.assistCheckout(s)||s;
   for(let i=0;i<4;i++){const sh=s.shift,q=sh.purchases[i],queued=sh.queue.filter(x=>x.i===i).reduce((a,b)=>a+b.qty,0);
    assert.equal(sh.initialStock[i],sh.shelf[i]+sh.sales[i]+queued);assert.ok(q.filled<=q.available);
    assert.equal(cents(q.cost),q.fills.reduce((a,b)=>a+b.quantity*cents(b.unitPrice),0));
    for(const f of q.fills)assert.ok(f.quantity<=q.offers.find(o=>o.supplier===f.supplier).quantity);
   }
  }
  const n=G.finishShift(s),r=n.last;assert.ok(r.live.restocked.some(Boolean));assert.equal(G.restock(s,0,5),null);
  assert.equal(cents(n.cash),cents(prior.cash-r.procurement-r.promo+r.revenue-r.fixed-r.interest-r.share-r.principal));
  for(let i=0;i<4;i++){const q=r.market[i];assert.equal(prior.stock[i]+q.filled,r.sales[i]+r.stock[i]+r.waste[i]);assert.equal(cents(q.openingBook)+cents(q.cost),cents(q.cogs)+cents(q.spoilage)+cents(q.endingBook))}
 }
 const noFunds=G.startShift(G.enableLive(G.create('self','diaz',21)));noFunds.cash=0;assert.equal(G.restock(noFunds,0,50),null);assert.equal(G.restock(noFunds,0,Infinity),null);
});
test('stock clerk buys finite inventory automatically and costs payroll; releasing stops automation',()=>{
 const prior=G.enableLive(G.create('self','diaz',21)),hired=G.staffChange(prior,'stocker',true);
 let a=G.startShift(prior),b=G.startShift(hired);a=G.stepShift(a);b=G.stepShift(b);
 assert.equal(a.shift.sales.reduce((x,y)=>x+y,0),0);assert.ok(b.shift.sales.some(Boolean));assert.ok(b.shift.restocked.some(Boolean));assert.equal(G.overhead(hired),G.overhead(prior)+150);
 assert.deepEqual(G.stepShift(b),G.stepShift(JSON.parse(JSON.stringify(b))));
});
test('live v2 full careers can win, lose competitively, or go bankrupt',()=>{
 let records=[];
 for(const [finance,seed,optimise] of [['self',21,true],['loan',99,true],['partner',7,false],['self',21,false]]){
  let s=G.enableLive(G.create(finance,'diaz',seed));const bad=finance==='self'&&!optimise;
  while(s.status==='playing'){
   if(!bad){s=G.expand(s)||s;s=G.upgrade(s,'cold')||s;s=G.upgrade(s,'loyalty')||s;s=G.staffChange(s,'cashier',true)||s;s=G.amend(s,'event',0,true);s=G.amend(s,'marketing',0,200);if(optimise)s=adaptPrices(s);s=G.auto(s)}
   const prior=s;s=G.startShift(s);assert.ok(s);
   while(s.shift.tick<G.SHIFT_TICKS){s=G.stepShift(s);if(!bad)s=G.assistCheckout(s)||s}
   s=G.finishShift(s);assert.equal(cents(s.cash),cents(prior.cash-s.last.procurement-s.last.promo+s.last.revenue-s.last.fixed-s.last.interest-s.last.share-s.last.principal));
  }
  records.push({finance,seed,status:s.status,weeks:s.history.length,stores:s.stores,rep:s.rep,profit:s.profit,cash:s.cash});
  if(bad)assert.equal(s.status,'bankrupt');else if(optimise){assert.equal(s.status,'won');assert.equal(s.history.length,16)}else assert.equal(s.status,'finished');
 }
 console.log('CAMPAIGN PLAYTHROUGHS',JSON.stringify(records));
});
test('v3 shelf, backroom, queue and supplier lots conserve physical units and cents',()=>{
 for(let seed=1;seed<=16;seed++){
  let prior=G.enableLive(G.create('loan','diaz',seed),3);prior=G.auto(prior);
  let s=G.startShift(prior);assert.ok(s.shift.backroom.some(Boolean));
  for(let pulse=0;pulse<G.SHIFT_TICKS;pulse++){
   if(pulse===2||pulse===5){const old=s,quote=G.restockQuote(s,0,50);s=G.restock(s,0,50)||s;if(s!==old){assert.deepEqual(s.shift.shelf,old.shift.shelf);assert.equal(s.shift.backroom[0],old.shift.backroom[0]+quote.filled);assert.equal(cents(G.shiftStats(old).cash-G.shiftStats(s).cash),cents(quote.cost));}}
   const old=s,cash=G.shiftStats(s).cash;s=G.refillShelves(s)||s;assert.deepEqual(s.shift.purchases,old.shift.purchases);assert.equal(G.shiftStats(s).cash,cash);
   s=G.stepShift(s);s=G.assistCheckout(s)||s;
   for(let i=0;i<4;i++){const sh=s.shift,q=sh.purchases[i],queued=sh.queue.filter(x=>x.i===i).reduce((a,b)=>a+b.qty,0);assert.equal(sh.initialStock[i],sh.shelf[i]+sh.backroom[i]+sh.sales[i]+queued);assert.ok(sh.shelf[i]>=0&&sh.shelf[i]<=G.shelfCapacity(s)&&sh.backroom[i]>=0);assert.ok(q.filled<=q.available);assert.equal(sh.demand[i],sh.sales[i]+queued+sh.abandoned[i]+sh.stockouts[i]);}
  }
  let n=G.finishShift(s);assert.equal(n.week,2);
  for(let i=0;i<4;i++){const q=n.last.market[i];assert.equal(s.shift.shelf[i]+s.shift.backroom[i],n.last.stock[i]+n.last.waste[i]);assert.equal(cents(q.openingBook)+cents(q.cost),cents(q.cogs)+cents(q.spoilage)+cents(q.endingBook));}
  assert.equal(cents(n.cash),cents(prior.cash-n.last.procurement-n.last.promo+n.last.revenue-n.last.fixed-n.last.interest-n.last.share-n.last.principal));
 }
});
test('v3 stock clerk fills shelves automatically; legacy saves remain version 2',()=>{
 let a=G.enableLive(G.create('self','diaz',21),3),b=G.staffChange(a,'stocker',true);a=G.startShift(G.auto(a));b=G.startShift(G.auto(b));
 while(a.shift.tick<G.SHIFT_TICKS){a=G.stepShift(a);b=G.stepShift(b);}
 assert.ok(b.shift.refilled.some(Boolean));assert.ok(G.shiftStats(b).sold>G.shiftStats(a).sold);assert.equal(a.shift.refilled.reduce((x,y)=>x+y,0),0);
 const legacy=G.startShift(G.auto(G.enableLive(G.create('self','diaz',21))));assert.equal(G.hydrate(JSON.parse(JSON.stringify(legacy))).shift.backroom,undefined);
});
test('v3 campaign can win, lose and go bankrupt under actual shelf constraints',()=>{
 const results=[];
 for(const [finance,seed,optimise] of [['self',21,true],['loan',99,true],['partner',7,false],['self',21,false]]){
  let s=G.enableLive(G.create(finance,'diaz',seed),3);const bad=finance==='self'&&!optimise;
  while(s.status==='playing'){
   if(!bad){s=G.expand(s)||s;s=G.upgrade(s,'cold')||s;s=G.upgrade(s,'loyalty')||s;s=G.staffChange(s,'cashier',true)||s;s=G.staffChange(s,'stocker',true)||s;s=G.amend(s,'event',0,true);s=G.amend(s,'marketing',0,200);if(optimise)s=adaptPrices(s);s=G.auto(s);}
   s=G.startShift(s);assert.ok(s);while(s.shift.tick<G.SHIFT_TICKS){s=G.stepShift(s);if(!bad)s=G.assistCheckout(s)||s;}s=G.finishShift(s);
  }
  results.push({finance,seed,status:s.status,weeks:s.history.length,stores:s.stores,profit:s.profit,cash:s.cash});
  if(bad)assert.equal(s.status,'bankrupt');else if(optimise)assert.equal(s.status,'won');else assert.equal(s.status,'finished');
 }
 console.log('V3 CAMPAIGNS',JSON.stringify(results));
});
console.log(n+' checks passed');
