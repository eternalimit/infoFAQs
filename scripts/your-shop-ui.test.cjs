/* Deterministic UI event-loop integration test, not a rendered-browser test.
   The DOM adapter verifies that each dispatched control exists in generated markup.
   Rendering, click/touch geometry and Safari compatibility require a browser gate. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const G=require('../games/your-shop/engine.js');
const source=fs.readFileSync(path.join(__dirname,'../games/your-shop/game.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../games/your-shop/index.html'),'utf8');
const SAVE='your-shop-farm-to-fortune-v1';
function client(store=new Map()){
 let now=Date.UTC(2026,11,15,12),loop,handlers={},nodes=new Map(),timers=new Map(),timerSeq=0;
 const noop=()=>{},ctx=new Proxy({},{get:(_,k)=>noop,set:()=>true});
 const make=markup=>({markup,innerHTML:'',style:{},textContent:'',width:600,height:210,disabled:/\bdisabled\b/.test(markup),getContext:()=>ctx,setAttribute:noop});
 const roots=Object.fromEntries(['app','ribbon-root','modal-root','toast-root','save-warning'].map(id=>[id,make('')]));
 const all=()=>[html,...Object.values(roots).map(r=>r.innerHTML)].join('\n');
 const attr=(m,n)=>new RegExp('(?:^|\\s)'+n+'="([^"]*)"').exec(m)?.[1];
 const match=(sel)=>{const tags=all().match(/<[a-z][^<>]*>/gi)||[];return tags.find(t=>{
  if(sel.startsWith('#'))return attr(t,'id')===sel.slice(1);
  const cl=/^\.([\w-]+)/.exec(sel);if(cl&&!((attr(t,'class')||'').split(' ').includes(cl[1])))return false;
  return [...sel.matchAll(/\[([\w-]+)="([^"]*)"\]/g)].every(([,k,v])=>attr(t,k)===v);
 })};
 const query=sel=>{if(sel[0]==='#'&&roots[sel.slice(1)])return roots[sel.slice(1)];
 const m=match(sel);if(!m)return null;
 const id=attr(m,'id')||sel;
 if(!nodes.has(id)||nodes.get(id).markup!==m)nodes.set(id,make(m));return nodes.get(id)};
 const document={querySelector:query,body:{classList:{toggle:noop}},hidden:false,addEventListener:(n,f)=>handlers[n]=f};
 const box={window:{CompanyHQ:require("../yci/core/company.js"),SHOP:G,scrollTo:noop},document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},setTimeout:f=>{const id=++timerSeq;timers.set(id,f);return id},clearTimeout:id=>timers.delete(id),setInterval:f=>{loop=f},confirm:()=>true,Date:class extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}};
 vm.createContext(box);vm.runInContext(source,box);
 const current=()=>JSON.parse(store.get(SAVE)||'null');
 function flush(){for(let n=0;timers.size&&n<100;n++){const [id,f]=timers.entries().next().value;timers.delete(id);f()}assert.equal(timers.size,0,'pending timers did not settle')}
 function click(action,attrs={},flushTimers=true){
  // Locate an actual rendered button and dispatch its dataset through game.js's real delegate.
  const matching=[...all().matchAll(/<button\b[^>]*>/g)].map(x=>x[0]).filter(m=>attr(m,'data-action')===action&&Object.entries(attrs).every(([k,v])=>attr(m,'data-'+k)===String(v)));
  const m=matching[0];assert.ok(m,'missing control: '+action+' '+JSON.stringify(attrs));
  const dataset=Object.fromEntries([...m.matchAll(/data-([\w-]+)="([^"]*)"/g)].map(([,k,v])=>[k,v]));
  const e=attr(m,'id')?query('#'+attr(m,'id')):make(m);
  assert.equal(e.disabled,false,'disabled control: '+action);
  handlers.click({target:{closest:()=>({disabled:e.disabled,dataset})}});if(flushTimers)flush();
  // A real DOM recreates descendants when innerHTML is assigned. Reset cached markup references
  // only after a page render; live display writes remain individually observable.
 }
 function change(id,value,extra={}){assert.ok(query('#'+id),'missing input '+id);handlers.change({target:{id,value,matches:()=>false,...extra}})}
 function tick(){now+=1600;loop()}
 return {current,click,change,tick,query,all,store,flush,view:n=>vm.runInContext(n,box),reload:()=>client(store)}
}
let c=client();
assert.match(c.all(),/Open my shop/);assert.match(c.all(),/The Invisible Hand/);
c.change('campaignMode','daily');c.click('start');
assert.equal(c.current().liveVersion,3);assert.equal(c.current().competitionVersion,2);assert.equal(c.current().challenge,'2026-12-15');
assert.notEqual(c.view('dailyKey("2026-12-15",3,1)'),c.view('dailyKey("2026-12-15",3,2)'));
c.store.set(c.view('dailyKey("2026-12-15",3,1)'),JSON.stringify({profit:99999,status:'won'}));assert.equal(c.view('localBest("2026-12-15",3,1).profit'),99999);assert.equal(c.view('localBest("2026-12-15",3,2)'),null);
assert.match(c.all(),/READY TO OPEN/);assert.match(c.all(),/Opening plan ready/);assert.ok(c.current().orders.some(Boolean));
assert.equal((c.all().match(/id="pageView"/g)||[]).length,1);
assert.match(c.all(),/Phantom · Market narrator/);
assert.match(c.all(),/Neighborhood story/);assert.match(c.all(),/Dana Mercer/);assert.match(c.all(),/Maya Ortiz/);assert.match(c.all(),/Meet the neighborhood/);
const beforeStory=c.current();assert.equal(c.view('storyLoyalty(state,0)'),0);
const relationships=c.view(`(()=>{const a={...state,history:[1,2,3,4].map(week=>({week,demand:[100,0,0,0],sales:[week===4?10:95,0,0,0]}))};return [storyLoyalty(a,0,3),storyLoyalty(a,0),storyLoyalty(a,1)]})()`);
assert.equal(JSON.stringify(relationships),'[6,4,0]');assert.equal(c.view('storyMarket(state).headline'),G.eventFor(beforeStory).name);
c.click('story-favorite',{i:0});assert.equal(c.view('currentView()'),'0');c.click('tab',{id:'floor'});
c.click('story-rival');assert.equal(c.view('tab'),'market');c.click('tab',{id:'floor'});assert.deepEqual(c.current(),beforeStory);
console.log('PASS chapter, characters, real market bulletin, earned/lost loyalty and story navigation without economic changes.');
const beforeNarrator=c.current();const marketSignal=c.view('phantomSignal(state,"opening",{tab:"market",product:0})');
assert.ok(marketSignal.text.includes(''+G.market(beforeNarrator,0).available.toLocaleString('en-US')));assert.deepEqual(c.current(),beforeNarrator);
c.click('phantom-toggle');assert.equal(c.store.get(SAVE+'-phantom-hidden'),'1');assert.deepEqual(c.current(),beforeNarrator);
c=c.reload();assert.match(c.all(),/aria-label="Show Invisible Hand"/);c.click('phantom-toggle');assert.equal(c.store.get(SAVE+'-phantom-hidden'),'0');assert.deepEqual(c.current(),beforeNarrator);
const townBefore=c.current();c.click('tab',{id:'town'});assert.match(c.all(),/Playable neighborhood/);assert.equal((c.all().match(/data-action="town-visit"/g)||[]).length,9);
assert.match(c.all(),/id="townAvatar"/);assert.deepEqual(JSON.parse(c.view('JSON.stringify(townPosition)')),[1,0]);
const paths=c.view(`(()=>{let count=0;for(let x=0;x<7;x++)for(let y=0;y<3;y++)for(let a=0;a<7;a++)for(let b=0;b<3;b++){let from=[x,y],to=[a,b],route=townRoute(from,to);if(from.join()!=to.join()&&!route.length)throw Error('unreachable');let p=from;for(const q of route){if(!townNeighbors(p).some(n=>n.join()===q.join()))throw Error('walk through building');p=q;}if(p.join()!==to.join())throw Error('bad arrival');count++}return count})()`);assert.equal(paths,441);
assert.doesNotMatch(c.all(),/data-action="town-(?:step|enter)"/);
c.click('town-path',{i:2,d:0});assert.deepEqual(JSON.parse(c.view('JSON.stringify(townPosition)')),[2,0]);c.click('town-path',{i:3,d:1});assert.deepEqual(JSON.parse(c.view('JSON.stringify(townPosition)')),[3,1]);c.click('town-visit',{id:'orchard'});assert.match(c.all(),/Orchard Select storefront/);c.click('town-back');assert.deepEqual(JSON.parse(c.view('JSON.stringify(townPosition)')),[3,1]);
c.click('town-visit',{id:'location2'},false);assert.equal(c.view('townWalking'),true);assert.equal(c.view('townPlace'),'map');c.click('tab',{id:'floor'});assert.equal(c.view('townWalking'),false);assert.equal(c.view('tab'),'floor');c.click('tab',{id:'town'});assert.deepEqual(c.current(),townBefore);
c.click('town-path',{i:4,d:1});assert.deepEqual(JSON.parse(c.view('JSON.stringify(townPosition)')),[4,1]);assert.deepEqual(c.current(),townBefore);
console.log('PASS all 441 pedestrian route pairs, tap-to-walk, door entry, return and canceled navigation.');

for(const rival of ['delta','orchard']){c.click('town-visit',{id:rival});assert.match(c.all(),/Compare shelf prices/);c.click('town-price',{i:1});assert.equal(c.view('currentView()'),'1');c.click('tab',{id:'town'});}
c.click('town-visit',{id:'plaza'});assert.match(c.all(),/Market square/);c.click('town-back');c.click('town-visit',{id:'location1'});assert.match(c.all(),/Open a new shop/);assert.match(c.all(),/data-action="expand" disabled/);c.click('town-back');
for(const [id,expected] of [['market','market'],['office','finance'],['team','empire'],['shop','floor']]){c.click('town-visit',{id});assert.equal(c.view('tab'),expected);c.click('tab',{id:'town'});}
c.click('town-visit',{id:'shop'});assert.deepEqual(c.current(),townBefore);
console.log('PASS town visits, actual rival pricing, blocked expansion and navigation are state-neutral.');
const planned=c.current();c.click('tab',{id:'market'});c.change('pageView','1');c.click('market-plan');assert.equal(c.view('currentView()'),'1');c.click('tab',{id:'floor'});assert.equal(c.view('currentView()'),'shop');assert.deepEqual(c.current(),planned);
c.click('tab',{id:'empire'});assert.match(c.all(),/Your team/);c.click('staff',{id:'cashier'});assert.equal(c.current().staff.cashier,1);
c.click('tab',{id:'floor'});c.click('plan-product',{i:0});assert.match(c.all(),/Sunshine Lemonade/);
const price=c.current().prices[0];c.click('price',{i:0,d:0.5});assert.equal(c.current().prices[0],price+.5);
c.click('auto');c.click('advance');assert.ok(c.current().shift);c.tick();
assert.ok(c.current().shift.sales.some(Boolean));assert.match(c.all(),/world-interior/);assert.match(c.all(),/world-storeroom/);assert.match(c.all(),/world-register/);assert.match(c.all(),/world-package/);assert.notEqual(c.query('#nextMove').textContent,'');
assert.match(c.all(),/Check Maya Ortiz’s favorite product/);assert.notEqual(c.query('#storyLiveLine').textContent,'');
const beforeCharacterCheck=c.current();c.click('story-favorite',{i:0});assert.equal(c.view('liveProduct'),0);assert.deepEqual(c.current(),beforeCharacterCheck);
const beforeAdvice=c.current();
const signals=c.view(`(()=>{const a=JSON.parse(JSON.stringify(state));let out={};a.shift.queue=[{qty:37,i:0}];a.shift.assistTick=-1;out.queue=phantomSignal(a,"live",{tab:"floor"});a.shift.queue=[];a.shift.shelf[0]=0;a.shift.backroom[0]=27;out.refill=phantomSignal(a,"live",{tab:"floor"});a.shift.backroom[0]=0;out.empty=phantomSignal(a,"live",{tab:"floor"});a.shift.purchases[0].filled=a.shift.purchases[0].available;out.scarce=phantomSignal(a,"live",{tab:"market",product:0});out.paused=phantomSignal(a,"live",{paused:true,tab:"floor"});return out;})()`);
assert.equal(signals.queue.key,'queue');assert.match(signals.queue.text,/37 waiting/);assert.match(signals.refill.text,/27 already paid for/);assert.match(signals.empty.text,/out of sellable stock/);assert.match(signals.scarce.text,/no supplier units left/);assert.equal(signals.paused.key,'paused');
assert.deepEqual(c.current(),beforeAdvice);assert.notEqual(c.query('#liveRevenue').textContent,'$0');
assert.match(c.query('#arrivalWalkers').innerHTML,/walker arriving/);assert.match(c.query('#exitWalkers').innerHTML,/walker departing/);
const animatedBefore=c.query('#arrivalWalkers').innerHTML;
const before=c.current();c.click('live-refill');assert.deepEqual(c.current().shift.purchases,before.shift.purchases);assert.ok(c.current().shift.refilled.some(Boolean));assert.equal(c.query('#arrivalWalkers').innerHTML,animatedBefore);
c.click('tab',{id:'market'});c.change('liveMarketProduct','1');assert.match(c.query('#nextMove').textContent,/Delta Rice Bowls/);c.click('live-market-buy');assert.ok(c.current().shift.restocked[1]>0);assert.ok(c.query('#nextMove').textContent.includes((c.current().shift.purchases[1].available-c.current().shift.purchases[1].filled).toLocaleString('en-US')));const liveTick=c.current().shift.tick;c.tick();assert.equal(c.current().shift.tick,liveTick+1);
c.click('tab',{id:'finance'});assert.match(c.all(),/Trading this week/);assert.notEqual(c.query('#moneyRevenue').textContent,'');c.click('tab',{id:'floor'});
c.click('live-pause');const snapshot=c.current();c.tick();assert.deepEqual(c.current(),snapshot);
c=c.reload();assert.deepEqual(c.current(),snapshot);assert.match(c.query('#liveStatus').textContent,/PAUSED/);
c.click('live-pause');while(c.current().shift){if(c.query('#liveRefill')&&!c.query('#liveRefill').disabled)c.click('live-refill');c.tick();}assert.equal(c.current().week,2);
assert.match(c.all(),/Week 1 complete/);assert.match(c.all(),/Weekly story outcome/);assert.match(c.all(),/favorite-product sales fulfilled/);assert.match(c.all(),/id="phantom-close"/);c.change('receiptView','rank');assert.match(c.all(),/Rival accounting this week/);assert.match(c.all(),/Ending inventory book/);c.change('receiptView','wholesale');assert.match(c.all(),/Actual wholesale purchases/);
c.click('continue');assert.ok(c.current().orders.some(Boolean));assert.match(c.all(),/Ready for week 2/);
c.click('tab',{id:'finance'});assert.match(c.all(),/Performance/);c.change('pageView','balance');assert.match(c.all(),/Balance sheet/);
const first=c.current();c.click('reset');c.click('reset-confirm');assert.equal(c.current(),null);assert.match(c.all(),/Saved campaigns \(1\)/);
c.click('restore',{i:0});assert.deepEqual(c.current(),first);
console.log('PASS UI event loop: start, staff, planning, live customer checkout, restock, pause, reload, receipt, next week, financial reports, archive & restore.');
// Continue through the entire campaign through the same real buttons and the timer callback.
c.click('tab',{id:'empire'});c.click('staff',{id:'stocker'});c.click('tab',{id:'floor'});
while(c.current().status==='playing'){
 if(G.expand(c.current())){const next=c.current().stores;c.click('tab',{id:'town'});c.click('town-visit',{id:'location'+next});c.click('expand');assert.match(c.all(),/Your location is part of the same shop network/);c.click('town-back');assert.ok(c.all().includes('town-building town-owned" data-action="town-visit" data-id="location'+next+'"'));c.click('town-visit',{id:'shop'})}
 c.click('advance');while(c.current().shift)c.tick();c.click('continue');
}
const final=c.current();assert.equal(final.history.length,16);assert.match(c.all(),/Campaign complete/);assert.match(c.all(),/Neighborhood story ending/);assert.equal(final.cash,15425.52);assert.equal(final.profit,17281.43);
assert.ok(final.history.every(r=>r.live&&r.live.ticks===G.SHIFT_TICKS));assert.ok(c.store.has(c.view('dailyKey("2026-12-15",3,2)')));assert.equal(c.view('localBest("2026-12-15",3,1).profit'),99999);assert.equal(final.stores,3);
console.log('PASS UI event-loop full campaign:', JSON.stringify({weeks:final.history.length,status:final.status,stores:final.stores,cash:final.cash,profit:final.profit}));
// M01/M04: stale writer and corrupt raw data cannot silently replace a campaign.
{
 const a=client();a.click('start');const b=a.reload();b.click('plan-product',{i:0});a.click('plan-product',{i:0});a.click('order',{i:0,d:50});const updated=a.current();
 b.click('price',{i:0,d:0.5});assert.deepEqual(a.current(),updated);
 const raw=new Map([[SAVE,'{broken']]);const bad=client(raw);assert.match(bad.all(),/Saved campaign cannot be read/);bad.click('start');assert.equal(raw.get(SAVE),'{broken');bad.click('recover-quarantine');assert.equal(raw.has(SAVE),false);assert.ok([...raw.entries()].some(([key,value])=>key.startsWith(SAVE+'-recovery-')&&value==='{broken'));bad.click('start');assert.ok(bad.current().version===1);
 console.log('PASS M01/M04: stale tab and corrupt-save quarantine');
}
(async()=>{const a=client();a.click('start');const first=a.current(),next=G.enableLive(G.create('self','diaz',99),3);
 await a.view('importCampaign({size:100,text:async()=>'+JSON.stringify(JSON.stringify({campaign:next,archived:[first]}))+'})');
 assert.equal(a.current().seed,99);assert.ok(a.store.get(SAVE+'-archive'));const raw=a.store.get(SAVE);
 await a.view('importCampaign({size:100,text:async()=>"{broken"})');assert.equal(a.store.get(SAVE),raw);console.log('PASS M10 Shop external backup restore and malformed rejection');
})().catch(e=>{console.error(e);process.exitCode=1});
