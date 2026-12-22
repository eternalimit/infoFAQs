/* Crease: continuous, deterministic, player-relative world.
   Derived from the user's Rushshot physics core; no original files modified. */
(function(root,factory){const original=typeof module==='object'&&module.exports?require('./rushshot-original.js'):root.YEngine;const api=factory(original);if(typeof module==='object'&&module.exports)module.exports=api;else root.Crease=api;})(typeof self!=='undefined'?self:globalThis,function(R){
'use strict';
const SIZE=384, ACTIVE=1, PREP=3, STEP=1/120, CELL=64, MAX_BODIES=256, MAX_PROJECTILES=24, DIRTY_LIMIT=96, VERSION=1;
const key=(x,y)=>x+','+y, inside=(x,y,cx,cy,r)=>Math.max(Math.abs(x-cx),Math.abs(y-cy))<=r;
const parse=k=>k.split(',').map(Number), clamp=R.clamp;
function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){let z=seed>>>0;return()=>{z=(z+0x6D2B79F5)>>>0;let t=z;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function generate(seed,cx,cy){
 const r=rng(hash(seed+'|'+cx+'|'+cy)), n=4+Math.floor(r()*5), out=[];
 const biome=hash(seed+'|'+key(cx,cy))%4;
 for(let i=0;i<n;i++){
  const type=['wall','crate','barrel','target','target','armored'][Math.floor(r()*6)];
  // A deterministic inset and spacing avoid spawn overlaps across chunk seams.
  const x=Math.round(45+r()*(SIZE-90)),y=Math.round(45+r()*(SIZE-90));
  if(cx===0&&cy===0&&Math.hypot(x-SIZE/2,y-SIZE/2)<110)continue;
  if(out.some(b=>Math.hypot(x-b.x,y-b.y)<R.TYPES[type].r+R.TYPES[b.type].r+16))continue;
  const kind=R.isTarget(type)?'drone':type;
  out.push({id:key(cx,cy)+':'+i,type,kind,x,y,vx:0,vy:0,angle:0,spin:0,hp:type==='armored'?2:1});
 }
 return {cx,cy,biome,objects:out};
}
function preparedOrder(cx,cy,vx,vy){
 const items=[];let mag=Math.hypot(vx,vy)||1;
 for(let y=cy-PREP;y<=cy+PREP;y++)for(let x=cx-PREP;x<=cx+PREP;x++){
   const dx=x-cx,dy=y-cy,dist=Math.max(Math.abs(dx),Math.abs(dy));
   items.push({x,y,priority:dist*10-(dx*vx+dy*vy)/mag});
 }
 return items.sort((a,b)=>a.priority-b.priority||a.y-b.y||a.x-b.x);
}
class ContinuousEngine extends R.Engine{
 constructor(){super();this.tick=0;this.pairs=0;this.lastContacts=0;this.onBreak=()=>{};this.onHurt=()=>{};}
 break(b,impact=0,source=null){
  if(b.dead||b.kind==='player'||b.kind==='projectile'||b.type==='wall')return;
  if(b.lastHitTick!=null&&this.tick-b.lastHitTick<12)return;
  b.lastHitTick=this.tick;
  if(b.type==='armored'&&b.hp>1){
   b.hp--;this.events.push({kind:'armor',x:b.x,y:b.y});return;
  }
  b.dead=true;this.events.push({kind:'break',id:b.id,type:b.type,x:b.x,y:b.y,impact});
  if(R.isTarget(b.type))this.score++;
  this.onBreak(b,source);
  if(b.type==='barrel'){
   this.events.push({kind:'blast',x:b.x,y:b.y});
   for(const a of this.bodies){if(a.dead||!a.m||a.offscreenPending)continue;
    const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
    if(d<132){const ux=d>1?dx/d:1,uy=d>1?dy/d:0,force=(132-d)*5.3;
     a.vx+=ux*force/a.m;a.vy+=uy*force/a.m;
     if(a.kind==='player'&&d<82)this.onHurt(8);
     if((a.type==='barrel'&&d<80)||(R.isTarget(a.type)&&d<76))this.break(a,force,b);
    }
   }
  }
 }
 step(dt=STEP){
  dt=clamp(dt,0,.025);this.tick++;this.pairs=0;this.lastContacts=0;
  const f=Math.pow(.986,dt*60);
  for(const b of this.bodies){if(b.dead||!b.m||b.offscreenPending)continue;
   b.x+=b.vx*dt;b.y+=b.vy*dt;
   const drag=b.kind==='projectile'?1:b.kind==='player'?Math.pow(.965,dt*60):Math.hypot(b.vx,b.vy)<100?Math.pow(.95,dt*60):f;
   b.vx*=drag;b.vy*=drag;b.angle+=b.spin*dt;b.spin*=f;
   if(b.kind==='projectile'){b.ttl-=dt;if(b.ttl<=0)b.dead=true;}
  }
  const grid=new Map();
  for(let i=0;i<this.bodies.length;i++){
   const b=this.bodies[i];if(b.dead||b.offscreenPending)continue;
   for(let y=Math.floor((b.y-b.r)/CELL);y<=Math.floor((b.y+b.r)/CELL);y++)for(let x=Math.floor((b.x-b.r)/CELL);x<=Math.floor((b.x+b.r)/CELL);x++){
    const k=key(x,y);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);
   }
  }
  const pairKeys=new Set();
  for(const bucket of grid.values())for(let u=0;u<bucket.length;u++)for(let v=u+1;v<bucket.length;v++){
   const i=bucket[u],j=bucket[v],k=i*this.bodies.length+j;if(pairKeys.has(k))continue;pairKeys.add(k);this.pairs++;
   const a=this.bodies[i],b=this.bodies[j];if(a.dead||b.dead||(!a.m&&!b.m))continue;
   if((a.kind==='projectile'&&['player','projectile'].includes(b.kind))||(b.kind==='projectile'&&['player','projectile'].includes(a.kind)))continue;
   const dx=b.x-a.x,dy=b.y-a.y,sum=a.r+b.r,dd=dx*dx+dy*dy;if(dd>=sum*sum)continue;
   const d=Math.sqrt(dd),nx=d>.001?dx/d:1,ny=d>.001?dy/d:0,ia=a.m?1/a.m:0,ib=b.m?1/b.m:0,is=ia+ib;
   const adjust=(sum-d+.02)/is*.83;a.x-=nx*adjust*ia;a.y-=ny*adjust*ia;b.x+=nx*adjust*ib;b.y+=ny*adjust*ib;
   const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rel>=0)continue;
   this.lastContacts++;const impulse=-(1+.77)*rel/is;a.vx-=impulse*nx*ia;a.vy-=impulse*ny*ia;b.vx+=impulse*nx*ib;b.vy+=impulse*ny*ib;
   a.spin-=impulse*.005*ia;b.spin+=impulse*.005*ib;
   const speed=-rel;if(speed>65)this.events.push({kind:'hit',x:(a.x+b.x)/2,y:(a.y+b.y)/2,impact:speed});
   if((a.kind==='player'&&b.kind==='drone')||(b.kind==='player'&&a.kind==='drone'))this.onHurt(9);
   for(const [q,other] of [[a,b],[b,a]]){
    if(q.kind==='projectile'){q.dead=true;continue;}
    const threshold=q.type==='barrel'?165:R.isTarget(q.type)?225:420;
    if(speed>threshold||(other.kind==='projectile'&&q.kind==='drone'))this.break(q,speed,other);
   }
  }
  this.bodies=this.bodies.filter(b=>!b.dead);
 }
}
const serial=(b,x,y)=>({id:b.id,type:b.type,kind:b.kind,x,y,vx:b.vx,vy:b.vy,angle:b.angle,spin:b.spin,hp:b.hp});
function equal(a,b){return JSON.stringify(a)===JSON.stringify(b);}
class World{
 constructor(seed='CREASE',saved=null,options={}){
  this.seed=String(seed);this.ox=0;this.oy=0;this.engine=new ContinuousEngine();
  this.active=new Map();this.sleeping=new Map();this.prepared=new Map();this.deltas=new Map();this.dirty=new Map();this.pending=new Set();this.request=null;this.managed=!!options.managed;this.streamWaiting=false;this.storageBlocked=false;
  this.stats={generated:0,activated:0,recycled:0,rebases:0,syncMisses:0,preparedHits:0,waits:0,shots:0};
  this.salvage=0;this.distance=0;this.hull=100;this.invulnerable=0;this.cooldown=0;this.time=0;
  if(saved){if(saved.version!==VERSION||saved.seed!==this.seed)throw Error('Save does not match world');this.ox=saved.ox;this.oy=saved.oy;this.salvage=saved.salvage;this.distance=saved.distance;this.hull=saved.hull;this.time=saved.time||0;this.deltas=new Map(saved.chunks||[]);}
  const p=saved?.player||{x:SIZE/2,y:SIZE/2,vx:0,vy:0,angle:0};
  this.player=this.engine.add('striker',p.x,p.y,{kind:'player',id:'player',r:16,m:3,vx:p.vx,vy:p.vy,angle:p.angle,spin:0});
  this.engine.onBreak=b=>{if(R.isTarget(b.type))this.salvage+=b.type==='armored'?3:1;else if(b.type==='crate')this.salvage++;};
  this.engine.onHurt=n=>{if(this.invulnerable<=0){this.hull=Math.max(0,this.hull-n);this.invulnerable=.6;}};
  this.stream();
 }
 locate(b){return [this.ox+Math.floor(b.x/SIZE),this.oy+Math.floor(b.y/SIZE)];}
 getChunk(cx,cy){const k=key(cx,cy);if(this.prepared.has(k)){this.stats.preparedHits++;return this.prepared.get(k);}this.stats.syncMisses++;return generate(this.seed,cx,cy);}
 delta(k){return this.dirty.has(k)?this.dirty.get(k):this.deltas.get(k)??null;}
 offer(chunk,stored=null){const k=key(chunk.cx,chunk.cy);this.pending.delete(k);if(this.active.has(k)||!inside(chunk.cx,chunk.cy,this.ox,this.oy,PREP))return;
  if(this.managed){const value=this.dirty.has(k)?this.dirty.get(k):stored;if(value===null)this.deltas.delete(k);else this.deltas.set(k,value);}
  this.prepared.set(k,chunk);this.stats.generated++;}

 plan(){if(this.storageBlocked)return;for(const {x,y} of preparedOrder(this.ox,this.oy,this.player.vx,this.player.vy)){const k=key(x,y);if(this.active.has(k)||this.prepared.has(k)||this.pending.has(k))continue;if(this.request){if(this.pending.size>=4)break;this.pending.add(k);this.request(x,y);}else break;}}
 serializeAt(b,cx,cy){return serial(b,b.x-(cx-this.ox)*SIZE,b.y-(cy-this.oy)*SIZE);}
 snapshot(cx,cy,objects){
  const k=key(cx,cy),base=generate(this.seed,cx,cy).objects;
  const sorted=[...objects].sort((a,b)=>a.id.localeCompare(b.id)),original=base.slice().sort((a,b)=>a.id.localeCompare(b.id));
  const value=equal(sorted,original)?null:sorted,prior=this.delta(k);
  if(value===null)this.deltas.delete(k);else this.deltas.set(k,value);
  if(this.managed&&!equal(prior,value))this.dirty.set(k,value);

 }
 load(cx,cy){const k=key(cx,cy),chunk=this.getChunk(cx,cy);this.prepared.delete(k);this.active.set(k,chunk.biome);
  const use=this.delta(k)??chunk.objects;
  for(const o of use){if(this.engine.bodies.length<MAX_BODIES-MAX_PROJECTILES)this.spawn(o,cx,cy);else{if(!this.sleeping.has(k))this.sleeping.set(k,[]);this.sleeping.get(k).push(o);}}
  this.stats.activated++;
 }
 spawn(o,cx,cy){this.engine.add(o.type,0,0,{...o,x:o.x+(cx-this.ox)*SIZE,y:o.y+(cy-this.oy)*SIZE});}
 wake(){if(this.engine.bodies.length>=MAX_BODIES-MAX_PROJECTILES)return;for(const [k,list] of this.sleeping){const [cx,cy]=parse(k);while(list.length&&this.engine.bodies.length<MAX_BODIES-MAX_PROJECTILES){const o=list[0];if(Math.hypot(o.x+(cx-this.ox)*SIZE-this.player.x,o.y+(cy-this.oy)*SIZE-this.player.y)<50)break;this.spawn(list.shift(),cx,cy);}if(!list.length)this.sleeping.delete(k);}}
 unload(cx,cy){const k=key(cx,cy),keep=[],objects=[...(this.sleeping.get(k)||[])];this.sleeping.delete(k);
  for(const b of this.engine.bodies){const [x,y]=this.locate(b);if(x===cx&&y===cy&&b.kind!=='player'){if(b.kind!=='projectile')objects.push(this.serializeAt(b,cx,cy));}else keep.push(b);}
  this.engine.bodies=keep;this.snapshot(cx,cy,objects);this.active.delete(k);if(this.managed)this.deltas.delete(k);this.stats.recycled++;
 }
 stream(){
  let dx=Math.floor(this.player.x/SIZE),dy=Math.floor(this.player.y/SIZE);
  this.streamWaiting=false;
  if(this.managed&&this.active.size&&(dx||dy)){
   let ready=!this.storageBlocked&&this.dirty.size<DIRTY_LIMIT-56;
   for(let y=this.oy+dy-ACTIVE;y<=this.oy+dy+ACTIVE;y++)for(let x=this.ox+dx-ACTIVE;x<=this.ox+dx+ACTIVE;x++){const k=key(x,y);if(!this.active.has(k)&&!this.prepared.has(k))ready=false;}
   if(!ready){this.streamWaiting=true;this.stats.waits++;this.plan();if(dx){this.player.x=clamp(this.player.x,.001,SIZE-.001);this.player.vx=0;}if(dy){this.player.y=clamp(this.player.y,.001,SIZE-.001);this.player.vy=0;}dx=dy=0;}
  }

  if(dx||dy){for(const b of this.engine.bodies){b.x-=dx*SIZE;b.y-=dy*SIZE;}for(const e of this.engine.events){e.x-=dx*SIZE;e.y-=dy*SIZE;}this.ox+=dx;this.oy+=dy;this.stats.rebases++;}
  if(dx||dy||!this.active.size){
  // Persist retiring blocks before activating new blocks to avoid duplicated objects.
  for(const k of [...this.active.keys()]){const [x,y]=parse(k);if(!inside(x,y,this.ox,this.oy,ACTIVE))this.unload(x,y);}
  for(let y=this.oy-ACTIVE;y<=this.oy+ACTIVE;y++)for(let x=this.ox-ACTIVE;x<=this.ox+ACTIVE;x++)if(!this.active.has(key(x,y)))this.load(x,y);
  for(const k of [...this.prepared.keys()]){const [x,y]=parse(k);if(!inside(x,y,this.ox,this.oy,PREP)){this.prepared.delete(k);if(this.managed)this.deltas.delete(k);}}
  this.plan();
  }
  // Persist bodies that cross the live edge. Projectiles are intentionally transient.
  this.engine.bodies=this.engine.bodies.filter(b=>{
   if(b.kind==='player')return true;const [x,y]=this.locate(b),k=key(x,y);if(this.active.has(k)){b.offscreenPending=false;return true;}if(b.kind==='projectile')return false;
   if(this.managed&&!this.prepared.has(k)){b.offscreenPending=true;return true;}
   const objects=(this.delta(k)??generate(this.seed,x,y).objects).filter(o=>o.id!==b.id);
   objects.push(this.serializeAt(b,x,y));this.snapshot(x,y,objects);return false;
  });
  if(this.sleeping.size)this.wake();
  if(this.request&&this.pending.size===0&&this.prepared.size+this.active.size<49)this.plan();
 }
 fire(angle){
  if(this.cooldown>0||this.engine.bodies.length>=MAX_BODIES||this.engine.bodies.filter(b=>b.kind==='projectile').length>=MAX_PROJECTILES)return;
  const p=this.player,ux=Math.cos(angle),uy=Math.sin(angle);this.engine.add('striker',p.x+ux*27,p.y+uy*27,{kind:'projectile',r:6,m:.8,vx:p.vx+ux*850,vy:p.vy+uy*850,ttl:.83});
  this.cooldown=.18;this.stats.shots++;
 }
 step(input={},dt=STEP){
  if(this.hull<=0||this.storageBlocked)return;
  this.time+=dt;this.invulnerable-=dt;this.cooldown-=dt;
  const p=this.player,mx=clamp(Number(input.x)||0,-1,1),my=clamp(Number(input.y)||0,-1,1),mag=Math.max(1,Math.hypot(mx,my));
  p.vx+=mx/mag*1050*dt;p.vy+=my/mag*1050*dt;
  const speed=Math.hypot(p.vx,p.vy);if(speed>255){p.vx*=255/speed;p.vy*=255/speed;}
  if(Number.isFinite(input.angle))p.angle=input.angle;else if(mx||my)p.angle=Math.atan2(my,mx);
  if(input.fire)this.fire(p.angle);
  for(const b of this.engine.bodies){if(b.kind!=='drone'||b.offscreenPending)continue;
   const dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy);if(d<310&&d>18){const thrust=b.type==='armored'?110:145;b.vx+=dx/d*thrust*dt;b.vy+=dy/d*thrust*dt;}
   else{const theta=(hash(b.id)%628)/100+this.time*.37;b.vx+=Math.cos(theta)*32*dt;b.vy+=Math.sin(theta)*32*dt;}
  }
  this.engine.step(dt);this.distance+=Math.hypot(p.vx,p.vy)*dt;this.stream();
 }
 repair(){if(this.salvage>=5&&this.hull<100){this.salvage-=5;this.hull=Math.min(100,this.hull+30);return true;}return false;}
 respawn(){this.hull=100;this.invulnerable=3;this.player.vx=this.player.vy=0;this.salvage=Math.floor(this.salvage*.75);}
 captureActive(){
  for(const k of this.active.keys()){const [x,y]=parse(k);
   this.snapshot(x,y,[...(this.sleeping.get(k)||[]),...this.engine.bodies.filter(b=>b.kind!=='projectile'&&b.kind!=='player'&&key(...this.locate(b))===k).map(b=>this.serializeAt(b,x,y))]);
  }
 }
 metadata(){
  const {x,y,vx,vy,angle}=this.player;
  return {version:VERSION,seed:this.seed,ox:this.ox,oy:this.oy,player:{x,y,vx,vy,angle},salvage:this.salvage,distance:this.distance,hull:this.hull,time:this.time};
 }
 save(){this.captureActive();return {...this.metadata(),chunks:[...this.deltas]};}
 checkpoint(){
  if(this.engine.bodies.some(b=>b.offscreenPending))return null;
  this.captureActive();return {meta:this.metadata(),changes:new Map(this.dirty)};
 }
 ack(changes){for(const [k,v] of changes)if(this.dirty.get(k)===v)this.dirty.delete(k);}

}
return {World,ContinuousEngine,generate,preparedOrder,hash,SIZE,ACTIVE,PREP,STEP,MAX_BODIES,MAX_PROJECTILES,DIRTY_LIMIT,VERSION,key};
});
