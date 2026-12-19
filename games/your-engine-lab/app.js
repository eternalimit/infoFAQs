'use strict';
const {Engine,TYPES,isTarget,clamp,levelFor,LEVEL_COUNT,THEMES}=YEngine, $=id=>document.getElementById(id), canvas=$('arena'), c=canvas.getContext('2d'), W=960,H=560, origin={x:105,y:315};
const scene=(type,x,y)=>({type,x,y});
const KEY='your-engine-lab-campaign-v2';
let records={};try{const raw=JSON.parse(localStorage.getItem(KEY)||'{}');for(let n=1;n<=LEVEL_COUNT;n++){if(!Number.isInteger(raw[n])||raw[n]<1||raw[n]>3)break;records[n]=raw[n];}}catch{}
const unlocked=()=>Math.min(LEVEL_COUNT,Object.keys(records).length+1);
let engine=new Engine(W,H), level=1, current=levelFor(1), practice=false, mode='play', custom=false, testing=false, layout=[], history=[], tool='target', shots=0,total=0,best=0,aim=null,angle=0,power=1,busy=false,rest=0,outcome=false,particles=[],ripples=[],texts=[],shake=0,sound=false,audio,trail=[],last=performance.now(),acc=0, time=0, lastHit=0, shotState='ready';
let rush=null,townJobs=new Map(),townWorking=false,townHits=0,townEpoch=0,townChoices={};
const townDeps=()=>({Y:window.YCI,C:window.Customer,G:window.FACTORY,Skills:window.FactorySkills,Shop:window.SHOP});
const activeTown=()=>mode==='town';
const activeRush=()=>mode==='rush';
const ready=()=>activeRush()?rush.ready:!busy&&!townWorking&&!outcome;
const clone=x=>JSON.parse(JSON.stringify(x));
function status(msg){$('status').textContent=msg;}
function tone(freq=250,ms=.08,vol=.09){if(!sound)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();let o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(freq*.65,audio.currentTime+ms);g.gain.setValueAtTime(vol,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+ms);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+ms);}catch{}}
function counters(){
 $('targetCaption').textContent=activeRush()?'SCORE':activeTown()?'JOBS':'CRATES';
 $('shotsCaption').textContent=activeRush()?'WAVE':activeTown()?'COMPLETE':'SHOTS';
 $('comboCaption').textContent=activeTown()?'READY':'CHAIN';
 $('targets').textContent=activeRush()?rush.points.toLocaleString():activeTown()?townJobs.size+' available':engine.score+' / '+total;
 $('shots').textContent=activeRush()?rush.wave:activeTown()?townHits:shots;
 $('combo').textContent=activeTown()?(townWorking?'…':busy?'WAIT':'GO'):'×'+Math.max(1,best);
}
function init(data){engine.reset(data);total=engine.remaining;shots=custom?6:current.shots;best=0;aim=null;angle=0;power=1;busy=false;shotState="ready";rest=0;outcome=false;acc=0;particles=[];ripples=[];texts=[];trail=[];shake=0;$('overlay').hidden=true;counters();status(mode==='build'?'Tap a clear tile to place an object.':'Ready to launch.');}
function updateHeader(){
 $('saveNote').textContent=activeRush()?'Rush score lasts for this run':activeTown()?'Town actions saved on this device':'Progress saved on this device';
 $('rush').setAttribute('aria-pressed',activeRush());$('town').setAttribute('aria-pressed',activeTown());$('townPanel').hidden=!activeTown();
 $('previous').parentElement.hidden=activeRush()||activeTown();
 if(activeRush()||activeTown()){
  $('play').setAttribute('aria-pressed','false');$('build').setAttribute('aria-pressed','false');$('playTools').hidden=activeTown();$('editorTools').hidden=true;
  $('title').textContent=activeRush()?'Endless Rush':'Town deliveries';
  $('levelLabel').textContent=activeRush()?'ENDLESS ARCADE':'YOUR.ZONE · LIVE GAME SAVES';
  $('hint').textContent=activeRush()?'Keep launching. Clear a wave and the next arrives automatically.':'Aim at a district to complete its next assignment.';
  $('chapterLabel').textContent=activeRush()?current.title+' · Unlimited launches':'Four operating districts · Town Hall';
  $('sceneTip').textContent=activeRush()?'PULL • RELEASE • REPEAT':'AIM AT A DISTRICT';
  return;
 }
 $('play').setAttribute('aria-pressed',mode==='play');$('build').setAttribute('aria-pressed',mode==='build');$('playTools').hidden=mode!=='play';$('editorTools').hidden=mode!=='build';
 $('title').textContent=mode==='build'?'World editor':custom?'Custom yard':current.name;
 $('levelLabel').textContent=mode==='build'?'BUILD MODE':custom?'YOUR CREATION':(practice?'PRACTICE · ':'')+'LEVEL '+level.toLocaleString()+' / 10,000';
 $('hint').textContent=mode==='build'?'Place objects, then test your world.':custom?'Clear every gold and armored crate.':current.hint;
 $('sceneTip').textContent=mode==='build'?'TAP TO PLACE':'PULL • AIM • RELEASE';
 $('previous').disabled=custom||level<=1;$('next').disabled=custom||level>=LEVEL_COUNT||(!practice&&level>=unlocked());
 $('chapterLabel').textContent=current.title+' · Chapter '+current.chapter+' / 100 · '+Object.keys(records).length.toLocaleString()+' cleared';
}
function playLevel(n,p=false){if(townWorking)return;if(!Number.isInteger(n)||n<1||n>LEVEL_COUNT||(!p&&n>unlocked()))return;townEpoch++;rush=null;engine=new Engine(W,H);level=n;practice=p;current=levelFor(n);mode='play';custom=false;testing=false;layout=clone(current.objects);init(layout);updateHeader();}
const modal=$('levelMap'), chapter=$('chapter'), practiceToggle=$('practiceMode');
for(let i=1;i<=100;i++){let opt=document.createElement('option');opt.value=i;opt.textContent='Chapter '+i+' · '+THEMES[Math.floor((i-1)/10)][0];chapter.append(opt);}
function renderMap(){let first=(Number(chapter.value)-1)*100+1;let grid=$('mapGrid');grid.replaceChildren();for(let n=first;n<first+100;n++){let b=document.createElement('button');b.className='levelTile';b.textContent=n.toLocaleString();b.title=levelFor(n).name;if(n%10===0)b.classList.add('mastery');b.disabled=!practiceToggle.checked&&n>unlocked();if(records[n]){b.classList.add('cleared');b.textContent+=' ✦'.repeat(records[n]);}if(n===level)b.setAttribute('aria-current','true');b.onclick=()=>{modal.close();playLevel(n,practiceToggle.checked);};grid.append(b);} $('mapProgress').textContent=Object.keys(records).length.toLocaleString()+' / 10,000 completed';}
$('mapOpen').onclick=()=>{chapter.value=current.chapter;practiceToggle.checked=practice;renderMap();modal.showModal();};$('mapClose').onclick=()=>modal.close();chapter.onchange=renderMap;practiceToggle.onchange=renderMap;
function buildMode(){if(townWorking)return;if(mode==='build')return;if(activeTown()||activeRush()){townEpoch++;engine=new Engine(W,H);current=levelFor(level);layout=clone(current.objects);rush=null;}mode='build';custom=true;testing=false;layout=clone(layout);history=[];init(layout);updateHeader();}
function playCustom(){if(!layout.some(x=>isTarget(x.type))){status('Place at least one gold target before testing.');return;}mode='play';custom=true;testing=true;init(layout);updateHeader();}
function startRush(){
 if(townWorking)return;townEpoch++;mode='rush';custom=false;testing=false;rush=new YRush.Rush();current=levelFor(rush.level);engine=rush.engine;
 total=rush.total;best=0;shots=0;aim=null;busy=false;outcome=false;acc=0;particles=[];ripples=[];texts=[];trail=[];shake=0;$('overlay').hidden=true;
 counters();status('Launch again as soon as the loading ring lights up.');updateHeader();
}
function refreshTown(){
 if(!activeTown())return;
 engine=new Engine(W,H);townJobs=new Map();const panel=$('townJobs');panel.replaceChildren();
 let jobs=[];
 try{jobs=YTown.getJobs(CompanyHQ,localStorage,townDeps(),townChoices);}catch(e){$('townReceipt').textContent=e.message;}
 for(const job of jobs){
  const div=document.createElement('div');div.className='jobCard';const icon=document.createElement('span');icon.className='jobIcon';icon.textContent=job.icon;
  const label=document.createElement('strong');label.textContent=job.name;
  const action=document.createElement(job.choices?.length>1?'select':'small');
  if(job.choices?.length>1){action.setAttribute('aria-label',job.name+' assignment');for(const a of job.choices){const option=document.createElement('option');option.value=a.id;option.textContent=a.label;action.append(option);}action.value=job.id;action.onchange=()=>{if(busy||townWorking)return;townChoices[job.loc]=action.value;refreshTown();};}else action.textContent=job.label||job.error||'No work';
  div.append(icon,label,action);if(job.facts?.length){const f=document.createElement('small');f.className='jobFacts';f.textContent=job.facts.slice(0,3).map(x=>x.join(' ')).join(' · ');div.append(f);}panel.append(div);
  if(job.id){const body=engine.add('target',job.x,job.y);body.job=job;townJobs.set(body.id,job);}
 }
 const books=$('companyBooks');books.replaceChildren();
 try{
  const s=CompanyHQ.worldScene(k=>localStorage.getItem(k),'company',townDeps());
  const summary=document.createElement('span');summary.textContent=s.facts.filter(f=>['Cash','Net income'].includes(f[0])).map(f=>f.join(' ')).join(' · ');books.append(summary);
  // Transfers remain explicit in the canonical Town Hall, never automatic arcade rewards.
  for(const a of s.actions.filter(a=>a.id.startsWith('capital:'))){let link=document.createElement('a');link.href='/yci/company/?office=1';link.textContent=a.label+' ↗';books.append(link);}
 }catch(e){const msg=document.createElement('span');msg.textContent='Town Hall: '+e.message;books.append(msg);}
 total=townJobs.size;busy=false;outcome=false;aim=null;acc=0;trail=[];counters();status(total?'Pull and release toward an assignment.':'All available assignments are complete. Visit Town Hall.');
}
function startTown(){
 if(townWorking)return;townEpoch++;rush=null;mode='town';custom=false;testing=false;current=levelFor(1);townHits=0;townChoices={};townWorking=false;particles=[];texts=[];ripples=[];shake=0;$('overlay').hidden=true;$('townReceipt').textContent='No arcade points or cash are transferred.';refreshTown();updateHeader();
}
async function resolveTown(events,refresh=false){
 const hits=events.filter(e=>e.kind==='break'&&townJobs.has(e.id)).map(e=>townJobs.get(e.id));
 if(!hits.length&&!refresh)return;
 const epoch=townEpoch;townWorking=true;counters();
 for(const job of hits){
  if(epoch!==townEpoch)break;
  try{const result=await YTown.perform(CompanyHQ,localStorage,townDeps(),navigator.locks,job);if(epoch!==townEpoch)break;townHits++;delete townChoices[job.loc];$('townReceipt').textContent=job.name+' · '+result;status(result);tone(720,.16,.08);}
  catch(e){if(epoch===townEpoch)$('townReceipt').textContent=job.name+' · '+e.message;}
 }
 if(epoch!==townEpoch)return;
 townWorking=false;refreshTown();
}
function restart(){if(activeRush())return startRush();if(activeTown()){if(!townWorking)startTown();return;}init(layout);updateHeader();}
function fire(a,p){
 if(activeRush()){if(!rush.fire(a,p))return false;aim=null;tone(390,.12);counters();return true;}
 if(activeTown()){if(!ready()||!townJobs.size||p<.1)return false;engine.startShot(a,p);busy=true;document.querySelectorAll('#townJobs select').forEach(n=>n.disabled=true);shotState='active';aim=null;acc=0;status('Delivery launched!');counters();tone(390,.12);return true;}
 if(mode!=='play'||busy||outcome||!shots||p<.1)return false;engine.startShot(a,p);shots--;busy=true;shotState='active';rest=0;acc=0;trail=[];aim=null;status('Striker launched!');tone(390,.12);counters();return true;}
