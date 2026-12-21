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


test('Build inventory runs all special objects in custom physics, including paired portals, pickups and hazards',()=>{
 const R=require('../games/your-engine-lab/rush.js'),{ArenaSession,ArenaEngine}=R;
 const target={type:'target',x:820,y:315}, device=(type,x=320,y=315,extra={})=>({type,x,y,...extra});
 const run=(objects,setup={})=>{const r=new ArenaSession([target,...objects],{ammo:8,integrity:4});Object.assign(r.engine,setup);assert.ok(r.fire(0,1));let events=[];for(let i=0;i<350&&!r.complete&&!r.failed;i++){r.step();events.push(...r.drain());}return {r,events};};
 for(const type of ['ammo','health','power','trap','mine','bumper','angled','rotating']){
  const {r,events}=run([device(type,320,315,{angle:45,speed:.2})],type==='health'?{integrity:2}:{});
  assert.ok(events.some(e=>e.kind==='device'&&e.type===type),type+' real collision');
  if(type==='ammo')assert.equal(r.ammo,10);
  if(type==='health')assert.equal(r.engine.integrity,3);
  if(type==='mine')assert.equal(r.engine.integrity,3);
 }
 const portal=new ArenaSession([{type:'target',x:730,y:240},device('portal',320,315,{channel:1}),device('portal',520,240,{channel:1})]);assert.ok(portal.fire(0,1));for(let i=0;i<500&&!portal.complete&&!portal.failed;i++)portal.step();assert.ok(portal.complete,'portal really redirects shot to off-axis target');assert.ok(portal.drain().some(e=>e.kind==='device'&&e.type==='portal'));
 const e=new ArenaEngine();e.reset([device('moving',500,250,{speed:2}),device('movingWall',620,420,{angle:0,speed:2}),device('rotating',770,150,{angle:30,speed:2}),device('guardian',760,315,{health:5,size:1.5})]);
 const initial=e.bodies.map(b=>b.x);for(let i=0;i<45;i++)e.step(1/120);assert.notEqual(e.bodies[0].x,initial[0]);assert.notEqual(e.bodies[1].x,initial[1]);assert.notEqual(e.devices[0].angle,e.devices[0].baseAngle);assert.equal(e.bodies[2].hp,5);assert.equal(e.bodies[2].r,30);
});
test('Custom boss health, motion, all five weapon types, ammo and combat rules work without campaign progression',()=>{
 const R=require('../games/your-engine-lab/rush.js'),{ArenaSession}=R;const config={type:'boss',x:650,y:315,health:7,speed:.5,shield:false,attack:true,tactic:3};const r=new ArenaSession([config],{ammo:24,integrity:7});assert.deepEqual(r.availableShots,['normal','heavy','split','pierce','pulse']);assert.equal(r.engine.integrity,7);const b=r.engine.bodies[0];assert.equal(b.hp,7);assert.equal(b.bossTactic.name,'Ambush');
 let shots=0;while(!r.complete&&!r.failed&&shots<20){let h;for(let i=0;i<1000&&!h;i++){if(r.ready&&i%8===0)h=R.findHint(r);if(!h)r.step();}assert.ok(h);assert.ok(r.fire(h.angle,1));shots++;while(r.engine.shot&&!r.complete&&!r.failed)r.step();}
 assert.ok(r.complete&&!r.failed);assert.equal(r.engine.remaining,0);assert.equal(r.spent,shots);
 for(const kind of Object.keys(R.SHOTS)){const session=new ArenaSession([{...config,health:1,attack:false}],{ammo:12});assert.ok(session.fire(0,1,kind));assert.equal(session.ammo,12-R.SHOTS[kind].cost);assert.equal(session.engine.bodies.filter(b=>b.type==='striker').length,R.SHOTS[kind].count);}
});
test('Build validation, eight independent save slots and old saves persist without leaking progression',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),box={module:{exports:{}}};vm.createContext(box);vm.runInContext(fs.readFileSync(require.resolve('../games/your-engine-lab/app.js'),'utf8').split('/* RUSH application */')[0],box);const P=box.module.exports,p=P.empty();
 const legacy=[{type:'target',x:500,y:315}],modern=[{type:'boss',x:650,y:315,health:12,speed:2,shield:true,attack:false,tactic:7,size:1.5,angle:90},{type:'portal',x:300,y:200,channel:2},{type:'portal',x:500,y:400,channel:2}];
 p.modes.build.saved=legacy;p.modes.build.draft=modern;p.modes.build.slots[7]={yard:modern,settings:{ammo:30,integrity:8}};p.modes.build.settings={ammo:30,integrity:8};p.modes.build.slot=7;P.buildResult(p,true,3);
 const clean=P.normalize(p);assert.equal(JSON.stringify(clean.modes.build.slots[0].yard),JSON.stringify(legacy));assert.deepEqual(JSON.parse(JSON.stringify(clean.modes.build.slots[7].yard)),modern);assert.equal(clean.modes.build.slots[7].settings.ammo,30);assert.equal(clean.modes.build.settings.integrity,8);assert.equal(clean.modes.build.slot,7);assert.equal(clean.modes.build.clears,1);assert.equal(clean.coins,0);assert.equal(clean.completed,0);assert.equal(clean.genesisCompleted,0);assert.equal(P.campaignCount(clean),0);assert.equal(clean.modes.daily.clears,0);assert.equal(P.validYard([modern[0],modern[0]]),null);assert.equal(P.validYard([{type:'boss',x:500,y:350,health:999}]),null);assert.equal(P.validYard([...modern,modern[1]]),null);
});

