const {test}=require('node:test'),assert=require('node:assert/strict');
const Y=require('../games/your-engine-lab/engine.js'),{Rush,previewShot,evolvedBoard}=require('../games/your-engine-lab/rush.js');
test('fourth Rushshot board rewards a real one-shot three-target combo; campaign is untouched',()=>{
 const base=Y.levelFor(2),r=new Rush({startLevel:4,evolution:true});
 assert.equal(base.name,'Split shot');assert.equal(r.board.name,'Chain reaction');assert.equal(r.total,3);
 assert.equal(Y.certify(r.board).length,1);assert.ok(r.fire(0,1));
 for(let i=0;i<660&&r.level===4&&!r.failed;i++)r.step();
 assert.equal(r.level,5);const events=r.drain(),clear=events.find(e=>e.kind==='clear');
 assert.equal(clear.spent,1);assert.equal(clear.medals,3);assert.equal(events.filter(e=>e.kind==='break'&&Y.isTarget(e.type)).length,3);assert.ok(events.some(e=>e.kind==='blast'));
});
test('preview stops at actual contact, respects range and never mutates game or consumes ammunition',()=>{
 const r=new Rush({startLevel:4,evolution:true}),snapshot=JSON.stringify(r);
 const short=previewShot(r,0,1,'normal',100)[0],long=previewShot(r,0,1,'normal',900)[0];
 assert.ok(Math.abs(short.at(-1).x-205)<.01);assert.ok(long.at(-1).x>500&&long.at(-1).x<540);
 assert.equal(JSON.stringify(r),snapshot);
 const expected=long.at(-1);assert.ok(r.fire(0,1));
 let hit;for(let i=0;i<100;i++){r.step();const events=r.drain();if(events.some(e=>e.kind==='hit')){hit=events;break;}}
 assert.ok(hit);const impact=hit.find(e=>e.kind==='hit');assert.ok(Math.abs(impact.x-expected.x)<35);
});
test('split has two forecast paths, power changes path, blockers stop the preview',()=>{
 const r=new Rush({startLevel:4,evolution:true});
 const split=previewShot(r,0,1,'split',480);assert.equal(split.length,2);assert.notEqual(split[0].at(-1).y,split[1].at(-1).y);
 const weak=previewShot(r,0,.1,'normal',900)[0];assert.ok(weak.at(-1).x<500);
 r.engine.reset([{type:'wall',x:300,y:315},{type:'target',x:700,y:315}]);
 assert.ok(previewShot(r,0,1,'normal',900)[0].at(-1).x<300);
 assert.deepEqual(previewShot(r,0,1,'pierce',900),[]);
});
