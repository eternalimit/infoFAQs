const assert=require('node:assert/strict');
const G=require('../games/your-shop/engine.js');
let n=0;function test(name,fn){fn();console.log('PASS',name);n++}
test('financing and setup accounting',()=>{for(const f of G.FINANCE){let s=G.create(f.id,'diaz',1);assert.equal(s.cash,f.cash-6800);assert.equal(s.debt,f.debt);assert.equal(s.stores,1)}});
test('invalid financing rejected',()=>assert.throws(()=>G.create('bad','diaz',1)));
test('price / stock bounds',()=>{let s=G.create('self','diaz',1);s=G.amend(s,'price',0,999);assert.equal(s.prices[0],7);s=G.amend(s,'order',0,-14);assert.equal(s.orders[0],0)});
test('price affects demand',()=>{let s=G.create('self','diaz',1);let before=G.estimate(s,0);s=G.amend(s,'price',0,7);assert.ok(G.estimate(s,0)<before)});
test('promotion affects demand',()=>{let s=G.create('self','diaz',1);let before=G.estimate(s,0);s=G.amend(s,'marketing',0,600);assert.ok(G.estimate(s,0)>before)});
test('unaffordable orders blocked',()=>{let s=G.create('self','diaz',1);for(let i=0;i<4;i++)s=G.amend(s,'order',i,3000);assert.equal(G.advance(s),null)});
test('sales, cash and debt reconciliation',()=>{let s=G.create('loan','diaz',99);s=G.auto(s);let t=G.advance(s);let r=t.last;assert.equal(t.cash,Math.round((s.cash-G.budget(s)+r.revenue-r.fixed-r.interest-r.share-r.principal)*100)/100);assert.equal(t.debt,s.debt-500);assert.equal(r.operating,Math.round((r.revenue-r.cogs-r.wasteCost-r.fixed-r.promo)*100)/100);assert.equal(t.week,2);for(let i=0;i<4;i++)assert.equal(s.stock[i]+s.orders[i],r.sales[i]+r.stock[i]+r.waste[i])});
test('expansion gated and assets updated',()=>{let s=G.create('self','diaz',1);assert.equal(G.expand(s),null);s.rep=80;s.week=5;s.cash=30000;let t=G.expand(s);assert.equal(t.stores,2);assert.equal(t.cash,21500);assert.equal(G.expand(t),null)});
test('upgrade cannot be duplicated',()=>{let s=G.create('self','diaz',1);let t=G.upgrade(s,'cold');assert.equal(t.cash,s.cash-1400);assert.equal(G.upgrade(t,'cold'),null)});
test('save round trip deterministic',()=>{let s=G.auto(G.create('partner','lee',433)),t=JSON.parse(JSON.stringify(s));assert.deepEqual(G.advance(s),G.advance(t))});
test('complete victorious campaigns all three financing options',()=>{for(const f of G.FINANCE){let s=G.create(f.id,'diaz',21);while(s.status==='playing'){s=G.expand(s)||s;s=G.amend(s,'event',0,true);s=G.amend(s,'marketing',0,200);s=G.auto(s);s=G.advance(s)}assert.equal(s.status,'won',f.id);assert.equal(s.history.length,16);assert.ok(G.metrics(s).every(g=>g.current>=g.target));assert.equal(G.advance(s),null)}});
test('bankruptcy achievable',()=>{let s=G.create('self','park',7);while(s.status==='playing')s=G.advance(s);assert.equal(s.status,'bankrupt');assert.ok(s.cash<0)});
test('campaign can finish without winning',()=>{let s=G.create('self','lee',7);while(s.status==='playing'){s=G.auto(s);s=G.advance(s)}assert.equal(s.status,'finished');assert.equal(s.history.length,16);assert.equal(s.stores,1)});
test('Home is persistent in header and every game dialogue',()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const html=fs.readFileSync(path.join(__dirname,'../games/your-shop/index.html'),'utf8');
  const source=fs.readFileSync(path.join(__dirname,'../games/your-shop/game.js'),'utf8');
  assert.match(html,/<header[^>]*>[\s\S]*?<a class="home-link" href="\/" aria-label="Return to InfoFAQs home">Home<\/a>[\s\S]*?<\/header>/);
  assert.match(html,/\.topbar\{position:sticky;top:0;z-index:6\}/);
  assert.match(html,/\.modal-nav\{position:sticky;/);
  assert.match(html,/<script src="game\.js\?v=home-nav-20261215-1"><\/script>/);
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
console.log(n+' checks passed');
