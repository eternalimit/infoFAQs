(async function(){'use strict';
const C=window.Crease,canvas=document.getElementById('game'),ctx=canvas.getContext('2d'),$=id=>document.getElementById(id);
let w,seed='CREASE-01',loaded=false,store;
try{
 store=await CreaseStorage.IndexedWorldStore.open();
 let legacy;try{legacy=localStorage;}catch{}const meta=await store.migrate(legacy);
 if(meta){seed=meta.seed;loaded=true;}
 const ox=meta?.ox??0,oy=meta?.oy??0,initial=[];
 // Only the nine active chunks are hydrated on launch. No full database scan.
 await Promise.all(Array.from({length:9},async(_,i)=>{const k=C.key(ox+i%3-1,oy+Math.floor(i/3)-1),v=await store.chunk(seed,k);if(v!==null)initial.push([k,v]);}));
 w=new C.World(seed,meta?{...meta,chunks:initial}:null,{managed:true});
}catch(e){
 $('overlayTitle').textContent='World storage unavailable';$('overlayText').textContent='Your original save has been preserved. '+e.message;
 $('resume').hidden=false;$('resume').textContent='Retry';$('resume').onclick=()=>location.reload();return;
}
let worker,token=0,storageProblem=null,saving=null,saveAgain=false,savedCount=0,lastSaved=null;
async function finishChunk(chunk){
 const k=C.key(chunk.cx,chunk.cy);
 try{let value=w.dirty.has(k)?w.dirty.get(k):await store.chunk(seed,k);w.offer(chunk,value);w.plan();}
 catch(e){w.pending.delete(k);storageFailure(e);}
}
try{worker=new Worker('generator-worker.js');worker.onmessage=e=>{finishChunk(e.data.chunk);};worker.onerror=()=>{worker.terminate();worker=null;w.pending.clear();w.plan();};}catch{}
w.request=(x,y)=>{if(worker)worker.postMessage({seed,x,y,token:++token});else setTimeout(()=>finishChunk(C.generate(seed,x,y)),0);};
let W=0,H=0,DPR=1,zoom=1,paused=false,debug=false,frame=0,prevShift=0,last=0,acc=0,uiAt=0,touched=false,particles=[],fps=60;
const keys=new Set();let mouse={x:0,y:0,down:false,seen:false},move=null,aim=null;
const palette=[['#14292e','#213f43','#1a3338'],['#232d36','#3a4758','#2d3944'],['#302d29','#50463a','#3b352e'],['#1e3034','#31494b','#273d40']];
const colors={wall:'#718e91',crate:'#c09361',barrel:'#e36b5b',target:'#e8bd62',armored:'#a3d2d9',striker:'#83e7b5'};
const marker=$('map');for(let i=0;i<49;i++)marker.appendChild(document.createElement('span'));
function resize(){W=innerWidth;H=innerHeight;DPR=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);zoom=Math.min(1.25,Math.max(.56,Math.min(W,H)/600));}
addEventListener('resize',resize);resize();
function storageFailure(e){
 storageProblem=e;w.storageBlocked=true;paused=true;mouse.down=false;move=aim=null;hideSticks();keys.clear();
 $('overlayTitle').textContent='Storage unavailable';$('overlayText').textContent='Progress is held in memory. Free browser storage or retry without closing this page.';
 $('resume').hidden=false;$('resume').textContent='Retry save';$('overlay').classList.add('show');
 console.warn('Crease storage error:',e.message);
}
function save(manual=false){
 if(saving){saveAgain=true;return saving.then(ok=>{if(manual&&ok)notice('World saved');return ok;});}
 saving=(async()=>{do{
  saveAgain=false;let cp;
  // A body leaving the live window waits for its destination's existing record.
  // Never commit the source removal without the matching destination addition.
  for(let i=0;i<120;i++){w.stream();cp=w.checkpoint();if(cp)break;await new Promise(r=>setTimeout(r,25));}
  if(!cp)throw Error('Pending chunk could not be read');
  await store.commit(cp.meta,cp.changes);w.ack(cp.changes);savedCount++;lastSaved=cp.meta;
 }while(saveAgain);return true;})().catch(e=>{storageFailure(e);return false;}).finally(()=>{saving=null;});
 return saving.then(ok=>{if(manual&&ok)notice('World saved');return ok;});
}
let timer;function notice(text){$('status').textContent=text;$('status').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('status').classList.remove('show'),1900);}
function closeHint(){if(!touched){touched=true;$('hint').style.opacity='0';}}
async function pause(){
 paused=true;mouse.down=false;move=aim=null;hideSticks();keys.clear();
 $('overlayTitle').textContent=w.hull<=0?'Ship disabled':'Paused';$('overlayText').textContent='Saving world…';
 $('resume').hidden=false;$('resume').disabled=true;$('resume').textContent=w.hull<=0?'Recover ship':'Resume';$('overlay').classList.add('show');
 const stored=await save();$('resume').disabled=false;
 if(stored&&!storageProblem)$('overlayText').textContent=w.hull<=0?'Recover your ship in the same world. You keep your exploration and 75% of salvage.':'Your world is saved on this device.';
}
async function resume(){
 if(storageProblem){w.storageBlocked=false;storageProblem=null;w.plan();if(!await save(true)||storageProblem)return;}
 if(w.hull<=0)w.respawn();paused=false;acc=0;last=0;$('overlay').classList.remove('show');
}
$('resume').onclick=resume;$('pause').onclick=pause;$('debug').onclick=()=>{debug=!debug;$('debug').textContent=debug?'Hide grid':'Grid';};
$('save').onclick=()=>save(true);$('repair').onclick=()=>{if(w.repair())notice('Hull repaired +30');};
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.key==='Escape'){paused?resume():pause();return;}keys.add(e.key.toLowerCase());closeHint();});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>{keys.clear();mouse.down=false;move=aim=null;hideSticks();});
function showStick(id,stick,x,y){const el=$(id);el.style.left=stick.x+'px';el.style.top=stick.y+'px';el.classList.add('show');let dx=x-stick.x,dy=y-stick.y,mag=Math.max(1,Math.hypot(dx,dy)/40);el.firstElementChild.style.transform='translate(-50%,-50%) translate('+dx/mag+'px,'+dy/mag+'px)';}
function hideSticks(){$('moveStick').classList.remove('show');$('aimStick').classList.remove('show');}
canvas.onpointerdown=e=>{if(paused)return;e.preventDefault();try{canvas.setPointerCapture(e.pointerId);}catch{}closeHint();if(e.pointerType==='mouse'){mouse={x:e.clientX,y:e.clientY,down:true,seen:true};return;}
 const s={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};if(e.clientX<W/2&&!move){move=s;showStick('moveStick',s,s.x,s.y);}else if(!aim){aim=s;showStick('aimStick',s,s.x,s.y);}};
