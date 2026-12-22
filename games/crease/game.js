/* No scrolling world, avatar, spaceship, or movement outside the crease. */
'use strict';
const W=CreaseWorld,S=CreaseStorage,$=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
let world,store,totals={},paused=false,warehouseOpen=false,problem=null,saveCount=0,lastSaved=null,saving=false,queued=false,revision=-1,aim=0,hold=false,lastShot=0,lastTime=0,acc=0,lastAuto=0,pending=[],effects=[],latestPackage=null,view={x:0,y:0,scale:1},width=1,height=1;
const sum=()=>Object.values(totals).reduce((a,b)=>a+b,0);
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);width=r.width;height=r.height;canvas.width=Math.max(1,Math.round(width*d));canvas.height=Math.max(1,Math.round(height*d));ctx.setTransform(d,0,0,d,0,0);view={x:width/2,y:height/2,scale:Math.min(width,height)*.42/W.RADIUS};}
new ResizeObserver(resize).observe(canvas);resize();
function fail(e){problem=String(e.message||e);paused=true;hold=false;$('problem').textContent='Storage stopped: '+problem;$('saveState').textContent='Progress not saved. Reload to recover last committed wave.';update();}
function update(){if(!world)return;$('wave').textContent=world.s.wave;$('remaining').textContent=world.s.phase==='active'?world.remaining:'—';$('stock').textContent=sum();$('phaseLabel').textContent=paused?'Paused':world.s.phase==='active'?'Crease active':'World approaching';$('phaseDetail').textContent=world.s.phase==='active'?world.current.name:'· '+Math.round(world.s.radius-W.RADIUS)+' units to crease';$('fire').disabled=paused||warehouseOpen||!world.canFire||!!problem;$('pause').disabled=!!problem;$('pause').textContent=paused?'Resume':'Pause';$('warehouse').disabled=!!problem;}
function save(){
 if(!world||!store||problem)return Promise.resolve();
 if(saving){queued=true;return saving;}
 pending.push(...world.takeEvents());const events=pending.slice(),state={...world.snapshot(),revision:revision+1};
 $('saveState').textContent='Saving account…';
 const work=(async()=>{try{const r=await store.commit(state,events);pending.splice(0,events.length);revision=state.revision;lastSaved=state;saveCount++;totals=r.totals;$('saveState').textContent='Saved to this device';update();}catch(e){fail(e);}})();
 saving=work;return work.finally(()=>{saving=false;if(queued&&!problem){queued=false;save();}});
}
async function settle(){await save();while(saving)await saving;}
function drawBody(type,x,y,r,alpha=1,hp=1,spin=0){
 ctx.save();ctx.translate(x,y);ctx.rotate(spin);ctx.globalAlpha=alpha;ctx.lineWidth=2.2;ctx.strokeStyle='#b4c9c6';
 if(type==='target'||type==='armored'){ctx.fillStyle=type==='armored'?'#a4c5d5':'#e7ba58';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle=type==='armored'?'#e1f6ff':'#ffde91';ctx.stroke();ctx.strokeStyle='#29383c';ctx.beginPath();ctx.arc(0,0,r*.57,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(0,0,r*.22,0,Math.PI*2);ctx.fillStyle='#34484b';ctx.fill();if(type==='armored'&&hp>1){ctx.strokeStyle='#d8f1f0';ctx.lineWidth=3;ctx.strokeRect(-r*.72,-r*.72,r*1.44,r*1.44);}}
 else if(type==='crate'){ctx.fillStyle='#aa8050';ctx.fillRect(-r*.78,-r*.78,r*1.56,r*1.56);ctx.strokeStyle='#efc88f';ctx.strokeRect(-r*.78,-r*.78,r*1.56,r*1.56);ctx.beginPath();ctx.moveTo(-r*.7,-r*.7);ctx.lineTo(r*.7,r*.7);ctx.moveTo(r*.7,-r*.7);ctx.lineTo(-r*.7,r*.7);ctx.stroke();}
 else if(type==='barrel'){ctx.fillStyle='#c95546';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f2a88b';ctx.stroke();ctx.fillStyle='#442c29';ctx.fillRect(-r*.78,-r*.2,r*1.56,r*.4);ctx.strokeStyle='#edc36c';ctx.beginPath();ctx.moveTo(-r*.35,-r*.55);ctx.lineTo(r*.35,r*.55);ctx.moveTo(r*.35,-r*.55);ctx.lineTo(-r*.35,r*.55);ctx.stroke();}
 else if(type==='wall'){ctx.fillStyle='#81989e';ctx.fillRect(-r*.76,-r*.76,r*1.52,r*1.52);ctx.strokeStyle='#c4d1d4';ctx.strokeRect(-r*.76,-r*.76,r*1.52,r*1.52);ctx.beginPath();ctx.moveTo(-r*.6,r*.5);ctx.lineTo(r*.5,-r*.6);ctx.stroke();}
 else{ctx.fillStyle='#87e6dc';ctx.shadowBlur=14;ctx.shadowColor='#87e6dc';ctx.beginPath();ctx.arc(0,0,r*.72,0,Math.PI*2);ctx.fill();}ctx.restore();
}
function circle(cx,cy,r,color,line=1,dash=[]){ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=line;ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
function render(){
 ctx.clearRect(0,0,width,height);if(!world)return;
 ctx.save();ctx.translate(view.x,view.y);ctx.scale(view.scale,view.scale);ctx.translate(-W.CENTER,-W.CENTER);
 const c=W.CENTER,r=W.RADIUS;
 ctx.fillStyle='#1c2b31';ctx.beginPath();ctx.arc(c,c,r,0,Math.PI*2);ctx.fill();
 for(let i=1;i<4;i++)circle(c,c,r*i/4,'#34484e',1,[4,10]);
 for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.strokeStyle='#2e4248';ctx.lineWidth=1;ctx.moveTo(c+Math.cos(a)*75,c+Math.sin(a)*75);ctx.lineTo(c+Math.cos(a)*r,c+Math.sin(a)*r);ctx.stroke();}
 circle(c,c,r+3,'#b6d8ad',6);circle(c,c,r-8,'#608b7b',2,[9,10]);
 const base=world.s.phase==='active'?r+150:world.s.radius;
 for(let i=world.prepared.length-1;i>=0;i--){
  if(i===0&&world.s.phase==='active')continue;
  const rec=world.prepared[i],rad=base+(world.s.phase==='active'?i-1:i)*150;
  circle(c,c,rad,i===0?'#b8e2a5':'#58726c',i===0?4:2,[12,7]);
  for(const item of rec.items){const p=W.located(item,rad);drawBody(item.type,p.x,p.y,item.offset,i===0?.9:.35);}
 }
 for(const b of world.engine.bodies)drawBody(b.type,b.x,b.y,b.r,1,b.hp,b.angle);
 for(const e of effects){const a=1-e.age/.5;if(a<=0)continue;circle(e.x,e.y,(e.kind==='blast'?132:60)*(1-a)+12,'rgba(246,201,115,'+a+')',4);}
 ctx.save();ctx.translate(c,c);ctx.rotate(aim);
 ctx.strokeStyle='#a9e5cf';ctx.lineWidth=3;ctx.setLineDash([9,12]);ctx.beginPath();ctx.moveTo(43,0);ctx.lineTo(r-30,0);ctx.stroke();ctx.setLineDash([]);
 ctx.fillStyle='#556c72';ctx.strokeStyle='#afc1c1';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,32,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#d4e1d7';ctx.fillRect(0,-12,47,24);ctx.strokeStyle='#849b9b';ctx.strokeRect(0,-12,47,24);ctx.fillStyle='#233337';ctx.fillRect(39,-9,8,18);ctx.restore();
 ctx.restore();
}
function shoot(now=performance.now()){if(paused||warehouseOpen||problem||!world?.canFire)return false;if(now-lastShot<170)return false;if(world.fire(aim)){lastShot=now;return true;}return false;}
function aimAt(e){const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left-view.x,y=e.clientY-rect.top-view.y;if(Math.hypot(x,y)>5)aim=Math.atan2(y,x);}
canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();aimAt(e);hold=true;try{canvas.setPointerCapture(e.pointerId);}catch{}shoot();});
canvas.addEventListener('pointermove',e=>{if(hold||e.pointerType==='mouse')aimAt(e);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{hold=false;});
$('fire').addEventListener('click',()=>shoot());document.addEventListener('keydown',e=>{if(e.code==='Space'&&!warehouseOpen){e.preventDefault();shoot();}if(e.code==='ArrowLeft')aim-=.08;if(e.code==='ArrowRight')aim+=.08;});
$('pause').onclick=async()=>{paused=!paused;hold=false;update();if(paused)await settle();};
async function showInventory(){
 $('bins').replaceChildren();for(const material of Object.values(W.MATERIAL)){const label=document.createElement('span'),value=document.createElement('b');label.textContent=material;value.textContent=String(totals[material]||0);$('bins').append(label,value);}
 const rows=await store.latest(),trace=$('trace');trace.replaceChildren();latestPackage=null;
 if(!rows.length){trace.textContent='No destruction receipts yet.';}else for(const [i,e] of rows.entries()){const t=await store.trace(e.id),p=document.createElement('p');p.textContent='Wave '+e.wave+' · '+t.row.material+' · '+t.package.quantity+' unit · '+t.package.bin+'\nSource: '+e.entity+' · '+t.movements.map(m=>m.kind).join(' → ');const details=document.createElement('details'),summary=document.createElement('summary'),code=document.createElement('p');summary.textContent='Package / event identity';code.textContent=t.package.id;details.append(summary,code);trace.append(p,details);if(!latestPackage&&t.package.bin==='RECEIVING')latestPackage=t.package;}
 $('putAway').disabled=!latestPackage;
}
$('warehouse').onclick=async()=>{warehouseOpen=true;hold=false;$('warehouseDialog').showModal();update();try{await settle();await showInventory();}catch(e){fail(e);}};
$('putAway').onclick=async()=>{try{if(!latestPackage)return;await store.movePackage(latestPackage.id,'STOCK','putaway');await showInventory();}catch(e){fail(e);}};
$('closeWarehouse').onclick=()=>$('warehouseDialog').close();$('warehouseDialog').addEventListener('close',()=>{warehouseOpen=false;update();});
function frame(now){
 const elapsed=lastTime?Math.min(.05,(now-lastTime)/1000):0;lastTime=now;
 if(world&&!paused&&!warehouseOpen&&!problem){
  if(hold)shoot(now);acc+=elapsed;let changed=false;while(acc>=W.DT){world.advance();acc-=W.DT;}
  if(world.pending.length){pending.push(...world.takeEvents());changed=true;}
  effects.push(...world.takeEffects().map(e=>({...e,age:0})));effects=effects.filter(e=>(e.age+=elapsed)<.5);
  if(changed||now-lastAuto>2000){lastAuto=now;save();}
  update();
 }
 render();requestAnimationFrame(frame);
}
function workerPrepare(state){return new Promise(resolve=>{let worker;try{worker=new Worker('generator-worker.js');let finished=false;const finish=recipes=>{if(finished)return;finished=true;worker.terminate();resolve(recipes||W.prepare(state.seed,state.wave));};worker.onmessage=e=>finish(e.data.recipes);worker.onerror=()=>finish();setTimeout(()=>finish(),1500);worker.postMessage({request:1,seed:state.seed,wave:state.wave});}catch{resolve(W.prepare(state.seed,state.wave));}});}
window.creaseDiagnostics=()=>world?{wave:world.s.wave,seed:world.s.seed,runId:world.s.runId,phase:world.s.phase,radius:world.s.radius,remaining:world.remaining,prepared:world.prepared.length,bodyCount:world.engine.bodies.length,shots:world.s.shots,stock:sum(),savedCount:saveCount,lastSaved,problem,center:{x:W.CENTER,y:W.CENTER},screen:{...view},targets:world.engine.bodies.filter(b=>Object.hasOwn(W.MATERIAL,b.type)).map(b=>({x:b.x,y:b.y,type:b.type,hp:b.hp})),pending:pending.length}:null;
(async()=>{try{store=await S.ZoneStore.open();let state=await store.checkpoint();if(!state){const id=crypto.randomUUID();state=W.initial(id,id);}else revision=state.revision;totals=await store.totals();world=new W.World(state,await workerPrepare(state));aim=world.current.items.find(e=>Object.hasOwn(W.MATERIAL,e.type))?.theta||0;await save();update();}catch(e){fail(e);}})();
document.addEventListener('visibilitychange',()=>{if(document.hidden){hold=false;save();}});requestAnimationFrame(frame);