test('Build studio arena codes preserve named rules and reject invalid content',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),box={module:{exports:{}}};vm.createContext(box);vm.runInContext(fs.readFileSync(require.resolve('../games/your-engine-lab/app.js'),'utf8').split('/* RUSH application */')[0],box);const P=box.module.exports,R=require('../games/your-engine-lab/rush.js');
 const yard=[{type:'target',x:450,y:315}],settings={name:'My stadium',ammo:4,integrity:7,grid:20,theme:3,goal:'timed',seconds:10};
 const code=P.arenaCode(yard,settings);assert.deepEqual(JSON.parse(JSON.stringify(P.parseArenaCode(code))),{yard,settings});
 assert.equal(P.parseArenaCode('{"format":"rushshot-arena-1","yard":[{"type":"bad","x":450,"y":315}]}'),null);
 assert.equal(P.parseArenaCode('not json'),null);
 const timed=new R.ArenaSession(yard,settings);for(let i=0;i<1200;i++)timed.step();assert.equal(timed.failed,true);
 const solved=new R.ArenaSession(yard,settings);assert.ok(solved.fire(0,1));for(let i=0;i<1200&&!solved.complete&&!solved.failed;i++)solved.step();assert.equal(solved.complete,true);
 const boss=[{type:'boss',x:650,y:315,attack:true,health:20}];
 const survive=new R.ArenaSession(boss,{goal:'survive',seconds:10,integrity:12});for(let i=0;i<1200;i++)survive.step();assert.equal(survive.complete,true);assert.ok(survive.engine.integrity<12);
 const fail=new R.ArenaSession(boss,{goal:'survive',seconds:10,integrity:1});for(let i=0;i<1200;i++)fail.step();assert.equal(fail.failed,true);assert.equal(fail.complete,false);
});

test('Build switches unlock only matching gates and four bosses can fight independently',()=>{
 const R=require('../games/your-engine-lab/rush.js');
 const r=new R.ArenaSession([{type:'target',x:740,y:315},{type:'switch',x:310,y:315,channel:2},{type:'gate',x:510,y:315,channel:2},{type:'gate',x:510,y:200,channel:1}]);
 assert.ok(r.fire(0,1));for(let i=0;i<500&&!r.complete&&!r.failed;i++)r.step();
 assert.ok(r.complete);assert.ok(r.engine.bodies.some(b=>b.buildType==='gate'&&b.channel===1));assert.ok(!r.engine.bodies.some(b=>b.buildType==='gate'&&b.channel===2));
 const b=new R.ArenaSession([{type:'boss',x:610,y:215,health:1,shield:false,attack:true},{type:'boss',x:700,y:395,health:1,shield:false,attack:true}],{ammo:30,integrity:12});
 const first=b.engine.bodies[0];assert.ok(b.fire(0,1));assert.equal(b.engine.counter.bossId,first.id);
 // Shoot both bosses via actual physics, using the same aim helper as the browser.
 for(let n=0;n<15&&!b.complete&&!b.failed;n++){for(let i=0;i<320&&b.engine.shot;i++)b.step();if(b.complete||b.failed)break;const h=R.findHint(b);if(h)b.fire(h.angle,h.power);else for(let i=0;i<60;i++)b.step();}
 for(let i=0;i<500&&!b.complete&&!b.failed;i++)b.step();assert.ok(b.complete);
});

test('all 667 mastery levels in each journey clear using real device physics, finite ammo and standard shots',()=>{
 const {isMastery,isPrime,masteryBoard,certifyBoard,ArenaEngine}=require('../games/your-engine-lab/rush.js');
 let count=0,shots=0,last=0;
 for(let n=1;n<=10000;n++){
  if(!isMastery(n))continue;
  assert.ok(!isPrime(n)&&n%10!==0);assert.ok(n-last<=24);last=n;
  for(let m=0;m<3;m++){
   const r=new Rush({startLevel:n,evolution:true,genesis:m===1,singleLevel:m===2,stats:{standard:true}}),route=certifyBoard(r.board);
   assert.ok(route&&route.length<=r.ammo);assert.ok(r.engine instanceof ArenaEngine);
   const events=[];
   for(const [a,p] of route){
    if(r.complete||r.level!==n)break;
    for(let i=0;i<1000&&!r.ready;i++)r.step();
    assert.ok(r.fire(a,p));shots++;
    for(let i=0;i<1000&&r.engine.shot&&!r.complete&&r.level===n&&!r.failed;i++){r.step();events.push(...r.drain());}
   }
   events.push(...r.drain());assert.ok(!r.failed&&(r.complete||r.level===n+1),n+' mode '+m);
   assert.ok(events.some(e=>e.kind==='device'&&['switch','portal'].includes(e.type)));
   assert.ok(events.some(e=>e.kind==='clear'&&e.level===n&&e.medals===3));
   if(m!==2)assert.ok(!(r.engine instanceof ArenaEngine));count++;
  }
 }
 assert.equal(count,2001);assert.equal(shots,5982);assert.ok(10000-last<=24);
 console.log('ACTUAL mastery:',count,'clears,',shots,'standard physics shots, switch/gate and portal mechanics');
});
