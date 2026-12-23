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
function arena(c,theme,W,H,portrait=false,crease=false){
 const key=theme.join()+';'+W+';'+H+';'+portrait+';'+crease;
 if(floorKey!==key||!floorCache){
  floorKey=key;floorCache=document.createElement('canvas');floorCache.width=W;floorCache.height=H;const p=floorCache.getContext('2d');
  p.fillStyle=grad(p,0,0,W,H,[[0,'#2f2353'],[.5,'#211936'],[1,'#120e2a']]);p.fillRect(0,0,W,H);
  const glow=p.createRadialGradient(W*.5,H*.56,25,W*.5,H*.56,520);glow.addColorStop(0,theme[1]);glow.addColorStop(.65,'#292541');glow.addColorStop(1,'#19122e');
  round(p,12,83,W-24,H-100,40,'#0b0819');round(p,16,87,W-32,H-108,38,grad(p,0,90,W,H,[[0,'#b89cff'],[.34,'#695bb3'],[.72,'#4566aa'],[1,'#44316c']]));
  round(p,25,96,W-50,H-125,29,glow);
  p.save();p.beginPath();p.roundRect(28,99,W-56,H-131,28);p.clip();
  let seed=147859;const ran=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<200;i++){let x=34+ran()*(W-68),y=110+ran()*(H-155);circle(p,x,y,ran()*1.9+.5,'#dddcff18');}
  p.strokeStyle='#c8b9ff20';p.lineWidth=1.5;for(let r of [130,230,330,430]){p.beginPath();p.arc(crease?480:105,315,r,crease?0:-1.5,crease?Math.PI*2:1.5);p.stroke();}
  p.restore();
  for(let x=56;x<W-65;x+=105){round(p,x,94,62,4,2,'#acf9ffb0');round(p,x,H-34,62,4,2,'#cfacffa0');}
  circle(p,crease?480:105,315,46,'#120e2e');circle(p,crease?480:105,315,40,grad(p,crease?435:60,270,crease?525:150,360,[[0,'#ceafff'],[.5,'#57f1d9'],[1,'#47569d']]));circle(p,crease?480:105,315,34,'#252446');
  p.textAlign='center';p.font='bold 12px system-ui';p.fillStyle='#d9edffb0';if(!portrait)p.fillText('LAUNCH',crease?480:105,375);

 }
 c.drawImage(floorCache,0,0,W,H);
}
function body(c,b,solar=false){
 const r=b.r;c.save();c.translate(b.x,b.y);const shadow=c.createRadialGradient(4,10,3,4,10,r*1.55);shadow.addColorStop(0,'#00000090');shadow.addColorStop(1,'#00000000');c.save();c.scale(1,.7);circle(c,4,12,r*1.55,shadow);c.restore();c.rotate(b.angle||0);
 if(b.type==='striker'){
  const glow=c.createRadialGradient(0,0,r*.2,0,0,r*1.8);glow.addColorStop(0,'#59eaff99');glow.addColorStop(1,'#20b8ff00');circle(c,0,0,r*1.8,glow);
  const g=c.createRadialGradient(-r*.35,-r*.45,r*.08,0,0,r);(solar?[[0,'#fffbd9'],[.18,'#ffeaa3'],[.38,'#ffc359'],[.75,'#ea722d'],[1,'#7d3c44']]:[[0,'#ffffff'],[.18,'#d6fdff'],[.38,'#64e2fb'],[.75,'#087dae'],[1,'#123052']]).forEach(([n,col])=>g.addColorStop(n,col));circle(c,0,0,r+1,'#0d2838');circle(c,0,0,r,g);c.strokeStyle='#aaf7ff90';c.lineWidth=1.6;c.beginPath();c.arc(0,0,r-2,-2.8,-.6);c.stroke();
 }else if(b.type==='barrel'){
  circle(c,1,3,r+2,'#4c2528');circle(c,0,0,r+1,grad(c,-r,-r,r,r,[[0,'#ffac69'],[.35,'#bb422e'],[.65,'#8c2f2f'],[1,'#fd813c']]));circle(c,0,0,r-4,'#5c2d2c');circle(c,0,0,r-6,grad(c,-r,0,r,r,[[0,'#fa8e41'],[.46,'#ae332b'],[1,'#69302b']]));
  c.strokeStyle='#ffd794';c.lineWidth=2;c.beginPath();c.arc(0,0,r-2,0,Math.PI*2);c.stroke();
  for(let i=0;i<8;i++){let a=i*Math.PI/4;poly(c,[[Math.cos(a)*11,Math.sin(a)*11],[Math.cos(a+.23)*5,Math.sin(a+.23)*5],[Math.cos(a-.23)*5,Math.sin(a-.23)*5]],'#ffe3a8');}
  circle(c,0,0,4,'#fff1c1');
 }else{
  const gold=b.type==='target'||(b.type==='armored'&&b.hp===1),silver=b.type==='armored'&&b.hp>1,wall=b.type==='wall';
  const light=gold?'#ffed90':silver?'#e4faff':wall?'#abccd1':'#e7b479',mid=gold?'#e3a332':silver?'#83b5cf':wall?'#5d8493':'#ae713e',dark=gold?'#8f4b1b':silver?'#36566e':wall?'#293d50':'#63391e';
  if(wall){round(c,-r,-r,r*2,r*2,9,dark);round(c,-r+2,-r+2,r*2-4,r*2-5,8,grad(c,-r,-r,r,r,[[0,light],[.4,mid],[1,dark]]));for(let i=-1;i<=1;i++)round(c,-r+6,-6+i*7,2*r-12,4,2,i===0?'#cce4ec':'#2f4e60');}
  else{
   circle(c,0,2,r+1,dark);const g=c.createRadialGradient(-r*.4,-r*.5,r*.12,0,0,r);[[0,light],[.45,mid],[1,dark]].forEach(([n,v])=>g.addColorStop(n,v));circle(c,0,0,r,g);
   c.strokeStyle=light;c.lineWidth=1.6;c.beginPath();c.arc(0,0,r-3,-2.9,-.3);c.stroke();
   if(gold){let points=[];for(let j=0;j<10;j++){let a=-Math.PI/2+j*Math.PI/5,R=j%2?5:11;points.push([Math.cos(a)*R,Math.sin(a)*R]);}poly(c,points,'#fff3b5');}
   else if(silver){poly(c,[[0,-13],[11,-8],[10,3],[0,11],[-10,3],[-11,-8]],'#e6faff');poly(c,[[0,-10],[8,-6],[7,1],[0,7],[-7,1],[-8,-6]],'#3f759f');}
   else {stroke(c,-10,-10,10,10,dark,4);stroke(c,-10,10,10,-10,dark,4);}
  }

 }
 c.restore();
}
root.YArt={arena,body};
})(globalThis);


