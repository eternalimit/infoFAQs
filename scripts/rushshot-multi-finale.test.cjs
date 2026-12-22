const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const R=require('../games/rushshot-multi/rush.js');
const source=fs.readFileSync(require.resolve('../games/rushshot-multi/app.js'),'utf8');
const sandbox={module:{exports:{}}};
vm.runInNewContext(source.split('/* RUSH application */')[0],sandbox);
const P=sandbox.module.exports;
const opts={startLevel:10000,evolution:true,multi:true};
const replay=(actions, types=['standard'],stats={})=>{
 const r=new R.Rush({...opts,stats});
 for(const [i,type] of types.entries())r.engine.battery[i].type=type;
 for(const [tick,pad,angle,kind='normal'] of actions){
  while(r.tick<tick&&!r.failed&&!r.complete)r.step();
  assert(R.fireFrom(r,pad,angle,1,kind),'legal shot at tick '+tick);
 }
 for(let i=0;i<800&&!r.complete&&!r.failed;i++)r.step();
 assert.equal(r.failed,false);assert.equal(r.complete,true);
 const events=r.drain();
 assert(events.some(e=>e.kind==='bossDamage'&&e.enraged));
 assert.equal(events.filter(e=>e.kind==='clear').length,1);
 const clear=events.find(e=>e.kind==='clear');
 assert.equal(clear.level,10000);assert.equal(clear.finale,true);
 assert.equal(clear.integrity,4);
 return clear;
};
test('final duel belongs to main Multi Rush only and visibly fights back',()=>{
 const r=new R.Rush(opts);
 assert.equal(r.board.finale,true);
 assert.match(r.board.name,/The Last Champion/);
 assert.equal(r.ammo,16);
 assert(!new R.Rush({...opts,multi:false}).board.finale);
 assert(!new R.Rush({...opts,genesis:true}).board.finale);
 assert(!new R.Rush({...opts,startLevel:9999}).board.finale);
 for(let i=0;i<4;i++){
  assert(R.fireFrom(r,0,-1,1));
  for(let t=0;t<600&&!r.failed;t++)r.step();
  assert.equal(r.ammo,15-i);
 }
 const events=r.drain();
 assert.equal(events.filter(e=>e.kind==='counterHit').length,4);
 assert.equal(r.failed,true);
 assert.equal(events.some(e=>e.kind==='clear'),false);
});
test('stock and customized batteries both win a real engine replay',()=>{
 const stock=[[0,0,.05701],[59,0,.10885],[115,0,.13638],[234,0,.09324],[278,0,.04176],[321,0,.10268],[366,0,.13785],[504,0,.01778],[564,0,-.0678],[623,0,-.12616]];
 const mixed=[[0,0,.04989],[50,1,.33964,'heavy'],[105,2,-.13605],[234,0,.09901],[272,1,.4041,'heavy'],[320,2,-.13545],[368,0,.0939],[504,1,.15911,'heavy']];
 assert.equal(replay(stock).spent,10);
 assert.equal(replay(mixed,['standard','heavy','rapid'],{speed:1.15,capacity:12}).spent,11);
});
test('victory is recorded once, survives reload, and never starts Genesis automatically',()=>{
 const p=P.empty();p.completed=9999;
 const e={kind:'clear',level:10000,spent:10,integrity:3,medals:3,finale:true,primeBoss:true,points:100};
 const result=P.earnEngaged(p,[e,e],5000);
 assert.equal(result.cleared.length,1);
 assert.equal(p.coins,result.coins);
 assert.equal(p.genesisStarted,false);
 assert.equal(p.finale.shots,10);
 const restored=P.normalize(JSON.parse(JSON.stringify(p)));
 assert.equal(restored.finale.integrity,3);
 assert.equal(restored.finale.energy,result.coins);
 const legacy=P.empty();legacy.completed=10000;
 assert.equal(P.normalize(legacy).finale,null);
 assert.equal(P.normalize({...p,completed:9999}).finale,null);
});
