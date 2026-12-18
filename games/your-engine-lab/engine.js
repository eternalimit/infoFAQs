(function(global){
'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const TYPES={target:{r:19,m:1.1,color:'#edc45b'},crate:{r:19,m:1.2,color:'#b67b47'},barrel:{r:18,m:.85,color:'#d9644e'},wall:{r:22,m:0,color:'#9aaeb1'},striker:{r:15,m:2.5,color:'#4fd5e6'}};
class Engine{
constructor(width=960,height=560){this.width=width;this.height=height;this.bodies=[];this.events=[];this.score=0;this.chain=0;this.nextId=1;}
add(type,x,y,extra={}){if(!TYPES[type])throw Error('Unknown object');let t=TYPES[type];let b={id:this.nextId++,type,x,y,vx:0,vy:0,r:t.r,m:t.m,angle:0,spin:0,hp:1,dead:false,...extra};this.bodies.push(b);return b}
reset(layout){this.bodies=[];this.events=[];this.score=0;this.chain=0;this.nextId=1;layout.forEach(x=>this.add(x.type,x.x,x.y));}
launch(x,y,vx,vy){this.chain=0;return this.add('striker',x,y,{vx,vy})}
break(b,impact=0){if(b.dead||b.type==='wall'||b.type==='striker')return;b.dead=true;let event={kind:'break',type:b.type,x:b.x,y:b.y,impact,chain:++this.chain};if(b.type==='target')this.score++;this.events.push(event);if(b.type==='barrel'){this.events.push({kind:'blast',x:b.x,y:b.y});for(let a of this.bodies){if(a.dead||!a.m)continue;let dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);if(d<132){let ux=d>1?dx/d:1,uy=d>1?dy/d:0;let force=(132-d)*5.3;a.vx+=ux*force/a.m;a.vy+=uy*force/a.m;if(a.type==='barrel'&&d<80)this.break(a,force);if(a.type==='target'&&d<76)this.break(a,force);}}}}
step(dt){dt=clamp(dt,0,.025);const f=Math.pow(.986,dt*60);for(const b of this.bodies){if(b.dead||!b.m)continue;b.x+=b.vx*dt;b.y+=b.vy*dt;let drag=Math.hypot(b.vx,b.vy)<100?Math.pow(.95,dt*60):f;b.vx*=drag;b.vy*=drag;b.angle+=b.spin*dt;b.spin*=f;let x0=29+b.r,x1=this.width-29-b.r,y0=100+b.r,y1=this.height-38-b.r;if(b.x<x0||b.x>x1){b.x=clamp(b.x,x0,x1);b.vx*=-.67}if(b.y<y0||b.y>y1){b.y=clamp(b.y,y0,y1);b.vy*=-.67}if(Math.hypot(b.vx,b.vy)<3){b.vx=0;b.vy=0}}
for(let i=0;i<this.bodies.length;i++){let a=this.bodies[i];if(a.dead)continue;for(let j=i+1;j<this.bodies.length;j++){let b=this.bodies[j];if(b.dead||(!a.m&&!b.m))continue;let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),over=a.r+b.r-d;if(over<=0)continue;let nx=d>.001?dx/d:1,ny=d>.001?dy/d:0,ia=a.m?1/a.m:0,ib=b.m?1/b.m:0,is=ia+ib;let adjust=(over+.02)/is*.83;a.x-=nx*adjust*ia;a.y-=ny*adjust*ia;b.x+=nx*adjust*ib;b.y+=ny*adjust*ib;let rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rel>=0)continue;let impulse=-(1+.77)*rel/is;a.vx-=impulse*nx*ia;a.vy-=impulse*ny*ia;b.vx+=impulse*nx*ib;b.vy+=impulse*ny*ib;a.spin-=impulse*.005*ia;b.spin+=impulse*.005*ib;let speed=-rel;if(speed>65)this.events.push({kind:'hit',x:(a.x+b.x)/2,y:(a.y+b.y)/2,impact:speed});for(const q of [a,b]){let threshold=q.type==='barrel'?165:q.type==='target'?225:420;if(speed>threshold)this.break(q,speed);}if(a.dead)break;}}
this.bodies=this.bodies.filter(b=>!b.dead);}
get moving(){return this.bodies.some(b=>b.m&&Math.hypot(b.vx,b.vy)>12)}
get remaining(){return this.bodies.filter(b=>b.type==='target').length}
drain(){return this.events.splice(0)}
}
const API={Engine,TYPES,clamp};if(typeof module!=='undefined')module.exports=API;else global.YEngine=API;
})(typeof window!=='undefined'?window:globalThis);
