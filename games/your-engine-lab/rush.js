/* Endless Rush: deterministic fixed-step orchestration on the certified Engine. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));else root.YRush=factory(root.YEngine);})(globalThis,function(Y){
'use strict';
const {Engine,levelFor,isTarget,clamp}=Y, DT=1/120, MAX_STRIKERS=8, COOLDOWN=24;
class Rush{
 constructor(){this.engine=new Engine();this.wave=0;this.tick=0;this.nextLaunch=0;this.total=0;this.points=0;this.best=0;this.launches=0;this.events=[];this.spawn();}
 get ready(){return this.tick>=this.nextLaunch&&this.engine.bodies.filter(b=>b.type==='striker').length<MAX_STRIKERS;}
 get level(){return this.wave===1?2:this.wave<=100?Math.min(10000,(this.wave-1)*100+(this.wave%10)+1):9001+((this.wave-101)*137%1000);}
 spawn(){
  this.wave++;const board=levelFor(this.level);
  // Clear obsolete obstacles only; live strikers retain their positions and velocities.
  this.engine.bodies=this.engine.bodies.filter(b=>b.type==='striker');
  for(const b of board.objects)this.engine.add(b.type,b.x,b.y);
  this.total=this.engine.remaining;this.events.push({kind:'wave',wave:this.wave});
 }
 fire(a,p){if(!this.ready||!Number.isFinite(a)||!Number.isFinite(p)||p<.1||p>1)return false;
  const v=320+p*1120;const b=this.engine.launch(105,315,Math.cos(a)*v,Math.sin(a)*v);b.birth=this.tick;this.nextLaunch=this.tick+COOLDOWN;this.launches++;return true;}
 step(){
  this.tick++;this.engine.step(DT);
  this.engine.bodies=this.engine.bodies.filter(b=>b.type!=='striker'||(this.tick-b.birth<720&&(this.tick-b.birth<70||Math.hypot(b.vx,b.vy)>12)));
  for(const e of this.engine.drain()){this.events.push(e);if(e.kind==='break'&&isTarget(e.type)){this.points+=100*Math.min(12,e.chain);this.best=Math.max(this.best,e.chain);}}
  if(this.engine.remaining===0)this.spawn();
 }
 drain(){return this.events.splice(0)}
}
return {Rush,DT,MAX_STRIKERS,COOLDOWN};
});
