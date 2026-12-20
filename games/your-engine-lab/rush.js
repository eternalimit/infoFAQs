/* Rushshot: deterministic arcade combat, equipment and finite ammunition. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));else root.YRush=factory(root.YEngine);})(globalThis,function(Y){
'use strict';
const {Engine,levelFor,isTarget,LEVEL_COUNT}=Y,DT=1/120,MAX_STRIKERS=8,COOLDOWN=24;
const SHOTS=Object.freeze({
 normal:Object.freeze({name:'Standard',cost:1,count:1,gate:1}),
 heavy:Object.freeze({name:'Heavy',cost:2,count:1,gate:1}),
 split:Object.freeze({name:'Split',cost:2,count:2,gate:1}),
 pierce:Object.freeze({name:'Pierce',cost:2,count:1,gate:100}),
 pulse:Object.freeze({name:'Pulse',cost:3,count:1,gate:1000})
});
const bounded=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
function ammoFor(board,reserve=0){return board.shots+Math.floor((Math.round(bounded(reserve,0,10,0))+(board.id%2===0?1:0))/2);}
const ERAS=['First strike','Patrol','Guard','Crossfire','Evasion','Fortress','Pressure','Sentinel','Overdrive','Ascension'];
function director(n,genesis=false){
 const era=Math.floor((n-1)/1000),boss=n%(genesis?10:100)===0;
 return {era,eraName:ERAS[era],boss,patrols:genesis?3:era===0?(n>=50?1:0):Math.min(3,1+Math.floor(era/3)),patrolSpeed:12+era*5+(genesis?12:0),patrolRange:18+Math.min(era,6)*3,evasion:genesis||era>=4,horizontal:genesis||era>=7,magazine:3,unlocks:Object.keys(SHOTS).filter(k=>genesis||n>=SHOTS[k].gate)};
}
function evolvedBoard(n,genesis=false){
 const d=director(n,genesis),base=levelFor(n);
 // Genesis explores a different certified variant when one is available.
 let board=base;
 if(genesis){const alt=Y.candidate(n,(base.variant+1)%1296);if(alt&&Y.certify(alt))board=alt;}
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
 return {...board,director:d};
}
class CombatEngine extends Engine{
 break(b,impact=0){
  if(b.dead)return;const before=b.hp;super.break(b,impact);
  if(this.weapon==='pierce'&&b.type==='armored'&&!b.dead&&b.hp<before){b.lastArmorShot=-1;super.break(b,impact);}
  if(this.weapon==='pulse'&&b.dead&&isTarget(b.type)&&this.pulseSerial!==this.shotSerial){
   this.pulseSerial=this.shotSerial;this.events.push({kind:'pulse',x:b.x,y:b.y});
   for(const a of this.bodies){if(a.dead||!a.m||a.type==='striker')continue;const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);if(d>0&&d<110){a.vx+=dx/d*(110-d)*3/a.m;a.vy+=dy/d*(110-d)*3/a.m;if(isTarget(a.type)&&d<58)super.break(a,impact);}}
  }
 }
}
class Rush{
 constructor({startLevel=1,points=0,complete=false,stats={},evolution=false,genesis=false}={}){
  if(!Number.isInteger(startLevel)||startLevel<1||startLevel>LEVEL_COUNT)throw Error('Invalid Rush level');
  this.evolution=evolution||genesis;this.genesis=genesis;this.engine=this.evolution?new CombatEngine():new Engine();this.wave=startLevel-1;this.tick=0;this.nextLaunch=0;this.total=0;this.points=Number.isSafeInteger(points)&&points>=0?points:0;this.best=0;this.launches=0;this.events=[];this.complete=false;this.failed=false;this.board=null;this.configure(stats);this.spawn();if(complete&&startLevel===LEVEL_COUNT){this.complete=true;this.engine.reset([]);this.events=[];this.ammo=0;}}
 configure(stats={}){this.cooldown=Math.round(bounded(stats.cooldown,5,24,COOLDOWN));this.capacity=Math.round(bounded(stats.capacity,8,18,MAX_STRIKERS));this.reserve=this.capacity-8;this.speed=bounded(stats.speed,1,1.4,1);this.mass=bounded(stats.mass,2.5,4.5,2.5);this.standard=stats.standard===true;if(this.board&&!this.complete&&!this.failed){this.ammoMax=ammoFor(this.board,this.reserve);this.ammo=Math.max(0,this.ammoMax-this.spent);}}
 get availableShots(){return this.evolution?this.board.director.unlocks:['normal','heavy','split'];}
 get reloading(){return this.evolution&&this.tick<this.reloadUntil;}
 canFire(kind='normal'){const shot=Object.hasOwn(SHOTS,kind)?SHOTS[kind]:null;return !!shot&&this.availableShots.includes(kind)&&!this.complete&&!this.failed&&this.ammo>=shot.cost&&this.tick>=this.nextLaunch&&!this.reloading&&(!this.engine.shot||(!this.standard&&!['pierce','pulse'].includes(kind)&&!['pierce','pulse'].includes(this.engine.weapon)))&&this.engine.bodies.filter(b=>b.type==='striker').length+shot.count<=this.capacity;}
 get ready(){return this.canFire('normal');}
 get level(){return this.wave;}
 spawn(){if(this.wave>=LEVEL_COUNT){this.complete=true;this.ammo=0;return;}this.wave++;this.board=this.evolution?evolvedBoard(this.level,this.genesis):levelFor(this.level);this.engine.reset(this.board.objects);this.engine.weapon='normal';this.engine.pulseSerial=-1;this.total=this.engine.remaining;this.ammoMax=ammoFor(this.board,this.reserve);this.ammo=this.ammoMax;this.spent=0;this.nextLaunch=this.tick;this.reloadUntil=this.tick;this.magazineUsed=0;this.lastAngle=0;
  if(this.evolution){const {director:d,bossTarget}=this.board;const guard=this.engine.bodies.find(b=>bossTarget&&b.x===bossTarget.x&&b.y===bossTarget.y);if(guard)guard.guardian=true;const patrols=this.engine.bodies.filter(b=>b.type==='target').sort((a,b)=>a.x-b.x).slice(0,d.patrols);for(const b of patrols){b.patrol=true;b.patrolAxis=d.horizontal&&b.id%2===0?'x':'y';b.patrolOrigin=b[b.patrolAxis];b.patrolDir=b.id%2?1:-1;}}
  this.events.push({kind:'wave',wave:this.wave,ammo:this.ammo,boss:!!this.board.bossTarget});}
 fire(a,p,kind='normal'){if(!this.canFire(kind)||!Number.isFinite(a)||!Number.isFinite(p)||p<.1||p>1)return false;
  const v=(320+p*1120)*this.speed*(kind==='pierce'?1.12:kind==='pulse'?.92:1);const angles=kind==='split'?[a-.055,a+.055]:[a];
  for(const angle of angles){const b=this.engine.launch(105,315,Math.cos(angle)*v,Math.sin(angle)*v);b.m=kind==='heavy'?Math.min(6,this.mass*1.5):kind==='split'?this.mass*.75:kind==='pierce'?this.mass*.8:this.mass;b.special=kind;}
  this.lastAngle=a;this.engine.weapon=kind;this.engine.shot={ticks:0,settled:0};this.spent+=SHOTS[kind].cost;this.ammo-=SHOTS[kind].cost;this.nextLaunch=this.tick+this.cooldown;this.launches++;
  if(this.evolution&&++this.magazineUsed>=this.board.director.magazine){this.magazineUsed=0;if(this.ammo>0){this.reloadUntil=this.tick+Math.max(30,54-(24-this.cooldown));this.events.push({kind:'reload'});}}
  return true;}
 patrol(){if(!this.evolution||this.standard||this.engine.shot)return;for(const b of this.engine.bodies){if(!b.patrol||b.dead)continue;const axis=b.patrolAxis||'y',d=b.patrolDir*this.board.director.patrolSpeed*DT,x=b.x+(axis==='x'?d:0),y=b.y+(axis==='y'?d:0);if(Math.abs((axis==='x'?x:y)-b.patrolOrigin)>this.board.director.patrolRange||x<240||x>931-b.r||y<100+b.r||y>522-b.r||this.engine.bodies.some(a=>a!==b&&!a.dead&&Math.hypot(a.x-x,a.y-y)<a.r+b.r+2)){b.patrolDir*=-1;continue;}b.x=x;b.y=y;}}
 step(){if(this.complete||this.failed)return;this.tick++;if(this.engine.shot){this.engine.advanceShot();if(!this.engine.shot)for(const b of this.engine.bodies)if(b.patrol){b.patrolOrigin=b[b.patrolAxis||'y'];if(this.board.director.evasion&&b.patrolAxis==='y'&&Math.cos(this.lastAngle)>.2){const line=315+Math.tan(this.lastAngle)*(b.x-105);if(Math.abs(b.y-line)<60)b.patrolDir=b.y>=line?1:-1;}}}else{this.patrol();this.engine.step(DT);}
  for(const e of this.engine.drain()){this.events.push(e);if(e.kind==='break'&&isTarget(e.type)){this.points+=100*Math.min(12,e.chain);this.best=Math.max(this.best,e.chain);}}
  if(this.engine.remaining===0){const medals=this.spent<=this.board.par?3:this.spent<=this.board.shots?2:1;this.events.push({kind:'clear',level:this.wave,points:this.points,targets:this.total,spent:this.spent,medals,genesis:this.genesis,boss:!!this.board.bossTarget});this.spawn();}
  else if(this.ammo===0&&!this.engine.shot){this.failed=true;this.events.push({kind:'failed',level:this.wave,remaining:this.engine.remaining,spent:this.spent});}}
 drain(){return this.events.splice(0)}
}
return {Rush,DT,MAX_STRIKERS,COOLDOWN,SHOTS,ammoFor,director,evolvedBoard};
});
