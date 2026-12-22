/* Crease: radial, seeded world scheduling around a stationary crease.
   The Rushshot physics engine is copied byte-for-byte, not modified. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./rushshot-original.js'));else root.CreaseWorld=factory(root.YEngine);})(globalThis,function(Y){
'use strict';
const CENTER=600,RADIUS=446,OUTER=820,APPROACH=185,DT=1/120,PREPARED=3,MAX_SHOTS=5;
const MATERIAL={target:'target fragments',armored:'armor fragments',crate:'crate material',barrel:'barrel remains'};
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const angle=(seed,w)=>hash(seed+'|'+w)/4294967296*Math.PI*2;
function recipe(seed,wave){
 if(!Number.isSafeInteger(wave)||wave<1)throw Error('Invalid wave');
 const cycle=Math.floor((wave-1)/Y.LEVEL_COUNT),level=(wave-1)%Y.LEVEL_COUNT+1;
 const board=Y.levelFor(level),items=board.objects.map((o,i)=>({...o,i})).sort((a,b)=>Math.atan2(a.y-315,a.x-105)-Math.atan2(b.y-315,b.x-105)||a.x-b.x||a.i-b.i);
 const rotation=angle(seed,wave);
 return {wave,level,cycle,name:board.name,items:items.map((o,i)=>({key:wave+':'+o.i,type:o.type,theta:rotation+Math.PI*2*i/items.length,offset:Y.TYPES[o.type].r}))};
}
function prepare(seed,wave){return Array.from({length:PREPARED},(_,i)=>recipe(seed,wave+i));}
function located(item,radius){const r=radius-item.offset;return {x:CENTER+Math.cos(item.theta)*r,y:CENTER+Math.sin(item.theta)*r};}
class CircularEngine extends Y.Engine{
 constructor(){super(1200,1200);}
 step(dt){
  super.step(dt);
  for(const b of this.bodies){if(!b.m)continue;let dx=b.x-CENTER,dy=b.y-CENTER,d=Math.hypot(dx,dy),lim=RADIUS-b.r;if(d>lim){const nx=dx/d,ny=dy/d,dot=b.vx*nx+b.vy*ny;b.x=CENTER+nx*lim;b.y=CENTER+ny*lim;if(dot>0){b.vx-=1.67*dot*nx;b.vy-=1.67*dot*ny;}}}
 }
}
function initial(seed,runId){return {version:3,seed,runId,wave:1,radius:OUTER,phase:'approach',tick:0,shots:0,serial:0,bodies:[]};}
const copy=x=>JSON.parse(JSON.stringify(x));
class World{
 constructor(state,prepared){
  this.s=copy(state);this.engine=new CircularEngine();this.pending=[];this.effects=[];this.prepared=prepared||prepare(this.s.seed,this.s.wave);this.shotCount=0;
  for(const b of this.s.bodies){if(!b.dead){this.engine.bodies.push(copy(b));this.engine.nextId=Math.max(this.engine.nextId,b.id+1);}}
  this.engine.shotSerial=this.s.serial||0;
 }
 get current(){return this.prepared[0];}
 get remaining(){return this.engine.bodies.filter(b=>Object.hasOwn(MATERIAL,b.type)).length;}
 get projectiles(){return this.engine.bodies.filter(b=>b.type==='striker').length;}
 get canFire(){return this.s.phase==='active'&&this.projectiles<MAX_SHOTS;}
 activate(){
  if(this.s.phase!=='approach'||this.s.radius>RADIUS)throw Error('Wave has not reached crease');
  for(const item of this.current.items){const p=located(item,RADIUS);this.engine.add(item.type,p.x,p.y,{key:item.key});}
  this.s.phase='active';
 }
 fire(a){
  if(!this.canFire||!Number.isFinite(a))return false;
  // Same original striker, speed and collision thresholds as Rushshot.
  const b=this.engine.launch(CENTER,CENTER,Math.cos(a)*1440,Math.sin(a)*1440);b.age=0;this.s.shots++;this.s.serial=this.engine.shotSerial;return true;
 }
 advance(){
  this.s.tick++;
  if(this.s.phase==='approach'){
   this.s.radius=Math.max(RADIUS,this.s.radius-APPROACH*DT);
   if(this.s.radius===RADIUS)this.activate();return;
  }
  const identity=new Map(this.engine.bodies.map(b=>[b.id,b.key]));
  this.engine.step(DT);
  for(const event of this.engine.drain()){
   if(event.kind==='break'&&Object.hasOwn(MATERIAL,event.type)){
    const entity=identity.get(event.id);if(!entity)throw Error('Missing destruction identity');
    this.pending.push({id:this.s.runId+'/'+entity,runId:this.s.runId,wave:this.s.wave,entity,kind:'destroyed',objectType:event.type,impact:event.impact,chain:event.chain,tick:this.s.tick});
   }
   if(event.kind==='break'||event.kind==='blast'||event.kind==='armor')this.effects.push(event);
  }
  // Remove expired shots, not destroyed world objects. Every future wave is a recipe.
  this.engine.bodies=this.engine.bodies.filter(b=>b.type!=='striker'||(++b.age<600&&Math.hypot(b.vx,b.vy)>20));
  if(!this.remaining){
   this.s.wave++;this.s.phase='approach';this.s.radius=RADIUS+150;this.engine.bodies=[];this.engine.chain=0;
   this.prepared=prepare(this.s.seed,this.s.wave);
  }
 }
 snapshot(){return {...this.s,bodies:this.engine.bodies.map(copy),serial:this.engine.shotSerial};}
 takeEvents(){return this.pending.splice(0);}
 takeEffects(){return this.effects.splice(0);}
}
return {World,CircularEngine,initial,recipe,prepare,located,hash,DT,CENTER,RADIUS,OUTER,PREPARED,MATERIAL,MAX_SHOTS};
});
