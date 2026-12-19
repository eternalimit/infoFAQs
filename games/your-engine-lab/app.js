/* RUSH progression is separate from physics and campaign saves. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RushProgress=factory();})(globalThis,function(){
'use strict';
const KEY='your-rush-profile-v1';
const upgrades=[
 {id:'guide',name:'Laser guide',desc:'Extend your aiming dots for precision shots.',costs:[12,30,65],values:['160','240','320','400']},
 {id:'charge',name:'Quick charge',desc:'Reduce the delay between launches in Rush.',costs:[20,45,90],values:['0.20s','0.17s','0.13s','0.10s']},
 {id:'skin',name:'Solar striker',desc:'Unlock a radiant gold striker and trail.',costs:[35],values:['Ion blue','Solar gold']}
];
const empty=()=>({coins:0,highScore:0,highWave:1,totalTargets:0,levels:{guide:0,charge:0,skin:0},claimed:[]});
const int=(n,max=1e12)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):0;
function normalize(raw){const v=empty();if(!raw||typeof raw!=='object')return v;for(const k of ['coins','highScore','totalTargets'])v[k]=int(raw[k]);v.highWave=Math.max(1,int(raw.highWave));for(const u of upgrades)v.levels[u.id]=int(raw.levels?.[u.id],u.costs.length);v.claimed=Array.isArray(raw.claimed)?[...new Set(raw.claimed.filter(x=>typeof x==='string'&&milestones.some(m=>m.id===x)))]:[];return v;}
const milestones=[{id:'first',label:'Clear 5 targets',field:'totalTargets',goal:5,reward:10},{id:'wave5',label:'Reach wave 5',field:'highWave',goal:5,reward:25},{id:'score2k',label:'Score 2,000 points',field:'highScore',goal:2000,reward:30},{id:'wave10',label:'Reach wave 10',field:'highWave',goal:10,reward:60},{id:'targets50',label:'Clear 50 targets',field:'totalTargets',goal:50,reward:45},{id:'score10k',label:'Score 10,000 points',field:'highScore',goal:10000,reward:100}];
function load(storage){try{return normalize(JSON.parse(storage.getItem(KEY)||'null'))}catch{return empty()}}
function save(storage,p){try{storage.setItem(KEY,JSON.stringify(p));return true}catch{return false}}
function earn(p,events,score,wave){let coins=0;for(const e of events){if(e.kind==='break'&&['target','armored'].includes(e.type)){p.totalTargets++;coins+=Math.min(12,Math.max(1,int(e.chain)));}if(e.kind==='wave'&&e.wave>1)coins+=3;}p.coins+=coins;p.highScore=Math.max(p.highScore,int(score));p.highWave=Math.max(p.highWave,int(wave));const claimed=[];for(const m of milestones)if(!p.claimed.includes(m.id)&&p[m.field]>=m.goal){p.claimed.push(m.id);p.coins+=m.reward;coins+=m.reward;claimed.push(m.label);}return {coins,claimed};}
function buy(p,id){const u=upgrades.find(x=>x.id===id);if(!u)return false;const n=p.levels[id],cost=u.costs[n];if(cost===undefined||p.coins<cost)return false;p.coins-=cost;p.levels[id]++;return true}
function cooldown(p){return [24,20,16,12][p.levels.charge]}
function guide(p){return [160,240,320,400][p.levels.guide]}
return {KEY,upgrades,milestones,empty,normalize,load,save,earn,buy,cooldown,guide};
});

/* RUSH application */
'use strict';
const {Engine,TYPES,isTarget,clamp,levelFor,LEVEL_COUNT,THEMES}=YEngine, $=id=>document.getElementById(id), canvas=$('arena'), c=canvas.getContext('2d'), W=960,H=560, origin={x:105,y:315};
const scene=(type,x,y)=>({type,x,y});
const KEY='your-engine-lab-campaign-v2';
let records={};try{const raw=JSON.parse(localStorage.getItem(KEY)||'{}');for(let n=1;n<=LEVEL_COUNT;n++){if(!Number.isInteger(raw[n])||raw[n]<1||raw[n]>3)break;records[n]=raw[n];}}catch{}
const unlocked=()=>Math.min(LEVEL_COUNT,Object.keys(records).length+1);
let engine=new Engine(W,H), level=1, current=levelFor(1), practice=false, mode='play', custom=false, testing=false, layout=[], history=[], tool='target', shots=0,total=0,best=0,aim=null,angle=0,power=1,busy=false,rest=0,outcome=false,particles=[],ripples=[],texts=[],shake=0,sound=false,audio,trail=[],last=performance.now(),acc=0, time=0, lastHit=0, shotState='ready';
let rush=null;
const profile=RushProgress.load(localStorage);
const activeRush=()=>mode==='rush';
const ready=()=>activeRush()?rush.ready&&!$('upgradeDialog').open:!busy&&!outcome;
function updateProgress(){
 $('wallet').textContent=profile.coins.toLocaleString();
 $('recordScore').textContent=profile.highScore.toLocaleString();
 const m=RushProgress.milestones.find(x=>!profile.claimed.includes(x.id));
 $('missionText').textContent=m?m.label:'All missions complete!';
 $('missionProgress').max=m?m.goal:1;$('missionProgress').value=m?Math.min(m.goal,profile[m.field]):1;
}
function persist(){if(!RushProgress.save(localStorage,profile))status('Progress could not be saved on this device.');updateProgress();}
const upgradeDialog=$('upgradeDialog');
function renderShop(){
 $('upgradeBalance').textContent=profile.coins.toLocaleString()+' energy available';
 $('upgradeList').replaceChildren();
 for(const u of RushProgress.upgrades){
  const n=profile.levels[u.id],cost=u.costs[n],card=document.createElement('article');card.className='upgrade';
  const label=document.createElement('strong');label.textContent=u.name;
  const desc=document.createElement('p');desc.textContent=u.desc;
  const value=document.createElement('small');value.textContent=u.values[n]+(cost!==undefined?' → '+u.values[n+1]:' · MAX');
  const buy=document.createElement('button');buy.textContent=cost===undefined?'Maxed':cost+' ◉';buy.disabled=cost===undefined||profile.coins<cost;buy.dataset.upgrade=u.id;
  buy.onclick=()=>{if(RushProgress.buy(profile,u.id)){persist();renderShop();$('upgradeStatus').textContent=u.name+' upgraded!';tone(850,.12,.08);}};
  card.append(label,desc,value,buy);$('upgradeList').append(card);
 }
 $('missionList').replaceChildren();
 for(const m of RushProgress.milestones){const row=document.createElement('div');row.className='mission';const done=profile.claimed.includes(m.id);row.textContent=(done?'✓ ':'')+m.label+' · '+Math.min(m.goal,profile[m.field])+'/'+m.goal+' · '+m.reward+' ◉';$('missionList').append(row);}
}
function openShop(){$('upgradeStatus').textContent='';renderShop();upgradeDialog.showModal();}
$('shopOpen').onclick=$('upgradesOpen').onclick=openShop;$('upgradeClose').onclick=()=>upgradeDialog.close();
function syncAim(){ $('aimRange').value=Math.round(angle*180/Math.PI);$('aimValue').textContent=Math.round(angle*180/Math.PI)+'°';}
$('aimRange').oninput=e=>{angle=Number(e.target.value)*Math.PI/180;syncAim();};
$('launch').onclick=()=>fire(angle,1);
const clone=x=>JSON.parse(JSON.stringify(x));
function status(msg){$('status').textContent=msg;}
function tone(freq=250,ms=.08,vol=.09){if(!sound)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();let o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(freq*.65,audio.currentTime+ms);g.gain.setValueAtTime(vol,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+ms);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+ms);}catch{}}
function counters(){
 $('targetCaption').textContent=activeRush()?'SCORE':'CRATES';
 $('shotsCaption').textContent=activeRush()?'WAVE':'SHOTS';
 $('comboCaption').textContent='CHAIN';
 $('targets').textContent=activeRush()?rush.points.toLocaleString():engine.score+' / '+total;
 $('shots').textContent=activeRush()?rush.wave:shots;
 $('combo').textContent='×'+Math.max(1,best);
}
function init(data){engine.reset(data);total=engine.remaining;shots=custom?6:current.shots;best=0;aim=null;angle=0;power=1;busy=false;shotState="ready";rest=0;outcome=false;acc=0;particles=[];ripples=[];texts=[];trail=[];shake=0;$('overlay').hidden=true;counters();status(mode==='build'?'Tap a clear tile to place an object.':'Ready to launch.');}
function updateHeader(){
 $('saveNote').textContent=activeRush()?'Energy and records saved on this device':'Progress saved on this device';
 $('rush').setAttribute('aria-pressed',activeRush());$('rushControls').hidden=!activeRush();
 $('previous').parentElement.hidden=activeRush();
 if(activeRush()){
  $('play').setAttribute('aria-pressed','false');$('build').setAttribute('aria-pressed','false');$('playTools').hidden=true;$('editorTools').hidden=true;
  $('title').textContent='Make every shot count.';
  $('levelLabel').textContent='ENDLESS RUSH';
  $('hint').textContent='Clear targets, chain impacts, earn energy.';
  $('chapterLabel').textContent=current.title;
  $('sceneTip').textContent='PULL • RELEASE • REPEAT';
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
function playLevel(n,p=false){if(!Number.isInteger(n)||n<1||n>LEVEL_COUNT||(!p&&n>unlocked()))return;rush=null;engine=new Engine(W,H);level=n;practice=p;current=levelFor(n);mode='play';custom=false;testing=false;layout=clone(current.objects);init(layout);updateHeader();}
const modal=$('levelMap'), chapter=$('chapter'), practiceToggle=$('practiceMode');
for(let i=1;i<=100;i++){let opt=document.createElement('option');opt.value=i;opt.textContent='Chapter '+i+' · '+THEMES[Math.floor((i-1)/10)][0];chapter.append(opt);}
function renderMap(){let first=(Number(chapter.value)-1)*100+1;let grid=$('mapGrid');grid.replaceChildren();for(let n=first;n<first+100;n++){let b=document.createElement('button');b.className='levelTile';b.textContent=n.toLocaleString();b.title=levelFor(n).name;if(n%10===0)b.classList.add('mastery');b.disabled=!practiceToggle.checked&&n>unlocked();if(records[n]){b.classList.add('cleared');b.textContent+=' ✦'.repeat(records[n]);}if(n===level)b.setAttribute('aria-current','true');b.onclick=()=>{modal.close();playLevel(n,practiceToggle.checked);};grid.append(b);} $('mapProgress').textContent=Object.keys(records).length.toLocaleString()+' / 10,000 completed';}
$('mapOpen').onclick=()=>{chapter.value=current.chapter;practiceToggle.checked=practice;renderMap();modal.showModal();};$('mapClose').onclick=()=>modal.close();chapter.onchange=renderMap;practiceToggle.onchange=renderMap;
function buildMode(){if(mode==='build')return;if(activeRush()){engine=new Engine(W,H);current=levelFor(level);layout=clone(current.objects);rush=null;}mode='build';custom=true;testing=false;layout=clone(layout);history=[];init(layout);updateHeader();}
function playCustom(){if(!layout.some(x=>isTarget(x.type))){status('Place at least one gold target before testing.');return;}mode='play';custom=true;testing=true;init(layout);updateHeader();}
function startRush(){
 mode='rush';custom=false;testing=false;rush=new YRush.Rush();current=levelFor(rush.level);engine=rush.engine;
 total=rush.total;best=0;shots=0;aim=null;angle=0;power=1;syncAim();busy=false;outcome=false;acc=0;particles=[];ripples=[];texts=[];trail=[];shake=0;$('overlay').hidden=true;
 counters();status('Aim and launch. The striker recharges automatically.');updateHeader();
}
function restart(){if(activeRush())return startRush();init(layout);updateHeader();}
function fire(a,p){
 if(activeRush()){if(upgradeDialog.open||!rush.fire(a,p))return false;rush.nextLaunch=rush.tick+RushProgress.cooldown(profile);aim=null;tone(390,.12);counters();return true;}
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
canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.focus({preventScroll:true});let p=pos(e);if(mode==='build'){place(p);return;}if(!ready())return;if(Math.hypot(p.x-origin.x,p.y-origin.y)>110){if(activeRush()&&p.x>origin.x){angle=clamp(Math.atan2(p.y-origin.y,p.x-origin.x),-80*Math.PI/180,80*Math.PI/180);syncAim();}return;}canvas.setPointerCapture(e.pointerId);aim={start:p,x:p.x,y:p.y};});
canvas.addEventListener('pointermove',e=>{if(aim){let p=pos(e);aim.x=p.x;aim.y=p.y;}});
function release(e){if(!aim)return;let a=aim;aim=null;if(e.type==='pointercancel')return;let p=pos(e);let dx=a.start.x-p.x,dy=a.start.y-p.y,d=Math.hypot(dx,dy);if(d>8){angle=Math.atan2(dy,dx);if(activeRush())syncAim();fire(angle,clamp(d/85,.12,1));}}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
canvas.addEventListener('keydown',e=>{if(mode==='build')return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')angle-=.025;if(e.key==='ArrowRight')angle+=.025;if(e.key==='ArrowUp')power=clamp(power+.1,.1,1);if(e.key==='ArrowDown')power=clamp(power-.1,.1,1);if(e.key===' ')fire(angle,power);if(activeRush()){angle=clamp(angle,-80*Math.PI/180,80*Math.PI/180);syncAim();}});
$('play').onclick=()=>{if(custom||mode!=='play')playLevel(level,practice)};$('rush').onclick=()=>{if(!activeRush())startRush()};$('build').onclick=buildMode;$('testPlay').onclick=playCustom;$('restart').onclick=restart;$('previous').onclick=()=>playLevel(level-1,practice);$('next').onclick=()=>playLevel(level+1,practice);$('retry').onclick=restart;$('resultAction').onclick=()=>custom?buildMode():playLevel(outcome&&engine.remaining===0&&level<LEVEL_COUNT?level+1:level,practice);$('sound').onclick=()=>{sound=!sound;$('sound').setAttribute('aria-pressed',sound);tone(500,.1)};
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
function body(b){YArt.body(c,b,activeRush()&&profile.levels.skin>0);}
function effects(events){for(let e of events){if(e.kind==='hit'){if(time-lastHit>.055){tone(180+e.impact*.28,.055,.035);lastHit=time;}shake=Math.max(shake,Math.min(3,e.impact/180));for(let i=0;i<4;i++)particle(e.x,e.y,'#e9ead1',100,.3);}
if(e.kind==='break'){best=Math.max(best,e.chain);for(let i=0;i<24;i++)particle(e.x,e.y,TYPES[e.type].color,170+Math.random()*150,.75);ripples.push({x:e.x,y:e.y,r:12,life:.35,max:.35,color:'#ffe2a0'});if(isTarget(e.type))texts.push({x:e.x,y:e.y,text:e.chain>1?'CHAIN ×'+e.chain:'CLEARED!',life:1.0,color:'#fff1a6'});tone(330+e.chain*75,.09,.065);shake=Math.max(shake,4);counters();}
if(e.kind==='armor'){shake=6;texts.push({x:e.x,y:e.y,text:'SHIELD BROKEN!',life:1.2,color:'#c7efff'});for(let i=0;i<19;i++)particle(e.x,e.y,'#b3d9eb',180,.65);tone(500,.16,.07);}
if(e.kind==='blast'){shake=10;ripples.push({x:e.x,y:e.y,r:20,life:.55,max:.55,color:'#ffb36d'});for(let i=0;i<35;i++)particle(e.x,e.y,i%2?'#ffd77f':'#f17843',350,.8);tone(85,.23,.13);}}}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function particle(x,y,color,speed,life){if(reducedMotion.matches||particles.length>=600)return;let a=Math.random()*Math.PI*2,v=Math.random()*speed+20;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life,max:life,color,size:2+Math.random()*5});}
let previewKey='',previewPoints=[];
function aimPath(a,p){const key=level+':'+shots+':'+a.toFixed(3)+':'+p.toFixed(2)+':'+engine.bodies.map(b=>b.id+','+b.x.toFixed(1)+','+b.y.toFixed(1)+','+b.hp).join(';');if(key===previewKey)return previewPoints;previewKey=key;previewPoints=[];const probe=new Engine();probe.bodies=engine.bodies.map(b=>({...b}));probe.nextId=engine.nextId;probe.shotSerial=engine.shotSerial;probe.startShot(a,p);for(let i=0;i<180;i++){probe.step(1/120);const b=probe.bodies.find(o=>o.type==='striker');if(!b)break;if(i%4===0)previewPoints.push({x:b.x,y:b.y});if(probe.drain().some(e=>e.kind==='hit'||e.kind==='break'||e.kind==='armor')){previewPoints.push({x:b.x,y:b.y});break;}}return previewPoints;}
function render(dt){const active=String(engine.bodies.filter(b=>b.type==='striker').length);if(canvas.dataset.activeStrikers!==active)canvas.dataset.activeStrikers=active;c.save();if(shake>.1&&!reducedMotion.matches){c.translate((Math.random()-.5)*Math.min(shake,6),(Math.random()-.5)*Math.min(shake,6));shake*=.86;}background();if(mode==='build'){c.globalAlpha=.55;line(205,125,205,H-61,'#e4edbb',2);c.globalAlpha=1;}
if(mode!=='build'&&ready()){let a=angle,p=power;if(aim){let dx=aim.start.x-aim.x,dy=aim.start.y-aim.y;a=Math.atan2(dy,dx);p=clamp(Math.hypot(dx,dy)/85,.1,1);line(origin.x,origin.y,origin.x-dx,origin.y-dy,'#7ae6ef',4);}const path=aim&&!activeRush()?aimPath(a,p):Array.from({length:activeRush()?RushProgress.guide(profile)/20:8},(_,i)=>({x:origin.x+Math.cos(a)*(i+1)*20,y:origin.y+Math.sin(a)*(i+1)*20}));path.forEach((pt,i)=>circle(pt.x,pt.y,i===path.length-1?5:3,'#e7ffffb8'));if(aim){fill(52,400,106,10,5,'#0b2630');fill(52,400,106*p,10,5,p>.85?'#f9d66c':'#77eafb');text(Math.round(p*100)+'%',105,430,'#ecf9f2',15);}body({type:'striker',...origin,r:15});c.strokeStyle='#76e0e5';c.lineWidth=2;c.beginPath();c.arc(origin.x,origin.y,23+Math.sin(time*4)*2,0,Math.PI*2);c.stroke();}
let striker=engine.bodies.find(b=>b.type==='striker');if(striker&&(busy||activeRush())){trail.push({x:striker.x,y:striker.y});if(trail.length>18)trail.shift();trail.forEach((p,i)=>circle(p.x,p.y,2+i*.45,'rgba(91,224,243,'+(i/trail.length*.34)+')'));}
for(let b of engine.bodies)body(b);
 if(activeRush()){for(const shot of engine.bodies.filter(b=>b.type==='striker')){c.save();c.globalCompositeOperation='lighter';const speed=Math.hypot(shot.vx,shot.vy);if(speed>40){const g=c.createLinearGradient(shot.x,shot.y,shot.x-shot.vx*.065,shot.y-shot.vy*.065);g.addColorStop(0,profile.levels.skin?'#fff3a0ff':'#8ef9ffff');g.addColorStop(1,profile.levels.skin?'#ffb33600':'#26a9ff00');line(shot.x,shot.y,shot.x-shot.vx*.065,shot.y-shot.vy*.065,g,10);}c.restore();}}

for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;p.life-=dt;c.globalAlpha=Math.max(0,p.life/p.max);fill(p.x,p.y,p.size,p.size,1,p.color);}particles=particles.filter(p=>p.life>0);
c.globalAlpha=1;for(let r of ripples){r.life-=dt;r.r+=dt*220;c.globalAlpha=Math.max(0,r.life/r.max);c.strokeStyle=r.color;c.lineWidth=4;c.beginPath();c.arc(r.x,r.y,r.r,0,Math.PI*2);c.stroke();}ripples=ripples.filter(r=>r.life>0);c.globalAlpha=1;for(let t of texts){t.life-=dt;t.y-=dt*45;c.globalAlpha=clamp(t.life*2,0,1);text(t.text,t.x,t.y-15,t.color,17);}texts=texts.filter(t=>t.life>0);c.restore();}
function tick(now){let dt=Math.min(.15,(now-last)/1000);last=now;time+=dt;if(activeRush()&&!upgradeDialog.open){
 acc+=dt*1.25;while(acc>=1/120){rush.step();acc-=1/120;}
 const events=rush.drain();if(events.some(e=>e.kind==='wave')){current=levelFor(rush.level);updateHeader();status('Wave '+rush.wave+' — keep firing!');texts.push({x:480,y:230,text:'WAVE '+rush.wave,life:1.4,color:'#b4fff0'});tone(620,.18,.07);}
 effects(events);if(events.length){const reward=RushProgress.earn(profile,events,rush.points,rush.wave);if(reward.coins||reward.claimed.length){persist();texts.push({x:770,y:150,text:'+'+reward.coins+' ENERGY',life:1.15,color:'#ffe889'});}else updateProgress();if(reward.claimed.length)status('Mission complete! +'+reward.coins+' energy');counters();} $('launch').disabled=!rush.ready;
 }else if(mode==='play'&&busy&&!outcome){acc+=dt*1.25;while(acc>=1/120&&shotState==='active'){shotState=engine.advanceShot();acc-=1/120;}effects(engine.drain());if(shotState==='won'){rest+=dt;if(rest>.48)finish(true);}else if(shotState==='ready'){acc=0;busy=false;if(shots===0)finish(false);else status('Ready for your next shot.');}}render(dt);requestAnimationFrame(tick);}
level=unlocked();updateProgress();startRush();requestAnimationFrame(tick);

