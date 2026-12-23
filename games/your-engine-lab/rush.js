/* Rushshot: deterministic arcade combat, equipment and finite ammunition. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));else root.YRush=factory(root.YEngine);})(globalThis,function(Y){
'use strict';
const {Engine,levelFor,isTarget,LEVEL_COUNT}=Y,DT=1/120,MAX_STRIKERS=8,COOLDOWN=24;
const SHOTS=Object.freeze({
 normal:Object.freeze({name:'Standard',cost:1,count:1,gate:1}),
 heavy:Object.freeze({name:'Heavy',cost:2,count:1,gate:1}),
 split:Object.freeze({name:'Split',cost:2,count:2,gate:1}),
 pierce:Object.freeze({name:'Pierce',cost:2,count:1,gate:15}),
 pulse:Object.freeze({name:'Pulse',cost:3,count:1,gate:35})
});
const bounded=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
function ammoFor(board,reserve=0){return board.shots+Math.floor((Math.round(bounded(reserve,0,10,0))+(board.id%2===0?1:0))/2);}
const ERAS=['First strike','Patrol','Guard','Crossfire','Evasion','Fortress','Pressure','Sentinel','Overdrive','Ascension'];
function isPrime(n){if(!Number.isInteger(n)||n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true;}
// Composite side trials are distributed throughout the journey. Leave prime bosses
// and the existing every-tenth-level guardian intact.
function isMastery(n){return Number.isInteger(n)&&n>=12&&n<=LEVEL_COUNT&&n%12===0&&n%10!==0;}
function masteryBoard(n,genesis=false,campaign=false){
 if(!isMastery(n))return null;
 const base=levelFor(n),d=director(n,genesis),tier=n<100?0:n<1000?1:2;
 const index=n/12,pattern=(index-1+(genesis?1:campaign?2:0))%3,sign=(index+(genesis?1:0))%2?1:-1;
 const y=315+sign*75,other=315-sign*145;
 const x=760+(index%5)*15,route=[[0,1]],objects=[];
 const add=(type,x,y,extra={})=>objects.push({type,x,y,...extra});
 if(pattern===0){add('switch',310,315,{channel:1});add('gate',530,315,{channel:1});add('target',x,315);}
 else if(pattern===1){add('portal',310,315,{channel:1});add('portal',505,y,{channel:1});add('target',x,y);}
 else{add('portal',310,315,{channel:1});add('portal',505,y,{channel:1});add('switch',590,y,{channel:2});add('gate',655,y,{channel:2});add('target',x,y);}
 const tx=555+(index%4)*15;
 add('target',tx,other);const a=Math.atan2(other-315,tx-105),q=Math.atan2(Math.round(Math.sin(a)*58),Math.round(Math.cos(a)*58));route.push([q,1]);
 if(tier>=1){add('target',560,315+sign*168);const a=Math.atan2(sign*168,560-105);route.push([Math.atan2(Math.round(Math.sin(a)*58),Math.round(Math.cos(a)*58)),1]);}
 for(const [wx,wy] of [[830,140],[875,185],[830,490],[875,445]])add('wall',wx,wy);
 // A gold target is always beyond the active mechanism. Finite ammo and an
 // explicit standard-shot route are validated against ArenaEngine, not the old simulator.
 const names=['Switch & gate','Portal precision','Portal relay'];
 return {...base,objects,goals:[],shots:route.length+2,par:route.length,mastery:true,masteryRoute:route,name:'Mastery · '+names[pattern],hint:[ 'Hit the green switch to open the gate, then clear the other lane.','Enter the portal to reach the displaced target, then clear the other lane.','Use the portal to activate the switch and open the gate.'][pattern],director:{...d,patrols:0}};
}
function certifyBoard(board){
 if(!board.mastery)return Y.certify(board);
 const r=new ArenaSession(board.objects,{ammo:board.shots});const events=[];
 for(const [a,p] of board.masteryRoute){if(r.complete)break;if(!r.fire(a,p))return null;for(let i=0;i<800&&r.engine.shot&&!r.complete&&!r.failed;i++){r.step();events.push(...r.drain());}if(r.failed||r.engine.shot&&!r.complete)return null;}
 return r.complete&&events.some(e=>e.kind==='device'&&['switch','portal'].includes(e.type))?board.masteryRoute.map(s=>s.slice()):null;
}
function director(n,genesis=false){
 const era=Math.floor((n-1)/1000),boss=n%10===0||isPrime(n),primeBoss=isPrime(n);
 return {era,eraName:ERAS[era],boss,primeBoss,patrols:genesis?3:era===0?(n>=5?1:0):Math.min(3,1+Math.floor(era/3)),patrolSpeed:(n<20&&!genesis?7:12)+era*5+(genesis?12:0),patrolRange:(n<20&&!genesis?12:18)+Math.min(era,6)*3,evasion:genesis||era>=4,horizontal:genesis||era>=7,magazine:3,unlocks:Object.keys(SHOTS).filter(k=>genesis||n>=SHOTS[k].gate)};
}
// Extra early cover is accepted only if the existing board's finite-ammo solution still wins.
function earlyCover(board){
 if(board.id===1||board.id>1000)return board;
 const desired=board.id<=5?2:board.id<=15?3:4;
 const count=b=>b.objects.filter(o=>o.type==='crate'||o.type==='wall').length;
 if(count(board)>=desired)return board;
 const route=Y.certify(board);if(!route)return board;
 let result=board;
 const wins=objects=>{const e=new Engine();e.reset(objects);for(const [a,p] of route){if(!e.remaining)break;Y.fireVerified(e,a,p);}return e.remaining===0;};
 // Add cover around the arena in a deterministic rotation, not at random on reload.
 const spots=[];for(let x=260;x<=860;x+=75)for(let y=145;y<=480;y+=65)spots.push({x,y});
 const seed=(board.id*17+board.variant*7)%spots.length;
 for(let i=0;i<spots.length&&count(result)<desired;i++){
  const {x,y}=spots[(seed+i*17)%spots.length],type=board.id>=4&&count(result)%2===0?'wall':'crate';
  if(result.objects.some(o=>Math.hypot(o.x-x,o.y-y)<Y.TYPES[o.type].r+Y.TYPES[type].r+8))continue;
  if(result.goals.some(g=>x<g.x&&Math.abs(y-(315+(g.y-315)*(x-105)/(g.x-105)))<68))continue;
  const objects=[...result.objects,{type,x,y}];
  const trial={...result,objects};if(wins(objects)&&Y.certify(trial))result=trial;
 }
 return result;
}
// Introduce bank shots before the usual level-6 ricochet lesson, then repeat them.
function earlyRicochet(board){
 if(board.id>1000||board.id%10!==3)return board;
 for(const goal of board.goals.filter(g=>g.bank===null&&g.type==='target').sort((a,b)=>a.y-b.y)){
  for(const bank of [goal.y<315?115:507,goal.y<315?507:115]){
   for(const x of [285,300,315,330,265]){
    const y=Math.round(315+(goal.y-315)*(x-105)/(goal.x-105)),wall={type:'wall',x,y};
    if(board.objects.some(o=>Math.hypot(o.x-x,o.y-y)<Y.TYPES[o.type].r+Y.TYPES.wall.r+3))continue;
    const trial={...board,objects:[...board.objects,wall],goals:board.goals.map(g=>g===goal?{...g,bank}:g),name:'Ricochet challenge',hint:'Bank off the rail to bypass the steel barrier.'};
    if(Y.certify(trial))return trial;
   }
  }
 }
 return board;
}
const BOSS_NAMES=['Vanguard','Wraith','Titan','Specter','Overlord'];
// The first combat encounter (31) stays intact. Later primes introduce new
// tactics one at a time; late-game encounters rotate them deterministically.
const TACTICS=[
 {name:'Blitz',charge:.57,projectile:430,curve:0},
 {name:'Bulwark',charge:.72,projectile:390,curve:0},
 {name:'Crossfire',charge:.66,projectile:410,curve:42},
 {name:'Ambush',charge:.52,projectile:420,curve:0},
 {name:'Rampage',charge:.66,projectile:420,curve:0},
 {name:'Ironclad',charge:.72,projectile:400,curve:0},
 {name:'Phantom',charge:.66,projectile:430,curve:52},
 {name:'Champion',charge:.72,projectile:390,curve:0}
];
function bossTactic(n){
 if(n<37)return null;
 const introductions=[37,41,43,47,53,59,61,67];
 return TACTICS[n<71?introductions.findLastIndex(x=>n>=x):(n%8)];
}
function bossDifficulty(n,genesis=false){
 const health=n<5?2:n<11?3:n<31?4:n<37?5:n<51?6:n<101?7:n<251?9:n<1001?10:Math.min(16,11+Math.floor((n-1001)/1800));
 const shield=n>=11,attack=n>=31,reverse=n>=51,tactic=bossTactic(n);
 return {health:health+(genesis?1:0),shield,attack,reverse,speed:(n<11?.40:n<31?.65:n<51?.82:n<101?1.0:n<251?1.18:1.25+Math.floor((n-1)/1000)*.045)+(genesis?.08:0),shieldClosed:(n<51?52:n<251?66:78)+(tactic?.name==='Bulwark'?22:tactic?.name==='Ironclad'?32:0),shieldPeriod:tactic?.name==='Bulwark'?270:300,integrity:4,tactic,bonus:Math.ceil(health*3+n/100)+(genesis?4:0)+(n>=37?Math.min(30,5+Math.floor(n/100)):0)};
}
function bossMotion(b){const enraged=b.hp<=b.bossMax/2;return b.bossSpeed*(enraged?(b.bossTactic?.name==='Rampage'?1.60:1.30):1)*(enraged&&b.bossReverse?-1:1);}
function bossPosition(b,t=0){
 const phase=b.bossPhase+t*bossMotion(b)*DT;
 if(b.creaseBossEntry!==undefined){
  // The original boss pattern is expressed in local radial/tangential axes.
  // Phase zero is exactly the arrival point; no teleport or center orbit.
  const radial=b.creaseBossRadius-b.bossRX*(1-Math.cos(phase)),tangent=b.bossRY*Math.sin(phase*(b.bossPattern===2?2:1)),a=b.creaseBossEntry;
  return {x:b.bossX+radial*Math.cos(a)-tangent*Math.sin(a),y:b.bossY+radial*Math.sin(a)+tangent*Math.cos(a)};
 }
 return {x:b.bossX+Math.cos(phase)*b.bossRX,y:(b.bossY??315)+Math.sin(phase*(b.bossPattern===2?2:1))*b.bossRY};
}
function bossShielded(b,t=0){
 if(!b?.bossShield)return false;
 const closed=b.bossShieldClosed+(b.hp<=b.bossMax/2?12:0);
 return (b.bossAge+t)%b.bossShieldPeriod>=b.bossShieldPeriod-closed;
}
function primeArena(base,d,genesis){
 const n=base.id,pattern=(n+(genesis?1:0))%3,difficulty=bossDifficulty(n,genesis),health=difficulty.health;
 const spec={bossAge:0,bossPhase:0,bossSpeed:difficulty.speed,bossX:650,bossRX:n<10?75:100+pattern*20,bossRY:n<10?65:85+pattern*12,bossPattern:pattern,bossMax:health,hp:health,bossShield:difficulty.shield,bossShieldClosed:difficulty.shieldClosed,bossShieldPeriod:difficulty.shieldPeriod,bossAttack:difficulty.attack,bossReverse:difficulty.reverse,bossTactic:difficulty.tactic,bossVolley:0};
 const start=bossPosition(spec),objects=[{type:'armored',...start},{type:'wall',x:300,y:146},{type:'wall',x:350,y:478}];
 if(n>5)objects.push({type:'wall',x:470,y:146});if(n>15)objects.push({type:'wall',x:485,y:478});
 const hint=difficulty.tactic?({Blitz:'Fast counterfire: land your shot before the boss fires.',Bulwark:'The shield recharges quickly. Time your shot or use Pierce.',Crossfire:'Curving counterattacks: strike the core before they reach you.',Ambush:'Quick charging attacks punish missed shots.',Rampage:'At half health the boss accelerates. Lead its new path.',Ironclad:'Heavy shield coverage: find the opening or use Pierce.',Phantom:'Alternating curved counterattacks: hit the core to cancel.',Champion:'Survive changing attacks as the Champion enrages.'}[difficulty.tactic.name]):n<11?'Lead the moving boss and hit its core.':n<31?'Wait for the blue shield to open, then strike.':'Shield open? Strike fast. Hit or intercept the red counterattack to protect your launcher.';
 return {...base,objects,goals:[{type:'armored',...start,bank:null}],name:'Boss battle · '+(difficulty.tactic?.name||BOSS_NAMES[Math.floor(d.era/2)]),hint,shots:health+Math.max(4,Math.ceil(health*.6)),par:health,bossTarget:start,primeBoss:spec,bossDifficulty:difficulty,director:d};
}
function evolvedBoard(n,genesis=false){
 const d=director(n,genesis),base=levelFor(n);
 if(d.primeBoss)return primeArena(base,d,genesis);
 if(isMastery(n))return masteryBoard(n,genesis);
 // Genesis explores a different certified variant when one is available.
 let board=base;
 if(genesis){const alt=Y.candidate(n,(base.variant+1)%1296);if(alt&&Y.certify(alt))board=alt;}
 // The fourth board teaches the satisfying barrel combo before precision puzzles.
 if(n===4&&!genesis){
  const objects=[{type:'barrel',x:540,y:315},{type:'target',x:595,y:315},{type:'target',x:568,y:267},{type:'target',x:568,y:363},{type:'crate',x:390,y:205},{type:'crate',x:715,y:430}];
  const trial={...board,objects,goals:[{type:'barrel',x:540,y:315,bank:null}],par:1,name:'Chain reaction',hint:'Hit the red barrel to clear three gold targets in one shot.'};
  if(Y.certify(trial)?.length===1)board=trial;
 }
 board=earlyRicochet(board);
 if(d.boss){
  // Promote a real target to a shielded sentinel, retaining a certified route.
  for(const target of board.objects.filter(o=>o.type==='target').sort((a,b)=>a.x-b.x)){
   const objects=board.objects.map(o=>o===target?{...o,type:'armored'}:{...o});
   if(objects.some((o,i)=>objects.slice(i+1).some(p=>Math.hypot(o.x-p.x,o.y-p.y)<Y.TYPES[o.type].r+Y.TYPES[p.type].r)))continue;
   const goals=board.goals.map(g=>g.x===target.x&&g.y===target.y?{...g,type:'armored'}:{...g});
   const candidate={...board,objects,goals,shots:board.shots+2,par:board.par+1,name:n%1000===0?'Era guardian':'Sentinel trial',bossTarget:{x:target.x,y:target.y}};
   if(Y.certify(candidate)){board=candidate;break;}
  }
  // Some certified boards already contain armor; mark existing armor as the guardian.
  if(!board.bossTarget){const guard=board.objects.find(o=>o.type==='armored');if(guard)board={...board,bossTarget:{x:guard.x,y:guard.y},name:n%1000===0?'Era guardian':'Sentinel trial'};}
 }
 return {...earlyCover(board),director:d};
}
class CombatEngine extends Engine{
 reset(layout){super.reset(layout);this.counter=null;this.integrity=4;this.volleyResolved=false;}
 startCounter(shotId){
  // A follow-up shot may intercept existing fire; it cannot reset the attack clock.
  if(this.counter)return;
  const bosses=this.bodies.filter(x=>x.primeBoss&&!x.dead&&x.bossAttack),b=bosses[(this.counterSelection||0)%bosses.length];if(this instanceof ArenaEngine&&b)this.counterSelection=(this.counterSelection||0)+1;
  if(b){
   const tactic=b.bossTactic,enraged=b.hp<=b.bossMax/2,volley=b.bossVolley++;
   const champion=tactic?.name==='Champion'&&enraged;
   const charge=(tactic?.charge??.72)*(enraged&&tactic?.name==='Ambush'?.88:1);
   const curve=(champion?42:tactic?.curve??0)*(volley%2===0?1:-1);
   this.counter={shotId,bossId:b.id,state:'charge',age:0,x:b.x,y:b.y,vx:0,vy:0,charge,curve,speed:(tactic?.projectile??390)+(enraged?70:0)};
  }
 }
 step(dt){
  for(const b of this.bodies){if(!b.primeBoss||b.dead)continue;
   b.bossAge++;b.bossPhase+=bossMotion(b)*dt;const pos=bossPosition(b);
   b.x=pos.x;b.y=pos.y;
  }
  super.step(dt);
  const c=this.counter;if(!c)return;const ox=this.crease?.x??105,oy=this.crease?.y??315;
  const boss=this.bodies.find(x=>x.id===c.bossId&&x.primeBoss&&!x.dead);
  if(!boss){this.counter=null;return;}
  c.age+=dt;
  if(c.state==='charge'){
   c.x=boss.x;c.y=boss.y;
   if(c.age>=c.charge){c.state='flight';const dx=ox-c.x,dy=oy-c.y,len=Math.hypot(dx,dy),speed=c.speed;c.vx=dx/len*speed;c.vy=dy/len*speed;c.startX=c.x;c.startY=c.y;c.duration=len/speed;c.flightAge=0;this.events.push({kind:'counterLaunch',x:c.x,y:c.y});}
   return;
  }
  if(c.curve){
   c.flightAge+=dt;const t=Math.min(1,c.flightAge/c.duration),bend=Math.sin(Math.PI*t)*c.curve;
   const x=c.startX+(ox-c.startX)*t,y=c.startY+(oy-c.startY)*t+bend;
   c.vx=(x-c.x)/dt;c.vy=(y-c.y)/dt;c.x=x;c.y=y;
  }else{c.x+=c.vx*dt;c.y+=c.vy*dt;}
  const interceptor=this.bodies.find(b=>b.type==='striker'&&!b.dead&&Math.hypot(b.x-c.x,b.y-c.y)<b.r+(b.special==='pulse'?30:13));
  if(interceptor){
   this.retireVolley(interceptor.volleyId);this.counter=null;this.events.push({kind:'counterBlocked',x:c.x,y:c.y});return;
  }
  if(Math.hypot(c.x-ox,c.y-oy)<25){
   this.integrity=Math.max(0,this.integrity-1);this.retireVolley(c.shotId);this.counter=null;this.events.push({kind:'counterHit',x:ox,y:oy,integrity:this.integrity});
  }
 }
 retireVolley(id){
  for(const b of this.bodies)if(b.type==='striker'&&(b.volleyId===id||b.volleyId===undefined))b.dead=true;
 }
 advanceShot(){
  if(!this.bodies.some(b=>b.primeBoss))return super.advanceShot();
  if(!this.shot)return this.remaining===0?'won':'ready';
  this.step(DT);
  if(this.remaining===0){this.shot=null;return 'won';}
  this.shot.ticks++;
  for(const b of this.bodies)if(b.type==='striker'&&(b.volleyAge=(b.volleyAge||0)+1)>=300)b.dead=true;
  this.bodies=this.bodies.filter(b=>!b.dead);
  if(!this.bodies.some(b=>b.type==='striker')){this.shot=null;return 'ready';}
  return 'active';
 }
 break(b,impact=0,source){
  if(b.dead)return;
  const before=b.hp;
  if(b.primeBoss){
   // Every independent volley retains its own weapon and hit identity,
   // even when another shot has already left the launcher.
   const id=source?.volleyId??this.shotSerial,weapon=source?.special??this.weapon;
   if((b.hitVolleys||[]).includes(id))return;
   b.hitVolleys=[...(b.hitVolleys||[]),id];
   this.retireVolley(id);
   if(bossShielded(b)&&weapon!=='pierce'){
    this.events.push({kind:'bossShield',x:b.x,y:b.y});return;
   }
   const current=this.shotSerial;
   try{
    this.shotSerial=id;b.lastArmorShot=-1;super.break(b,impact);
    const power=weapon==='heavy'?2:weapon==='pulse'&&b.bossTactic?3:1;
    for(let i=1;i<power&&!b.dead&&b.hp<before;i++){b.lastArmorShot=-1;super.break(b,impact);}
   }finally{this.shotSerial=current;}
   if(b.dead||b.hp<before){if(this.counter?.bossId===b.id)this.counter=null;this.events.push({kind:'bossDamage',x:b.x,y:b.y,hp:b.dead?0:b.hp,max:b.bossMax,enraged:!b.dead&&before>b.bossMax/2&&b.hp<=b.bossMax/2});}
   return;
  }
  super.break(b,impact);
  if(this.weapon==='pierce'&&b.type==='armored'&&!b.dead&&b.hp<before){b.lastArmorShot=-1;super.break(b,impact);}
  if(this.weapon==='pulse'&&b.dead&&isTarget(b.type)&&this.pulseSerial!==this.shotSerial){
   this.pulseSerial=this.shotSerial;this.events.push({kind:'pulse',x:b.x,y:b.y});
   for(const a of this.bodies){if(a.dead||!a.m||a.type==='striker')continue;const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);if(d>0&&d<110){a.vx+=dx/d*(110-d)*3/a.m;a.vy+=dy/d*(110-d)*3/a.m;if(isTarget(a.type)&&d<58)super.break(a,impact);}}
  }
 }
}
function launchShot(engine,a,p,kind,speed,mass){
 const boss=engine.bodies.some(b=>b.primeBoss),volleyId=engine.shotSerial+1;
 const v=(320+p*1120)*speed*(kind==='pierce'?1.12:kind==='pulse'?.92:1);
 for(const angle of kind==='split'?[a-.055,a+.055]:[a]){
  const b=engine.launch(engine.crease?.x??105,engine.crease?.y??315,Math.cos(angle)*v,Math.sin(angle)*v);
  b.m=kind==='heavy'?Math.min(6,mass*1.5):kind==='split'?mass*.75:kind==='pierce'?mass*.8:mass;b.special=kind;if(boss){b.volleyId=volleyId;b.volleyAge=0;}
 }
 engine.weapon=kind;engine.shot={ticks:0,settled:0};engine.volleyResolved=false;if(engine.startCounter)engine.startCounter(volleyId);
}
 // Preview only the selected shot's first contact, within the purchased guide distance.
 // No mutation, ammo use, auto-aim or answer to the puzzle.
 function previewShot(rush,a,p,kind,range){
  if(!rush||!rush.canFire(kind)||!Number.isFinite(a)||!Number.isFinite(p)||p<.1||p>1||!Number.isFinite(range)||range<=0)return [];
  const src=rush.engine,e=src instanceof ArenaEngine?new ArenaEngine():new CombatEngine();
  if(src instanceof ArenaEngine){e.devices=src.devices.map(d=>({...d}));e.age=src.age;e.maxIntegrity=src.maxIntegrity;e.ammoBonus=0;}
  if(src.crease)e.crease={...src.crease};e.bodies=src.bodies.map(b=>({...b,hitVolleys:b.hitVolleys?.slice()}));e.nextId=src.nextId;e.shotSerial=src.shotSerial;e.pulseSerial=src.pulseSerial;e.integrity=src.integrity;e.counter=src.counter?{...src.counter}:null;
  launchShot(e,a,p,kind,rush.speed,rush.mass);
  const paths=e.bodies.filter(b=>b.type==='striker'&&b.id>=src.nextId).map(b=>({id:b.id,x:b.x,y:b.y,d:0,points:[],done:false}));
  for(let tick=1;tick<=180&&paths.some(x=>!x.done);tick++){
   e.step(DT);const contact=e.drain().some(x=>['hit','break','armor','blast'].includes(x.kind));
   for(const entry of paths){
    if(entry.done)continue;const b=e.bodies.find(b=>b.id===entry.id);if(!b){entry.done=true;continue;}
    const dist=Math.hypot(b.x-entry.x,b.y-entry.y);
    if(entry.d+dist>=range){const t=dist?(range-entry.d)/dist:0;entry.points.push({x:entry.x+(b.x-entry.x)*t,y:entry.y+(b.y-entry.y)*t});entry.done=true;continue;}
    entry.d+=dist;entry.x=b.x;entry.y=b.y;
    if(tick%3===0||contact)entry.points.push({x:b.x,y:b.y});
    if(contact||Math.hypot(b.vx,b.vy)<3)entry.done=true;
   }
  }
  return paths.map(x=>x.points);
 }
function seedAngle(seed,wave){let h=2166136261;for(const c of seed+'|'+wave){h=Math.imul(h^c.charCodeAt(0),16777619);}return (h>>>0)/4294967296*Math.PI*2;}
class Rush{
 constructor({startLevel=1,points=0,complete=false,stats={},evolution=false,genesis=false,singleLevel=false,crease=false,seed='crease'}={}){
  if(!Number.isInteger(startLevel)||startLevel<1||startLevel>LEVEL_COUNT)throw Error('Invalid Rush level');
  this.crease=!!crease;this.seed=String(seed);this.singleLevel=singleLevel;this.evolution=evolution||genesis||singleLevel;this.genesis=genesis;if(singleLevel&&!isPrime(startLevel)&&!isMastery(startLevel))throw Error('Campaign single arena must be a boss or mastery');this.engine=this.evolution?new CombatEngine():new Engine();this.wave=startLevel-1;this.tick=0;this.nextLaunch=0;this.total=0;this.points=Number.isSafeInteger(points)&&points>=0?points:0;this.best=0;this.launches=0;this.events=[];this.complete=false;this.failed=false;this.board=null;this.configure(stats);this.spawn();if(complete&&startLevel===LEVEL_COUNT){this.complete=true;this.engine.reset([]);this.events=[];this.ammo=0;}}
 configure(stats={}){this.cooldown=Math.round(bounded(stats.cooldown,5,24,COOLDOWN));this.capacity=Math.round(bounded(stats.capacity,8,18,MAX_STRIKERS));this.reserve=this.capacity-8;this.speed=bounded(stats.speed,1,1.4,1);this.mass=bounded(stats.mass,2.5,4.5,2.5);this.standard=stats.standard===true;this.unlockLevel=Math.round(bounded(stats.unlockLevel,1,LEVEL_COUNT,1));if(this.board&&!this.complete&&!this.failed){this.ammoMax=this.crease?this.creaseAmmo():ammoFor(this.board,this.reserve);this.ammo=Math.max(0,this.ammoMax-this.spent);}}
 get availableShots(){if(this.singleLevel)return ['normal'];return this.evolution?Object.keys(SHOTS).filter(k=>this.board.director.unlocks.includes(k)||this.unlockLevel>=SHOTS[k].gate):['normal','heavy','split'];}
 get reloading(){return this.evolution&&this.tick<this.reloadUntil;}
 canFire(kind='normal'){const shot=Object.hasOwn(SHOTS,kind)?SHOTS[kind]:null;return (!this.crease||!this.incoming)&&!!shot&&this.availableShots.includes(kind)&&!this.complete&&!this.failed&&this.ammo>=shot.cost&&this.tick>=this.nextLaunch&&!this.reloading&&(this.board.primeBoss||!this.engine.shot||(!this.standard&&!['pierce','pulse'].includes(kind)&&!['pierce','pulse'].includes(this.engine.weapon)))&&this.engine.bodies.filter(b=>b.type==='striker'&&!b.dead).length+shot.count<=this.capacity;}
 get ready(){return this.canFire('normal');}
 get level(){return this.wave;}
 spawn(){if(this.wave>=LEVEL_COUNT){this.complete=true;this.ammo=0;return;}this.wave++;this.board=this.evolution?(this.singleLevel&&isMastery(this.level)?masteryBoard(this.level,false,true):evolvedBoard(this.level,this.genesis)):levelFor(this.level);if(this.board.mastery)this.engine=new ArenaEngine();else if(this.engine instanceof ArenaEngine)this.engine=new CombatEngine();this.engine.reset(this.board.objects);this.engine.weapon='normal';this.engine.pulseSerial=-1;this.total=this.engine.remaining;this.ammoMax=ammoFor(this.board,this.reserve);this.ammo=this.ammoMax;this.spent=0;this.nextLaunch=this.tick;this.reloadUntil=this.tick;this.magazineUsed=0;this.lastAngle=0;
  if(this.evolution){const {director:d,bossTarget}=this.board;const guard=this.engine.bodies.find(b=>bossTarget&&b.x===bossTarget.x&&b.y===bossTarget.y);if(guard){guard.guardian=true;if(this.board.primeBoss)Object.assign(guard,this.board.primeBoss,{primeBoss:true,m:0,r:34});}const patrols=this.engine.bodies.filter(b=>b.type==='target').sort((a,b)=>a.x-b.x).slice(0,d.patrols);for(const b of patrols){b.patrol=true;b.patrolAxis=d.horizontal&&b.id%2===0?'x':'y';b.patrolOrigin=b[b.patrolAxis];b.patrolDir=b.id%2?1:-1;}}
  if(this.crease)this.prepareCrease();this.events.push({kind:'wave',wave:this.wave,ammo:this.ammo,boss:!!this.board.bossTarget,primeBoss:!!this.board.primeBoss});}
 fire(a,p,kind='normal'){if(!this.canFire(kind)||!Number.isFinite(a)||!Number.isFinite(p)||p<.1||p>1)return false;
  launchShot(this.engine,a,p,kind,this.speed,this.mass);
  this.lastAngle=a;this.spent+=SHOTS[kind].cost;this.ammo-=SHOTS[kind].cost;this.nextLaunch=this.tick+(this.board.primeBoss?0:this.cooldown);this.launches++;
  // No forced magazine reload anywhere in Rushshot; ammo still limits every level.
  return true;}
 creaseAmmo(){const bodies=this.incoming?.bodies||this.engine.bodies;return this.wave===1?ammoFor(this.board,this.reserve):Math.max(ammoFor(this.board,this.reserve),bodies.filter(b=>b.type!=='wall'&&b.type!=='striker').reduce((n,b)=>n+b.hp,0)*3+4+this.reserve);}
 prepareCrease(){
  const e=this.engine,ox=480,oy=315,bodies=e.bodies,devices=e.devices||[],all=[...bodies,...devices],maxR=Math.max(20,...all.map(b=>b.r)),radius=Math.max(148,Math.ceil(all.length*(maxR*2+8)/(2*Math.PI)+maxR+12)),rotation=this.wave===1?0:seedAngle(this.seed,this.wave);
  e.crease={x:ox,y:oy,radius};this.creaseScale=Math.min(1,148/radius);
  for(const [i,b] of all.entries()){
   const a=rotation+i*2*Math.PI/all.length,r=radius-b.r-1;
   b.x=ox+Math.cos(a)*r;b.y=oy+Math.sin(a)*r;b.creaseAngle=a;b.creaseDirection=i%2?-1:1;
   if(b.primeBoss){const minRadius=b.r+26,rx=Math.min(b.bossRX,(r-minRadius)/2),ry=Math.min(b.bossRY,Math.sqrt(r*rx)*.90/(b.bossPattern===2?2:1));b.creaseBossEntry=a;b.creaseBossRadius=r;b.bossX=ox;b.bossY=oy;b.bossRX=rx;b.bossRY=ry;b.bossPhase=0;}
   if(b.buildMotion){b.buildMotion={...b.buildMotion,x:b.x,y:b.y,range:Math.min(16,b.buildMotion.range)};}
   if(b.type==='target')b.patrol=true;
  }
  this.total=e.remaining;this.incoming={radius:radius+(this.wave===1?60:36/this.creaseScale),bodies,devices};e.bodies=[];if(e.devices)e.devices=[];
  this.future=Array.from({length:Math.min(2,LEVEL_COUNT-this.wave)},(_,i)=>{const n=this.wave+i+1,b=evolvedBoard(n,this.genesis);return {wave:n,rotation:seedAngle(this.seed,n),objects:b.objects.map(o=>({type:({moving:'target',guardian:'armored',boss:'armored',movingWall:'wall',gate:'wall'}[o.type]||o.type),r:o.type==='boss'?34:Y.TYPES[({moving:'target',guardian:'armored',boss:'armored',movingWall:'wall',gate:'wall'}[o.type]||o.type)]?.r||18}))};});
  this.ammoMax=this.creaseAmmo();this.ammo=this.ammoMax;
 }
 creasePatrol(){
  const e=this.engine,c=e.crease;for(const b of e.bodies){
   if(!b.patrol||b.primeBoss||b.dead||b.buildMotion||Math.hypot(b.vx,b.vy)>12)continue;
   const dx=b.x-c.x,dy=b.y-c.y,r=Math.hypot(dx,dy);if(r<40)continue;
   const a=Math.atan2(dy,dx)+(b.creaseDirection||1)*(.16+Math.min(.34,this.wave/2000))*DT,x=c.x+Math.cos(a)*r,y=c.y+Math.sin(a)*r;
   if(e.bodies.some(o=>o!==b&&!o.dead&&Math.hypot(o.x-x,o.y-y)<o.r+b.r+1)){b.creaseDirection=-(b.creaseDirection||1);continue;}b.x=x;b.y=y;
  }
 }
 patrol(){if(this.crease)return;if(!this.evolution||this.standard||this.engine.shot)return;for(const b of this.engine.bodies){if(!b.patrol||b.dead)continue;const axis=b.patrolAxis||'y',d=b.patrolDir*this.board.director.patrolSpeed*DT,x=b.x+(axis==='x'?d:0),y=b.y+(axis==='y'?d:0);if(Math.abs((axis==='x'?x:y)-b.patrolOrigin)>this.board.director.patrolRange||x<240||x>931-b.r||y<100+b.r||y>522-b.r||this.engine.bodies.some(a=>a!==b&&!a.dead&&Math.hypot(a.x-x,a.y-y)<a.r+b.r+2)){b.patrolDir*=-1;continue;}b.x=x;b.y=y;}}
 step(){if(this.complete||this.failed)return;this.tick++;if(this.crease){if(this.incoming){const c=this.engine.crease;this.incoming.radius=Math.max(c.radius,this.incoming.radius-(c.radius*.48+42)*DT);if(this.incoming.radius<=c.radius){this.engine.bodies=this.incoming.bodies;if(this.engine.devices)this.engine.devices=this.incoming.devices;this.incoming=null;this.events.push({kind:'activate',wave:this.wave});}return;}this.creasePatrol();}if(this.goal==='survive'&&this.tick%360===1&&!this.engine.counter)this.engine.startCounter(-this.tick);if(this.engine.shot){this.engine.advanceShot();if(!this.engine.shot)for(const b of this.engine.bodies)if(b.patrol){b.patrolOrigin=b[b.patrolAxis||'y'];if(this.board.director.evasion&&b.patrolAxis==='y'&&Math.cos(this.lastAngle)>.2){const line=315+Math.tan(this.lastAngle)*(b.x-105);if(Math.abs(b.y-line)<60)b.patrolDir=b.y>=line?1:-1;}}}else{this.patrol();this.engine.step(DT);}
  for(const e of this.engine.drain()){if(this.crease&&e.kind==='break')Object.assign(e,{wave:this.wave,sourceEntity:this.wave+':'+e.id});this.events.push(e);if(e.kind==='break'&&isTarget(e.type)){this.points+=100*Math.min(12,e.chain);this.best=Math.max(this.best,e.chain);}}
  if(this.engine.remaining===0){const medals=this.spent<=this.board.par?3:this.spent<=this.board.shots?2:1;this.events.push({kind:'clear',level:this.wave,points:this.points,targets:this.total,spent:this.spent,medals,genesis:this.genesis,boss:!!this.board.bossTarget,primeBoss:!!this.board.primeBoss,integrity:this.board.primeBoss?this.engine.integrity:undefined});if(this.singleLevel)this.complete=true;else this.spawn();}
  else if((this.board.primeBoss&&this.engine.integrity===0)||(this.ammo===0&&!this.engine.shot&&!this.engine.counter)){this.failed=true;this.events.push({kind:'failed',level:this.wave,remaining:this.engine.remaining,spent:this.spent,reason:this.engine.integrity===0?'launcher':'ammo'});}}
 drain(){return this.events.splice(0)}
}
function findHint(rush){
 if(!rush||rush.complete||rush.failed||rush.engine.shot||!rush.canFire('normal'))return null;
 const src=rush.engine, candidates=[],seen=new Set(),ox=src.crease?.x??105,oy=src.crease?.y??315;
 const boss=src.bodies.find(b=>b.primeBoss);if(boss&&[45,60,75,90,105].every(t=>bossShielded(boss,t)))return null;
 const add=a=>{a=Math.atan2(Math.round(Math.sin(a)*58),Math.round(Math.cos(a)*58));const k=a.toFixed(5);if(!seen.has(k)){seen.add(k);candidates.push(a);}};
 for(const b of [...src.bodies.filter(b=>isTarget(b.type)||b.type==='barrel'||(src.crease&&b.type==='crate')),...(src.devices||[]).filter(d=>!d.used&&['portal','switch'].includes(d.type))]){
  if(b.primeBoss){for(const ticks of [55,65,75,85,95,105,45,115,0]){const pos=bossPosition(b,ticks);const a=Math.atan2(pos.y-oy,pos.x-ox);for(const d of [0,-.025,.025,-.05,.05])add(a+d);}}
  for(const y of src.crease?[b.y]:[b.y,230-b.y,1014-b.y]){const a=Math.atan2(y-oy,b.x-ox);for(const d of [0,-.035,.035,-.07,.07])add(a+d);}
 }
 let best=null;
 for(const a of candidates){
  const e=src instanceof ArenaEngine?new ArenaEngine():new CombatEngine();if(src instanceof ArenaEngine){e.devices=src.devices.map(d=>({...d}));e.age=src.age;e.maxIntegrity=src.maxIntegrity;e.ammoBonus=0;e.counterSelection=src.counterSelection;}if(src.crease)e.crease={...src.crease};e.bodies=src.bodies.map(b=>({...b,hitVolleys:b.hitVolleys?.slice()}));e.nextId=src.nextId;e.shotSerial=src.shotSerial;e.integrity=src.integrity;e.counter=src.counter?{...src.counter}:null;
  launchShot(e,a,1,'normal',rush.speed,rush.mass);
  const path=[];let armor=0,remaining=src.remaining;while(e.shot){e.advanceShot();const striker=e.bodies.find(b=>b.type==='striker');if(striker&&e.shot?.ticks%8===0)path.push({x:striker.x,y:striker.y});const events=e.drain();armor+=events.filter(x=>x.kind==='armor').length;if(e.remaining<remaining||armor||events.some(x=>x.kind==='bossShield'))break;}
  const score=(remaining-e.remaining)*10+armor;
  if(score&&(!best||score>best.score))best={angle:a,power:1,path,score};
  if(score>=10*remaining||(rush.board.primeBoss&&score>0))break;
 }
 return best;
}
// Custom arenas use the combat engine without touching campaign/rush progression.
const BUILD_TYPES=Object.freeze({target:19,armored:20,crate:19,barrel:18,wall:22,moving:19,guardian:20,boss:34,movingWall:22,angled:42,rotating:42,bumper:25,portal:23,trap:21,mine:21,power:18,health:18,ammo:18,switch:21,gate:22});
const BUILD_DEVICES=new Set(['angled','rotating','bumper','portal','trap','mine','power','health','ammo','switch']);
const buildRadius=o=>BUILD_TYPES[o.type]*(o.size||1);
const buildTarget=o=>['target','armored','moving','guardian','boss'].includes(o.type);
class ArenaEngine extends CombatEngine{
 reset(layout,integrity=4){
  super.reset([]);this.integrity=this.maxIntegrity=integrity;this.devices=[];this.age=0;this.ammoBonus=0;this.counterSelection=0;
  for(const o of layout){
   const r=buildRadius(o),a=(o.angle||0)*Math.PI/180,s=o.speed||1;
   if(BUILD_DEVICES.has(o.type)){this.devices.push({...o,r,angle:a,baseAngle:a,used:false});continue;}
   const type={moving:'target',guardian:'armored',boss:'armored',movingWall:'wall',gate:'wall'}[o.type]||o.type;
   const b=this.add(type,o.x,o.y,{r,angle:a,buildType:o.type,channel:o.channel||1});
   if(o.type==='armored'||o.type==='guardian')b.hp=o.health||(o.type==='guardian'?4:2);
   if(o.type==='moving'||o.type==='movingWall'){
    b.patrol=true;b.buildMotion={x:o.x,y:o.y,angle:a,speed:s,range:Math.min(60,Math.max(0,o.x-205-r),Math.max(0,905-o.x-r),Math.max(0,o.y-128-r),Math.max(0,498-o.y-r))};
   }
   if(o.type==='guardian')b.guardian=true;
   if(o.type==='boss'){const hp=o.health||6,rx=Math.min(85,Math.max(0,o.x-205-r),Math.max(0,905-o.x-r)),ry=Math.min(70,Math.max(0,o.y-128-r),Math.max(0,498-o.y-r));Object.assign(b,{primeBoss:true,guardian:true,m:0,hp,bossMax:hp,bossAge:0,bossPhase:Math.PI/2,bossSpeed:s,bossX:o.x,bossY:o.y,bossRX:rx,bossRY:ry,bossPattern:0,bossShield:o.shield!==false,bossShieldClosed:66,bossShieldPeriod:300,bossAttack:o.attack!==false,bossReverse:true,bossTactic:TACTICS[o.tactic||0],bossVolley:0});}
  }
 }
 step(dt){
  this.age+=dt;
  for(const b of this.bodies){if(!b.buildMotion||b.dead)continue;const m=b.buildMotion,offset=Math.sin(this.age*m.speed*2)*m.range;b.x=m.x+Math.cos(m.angle)*offset;b.y=m.y+Math.sin(m.angle)*offset;b.vx=b.vy=0;}
  for(const d of this.devices)if(d.type==='rotating')d.angle=d.baseAngle+this.age*(d.speed||1);
  super.step(dt);
  for(const b of this.bodies){if(b.type!=='striker'||b.dead)continue;b.portalCooldown=Math.max(0,(b.portalCooldown||0)-dt);
   for(const d of this.devices){if(d.used||b.dead)continue;
    if(d.type==='angled'||d.type==='rotating'){
     const ux=Math.cos(d.angle),uy=Math.sin(d.angle),along=Math.max(-d.r,Math.min(d.r,(b.x-d.x)*ux+(b.y-d.y)*uy)),px=d.x+along*ux,py=d.y+along*uy,dx=b.x-px,dy=b.y-py,len=Math.hypot(dx,dy),limit=b.r+5;
     if(len<limit){const nx=len>.01?dx/len:-uy,ny=len>.01?dy/len:ux,v=b.vx*nx+b.vy*ny;b.x=px+nx*(limit+.1);b.y=py+ny*(limit+.1);if(v<0){b.vx-=2*v*nx;b.vy-=2*v*ny;this.events.push({kind:'device',type:d.type,x:d.x,y:d.y});}}continue;
    }
    const dx=b.x-d.x,dy=b.y-d.y,dist=Math.hypot(dx,dy);if(dist>b.r+d.r)continue;
    if(d.type==='bumper'){const nx=dist>.01?dx/dist:1,ny=dist>.01?dy/dist:0,v=b.vx*nx+b.vy*ny;b.x=d.x+nx*(b.r+d.r+.1);b.y=d.y+ny*(b.r+d.r+.1);if(v<0){b.vx-=2.2*v*nx;b.vy-=2.2*v*ny;this.events.push({kind:'device',type:d.type,x:d.x,y:d.y});}continue;}
    if(d.type==='portal'){if(b.portalCooldown)continue;const other=this.devices.find(p=>p!==d&&p.type==='portal'&&(p.channel||1)===(d.channel||1));if(!other)continue;const angle=other.angle-d.angle,speed=Math.hypot(b.vx,b.vy)||1, vx=b.vx*Math.cos(angle)-b.vy*Math.sin(angle),vy=b.vx*Math.sin(angle)+b.vy*Math.cos(angle);b.vx=vx;b.vy=vy;b.x=Math.max(29+b.r,Math.min(931-b.r,other.x+vx/speed*(other.r+b.r+2)));b.y=Math.max(100+b.r,Math.min(522-b.r,other.y+vy/speed*(other.r+b.r+2)));b.portalCooldown=.45;this.events.push({kind:'device',type:d.type,x:other.x,y:other.y});continue;}
    d.used=true;if(d.type==='mine'){b.dead=true;this.integrity=Math.max(0,this.integrity-1);}else if(d.type==='trap'){b.vx*=.2;b.vy*=.2;}else if(d.type==='ammo')this.ammoBonus+=3;else if(d.type==='health')this.integrity=Math.min(this.maxIntegrity,this.integrity+1);else if(d.type==='switch'){for(const gate of this.bodies)if(gate.buildType==='gate'&&gate.channel===(d.channel||1))gate.dead=true;}else if(d.type==='power'){b.vx*=1.35;b.vy*=1.35;b.m=Math.min(6,b.m*1.3);}
    this.events.push({kind:'device',type:d.type,x:d.x,y:d.y});
   }
  }
  this.bodies=this.bodies.filter(b=>!b.dead);
 }
}
class ArenaSession{
 constructor(layout,{ammo=6,integrity=4,goal="clear",seconds=60}={}){
  this.goal=["timed","survive"].includes(goal)?goal:"clear";this.limit=seconds*120;
  this.engine=new ArenaEngine();this.engine.reset(layout,integrity);this.ammo=this.ammoMax=ammo;this.spent=0;this.total=this.engine.remaining;this.tick=0;this.wave=0;this.speed=1;this.mass=2.5;this.complete=false;this.failed=false;this.events=[];this.availableShots=Object.keys(SHOTS);
  const boss=this.engine.bodies.find(b=>b.primeBoss);this.board={...levelFor(1),objects:layout,shots:ammo,par:Math.max(1,this.total),primeBoss:boss||null,bossDifficulty:{attack:!!boss?.bossAttack}};
 }
 canFire(kind='normal'){const s=SHOTS[kind];return !!s&&!this.complete&&!this.failed&&this.ammo>=s.cost&&(!this.engine.shot||!!this.board.primeBoss)&&this.engine.bodies.filter(b=>b.type==='striker').length+s.count<=8;}
 get ready(){return this.canFire();}
 fire(a,p,kind='normal'){if(!this.canFire(kind)||!Number.isFinite(a)||!Number.isFinite(p)||p<.1||p>1)return false;launchShot(this.engine,a,p,kind,1,2.5);this.ammo-=SHOTS[kind].cost;this.spent+=SHOTS[kind].cost;return true;}
 step(){if(this.complete||this.failed)return;this.tick++;if(this.goal==='survive'&&this.tick%360===1&&!this.engine.counter)this.engine.startCounter(-this.tick);if(this.engine.shot)this.engine.advanceShot();else this.engine.step(DT);this.ammo=Math.min(99,this.ammo+this.engine.ammoBonus);this.engine.ammoBonus=0;this.events.push(...this.engine.drain());if(!this.engine.integrity)this.failed=true;else if(!this.engine.remaining||(this.goal==='survive'&&this.tick>=this.limit))this.complete=true;else if((this.goal==='timed'&&this.tick>=this.limit)||(this.goal!=='survive'&&!this.ammo&&!this.engine.shot&&!this.engine.counter))this.failed=true;}
 drain(){return this.events.splice(0);}
}

return {isMastery,masteryBoard,certifyBoard,ArenaEngine,ArenaSession,BUILD_TYPES,buildRadius,buildTarget,Rush,DT,MAX_STRIKERS,COOLDOWN,SHOTS,ammoFor,isPrime,bossDifficulty,bossShielded,director,evolvedBoard,findHint,earlyCover,earlyRicochet,previewShot};
});