canvas.onpointermove=e=>{if(e.pointerType==='mouse'){mouse.x=e.clientX;mouse.y=e.clientY;mouse.seen=true;return;}for(const s of [move,aim])if(s?.id===e.pointerId){s.dx=e.clientX-s.x;s.dy=e.clientY-s.y;showStick(s===move?'moveStick':'aimStick',s,e.clientX,e.clientY);}};
function release(e){if(e.pointerType==='mouse')mouse.down=false;if(move?.id===e.pointerId){move=null;$('moveStick').classList.remove('show');}if(aim?.id===e.pointerId){aim=null;$('aimStick').classList.remove('show');}}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
canvas.oncontextmenu=e=>e.preventDefault();
function control(){let x=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),y=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);if(move){x=move.dx/38;y=move.dy/38;}let angle,fire=mouse.down||!!aim||keys.has(' ');
 if(aim){if(Math.hypot(aim.dx,aim.dy)>6)angle=Math.atan2(aim.dy,aim.dx);else{let target=w.engine.bodies.filter(b=>b.kind==='drone').sort((a,b)=>Math.hypot(a.x-w.player.x,a.y-w.player.y)-Math.hypot(b.x-w.player.x,b.y-w.player.y))[0];angle=target?Math.atan2(target.y-w.player.y,target.x-w.player.x):w.player.angle;}}
 else if(mouse.seen)angle=Math.atan2(mouse.y-H/2,mouse.x-W/2);
 return {x,y,angle,fire};}
