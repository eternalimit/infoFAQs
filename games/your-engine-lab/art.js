/* Original, resolution-independent arcade artwork. No external art dependencies. */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function path(c,points){c.beginPath();for(const [i,p] of points.entries())i?c.lineTo(...p):c.moveTo(...p);c.closePath();}
function poly(c,points,color){path(c,points);c.fillStyle=color;c.fill();}
function round(c,x,y,w,h,r,color){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();}
function stroke(c,x,y,X,Y,col,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=width;c.stroke();}
function circle(c,x,y,r,fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();}
function grad(c,x,y,X,Y,stops){let g=c.createLinearGradient(x,y,X,Y);stops.forEach(([n,v])=>g.addColorStop(n,v));return g;}
let floorCache=null,floorKey='';
function arena(c,theme,W,H){
 const key=theme.join()+';'+W+';'+H;
 if(floorKey!==key||!floorCache){
  floorKey=key;floorCache=document.createElement('canvas');floorCache.width=W;floorCache.height=H;const p=floorCache.getContext('2d');
  p.fillStyle=grad(p,0,0,W,H,[[0,'#132533'],[.5,theme[1]],[1,'#091a26']]);p.fillRect(0,0,W,H);
  round(p,12,84,W-24,H-101,24,'#07111c');round(p,17,90,W-34,H-111,21,grad(p,0,90,0,H,[[0,'#b6cbd5'],[.08,'#516e82'],[.5,'#234450'],[1,'#091d28']]));
  round(p,26,98,W-52,H-132,12,grad(p,29,100,W-29,H-38,[[0,theme[2]],[.46,theme[3]],[1,'#203b48']]));
  p.save();p.beginPath();p.roundRect(29,100,W-58,H-138,10);p.clip();
  let seed=147859;const ran=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let y=100;y<H-38;y+=48)for(let x=29;x<W-29;x+=48){
    p.fillStyle=ran()<.5?'#ffffff09':'#0000000c';p.fillRect(x,y,48,48);
    stroke(p,x,y,x+48,y,'#effaff14',1);stroke(p,x,y,x,y+48,'#071a2630',1);
    if(ran()>.7){circle(p,x+5,y+5,1.6,'#b4d5da38');circle(p,x+43,y+43,1.4,'#0b1a2a55');}
  }
  for(let i=0;i<2900;i++){p.fillStyle=ran()<.5?'#ffffff09':'#0b253010';p.fillRect(29+ran()*(W-58),100+ran()*(H-138),1+ran()*2,1);}
  const light=p.createRadialGradient(W*.5,H*.48,40,W*.5,H*.48,490);light.addColorStop(0,'#e2faff19');light.addColorStop(.65,'#00000000');light.addColorStop(1,'#07162858');p.fillStyle=light;p.fillRect(29,100,W-58,H-138);
  // Painted loading lanes, free of distracting crosshairs.
  p.globalAlpha=.35;for(let i=0;i<6;i++){stroke(p,38+i*23,112,58+i*23,141,'#ffd56c',7);stroke(p,38+i*23,H-80,58+i*23,H-51,'#ffd56c',7);}p.globalAlpha=1;
  p.setLineDash([17,12]);stroke(p,205,125,205,H-63,'#e7f2ce70',2);p.setLineDash([]);
  p.restore();
  // Recessed metallic rails with hot cyan insets.
  for(let x=40;x<W-40;x+=72){round(p,x,95,53,5,2,'#9ee7ecb0');round(p,x,H-38,53,5,2,'#031722');}
  for(let y=135;y<H-65;y+=83){round(p,16,y,9,42,3,'#f9b549');round(p,W-25,y,9,42,3,'#f9b549');round(p,19,y+2,3,37,1,'#fff0af');}
  round(p,47,276,116,78,15,'#0b2432');round(p,51,279,108,68,13,grad(p,0,280,0,347,[[0,'#628590'],[.12,'#315063'],[1,'#172a38']]));circle(p,105,315,36,'#071a25');circle(p,105,315,30,'#538c9a');circle(p,105,315,27,'#0b202c');
  p.textAlign='center';p.font='bold 12px system-ui';p.fillStyle='#d9f3efaa';p.fillText('LAUNCH',105,375);p.textAlign='right';p.fillText('LOADING BAY',W-48,126);
 }
 c.drawImage(floorCache,0,0,W,H);
}
function body(c,b){
 const r=b.r;c.save();c.translate(b.x,b.y);const shadow=c.createRadialGradient(4,10,3,4,10,r*1.55);shadow.addColorStop(0,'#00000090');shadow.addColorStop(1,'#00000000');c.save();c.scale(1,.7);circle(c,4,12,r*1.55,shadow);c.restore();c.rotate(b.angle||0);
 if(b.type==='striker'){
  const glow=c.createRadialGradient(0,0,r*.2,0,0,r*1.8);glow.addColorStop(0,'#59eaff99');glow.addColorStop(1,'#20b8ff00');circle(c,0,0,r*1.8,glow);
  const g=c.createRadialGradient(-r*.35,-r*.45,r*.08,0,0,r);[[0,'#ffffff'],[.18,'#d6fdff'],[.38,'#64e2fb'],[.75,'#087dae'],[1,'#123052']].forEach(([n,col])=>g.addColorStop(n,col));circle(c,0,0,r+1,'#0d2838');circle(c,0,0,r,g);c.strokeStyle='#aaf7ff90';c.lineWidth=1.6;c.beginPath();c.arc(0,0,r-2,-2.8,-.6);c.stroke();
 }else if(b.type==='barrel'){
  circle(c,1,3,r+2,'#4c2528');circle(c,0,0,r+1,grad(c,-r,-r,r,r,[[0,'#ffac69'],[.35,'#bb422e'],[.65,'#8c2f2f'],[1,'#fd813c']]));circle(c,0,0,r-4,'#5c2d2c');circle(c,0,0,r-6,grad(c,-r,0,r,r,[[0,'#fa8e41'],[.46,'#ae332b'],[1,'#69302b']]));
  c.strokeStyle='#ffd794';c.lineWidth=2;c.beginPath();c.arc(0,0,r-2,0,Math.PI*2);c.stroke();
  for(let i=0;i<8;i++){let a=i*Math.PI/4;poly(c,[[Math.cos(a)*11,Math.sin(a)*11],[Math.cos(a+.23)*5,Math.sin(a+.23)*5],[Math.cos(a-.23)*5,Math.sin(a-.23)*5]],'#ffe3a8');}
  circle(c,0,0,4,'#fff1c1');
 }else{
  const gold=b.type==='target'||(b.type==='armored'&&b.hp===1),silver=b.type==='armored'&&b.hp>1,wall=b.type==='wall';
  const light=gold?'#ffed90':silver?'#e4faff':wall?'#abccd1':'#e7b479',mid=gold?'#e3a332':silver?'#83b5cf':wall?'#5d8493':'#ae713e',dark=gold?'#8f4b1b':silver?'#36566e':wall?'#293d50':'#63391e';
  const h=6;round(c,-r,-r+h,2*r,2*r,4,dark);round(c,-r,-r,2*r,2*r-h,5,grad(c,-r,-r,r,r,[[0,light],[.33,mid],[1,dark]]));
  round(c,-r+3,-r+3,2*r-6,2*r-h-6,3,grad(c,-r,-r,r,r,[[0,dark],[.6,mid],[1,light]]));round(c,-r+5,-r+5,2*r-10,2*r-h-10,2,mid);
  if(!silver&&!wall){stroke(c,-r+5,-r+4,r-5,r-h-4,dark,4);stroke(c,r-5,-r+4,-r+5,r-h-4,dark,4);stroke(c,-r+5,-r+3,r-5,r-h-5,light,1.1);stroke(c,r-5,-r+3,-r+5,r-h-5,light,1.1);}
  if(gold){circle(c,0,-3,10,'#a5651b');circle(c,0,-3,8,'#e8ad41');let points=[];for(let j=0;j<10;j++){let a=-Math.PI/2+j*Math.PI/5,R=j%2?3.8:8;points.push([Math.cos(a)*R,Math.sin(a)*R-3]);}poly(c,points,'#fff2b1');}
  if(silver){poly(c,[[0,-13],[11,-8],[10,3],[0,11],[-10,3],[-11,-8]],'#e6faff');poly(c,[[0,-10],[8,-6],[7,1],[0,7],[-7,1],[-8,-6]],'#3f759f');}
  if(wall){for(let i=-1;i<=1;i++)round(c,-r+6,-6+i*7,2*r-12,4,1,i===0?'#cce4ec':'#2f4e60');}
  for(let x of [-r+5,r-5])for(let y of [-r+5,r-h-5]){circle(c,x,y,1.8,dark);circle(c,x-.4,y-.5,.8,light);}
 }
 c.restore();
}
root.YArt={arena,body};
})(globalThis);
