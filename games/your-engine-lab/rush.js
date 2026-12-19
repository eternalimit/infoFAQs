/* RUSH tactics: finite per-level ammunition and certified standard-shot replay. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));else root.YRush=factory(root.YEngine);})(globalThis,function(Y){
'use strict';
const {Engine,levelFor,isTarget,LEVEL_COUNT}=Y,DT=1/120,MAX_STRIKERS=8,COOLDOWN=24;
const SHOTS=Object.freeze({normal:Object.freeze({name:'Standard',cost:1,count:1}),heavy:Object.freeze({name:'Heavy',cost:2,count:1}),split:Object.freeze({name:'Split',cost:2,count:2})});
const bounded=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
function ammoFor(board,reserve=0){return board.shots+Math.floor((Math.round(bounded(reserve,0,10,0))+(board.id%2===0?1:0))/2);}
class Rush{
 constructor({startLevel=1,points=0,complete=false,stats={}}={}){if(!Number.isInteger(startLevel)||startLevel<1||startLevel>LEVEL_COUNT)throw Error('Invalid Rush level');this.engine=new Engine();this.wave=startLevel-1;this.tick=0;this.nextLaunch=0;this.total=0;this.points=Number.isSafeInteger(points)&&points>=0?points:0;this.best=0;this.launches=0;this.events=[];this.complete=false;this.failed=false;this.board=null;this.configure(stats);this.spawn();if(complete&&startLevel===LEVEL_COUNT){this.complete=true;this.engine.reset([]);this.events=[];this.ammo=0;}}
 configure(stats={}){this.cooldown=Math.round(bounded(stats.cooldown,5,24,COOLDOWN));this.capacity=Math.round(bounded(stats.capacity,8,18,MAX_STRIKERS));this.reserve=this.capacity-8;this.speed=bounded(stats.speed,1,1.4,1);this.mass=bounded(stats.mass,2.5,4.5,2.5);this.standard=stats.standard===true;if(this.board&&!this.complete&&!this.failed){this.ammoMax=ammoFor(this.board,this.reserve);this.ammo=Math.max(0,this.ammoMax-this.spent);}}
 canFire(kind='normal'){const shot=Object.hasOwn(SHOTS,kind)?SHOTS[kind]:null;return !!shot&&!this.complete&&!this.failed&&this.ammo>=shot.cost&&this.tick>=this.nextLaunch&&(!this.standard||!this.engine.shot)&&this.engine.bodies.filter(b=>b.type==='striker').length+shot.count<=this.capacity;}
 get ready(){return this.canFire('normal');}
 get level(){return this.wave;}
 spawn(){if(this.wave>=LEVEL_COUNT){this.complete=true;this.ammo=0;return;}this.wave++;this.board=levelFor(this.level);this.engine.reset(this.board.objects);this.total=this.engine.remaining;this.ammoMax=ammoFor(this.board,this.reserve);this.ammo=this.ammoMax;this.spent=0;this.nextLaunch=this.tick;this.events.push({kind:'wave',wave:this.wave,ammo:this.ammo});}
 fire(a,p,kind='normal'){if(!this.canFire(kind)||!Number.isFinite(a)||!Number.isFinite(p)||p<.1||p>1)return false;
  const v=(320+p*1120)*this.speed;const angles=kind==='split'?[a-.055,a+.055]:[a];
  for(const angle of angles){const b=this.engine.launch(105,315,Math.cos(angle)*v,Math.sin(angle)*v);b.m=kind==='heavy'?Math.min(6,this.mass*1.5):kind==='split'?this.mass*.75:this.mass;b.special=kind;}
  this.engine.shot={ticks:0,settled:0};this.spent+=SHOTS[kind].cost;this.ammo-=SHOTS[kind].cost;this.nextLaunch=this.tick+this.cooldown;this.launches++;return true;}
 step(){if(this.complete||this.failed)return;this.tick++;if(this.engine.shot)this.engine.advanceShot();else this.engine.step(DT);
  for(const e of this.engine.drain()){this.events.push(e);if(e.kind==='break'&&isTarget(e.type)){this.points+=100*Math.min(12,e.chain);this.best=Math.max(this.best,e.chain);}}
  if(this.engine.remaining===0){const medals=this.spent<=this.board.par?3:this.spent<=this.board.shots?2:1;this.events.push({kind:'clear',level:this.wave,points:this.points,targets:this.total,spent:this.spent,medals});this.spawn();}
  else if(this.ammo===0&&!this.engine.shot){this.failed=true;this.events.push({kind:'failed',level:this.wave,remaining:this.engine.remaining,spent:this.spent});}}
 drain(){return this.events.splice(0)}
}
return {Rush,DT,MAX_STRIKERS,COOLDOWN,SHOTS,ammoFor};
});