const sx=x=>(x-w.player.x)*zoom+W/2,sy=y=>(y-w.player.y)*zoom+H/2;
function circle(x,y,r,fill,stroke,line=1){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}}
function polygon(n,r,rot=0){ctx.beginPath();for(let i=0;i<n;i++){let a=rot+i*Math.PI*2/n;let x=Math.cos(a)*r,y=Math.sin(a)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();}
function background(){
 ctx.fillStyle='#101b20';ctx.fillRect(0,0,W,H);
 const left=Math.floor((w.player.x-W/(2*zoom))/C.SIZE),right=Math.floor((w.player.x+W/(2*zoom))/C.SIZE),top=Math.floor((w.player.y-H/(2*zoom))/C.SIZE),bottom=Math.floor((w.player.y+H/(2*zoom))/C.SIZE);
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
  const gx=w.ox+x,gy=w.oy+y,k=C.key(gx,gy),biome=w.active.get(k)??w.prepared.get(k)?.biome??(C.hash(seed+'|'+k)%4),p=palette[biome],px=sx(x*C.SIZE),py=sy(y*C.SIZE),s=C.SIZE*zoom;
  ctx.fillStyle=p[0];ctx.fillRect(px,py,s+1,s+1);
  let r=C.hash(seed+'|texture|'+k);for(let i=0;i<17;i++){r=(Math.imul(r,1664525)+1013904223)>>>0;let dx=(r%1000)/1000*s;r=(Math.imul(r,1664525)+1013904223)>>>0;let dy=(r%1000)/1000*s;circle(px+dx,py+dy,Math.max(1,zoom*((r%11)+1)*.33),p[1]);}
  ctx.strokeStyle=debug?'#6abfa461':p[2];ctx.lineWidth=debug?1.5:1;ctx.strokeRect(px+.5,py+.5,s,s);
  if(debug){ctx.font='12px system-ui';ctx.fillStyle='#a3d3be';ctx.fillText(k,px+8,py+17);}
 }
}
function drawBody(b){let x=sx(b.x),y=sy(b.y),r=b.r*zoom;if(x<-r*3||x>W+r*3||y<-r*3||y>H+r*3)return;
 ctx.save();ctx.translate(x,y);ctx.scale(zoom,zoom);
 if(b.kind==='projectile'){ctx.rotate(Math.atan2(b.vy,b.vx));ctx.shadowColor='#91ffd3';ctx.shadowBlur=10;ctx.fillStyle='#b8ffe5';ctx.fillRect(-12,-2,19,4);ctx.restore();return;}
 if(b.kind==='player'){circle(0,0,27,'#0d1e24c0','#7fe6ba70',1.5);ctx.rotate(b.angle);ctx.shadowColor='#6bf8b1';ctx.shadowBlur=8;
  ctx.fillStyle=w.invulnerable>0&&Math.floor(w.time*16)%2===0?'#e9eee8':'#abf3ce';ctx.beginPath();ctx.moveTo(23,0);ctx.lineTo(-10,-12);ctx.lineTo(-6,0);ctx.lineTo(-10,12);ctx.closePath();ctx.fill();
  ctx.shadowBlur=0;ctx.fillStyle='#183c40';ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(-8,-5);ctx.lineTo(-8,5);ctx.closePath();ctx.fill();
  if(Math.hypot(b.vx,b.vy)>30){ctx.fillStyle='#f0c67a';ctx.beginPath();ctx.moveTo(-11,-4);ctx.lineTo(-23-Math.random()*7,0);ctx.lineTo(-11,4);ctx.fill();}ctx.restore();return;}
 ctx.rotate(b.kind==='drone'?Math.atan2(w.player.y-b.y,w.player.x-b.x):b.angle);
 ctx.fillStyle='#0003';circle(3,5,b.r+2,'#0005');
 if(b.type==='wall'){ctx.fillStyle='#719196';polygon(6,b.r,.2);ctx.fill();ctx.strokeStyle='#a1b8b6';ctx.lineWidth=1.4;ctx.stroke();polygon(6,b.r*.64,.2);ctx.fillStyle='#3c565a';ctx.fill();}
 else if(b.type==='crate'){ctx.fillStyle='#9f7952';ctx.fillRect(-15,-15,30,30);ctx.strokeStyle='#d0aa78';ctx.lineWidth=2;ctx.strokeRect(-15,-15,30,30);ctx.beginPath();ctx.moveTo(-14,-14);ctx.lineTo(14,14);ctx.moveTo(14,-14);ctx.lineTo(-14,14);ctx.stroke();}
 else if(b.type==='barrel'){circle(0,0,b.r,'#983f3b','#fc977b',2);circle(0,0,b.r*.55,'#b85a4d','#f6a58a',2);ctx.fillStyle='#f9ba93';ctx.fillRect(-9,-2,18,4);}
 else {const col=colors[b.type];ctx.fillStyle=col;polygon(b.type==='armored'?6:4,b.r,.78);ctx.fill();circle(0,0,b.r*.56,'#283b3c');circle(5,0,5,b.type==='armored'?'#a3f1f0':'#ffdc97');if(b.hp>1)circle(0,0,b.r+4,null,'#a7e3e873',1.8);}
 ctx.restore();
}
function consume(events){for(const e of events){if(e.kind!=='break'&&e.kind!=='blast'&&e.kind!=='hit'&&e.kind!=='armor')continue;
 const [gx,gy]=[w.ox+e.x/C.SIZE,w.oy+e.y/C.SIZE];let n=e.kind==='blast'?18:e.kind==='break'?9:3;
 for(let i=0;i<n&&particles.length<240;i++){let a=Math.random()*Math.PI*2,s=20+Math.random()*180;particles.push({gx,gy,vx:Math.cos(a)*s/C.SIZE,vy:Math.sin(a)*s/C.SIZE,life:.3+Math.random()*.35,max:.65,color:e.kind==='blast'?'#ffbc74':colors[e.type]||'#d2f4dd'});}}
}
function draw(dt){ctx.setTransform(DPR,0,0,DPR,0,0);background();for(const b of w.engine.bodies)if(b.kind!=='player')drawBody(b);
 for(const p of particles){p.life-=dt;p.gx+=p.vx*dt;p.gy+=p.vy*dt;ctx.globalAlpha=Math.max(0,p.life/p.max);circle(sx((p.gx-w.ox)*C.SIZE),sy((p.gy-w.oy)*C.SIZE),2.5,p.color);}ctx.globalAlpha=1;particles=particles.filter(p=>p.life>0);
 drawBody(w.player);}
