const {test}=require('node:test'),assert=require('node:assert/strict'),Y=require('../games/your-engine-lab/engine.js'),{Rush,findHint,certifyBoard}=require('../games/your-engine-lab/rush.js');
test('all 10,000 Genesis levels replay with finite ammo and show a guardian every 10 levels',()=>{
 const r=new Rush({evolution:true,genesis:true,stats:{standard:true}});let shots=0,targets=0,variants=0,bosses=0;
 for(let n=1;n<=10000;n++){
  assert.equal(r.level,n);const board=r.board;if(n%10===0){assert.ok(board.bossTarget,'guardian '+n);bosses++;}
  if(board.variant!==Y.levelFor(n).variant)variants++;targets+=r.engine.remaining;if(board.primeBoss){while(r.level===n&&!r.failed){let h=null;for(let t=0;t<1000&&!h;t++){if(r.ready&&t%12===0)h=findHint(r);if(!h)r.step();}assert.ok(h,'boss hint '+n);assert.ok(r.fire(h.angle,h.power));shots++;while(r.engine.shot&&r.level===n&&!r.failed)r.step();}}const solution=board.primeBoss?[]:certifyBoard(board);assert.ok(solution,'certificate '+n);
  for(const [a,p] of solution){if(r.level!==n||r.complete)break;for(let t=0;!r.canFire('normal')&&t<700;t++)r.step();assert.ok(r.fire(a,p),'launch '+n);shots++;let t=0;while(r.level===n&&!r.complete&&r.engine.shot&&!r.failed){r.step();assert.ok(++t<=660,'settle '+n);}assert.equal(r.failed,false,'failed '+n);}
  assert.ok(r.complete||r.level===n+1,'actual clear '+n);const es=r.drain();assert.equal(es.filter(e=>e.kind==='clear'&&e.genesis).length,1);
 }
 assert.equal(bosses,1000);assert.ok(variants>0);assert.equal(r.complete,true);console.log('GENESIS:',shots,'real shots;',targets,'targets;',bosses,'guardians;',variants,'alternate boards');
});

