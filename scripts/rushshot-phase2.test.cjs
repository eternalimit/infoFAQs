const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Y=require('../games/your-engine-lab/engine.js'),{Rush,director,evolvedBoard,SHOTS,findHint,certifyBoard}=require('../games/your-engine-lab/rush.js');
const app=fs.readFileSync(require('node:path').join(__dirname,'../games/your-engine-lab/app.js'),'utf8');
const s={module:{exports:{}}};vm.createContext(s);vm.runInContext(app.split('/* RUSH application */')[0],s);const P=s.module.exports;
function wait(r,predicate,limit=1000){let n=0;while(!predicate()&&n++<limit)r.step();assert.ok(predicate(),'timed out at '+r.level);}
test('equipment gates, no forced magazine reload, and no advanced shot overlap',()=>{
 const early=new Rush({evolution:true});assert.ok(!early.canFire('pierce'));assert.ok(!early.canFire('pulse'));
 const r=new Rush({startLevel:1000,evolution:true,stats:{capacity:18}});assert.ok(r.availableShots.includes('pulse'));assert.ok(r.fire(-1.5,0.1,'pierce'));assert.ok(!r.canFire('normal'));wait(r,()=>!r.engine.shot);assert.ok(r.canFire('normal'));assert.ok(r.fire(-1.5,.1));wait(r,()=>r.canFire('normal'));assert.ok(r.fire(-1.5,.1));assert.equal(r.reloading,false);assert.equal(r.engine.shot!==null,true);assert.ok(!r.drain().some(e=>e.kind==='reload'));
});
test('pierce removes armor in one impact; pulse affects nearby real targets once per shot',()=>{
 const r=new Rush({evolution:true,startLevel:1000});r.engine.reset([{type:'armored',x:400,y:315},{type:'target',x:850,y:475}]);assert.ok(r.fire(0,1,'pierce'));wait(r,()=>!r.engine.bodies.some(b=>b.type==='armored'));assert.equal(r.ammo,r.ammoMax-SHOTS.pierce.cost);
 const p=new Rush({evolution:true,startLevel:1000});p.engine.reset([{type:'target',x:400,y:315},{type:'target',x:400,y:368},{type:'target',x:850,y:475}]);assert.ok(p.fire(0,1,'pulse'));wait(p,()=>p.engine.remaining===1);assert.equal(p.drain().filter(e=>e.kind==='pulse').length,1);
});
test('patrols move deterministically, remain separated and stop in standard mode',()=>{
 const a=new Rush({evolution:true,startLevel:1101}),b=new Rush({evolution:true,startLevel:1101});const original=a.engine.bodies.find(x=>x.patrol).y;
 for(let i=0;i<180;i++){a.step();b.step();}assert.deepEqual(a.engine.bodies,b.engine.bodies);const patrol=a.engine.bodies.find(x=>x.patrol);assert.notEqual(patrol.y,original);assert.ok(Math.abs(patrol.y-original)<=24);a.configure({standard:true});const y=patrol.y;for(let i=0;i<120;i++)a.step();assert.equal(patrol.y,y);
});
test('Genesis remains locked until ten thousand first clears; checkpoints and grants are separate and idempotent',()=>{
 const p=P.empty(),events=[{kind:'clear',level:1,genesis:true,points:100}];assert.equal(P.earn(p,events).coins,0);p.completed=10000;p.genesisStarted=true;assert.ok(P.earn(p,events).coins>0);assert.equal(P.earn(p,events).coins,0);assert.equal(p.completed,10000);assert.equal(p.genesisCompleted,1);assert.equal(p.genesisScore,100);assert.equal(JSON.stringify(P.normalize(p)),JSON.stringify(p));
});
test('all 10,000 evolved journey levels can actually clear with finite ammo, including every guardian',()=>{
 const r=new Rush({evolution:true,stats:{standard:true}}),p=P.empty();let shots=0,bosses=0,targets=0;
 for(let n=1;n<=10000;n++){
  assert.equal(r.level,n);const board=r.board;assert.equal(board.director.era,Math.floor((n-1)/1000));
  if(n%100===0){assert.ok(board.bossTarget,'guardian '+n);bosses++;}
  targets+=r.engine.remaining;
  if(board.primeBoss){while(r.level===n&&!r.failed){let h=null;for(let t=0;t<1000&&!h;t++){if(r.ready&&t%12===0)h=findHint(r);if(!h)r.step();}assert.ok(h,'boss hint '+n);assert.ok(r.fire(h.angle,h.power));shots++;wait(r,()=>r.level!==n||!r.engine.shot||r.failed);}}
  const solution=board.primeBoss?[]:certifyBoard(board);assert.ok(solution,'certificate '+n);
  for(const [a,p] of solution){if(r.level!==n||r.complete)break;wait(r,()=>r.canFire('normal'));assert.ok(r.fire(a,p),'launch '+n);shots++;wait(r,()=>r.level!==n||r.complete||!r.engine.shot||r.failed);assert.ok(!r.failed,'failed '+n);}
  assert.ok(r.complete||r.level===n+1,'actual clear '+n);const es=r.drain();assert.equal(es.filter(e=>e.kind==='clear').length,1);P.earn(p,es);
 }
 assert.equal(p.completed,10000);assert.equal(bosses,100);assert.equal(p.coins,720450);assert.equal(r.complete,true);console.log('Evolved journey:',shots,'real shots,',targets,'targets,',bosses,'guardians');
});
test('Genesis samples use alternate certified boards, including guardians and final completion',()=>{
 let different=0;for(const n of [1,10,50,100,1000,2000,3333,5000,7500,9900,9999,10000]){
  const r=new Rush({evolution:true,genesis:true,startLevel:n,stats:{standard:true}});const board=r.board;
  if(n%10===0)assert.ok(board.bossTarget,'Genesis guardian '+n);if(board.variant!==Y.levelFor(n).variant)different++;
  const solution=certifyBoard(board);assert.ok(solution);for(const [a,p] of solution){if(r.level!==n||r.complete)break;wait(r,()=>r.canFire('normal'));assert.ok(r.fire(a,p));wait(r,()=>r.level!==n||r.complete||!r.engine.shot||r.failed);assert.ok(!r.failed);}
  assert.ok(r.complete||r.level===n+1);assert.ok(r.drain().some(e=>e.kind==='clear'&&e.genesis));
 }
 assert.ok(different>0);
});
test('moving targets can be cleared with normal gameplay at live coordinates',()=>{
 const r=new Rush({evolution:true,startLevel:50,stats:{capacity:18}});
 r.engine.reset([{type:'target',x:500,y:315}]);const target=r.engine.bodies[0];Object.assign(target,{patrol:true,patrolOrigin:315,patrolDir:1});r.total=1;
 for(let i=0;i<150;i++)r.step();assert.notEqual(target.y,315);
 assert.ok(r.fire(Math.atan2(target.y-315,target.x-105),1));wait(r,()=>r.level!==50||r.failed);assert.equal(r.failed,false);assert.equal(r.level,51);
});