function ui(){let s=w.stats;$('hull').textContent=w.hull+'%';$('meter').style.width=w.hull+'%';$('salvage').textContent=w.salvage;$('distance').textContent=Math.floor(w.distance/10)+' m';$('coords').textContent='Block '+w.ox+', '+w.oy;$('stream').textContent=w.active.size+' active · '+w.prepared.size+' prepared';$('perf').textContent=Math.round(fps)+' fps · '+w.engine.bodies.length+' objects · '+s.rebases+' shifts';if(w.streamWaiting)$('perf').textContent='Preparing next block…';$('repair').disabled=w.salvage<5||w.hull>=100;
 for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){let k=C.key(w.ox+dx,w.oy+dy),i=(dy+3)*7+dx+3;marker.children[i].className=dx===0&&dy===0?'center':w.active.has(k)?'live':w.prepared.has(k)?'ready':'';}}
function loop(now){let dt=last?Math.min(.10,(now-last)/1000):0;last=now;if(dt>0)fps=fps*.96+(1/dt)*.04;if(!paused){acc+=dt;let n=0;while(acc>=C.STEP&&n++<12){w.step(control());consume(w.engine.drain());acc-=C.STEP;if(w.hull<=0){pause();break;}}if(w.stats.rebases!==prevShift||Math.floor(w.time/5)!==frame){prevShift=w.stats.rebases;frame=Math.floor(w.time/5);save();}}
 draw(paused?0:dt);if(now-uiAt>120){uiAt=now;ui();}requestAnimationFrame(loop);}
addEventListener('pagehide',()=>save());document.addEventListener('visibilitychange',()=>{if(document.hidden){save();if(!paused)pause();}});
$('resume').hidden=false;$('overlay').classList.remove('show');if(loaded)notice('Saved world restored');w.plan();save();requestAnimationFrame(loop);
// Read-only diagnostics for repeatable automated tests.
window.creaseDiagnostics=()=>({seed:w.seed,ox:w.ox,oy:w.oy,hull:w.hull,salvage:w.salvage,distance:w.distance,active:w.active.size,prepared:w.prepared.size,objects:w.engine.bodies.length,cache:w.deltas.size,dirty:w.dirty.size,savedCount,lastSaved,storageProblem:storageProblem?.message||null,stats:{...w.stats},paused});
})();