function finish(won){outcome=true;busy=false;let used=(custom?6:current.shots)-shots,stars=won?(used<=current.par?3:shots>=1?2:1):0;
 if(won&&!custom&&!practice&&level<=unlocked()){records[level]=Math.max(records[level]||0,stars);try{localStorage.setItem(KEY,JSON.stringify(records));}catch{}}
 $('overlay').hidden=false;$('stars').textContent=won?'✦ '.repeat(stars)+'◇ '.repeat(3-stars):'◇ ◇ ◇';
 $('resultTitle').textContent=won?(level===LEVEL_COUNT&&!custom&&!practice?'Campaign complete!':!custom&&level%100===0?'Chapter complete!':!custom&&level%10===0?'Mastery cleared!':'Yard cleared!'):'Out of shots';
 $('resultText').textContent=won?'Cleared '+total+' targets · best chain ×'+Math.max(1,best)+(practice?' · practice only':''):engine.score+' of '+total+' targets cleared. Try a different angle.';
 $('resultAction').textContent=custom?'Back to editor':won&&level<LEVEL_COUNT?'Next yard':won?'Play again':'Retry yard';status(won?'Yard cleared!':'Try a different angle.');updateHeader();if(won)tone(700,.25,.1);}
function pos(e){let r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};}
function validPlace(x,y){return x>=205&&x<=W-55&&y>=128&&y<=H-62&&layout.length<65&&!layout.some(b=>Math.hypot(b.x-x,b.y-y)<TYPES[b.type].r+TYPES[tool].r+5);}
function place(p){let x=Math.round(p.x/10)*10,y=Math.round(p.y/10)*10;if(tool==='erase'){let i=layout.findIndex(b=>Math.hypot(b.x-x,b.y-y)<34);if(i<0)return;history.push(clone(layout));layout.splice(i,1);}else{if(!validPlace(x,y)){status('Choose an empty tile, away from the launch area and rails.');return;}history.push(clone(layout));layout.push(scene(tool,x,y));}init(layout);status(tool==='erase'?'Object removed.':'Object placed.');tone(500,.06,.03);}
canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.focus({preventScroll:true});let p=pos(e);if(mode==='build'){place(p);return;}if(!ready()||Math.hypot(p.x-origin.x,p.y-origin.y)>110)return;canvas.setPointerCapture(e.pointerId);aim={start:p,x:p.x,y:p.y};});
canvas.addEventListener('pointermove',e=>{if(aim){let p=pos(e);aim.x=p.x;aim.y=p.y;}});
function release(e){if(!aim)return;let a=aim;aim=null;if(e.type==='pointercancel')return;let p=pos(e);let dx=a.start.x-p.x,dy=a.start.y-p.y,d=Math.hypot(dx,dy);if(d>8)fire(Math.atan2(dy,dx),clamp(d/85,.12,1));}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
canvas.addEventListener('keydown',e=>{if(mode==='build')return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')angle-=.025;if(e.key==='ArrowRight')angle+=.025;if(e.key==='ArrowUp')power=clamp(power+.1,.1,1);if(e.key==='ArrowDown')power=clamp(power-.1,.1,1);if(e.key===' ')fire(angle,power);});
$('play').onclick=()=>{if(custom||mode!=='play')playLevel(level,practice)};$('rush').onclick=()=>{if(!activeRush())startRush()};$('town').onclick=()=>{if(!activeTown())startTown()};$('build').onclick=buildMode;$('testPlay').onclick=playCustom;$('restart').onclick=restart;$('previous').onclick=()=>playLevel(level-1,practice);$('next').onclick=()=>playLevel(level+1,practice);$('retry').onclick=restart;$('resultAction').onclick=()=>custom?buildMode():playLevel(outcome&&engine.remaining===0&&level<LEVEL_COUNT?level+1:level,practice);$('sound').onclick=()=>{sound=!sound;$('sound').setAttribute('aria-pressed',sound);tone(500,.1)};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;document.querySelectorAll('[data-tool]').forEach(n=>n.setAttribute('aria-pressed',n===b));status(tool==='erase'?'Tap an object to erase it.':'Tap the yard to place a '+tool+'.');});
$('undo').onclick=()=>{if(history.length){layout=history.pop();init(layout);status('Last edit undone.');}else status('No more edits to undo.');};$('clear').onclick=()=>{history.push(clone(layout));layout=[];init(layout);status('Yard cleared. Undo to restore.');};
$('save').onclick=()=>{try{localStorage.setItem('your-engine-lab-yard-v1',JSON.stringify(layout));status('Custom yard saved on this device.');}catch{status('Storage unavailable.');}};
$('load').onclick=()=>{try{let data=JSON.parse(localStorage.getItem('your-engine-lab-yard-v1')||'null');if(!Array.isArray(data)||data.length>65||data.some(b=>!['target','armored','crate','wall','barrel'].includes(b.type)||!Number.isFinite(b.x)||!Number.isFinite(b.y)||b.x<205||b.x>W-55||b.y<128||b.y>H-62)){status('No valid saved yard.');return;}history.push(clone(layout));layout=data;init(layout);status('Saved yard loaded.');}catch{status('Unable to load the yard.');}};
function rr(x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
function fill(x,y,w,h,r,color){c.fillStyle=color;rr(x,y,w,h,r);c.fill();}
function line(x,y,X,Y,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
function text(s,x,y,color='#fff',size=14,align='center'){c.fillStyle=color;c.font='800 '+size+'px system-ui';c.textAlign=align;c.fillText(s,x,y);}
function circle(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
function background(){YArt.arena(c,current.theme,W,H);}
function body(b){YArt.body(c,b);}
function effects(events){for(let e of events){if(e.kind==='hit'){if(time-lastHit>.055){tone(180+e.impact*.28,.055,.035);lastHit=time;}shake=Math.max(shake,Math.min(3,e.impact/180));for(let i=0;i<4;i++)particle(e.x,e.y,'#e9ead1',100,.3);}
if(e.kind==='break'){best=Math.max(best,e.chain);for(let i=0;i<24;i++)particle(e.x,e.y,TYPES[e.type].color,170+Math.random()*150,.75);ripples.push({x:e.x,y:e.y,r:12,life:.35,max:.35,color:'#ffe2a0'});if(isTarget(e.type))texts.push({x:e.x,y:e.y,text:e.chain>1?'CHAIN ×'+e.chain:'CLEARED!',life:1.0,color:'#fff1a6'});tone(330+e.chain*75,.09,.065);shake=Math.max(shake,4);counters();}
if(e.kind==='armor'){shake=6;texts.push({x:e.x,y:e.y,text:'SHIELD BROKEN!',life:1.2,color:'#c7efff'});for(let i=0;i<19;i++)particle(e.x,e.y,'#b3d9eb',180,.65);tone(500,.16,.07);}
if(e.kind==='blast'){shake=10;ripples.push({x:e.x,y:e.y,r:20,life:.55,max:.55,color:'#ffb36d'});for(let i=0;i<35;i++)particle(e.x,e.y,i%2?'#ffd77f':'#f17843',350,.8);tone(85,.23,.13);}}}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function particle(x,y,color,speed,life){if(reducedMotion.matches||particles.length>=600)return;let a=Math.random()*Math.PI*2,v=Math.random()*speed+20;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life,max:life,color,size:2+Math.random()*5});}
let previewKey='',previewPoints=[];
function aimPath(a,p){const key=level+':'+shots+':'+a.toFixed(3)+':'+p.toFixed(2)+':'+engine.bodies.map(b=>b.id+','+b.x.toFixed(1)+','+b.y.toFixed(1)+','+b.hp).join(';');if(key===previewKey)return previewPoints;previewKey=key;previewPoints=[];const probe=new Engine();probe.bodies=engine.bodies.map(b=>({...b}));probe.nextId=engine.nextId;probe.shotSerial=engine.shotSerial;probe.startShot(a,p);for(let i=0;i<180;i++){probe.step(1/120);const b=probe.bodies.find(o=>o.type==='striker');if(!b)break;if(i%4===0)previewPoints.push({x:b.x,y:b.y});if(probe.drain().some(e=>e.kind==='hit'||e.kind==='break'||e.kind==='armor')){previewPoints.push({x:b.x,y:b.y});break;}}return previewPoints;}
function render(dt){const active=String(engine.bodies.filter(b=>b.type==='striker').length);if(canvas.dataset.activeStrikers!==active)canvas.dataset.activeStrikers=active;c.save();if(shake>.1&&!reducedMotion.matches){c.translate((Math.random()-.5)*Math.min(shake,6),(Math.random()-.5)*Math.min(shake,6));shake*=.86;}background();if(mode==='build'){c.globalAlpha=.55;line(205,125,205,H-61,'#e4edbb',2);c.globalAlpha=1;}
if(mode!=='build'&&ready()){let a=angle,p=power;if(aim){let dx=aim.start.x-aim.x,dy=aim.start.y-aim.y;a=Math.atan2(dy,dx);p=clamp(Math.hypot(dx,dy)/85,.1,1);line(origin.x,origin.y,origin.x-dx,origin.y-dy,'#7ae6ef',4);}const path=aim&&!activeRush()?aimPath(a,p):Array.from({length:8},(_,i)=>({x:origin.x+Math.cos(a)*(i+1)*20,y:origin.y+Math.sin(a)*(i+1)*20}));path.forEach((pt,i)=>circle(pt.x,pt.y,i===path.length-1?5:3,'#e7ffffb8'));if(aim){fill(52,400,106,10,5,'#0b2630');fill(52,400,106*p,10,5,p>.85?'#f9d66c':'#77eafb');text(Math.round(p*100)+'%',105,430,'#ecf9f2',15);}body({type:'striker',...origin,r:15});c.strokeStyle='#76e0e5';c.lineWidth=2;c.beginPath();c.arc(origin.x,origin.y,23+Math.sin(time*4)*2,0,Math.PI*2);c.stroke();}
let striker=engine.bodies.find(b=>b.type==='striker');if(striker&&(busy||activeRush())){trail.push({x:striker.x,y:striker.y});if(trail.length>18)trail.shift();trail.forEach((p,i)=>circle(p.x,p.y,2+i*.45,'rgba(91,224,243,'+(i/trail.length*.34)+')'));}
for(let b of engine.bodies){body(b);if(b.job){circle(b.x,b.y,22,'#163c4d');text(b.job.icon,b.x,b.y+8,'#fff',26);fill(b.x-66,b.y+28,132,26,8,'#071c2dda');text(b.job.name,b.x,b.y+47,'#fff',18);}}
 if(activeRush()){for(const shot of engine.bodies.filter(b=>b.type==='striker')){c.save();c.globalCompositeOperation='lighter';const speed=Math.hypot(shot.vx,shot.vy);if(speed>40){const g=c.createLinearGradient(shot.x,shot.y,shot.x-shot.vx*.065,shot.y-shot.vy*.065);g.addColorStop(0,'#8ef9ffff');g.addColorStop(1,'#26a9ff00');line(shot.x,shot.y,shot.x-shot.vx*.065,shot.y-shot.vy*.065,g,10);}c.restore();}}

for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;p.life-=dt;c.globalAlpha=Math.max(0,p.life/p.max);fill(p.x,p.y,p.size,p.size,1,p.color);}particles=particles.filter(p=>p.life>0);
c.globalAlpha=1;for(let r of ripples){r.life-=dt;r.r+=dt*220;c.globalAlpha=Math.max(0,r.life/r.max);c.strokeStyle=r.color;c.lineWidth=4;c.beginPath();c.arc(r.x,r.y,r.r,0,Math.PI*2);c.stroke();}ripples=ripples.filter(r=>r.life>0);c.globalAlpha=1;for(let t of texts){t.life-=dt;t.y-=dt*45;c.globalAlpha=clamp(t.life*2,0,1);text(t.text,t.x,t.y-15,t.color,17);}texts=texts.filter(t=>t.life>0);c.restore();}
function tick(now){let dt=Math.min(.15,(now-last)/1000);last=now;time+=dt;if(activeRush()){
 acc+=dt*1.25;while(acc>=1/120){rush.step();acc-=1/120;}
 const events=rush.drain();if(events.some(e=>e.kind==='wave')){current=levelFor(rush.level);updateHeader();status('Wave '+rush.wave+' — keep firing!');tone(620,.18,.07);}
 effects(events);if(events.length)counters();
 }else if(activeTown()&&busy&&!townWorking){
 acc+=dt*1.25;while(acc>=1/120&&shotState==='active'){shotState=engine.advanceShot();acc-=1/120;}
 const events=engine.drain();effects(events);if(events.some(e=>e.kind==='break'&&townJobs.has(e.id))){busy=false;resolveTown(events,true);}else if(shotState!=='active'){busy=false;document.querySelectorAll('#townJobs select').forEach(n=>n.disabled=false);status('Try another angle.');counters();}
 }else if(mode==='play'&&busy&&!outcome){acc+=dt*1.25;while(acc>=1/120&&shotState==='active'){shotState=engine.advanceShot();acc-=1/120;}effects(engine.drain());if(shotState==='won'){rest+=dt;if(rest>.48)finish(true);}else if(shotState==='ready'){acc=0;busy=false;if(shots===0)finish(false);else status('Ready for your next shot.');}}render(dt);requestAnimationFrame(tick);}
playLevel(unlocked());requestAnimationFrame(tick);
