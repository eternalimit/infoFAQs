/* RUSH journey orchestration; the certified physics Engine remains unchanged. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));else root.YRush=factory(root.YEngine);})(globalThis,function(Y){
'use strict';
const {Engine,levelFor,isTarget,LEVEL_COUNT}=Y,DT=1/120,MAX_STRIKERS=8,COOLDOWN=24;
const bounded=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
class Rush{
 constructor({startLevel=1,points=0,complete=false,stats={}}={}){if(!Number.isInteger(startLevel)||startLevel<1||startLevel>LEVEL_COUNT)throw Error('Invalid Rush level');this.engine=new Engine();this.wave=startLevel-1;this.tick=0;this.nextLaunch=0;this.total=0;this.points=Number.isSafeInteger(points)&&points>=0?points:0;this.best=0;this.launches=0;this.events=[];this.complete=false;this.configure(stats);this.spawn();if(complete&&startLevel===LEVEL_COUNT){this.complete=true;this.engine.bodies=[];this.events=[];}}
 configure(stats={}){this.cooldown=Math.round(bounded(stats.cooldown,5,24,COOLDOWN));this.capacity=Math.round(bounded(stats.capacity,8,18,MAX_STRIKERS));this.speed=bounded(stats.speed,1,1.4,1);this.mass=bounded(stats.mass,2.5,4.5,2.5);}
 get ready(){return !this.complete&&this.tick>=this.nextLaunch&&this.engine.bodies.filter(b=>b.type==='striker').length<this.capacity;}
 get level(){return this.wave;}
 spawn(){if(this.wave>=LEVEL_COUNT){this.complete=true;return;}this.wave++;const board=levelFor(this.level);
  this.engine.bodies=this.engine.bodies.filter(b=>b.type==='striker');for(const b of board.objects)this.engine.add(b.type,b.x,b.y);
  this.total=this.engine.remaining;this.events.push({kind:'wave',wave:this.wave});}
 fire(a,p){if(!this.ready||!Number.isFinite(a)||!Number.isFinite(p)||p<.1||p>1)return false;
  const v=(320+p*1120)*this.speed,b=this.engine.launch(105,315,Math.cos(a)*v,Math.sin(a)*v);b.m=this.mass;b.birth=this.tick;this.nextLaunch=this.tick+this.cooldown;this.launches++;return true;}
 step(){if(this.complete)return;this.tick++;this.engine.step(DT);
  this.engine.bodies=this.engine.bodies.filter(b=>b.type!=='striker'||(this.tick-b.birth<720&&(this.tick-b.birth<70||Math.hypot(b.vx,b.vy)>12)));
  for(const e of this.engine.drain()){this.events.push(e);if(e.kind==='break'&&isTarget(e.type)){this.points+=100*Math.min(12,e.chain);this.best=Math.max(this.best,e.chain);}}
  if(this.engine.remaining===0){this.events.push({kind:'clear',level:this.wave,points:this.points,targets:this.total});this.spawn();}}
 drain(){return this.events.splice(0)}
}
return {Rush,DT,MAX_STRIKERS,COOLDOWN};
});
