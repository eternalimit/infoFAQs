/* RUSH 10,000-level progression. Physics and wallet are deliberately separate. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RushProgress=factory();})(globalThis,function(){
'use strict';
const KEY='your-rush-profile-v2',LEGACY_KEY='your-rush-profile-v1',CAMPAIGN_KEY='your-engine-lab-campaign-v2',YARD_KEY='your-engine-lab-yard-v1',LIMIT=10000;
const int=(n,max=1e12)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):0;
const tracks=[
 {id:'guide',name:'Rail guide',desc:'See farther along your aim line, including rail bounces.',stats:[320,440,560,680,800,920,1040,1160,1280,1400,1520],unit:' px'},
 {id:'charge',name:'Quick charge',desc:'Reduce the fixed-step delay between launches.',stats:[24,20,16,12,11,10,9,8,7,6,5],unit:' ticks'},
 {id:'force',name:'Pulse drive',desc:'Increase launch velocity at the same power setting.',stats:[100,104,108,112,116,120,124,128,132,136,140],unit:'% speed'},
 {id:'capacity',name:'Ammo reserve',desc:'Each tier adds one reserve round across two levels; every two tiers add one round to every board.',stats:[8,9,10,11,12,13,14,15,16,17,18],unit:' strikers'},
 {id:'mass',name:'Impact core',desc:'Increase striker mass for stronger momentum transfer.',stats:[250,270,290,310,330,350,370,390,410,430,450],unit:' mass ×.01'}
];
const baseReward=n=>12+Math.floor((n-1)/100);
function bossReward(n,genesis=false){if(!Number.isInteger(n)||n<2||n>LIMIT)return 0;for(let d=2;d*d<=n;d++)if(n%d===0)return 0;const hp=n<5?2:n<11?3:n<31?4:n<37?5:n<51?6:n<101?7:n<251?9:n<1001?10:Math.min(16,11+Math.floor((n-1001)/1800));return Math.ceil(hp*3+n/100)+(genesis?4:0)+(n>=37?Math.min(30,5+Math.floor(n/100)):0);}
function payout(n){if(!Number.isInteger(n)||n<1||n>LIMIT)return 0;const base=baseReward(n);return base*(1+(n%10===0?1:0)+(n%100===0?5:0)+(n%1000===0?20:0));}
const cumulative=[0];for(let n=1;n<=LIMIT;n++)cumulative.push(cumulative[n-1]+payout(n));
const gates=[1,3,6,10,15,25,40,60,80,100,...Array.from({length:40},(_,i)=>100+245*(i+1))];
const upgrades=tracks.map(t=>({...t,tiers:[],values:t.stats.map(x=>t.id==='mass'?(x/100).toFixed(2)+' mass':t.id==='charge'?(x/120).toFixed(3)+' s':t.id==='capacity'?(x-8)+' extra rounds / 2 levels':x+t.unit)}));
let last=0;for(let i=0;i<gates.length;i++){const gate=gates[i],u=upgrades[i%upgrades.length];u.tiers.push({gate,cost:Math.max(1,Math.floor((cumulative[gate]-cumulative[last])*.88))});last=gate;}
const cosmetic={id:'skin',name:'Solar striker',desc:'Gold striker and trail. Cosmetic only.',values:['Ion blue','Solar gold'],tiers:[{gate:1,cost:35}]};
const all=[...upgrades,cosmetic];
const LOADOUT=Object.freeze({normal:{name:'Standard',desc:'Reliable all-round shot.',gate:1,cost:1},heavy:{name:'Heavy',desc:'A heavier striker for stronger impacts.',gate:1,cost:2},split:{name:'Split',desc:'Two strikers spread across the arena.',gate:1,cost:2},pierce:{name:'Pierce',desc:'Break armor with one impact.',gate:15,cost:2},pulse:{name:'Pulse',desc:'Send a shockwave through nearby targets.',gate:35,cost:3}});
const modeDefaults=()=>({active:'rush',campaign:{records:{},bossRecords:{},checkpoint:1},build:{draft:[],saved:null,settings:buildSettings(),slots:Array(8).fill(null),slot:0,tests:0,clears:0,bestStars:0},daily:{lastWin:-1,streak:0,clears:0,bestStars:0,totalStars:0}});
const BUILD_TYPES=['target','armored','crate','barrel','wall','moving','guardian','boss','movingWall','angled','rotating','bumper','portal','trap','mine','power','health','ammo','switch','gate'];
function validYard(raw){if(!Array.isArray(raw)||raw.length>65||raw.some(b=>!b||!BUILD_TYPES.includes(b.type)||!Number.isFinite(b.x)||!Number.isFinite(b.y)||b.x<205||b.x>905||b.y<128||b.y>498)||raw.filter(b=>b.type==='boss').length>4||new Set(raw.map(b=>b.x+','+b.y)).size!==raw.length)return null;
 const out=[];for(const b of raw){const o={type:b.type,x:b.x,y:b.y};for(const [k,min,max] of [['angle',0,359],['size',.6,1.5],['health',1,24],['speed',.2,3],['tactic',0,7],['channel',1,4]])if(b[k]!==undefined){if(!Number.isFinite(b[k])||b[k]<min||b[k]>max||(['health','tactic','channel'].includes(k)&&!Number.isInteger(b[k])))return null;o[k]=b[k];}for(const k of ['shield','attack'])if(b[k]!==undefined){if(typeof b[k]!=='boolean')return null;o[k]=b[k];}out.push(o);}
 for(let c=1;c<=4;c++)if(out.filter(o=>o.type==='portal'&&(o.channel||1)===c).length>2)return null;return out;}
function buildSettings(raw){return {ammo:Number.isInteger(raw?.ammo)&&raw.ammo>=1&&raw.ammo<=99?raw.ammo:6,integrity:Number.isInteger(raw?.integrity)&&raw.integrity>=1&&raw.integrity<=12?raw.integrity:4,name:typeof raw?.name==='string'&&raw.name.trim()?raw.name.trim().slice(0,60):'Custom arena',grid:[1,10,20].includes(raw?.grid)?raw.grid:10,theme:Number.isInteger(raw?.theme)&&raw.theme>=0&&raw.theme<10?raw.theme:0,goal:['clear','timed','survive'].includes(raw?.goal)?raw.goal:'clear',seconds:Number.isInteger(raw?.seconds)&&raw.seconds>=10&&raw.seconds<=180?raw.seconds:60};}
function arenaCode(yard,settings){return JSON.stringify({format:'rushshot-arena-1',yard,settings:buildSettings(settings)});}
function parseArenaCode(text){if(typeof text!=='string'||text.length>35000)return null;try{const data=JSON.parse(text),yard=validYard(data.yard);if(data.format!=='rushshot-arena-1'||!yard)return null;return {yard,settings:buildSettings(data.settings)};}catch{return null;}}

function validRecords(raw){const out={};if(!raw||typeof raw!=='object')return out;for(let n=1;n<=LIMIT;n++){if(!Number.isInteger(raw[n])||raw[n]<1||raw[n]>3)break;out[n]=raw[n];}return out;}
function normalizeModes(raw){const m=modeDefaults();if(!raw||typeof raw!=='object')return m;
 if(['rush','campaign','build','daily'].includes(raw.active))m.active=raw.active;
 m.campaign.records=validRecords(raw.campaign?.records);for(const [k,v] of Object.entries(raw.campaign?.bossRecords||{})){const n=Number(k);if(m.campaign.records[n]&&bossReward(n)&&Number.isInteger(v)&&v>=1&&v<=3)m.campaign.bossRecords[n]=v;}const cap=Math.min(LIMIT,Object.keys(m.campaign.records).length+1);m.campaign.checkpoint=Math.max(1,Math.min(cap,int(raw.campaign?.checkpoint)||cap));
 const b=raw.build||{};m.build.draft=validYard(b.draft)||[];m.build.saved=validYard(b.saved);m.build.settings=buildSettings(b.settings);m.build.slots=Array.from({length:8},(_,i)=>{const item=b.slots?.[i];const yard=validYard(item?.yard);return yard?{yard,settings:buildSettings(item.settings)}:i===0&&m.build.saved?{yard:m.build.saved,settings:buildSettings()}:null;});m.build.slot=int(b.slot,7);m.build.tests=int(b.tests);m.build.clears=int(b.clears,m.build.tests);m.build.bestStars=int(b.bestStars,3);
 const d=raw.daily||{};m.daily.lastWin=dayIndex(d.lastWin);m.daily.streak=int(d.streak,20000);m.daily.clears=int(d.clears);m.daily.bestStars=int(d.bestStars,3);m.daily.totalStars=int(d.totalStars);
 return m;
}
const empty=()=>({version:2,modes:modeDefaults(),coins:0,hintsUsed:0,guardianClears:0,genesisGuardianClears:0,primeBossClears:0,genesisPrimeBossClears:0,daily:{day:-1,progress:0,claimed:false,lastCompleted:-1,streak:0},preferredShot:'normal',skinEquipped:false,completed:0,journeyScore:0,highScore:0,legacyWave:0,genesisStarted:false,genesisCompleted:0,genesisScore:0,genesisMedals:0,genesisPerfect:0,totalTargets:0,control:false,medals:0,perfectClears:0,levels:{guide:0,charge:0,force:0,capacity:0,mass:0,skin:0}});
function normalize(raw){const v=empty();if(!raw||typeof raw!=='object')return v;for(const k of ['coins','highScore','totalTargets','hintsUsed'])v[k]=int(raw[k]);if(raw.version===2){v.completed=int(raw.completed,LIMIT);v.journeyScore=int(raw.journeyScore);v.legacyWave=int(raw.legacyWave);v.control=raw.control===true;v.genesisStarted=v.completed===LIMIT&&raw.genesisStarted===true;v.genesisCompleted=v.genesisStarted?int(raw.genesisCompleted,LIMIT):0;v.genesisScore=v.genesisStarted?int(raw.genesisScore):0;v.genesisMedals=v.genesisStarted?int(raw.genesisMedals,30000):0;v.genesisPerfect=v.genesisStarted?int(raw.genesisPerfect,LIMIT):0;v.medals=int(raw.medals,30000);v.perfectClears=int(raw.perfectClears,10000);for(const u of all)v.levels[u.id]=int(raw.levels?.[u.id],u.tiers.length);}else{v.legacyWave=int(raw.highWave);v.levels.guide=int(raw.levels?.guide,3);v.levels.charge=int(raw.levels?.charge,3);v.levels.skin=int(raw.levels?.skin,1);}v.guardianClears=Number.isSafeInteger(raw.guardianClears)?int(raw.guardianClears,Math.floor(v.completed/10)):Math.floor(v.completed/100);v.genesisGuardianClears=Number.isSafeInteger(raw.genesisGuardianClears)?int(raw.genesisGuardianClears,Math.floor(v.genesisCompleted/10)):Math.floor(v.genesisCompleted/10);
 v.primeBossClears=int(raw.primeBossClears,v.completed);v.genesisPrimeBossClears=int(raw.genesisPrimeBossClears,v.genesisCompleted);
 const d=raw.daily;if(d&&typeof d==='object'){v.daily.day=dayIndex(d.day);v.daily.lastCompleted=dayIndex(d.lastCompleted);v.daily.progress=int(d.progress,100);v.daily.claimed=d.claimed===true&&v.daily.day>=0&&v.daily.lastCompleted===v.daily.day;v.daily.streak=int(d.streak,20000);if(v.daily.lastCompleted>v.daily.day)v.daily={day:-1,progress:0,claimed:false,lastCompleted:-1,streak:0};}v.modes=normalizeModes(raw.modes);v.highScore=Math.max(v.highScore,v.journeyScore);v.preferredShot=isUnlocked(v,raw.preferredShot)?raw.preferredShot:'normal';v.skinEquipped=v.levels.skin>0&&raw.skinEquipped!==false;return v;}
function load(storage){let raw=null;try{raw=JSON.parse(storage.getItem(KEY)||storage.getItem(LEGACY_KEY)||'null')}catch{}const p=normalize(raw);
 if(!raw?.modes){try{p.modes.campaign.records=validRecords(JSON.parse(storage.getItem(CAMPAIGN_KEY)||'null'));p.modes.campaign.checkpoint=Math.min(LIMIT,Object.keys(p.modes.campaign.records).length+1);}catch{}
 try{const yard=validYard(JSON.parse(storage.getItem(YARD_KEY)||'null'));if(yard){p.modes.build.draft=yard.map(b=>({...b}));p.modes.build.saved=yard;p.modes.build.slots[0]={yard,settings:buildSettings()};}}catch{}}
 return p;
}
function save(storage,p){try{storage.setItem(KEY,JSON.stringify(p));return true}catch{return false}}
const HINT_COSTS=[0,5,10,20,40,80];
function hintCost(p){return HINT_COSTS[Math.min(p.hintsUsed,HINT_COSTS.length-1)];}
function buyHint(p){const cost=hintCost(p);if(p.coins<cost)return false;p.coins-=cost;p.hintsUsed++;return true;}
function campaignCount(p){return Object.keys(p.modes.campaign.records).length;}
function accessLevel(p){return Math.max(p.completed,campaignCount(p));}
function campaignClear(p,n,stars){const c=p.modes.campaign,cap=Math.min(LIMIT,campaignCount(p)+1);if(!Number.isInteger(n)||n<1||n>cap||!Number.isInteger(stars)||stars<1||stars>3)return 0;const first=!c.records[n];c.records[n]=Math.max(c.records[n]||0,stars);c.checkpoint=Math.min(LIMIT,campaignCount(p)+1);const reward=first?8+stars:0;p.coins+=reward;return reward;}
function campaignBossClear(p,n,stars){const c=p.modes.campaign;if(!bossReward(n)||!Number.isInteger(stars)||stars<1||stars>3||n>Math.min(LIMIT,campaignCount(p)+1))return 0;const base=campaignClear(p,n,stars),first=!c.bossRecords[n];c.bossRecords[n]=Math.max(c.bossRecords[n]||0,stars);const bonus=first?bossReward(n):0;p.coins+=bonus;return base+bonus;}
function dailyBoardId(day=utcDay()){return 2+(Math.imul(Math.max(0,day),2654435761)>>>0)%99;}
function dailyBoardStatus(p,day=utcDay()){const d=p.modes.daily,valid=dayIndex(day)>=0,claimed=valid&&d.lastWin===day;return {day,board:dailyBoardId(day),claimed,blocked:!valid||day<d.lastWin,streak:d.lastWin===day||d.lastWin===day-1?d.streak:0,best:claimed?d.bestStars:0,reward:30+5*Math.min(7,d.lastWin===day-1?d.streak:0)};}
function dailyBoardClear(p,day,stars){const d=p.modes.daily,m=dailyBoardStatus(p,day);if(m.blocked||!Number.isInteger(stars)||stars<1||stars>3)return 0;if(m.claimed){if(stars>d.bestStars){d.totalStars+=stars-d.bestStars;d.bestStars=stars;}return 0;}d.streak=d.lastWin===day-1?d.streak+1:1;d.lastWin=day;d.clears++;d.bestStars=stars;d.totalStars+=stars;p.coins+=m.reward;return m.reward;}
function buildResult(p,won,stars){const b=p.modes.build;b.tests++;if(won){b.clears++;b.bestStars=Math.max(b.bestStars,int(stars,3));}}
function next(p,id){const u=all.find(x=>x.id===id);return u?.tiers[p.levels[id]];}
function buy(p,id){const t=next(p,id);if(!t||accessLevel(p)<t.gate||p.coins<t.cost)return false;p.coins-=t.cost;p.levels[id]++;if(id==='skin')p.skinEquipped=true;return true;}
function isUnlocked(p,id){return Object.hasOwn(LOADOUT,id)&&(p.genesisStarted||accessLevel(p)+1>=LOADOUT[id].gate);}
function equipShot(p,id){if(!isUnlocked(p,id))return false;p.preferredShot=id;return true;}
function equipSkin(p,solar){if(solar&&!p.levels.skin)return false;p.skinEquipped=!!solar;return true;}
function startingShot(p,ammo,available){const k=p.preferredShot;return isUnlocked(p,k)&&available.includes(k)&&ammo>=LOADOUT[k].cost?k:'normal';}
function earnedPower(p){return upgrades.reduce((sum,u)=>sum+p.levels[u.id],0);}
function nextGate(p){const future=upgrades.map(u=>next(p,u.id)).filter(Boolean);return future.length?Math.min(...future.map(t=>t.gate)):null;}
function earn(p,events){let coins=0;const cleared=[],milestones=[];for(const e of events){if(e.kind!=='clear'||e.level>LIMIT)continue;if(e.genesis){if(!p.genesisStarted||p.completed!==LIMIT||e.level!==p.genesisCompleted+1)continue;p.genesisCompleted=e.level;p.genesisScore=Math.max(p.genesisScore,int(e.points));if(Number.isInteger(e.medals)&&e.medals>=1&&e.medals<=3){p.genesisMedals+=e.medals;if(e.medals===3)p.genesisPerfect++;}const r=payout(e.level);p.coins+=r;coins+=r;cleared.push(e.level);continue;}if(e.level!==p.completed+1)continue;p.completed=e.level;if(Number.isInteger(e.medals)&&e.medals>=1&&e.medals<=3){p.medals+=e.medals;if(e.medals===3)p.perfectClears++;}const r=payout(e.level);p.coins+=r;coins+=r;p.journeyScore=Math.max(p.journeyScore,int(e.points));p.highScore=Math.max(p.highScore,p.journeyScore);p.totalTargets+=int(e.targets);cleared.push(e.level);if(e.level%1000===0)milestones.push('World '+e.level/1000+' complete');else if(e.level%100===0)milestones.push('Chapter '+e.level/100+' complete');else if(e.level%10===0)milestones.push('Level '+e.level+' milestone');}return {coins,cleared,milestones};}
const dayIndex=n=>Number.isSafeInteger(n)&&n>=0&&n<1000000?n:-1;
const utcDay=()=>Math.floor(Date.now()/86400000);
const DAILY=[{label:'Clear 3 levels',goal:3,type:'clear'},{label:'Earn 2 perfect clears',goal:2,type:'perfect'},{label:'Break 8 targets',goal:8,type:'targets'}];
function dailyStatus(p,day=utcDay()){
 const daySafe=dayIndex(day),d=p.daily,mission=DAILY[Math.max(0,daySafe)%DAILY.length],current=d.day===daySafe;
 const streak=d.lastCompleted===daySafe||d.lastCompleted===daySafe-1?d.streak:0;
 const nextStreak=d.lastCompleted===daySafe-1?d.streak+1:1;
 return {...mission,day:daySafe,progress:current?Math.min(d.progress,mission.goal):0,claimed:current&&d.claimed,streak,reward:25+5*Math.min(7,nextStreak-1),blocked:daySafe<0||daySafe<d.day};
}
function addDaily(p,e,day){
 const m=dailyStatus(p,day),d=p.daily;if(m.blocked||m.claimed)return 0;
 if(d.day!==m.day){d.day=m.day;d.progress=0;d.claimed=false;}
 d.progress=Math.min(m.goal,d.progress+(m.type==='clear'?1:m.type==='perfect'?(e.medals===3?1:0):int(e.targets,100)));
 if(d.progress<m.goal)return 0;
 d.streak=d.lastCompleted===m.day-1?d.streak+1:1;d.lastCompleted=m.day;d.claimed=true;p.coins+=m.reward;return m.reward;
}
// Award only on accepted first clears. Existing base payouts and power prices are untouched.
function earnEngaged(p,events,day=utcDay()){
 const result={coins:0,cleared:[],milestones:[],skill:0,dailyBonus:0,bossBonus:0};
 for(const e of events){const base=earn(p,[e]);if(!base.cleared.length)continue;
  result.coins+=base.coins;result.cleared.push(...base.cleared);result.milestones.push(...base.milestones);
  if(e.primeBoss&&bossReward(e.level,e.genesis)){if(e.genesis)p.genesisPrimeBossClears++;else p.primeBossClears++;const bonus=bossReward(e.level,e.genesis);p.coins+=bonus;result.coins+=bonus;result.bossBonus+=bonus;}else if(e.boss){if(e.genesis)p.genesisGuardianClears++;else p.guardianClears++;}
  const skill=e.level>=3&&e.medals===3?3:0;p.coins+=skill;result.skill+=skill;result.coins+=skill;
  const daily=addDaily(p,e,day);result.dailyBonus+=daily;result.coins+=daily;
 }
 return result;
}
function stats(p){const at=(id)=>tracks.find(x=>x.id===id).stats[p.levels[id]];return {guide:at('guide'),cooldown:at('charge'),speed:p.control?1:at('force')/100,capacity:at('capacity'),mass:p.control?2.5:at('mass')/100,standard:p.control};}
function milestones(p){const completed=p.genesisStarted?p.genesisCompleted:p.completed;return [10,100,1000].map(step=>{const goal=Math.min(LIMIT,(Math.floor(completed/step)+1)*step);return {label:step===10?'10-level milestone':step===100?'Chapter milestone':'World milestone',goal,reward:baseReward(goal)*(step===10?1:step===100?5:20),done:completed===LIMIT};});}
function railPath(a,d){let x=105,y=315,dx=Math.cos(a),dy=Math.sin(a),out=[];for(let q=20;q<=d;q+=20){let remaining=20;while(remaining>1e-8){const xf=dx>0?(916-x)/dx:dx<0?(44-x)/dx:Infinity,yf=dy>0?(507-y)/dy:dy<0?(115-y)/dy:Infinity;const run=Math.min(remaining,Math.max(0,xf),Math.max(0,yf));x+=dx*run;y+=dy*run;remaining-=run;if(xf<=run+1e-8)dx=-dx;if(yf<=run+1e-8)dy=-dy;}out.push({x,y});}return out;}
return {KEY,LEGACY_KEY,CAMPAIGN_KEY,YARD_KEY,LIMIT,validYard,buildSettings,arenaCode,parseArenaCode,campaignCount,accessLevel,campaignClear,campaignBossClear,dailyBoardId,dailyBoardStatus,dailyBoardClear,buildResult,utcDay,dailyStatus,earnEngaged,HINT_COSTS,hintCost,buyHint,upgrades,cosmetic,all,gates,payout,bossReward,cumulative,empty,normalize,load,save,next,buy,earnedPower,nextGate,earn,stats,milestones,railPath,LOADOUT,isUnlocked,equipShot,equipSkin,startingShot};
});

/* RUSH application */
'use strict';
const {Engine,TYPES,isTarget,clamp,levelFor,LEVEL_COUNT,THEMES}=YEngine, $=id=>document.getElementById(id), canvas=$('arena'), W=960,H=560, origin={x:105,y:315};let c=canvas.getContext('2d');
const scene=(type,x,y)=>({type,x,y});
const profile=RushProgress.load(localStorage),records=profile.modes.campaign.records;
const unlocked=()=>Math.min(LEVEL_COUNT,Object.keys(records).length+1);
let engine=new Engine(W,H), level=1, current=levelFor(1), practice=false, mode='play', custom=false, testing=false, layout=[], history=[], future=[], tool='target', shots=0,total=0,best=0,aim=null,angle=0,power=1,busy=false,rest=0,outcome=false,particles=[],ripples=[],texts=[],shake=0,sound=false,audio,trail=[],last=performance.now(),acc=0, time=0, lastHit=0, shotState='ready';
let dailyDay=-1;
let rush=null,shotKind='normal',portrait=false,toastUntil=0,shotHint=null;
const menu=$('gameMenu'),orientationQuery=matchMedia('(max-width: 700px) and (orientation: portrait)');
function paused(){return menu.open||$('upgradeDialog').open||$('levelMap').open||$('editorDialog').open;}
function syncOrientation(){const next=orientationQuery.matches;if(next===portrait&&canvas.dataset.orientation)return;portrait=next;aim=null;canvas.width=portrait?H:W;canvas.height=portrait?W:H;canvas.dataset.orientation=portrait?'portrait':'landscape';document.body?.setAttribute('data-arena',portrait?'portrait':'landscape');}
function closeMenu(){if(menu.open)menu.close();}
$('menuOpen').onclick=()=>{aim=null;updateHintButton();menu.showModal();};$('menuClose').onclick=closeMenu;
const activeRush=()=>mode==='rush';
const activeBuild=()=>mode==='build'||(mode==='play'&&custom);
const activeDaily=()=>mode==='daily';
const activeCampaign=()=>mode==='play'&&!custom;
const activeCampaignBoss=()=>activeCampaign()&&!!rush?.board.primeBoss;
const activeCampaignMastery=()=>activeCampaign()&&!!rush?.board.mastery;
const activeCampaignCombat=()=>activeCampaignBoss()||activeCampaignMastery();
const activeBuildTest=()=>mode==='play'&&custom&&!!rush;
const activeCombat=()=>activeRush()||activeCampaignCombat()||activeBuildTest();
const shotSelectable=()=>activeRush()||activeBuildTest();
const rushStats=()=>({...RushProgress.stats(profile),unlockLevel:RushProgress.accessLevel(profile)+1});
const ready=()=>!paused()&&(activeCombat()?(!outcome&&rush.canFire(shotKind)):!busy&&!outcome);
function updateHintButton(){updateProgress();const b=$('hintBuy'),cost=RushProgress.hintCost(profile);b.hidden=!activeCombat()||activeBuildTest();b.textContent=shotHint?'Show current hint':cost?'Shooting hint · '+cost+' Energy':'Shooting hint · Free';b.disabled=!activeCombat()||!rush||!rush.canFire('normal')||!!rush.engine.shot||(!shotHint&&profile.coins<cost);$('hintFeedback').textContent=!b.hidden&&b.disabled&&profile.coins<cost?'Not enough Energy for another hint.':'';}
$('hintBuy').onclick=()=>{
 if(!activeCombat()||!rush||activeBuildTest())return;if(shotHint){closeMenu();return;}if(profile.coins<RushProgress.hintCost(profile))return;
 const recommendation=YRush.findHint(rush);
 if(!recommendation){$('hintFeedback').textContent='No reliable angle found yet. No Energy spent.';return;}
 if(!RushProgress.buyHint(profile))return;
 shotKind='normal';shotHint=recommendation;angle=recommendation.angle;power=1;persist();updateAmmo();$('hintFeedback').textContent='';closeMenu();status('Follow the gold guide at full power. Moving targets may shift.');
};

function updateProgress(){
 $('wallet').textContent=profile.coins.toLocaleString();const canUpgrade=RushProgress.all.some(u=>{const t=RushProgress.next(profile,u.id);return t&&RushProgress.accessLevel(profile)>=t.gate&&profile.coins>=t.cost;});$('upgradeReady').hidden=!canUpgrade;$('shopOpen').setAttribute('data-ready',canUpgrade);
 $('recordScore').textContent=profile.highScore.toLocaleString();
 const milestone=RushProgress.milestones(profile)[0],gate=RushProgress.nextGate(profile);
 const daily=RushProgress.dailyStatus(profile);$('missionText').textContent=daily.claimed?'Daily complete':daily.label;
 $('missionProgress').max=daily.goal;$('missionProgress').value=daily.progress;
 $('journeyCount').textContent=profile.genesisStarted?'Genesis '+profile.genesisCompleted.toLocaleString()+' / 10,000':profile.completed.toLocaleString()+' / 10,000 cleared';
 $('powerCount').textContent=RushProgress.earnedPower(profile)+' / 50 upgrades';
 $('nextGate').textContent=gate===null?'All power tiers purchased':gate<=RushProgress.accessLevel(profile)?'Upgrade available to build':'Next power unlock: level '+gate.toLocaleString();
 $('controlMode').textContent=profile.control?'Standard striker':'Upgraded striker';$('controlMode').setAttribute('aria-pressed',profile.control);
 $('medalCount').textContent=(profile.genesisStarted?profile.genesisMedals:profile.medals).toLocaleString()+' stars · '+(profile.genesisStarted?profile.genesisPerfect:profile.perfectClears).toLocaleString()+' perfect';$('journeyProgress').max=10000;$('journeyProgress').value=profile.genesisStarted?profile.genesisCompleted:profile.completed;
 const c=profile.modes.campaign,b=profile.modes.build,d=RushProgress.dailyBoardStatus(profile);$('modeRushSummary').textContent=(profile.genesisStarted?'Genesis ':'')+(profile.genesisStarted?profile.genesisCompleted:profile.completed).toLocaleString()+' cleared';$('modeCampaignSummary').textContent=RushProgress.campaignCount(profile).toLocaleString()+' cleared';$('modeBuildSummary').textContent=b.draft.length+' objects · '+b.clears+' tests cleared';$('modeDailySummary').textContent=d.claimed?'Today cleared':d.streak+' day streak';
 if(activeCampaign()){const stars=Object.values(c.records).reduce((a,v)=>a+v,0);$('journeyCount').textContent=RushProgress.campaignCount(profile).toLocaleString()+' / 10,000 cleared';$('journeyProgress').value=RushProgress.campaignCount(profile);$('medalCount').textContent=stars.toLocaleString()+' stars · '+Object.values(c.records).filter(v=>v===3).length+' perfect';$('recordScore').textContent=stars.toLocaleString();$('missionText').textContent='Clear level '+unlocked().toLocaleString();$('missionProgress').max=10000;$('missionProgress').value=RushProgress.campaignCount(profile);}
 if(activeBuild()){$('journeyCount').textContent=b.draft.length+' objects · '+b.tests+' tests';$('journeyProgress').max=Math.max(1,b.tests);$('journeyProgress').value=b.clears;$('medalCount').textContent=b.clears+' wins · '+b.bestStars+' best stars';$('recordScore').textContent=String(b.bestStars);$('missionText').textContent='Create and test a yard';$('missionProgress').max=1;$('missionProgress').value=b.clears>0?1:0;}
 if(activeDaily()){const ds=profile.modes.daily;$('journeyCount').textContent=ds.clears+' daily boards cleared';$('journeyProgress').max=1;$('journeyProgress').value=d.claimed?1:0;$('medalCount').textContent=ds.totalStars+' stars · '+d.streak+' day streak';$('recordScore').textContent=String(d.best);$('missionText').textContent=d.claimed?'Daily clear complete':'Clear today’s board';$('missionProgress').max=1;$('missionProgress').value=d.claimed?1:0;}
 $('controlMode').hidden=!activeRush();

}
function persist(){const saved=RushProgress.save(localStorage,profile);$('saveWarning').hidden=saved;if(!saved)status('Progress could not be saved on this device.');updateProgress();}
const upgradeDialog=$('upgradeDialog');
const shopPower={
 guide:{name:'Aim assist',desc:'See farther along your shot path.',icon:'aim',measure:(n,u)=>(u.stats[n]/u.stats[0]).toFixed(1).replace(/\.0$/,'')+'× range'},
 charge:{name:'Rapid fire',desc:'Shoot again sooner on ordinary levels.',icon:'charge',measure:(n,u)=>(u.stats[n]/120).toFixed(2)+'s delay'},
 force:{name:'Launch power',desc:'Launch your striker faster.',icon:'power',measure:(n,u)=>u.stats[n]+'% speed'},
 capacity:{name:'Extra ammo',desc:'Carry more rounds into each level.',icon:'ammo',measure:n=>n===0?'Base ammo':n+' bonus / 2 levels'},
 mass:{name:'Heavy impact',desc:'More striker weight for stronger collisions.',icon:'impact',measure:(n,u)=>Math.round(u.stats[n]/250*100)+'% weight'}
};
let shopTab='power';
function element(tag,cls,text=''){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
function shopIcon(kind,solar=false){
 const icon=element('canvas','gearIcon');icon.width=96;icon.height=96;icon.setAttribute('aria-hidden','true');const g=icon.getContext('2d');
 const colors={aim:'#79ddff',charge:'#e3b1ff',power:'#ffc974',ammo:'#9ceeae',impact:'#ffa18b',normal:'#78eaff',heavy:'#ffd077',split:'#92f9e6',pierce:'#ffb477',pulse:'#94b6ff',skin:'#ffd77c'};
 const color=solar?'#ffd77c':colors[kind]||'#78eaff';g.translate(48,48);g.fillStyle=color+'1c';g.beginPath();g.arc(0,0,42,0,Math.PI*2);g.fill();g.lineCap='round';g.lineJoin='round';g.strokeStyle=color;g.fillStyle=color;g.lineWidth=5;
 const line=(a,b,c,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();};const ring=(x,y,r)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();};
 const orb=(x,y,r)=>{const grad=g.createRadialGradient(x-5,y-7,1,x,y,r);grad.addColorStop(0,'#fff');grad.addColorStop(.35,color);grad.addColorStop(1,'#293456');g.fillStyle=grad;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.strokeStyle=color;g.lineWidth=3;g.stroke();};
 if(kind==='aim'){ring(0,0,23);ring(0,0,8);for(const [a,b,c,d] of [[-35,0,-18,0],[18,0,35,0],[0,-35,0,-18],[0,18,0,35]])line(a,b,c,d);}
 else if(kind==='charge'||kind==='power'){g.beginPath();g.moveTo(8,-31);g.lineTo(-22,3);g.lineTo(-2,3);g.lineTo(-8,32);g.lineTo(24,-5);g.lineTo(5,-5);g.closePath();g.fill();}
 else if(kind==='ammo'){for(const x of [-19,0,19]){g.beginPath();g.roundRect(x-6,-25,12,44,5);g.fill();line(x-6,12,x+6,12);}}
 else if(kind==='impact'){orb(0,0,17);for(let i=0;i<8;i++){const a=i*Math.PI/4;line(Math.cos(a)*26,Math.sin(a)*26,Math.cos(a)*35,Math.sin(a)*35);}}
 else if(kind==='split'){orb(-15,-9,15);orb(15,9,15);}
 else if(kind==='pierce'){orb(-9,6,15);line(4,-6,31,-30);line(31,-30,12,-28);line(31,-30,29,-12);}
 else if(kind==='pulse'){ring(0,0,33);ring(0,0,25);orb(0,0,13);}
 else{orb(0,0,kind==='heavy'?27:23);ring(0,0,kind==='heavy'?34:31);}
 return icon;
}
function gearCard(icon,title,detail){const card=element('article','gearCard');const top=element('div','gearTop');top.append(icon);const copy=element('div','gearCopy');copy.append(element('strong','gearName',title),element('p','gearDesc',detail));top.append(copy);card.append(top);return card;}
function setShopStatus(msg){$('upgradeStatus').textContent=msg;}
function shopButton(label,disabled=false){const b=element('button','gearAction',label);b.type='button';b.disabled=disabled;return b;}
function selectShopTab(tab){shopTab=tab;setShopStatus('');renderShop();upgradeDialog.scrollTop=0;}
function renderShop(){
 $('upgradeBalance').textContent=profile.coins.toLocaleString()+' Energy';
 $('shopProgress').textContent=RushProgress.earnedPower(profile)+' / 50 power upgrades';
 for(const b of $('shopTabs').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.shopTab===shopTab));
 const list=$('upgradeList'),missions=$('missionList');list.replaceChildren();missions.replaceChildren();list.hidden=shopTab==='rewards';missions.hidden=shopTab!=='rewards';
 if(shopTab==='power'){
  if(!activeRush())list.append(element('p','gearDesc','Power upgrades are shared in your profile and apply in Rushshot. Puzzle modes use fixed standard shots; aim assist and cosmetics carry over.'));
  const order=[...RushProgress.upgrades].sort((a,b)=>{const x=RushProgress.next(profile,a.id),y=RushProgress.next(profile,b.id);return (x?.gate??Infinity)-(y?.gate??Infinity);});
  for(const u of order){
   const meta=shopPower[u.id],n=profile.levels[u.id],tier=RushProgress.next(profile,u.id),locked=!!tier&&RushProgress.accessLevel(profile)<tier.gate,affordable=!!tier&&profile.coins>=tier.cost;
   const card=gearCard(shopIcon(meta.icon),meta.name,meta.desc);card.dataset.power=u.id;
   const ranks=element('div','gearRanks');ranks.append(element('span','gearTag','Tier '+n+' / '+u.tiers.length));const bar=element('progress','gearProgress');bar.max=u.tiers.length;bar.value=n;bar.setAttribute('aria-label',meta.name+' tier');ranks.append(bar);card.append(ranks);
   const compare=element('div','gearCompare');const current=element('div','gearValue');current.append(element('small','','Current'),element('strong','',meta.measure(n,u)));compare.append(current);if(tier){const next=element('div','gearValue nextValue');next.append(element('small','','Next'),element('strong','',meta.measure(n+1,u)));compare.append(next);}card.append(compare);
   const b=shopButton(!tier?'Max level':locked?'Level '+tier.gate.toLocaleString()+' · '+tier.cost.toLocaleString()+' Energy':!affordable?tier.cost.toLocaleString()+' Energy needed':'Upgrade · '+tier.cost.toLocaleString()+' Energy',!tier||locked||!affordable);b.dataset.upgrade=u.id;
   if(!tier)card.dataset.state='max';else if(locked)card.dataset.state='locked';else if(affordable)card.dataset.state='ready';
   b.onclick=()=>{const y=upgradeDialog.scrollTop;if(RushProgress.buy(profile,u.id)){if(activeRush()&&rush){rush.configure(rushStats());shotHint=null;}persist();updateAmmo();renderShop();upgradeDialog.scrollTop=y;setShopStatus(meta.name+' upgraded!');tone(850,.12,.08);}};card.append(b);list.append(card);
  }
 }else if(shopTab==='gear'){
  for(const [id,item] of Object.entries(RushProgress.LOADOUT)){
   const unlocked=RushProgress.isUnlocked(profile,id),selected=profile.preferredShot===id;
   const card=gearCard(shopIcon(id),item.name,item.desc);card.dataset.loadout=id;
   card.append(element('div','gearTag',item.cost+' ammo / shot'));
   const b=shopButton(selected?'Equipped':unlocked?'Equip':'Unlock at level '+item.gate.toLocaleString(),selected||!unlocked);b.dataset.equipShot=id;b.setAttribute('aria-label',item.name+' — '+b.textContent);b.setAttribute('aria-pressed',String(selected));if(selected)card.dataset.state='equipped';if(!unlocked)card.dataset.state='locked';
   b.onclick=()=>{const y=upgradeDialog.scrollTop;if(!RushProgress.equipShot(profile,id))return;if(activeRush()&&rush&&!rush.complete&&!rush.failed){shotKind=RushProgress.startingShot(profile,rush.ammo,rush.availableShots);shotHint=null;}persist();updateAmmo();renderShop();upgradeDialog.scrollTop=y;setShopStatus(item.name+' equipped. Used whenever enough ammo is available at the start of a level.');};card.append(b);list.append(card);
  }
  const blue=gearCard(shopIcon('normal'),'Ion blue','Original striker appearance.');const blueButton=shopButton(!profile.skinEquipped?'Equipped':'Equip',!profile.skinEquipped);blueButton.dataset.equipSkin='ion';blueButton.onclick=()=>{RushProgress.equipSkin(profile,false);persist();renderShop();setShopStatus('Ion blue equipped.');};blue.append(blueButton);list.append(blue);
  const solar=gearCard(shopIcon('skin',true),'Solar gold','Golden striker and trail. Appearance only.');const owned=profile.levels.skin>0,tier=RushProgress.next(profile,'skin');
  const b=shopButton(owned?(profile.skinEquipped?'Equipped':'Equip'):RushProgress.accessLevel(profile)<tier.gate?'Unlock at level '+tier.gate:'Unlock · '+tier.cost+' Energy',owned?profile.skinEquipped:RushProgress.accessLevel(profile)<tier.gate||profile.coins<tier.cost);b.dataset.upgrade='skin';b.dataset.equipSkin='solar';b.onclick=()=>{if(owned?RushProgress.equipSkin(profile,true):RushProgress.buy(profile,'skin')){persist();renderShop();setShopStatus('Solar gold equipped.');}};solar.append(b);list.append(solar);
 }else{
  const daily=RushProgress.dailyStatus(profile),dailyCard=gearCard(shopIcon('skin',true),'Rush daily mission',daily.label+' · '+daily.progress+' / '+daily.goal);
  const dailyBar=element('progress','gearProgress');dailyBar.max=daily.goal;dailyBar.value=daily.progress;dailyBar.setAttribute('aria-label','Daily challenge progress');dailyCard.append(dailyBar,element('span','gearTag',daily.claimed?'Reward claimed':daily.reward+' bonus Energy'),element('p','gearDesc',daily.streak+' day streak · Resets at midnight UTC'));dailyCard.dataset.daily='true';missions.append(dailyCard);
  const challenge=RushProgress.dailyBoardStatus(profile),challengeCard=gearCard(shopIcon('aim'),'Daily board',challenge.claimed?'Cleared today · '+challenge.best+' stars':'One certified board each day');challengeCard.append(element('span','gearTag',challenge.claimed?'Reward claimed':challenge.reward+' bonus Energy'),element('p','gearDesc',challenge.streak+' day streak · independent from Rush'));missions.append(challengeCard);
  const skill=gearCard(shopIcon('guide'),'Perfect clear bonus','Earn 3 extra Energy for each first perfect clear from level 3.');missions.append(skill);
  for(const m of RushProgress.milestones(profile)){const card=gearCard(shopIcon('skin',true),m.label,m.done?'Completed':'Reach level '+m.goal.toLocaleString());card.append(element('span','gearTag',m.done?'Claimed':m.reward+' bonus Energy'));missions.append(card);}
  const completed=profile.genesisStarted?profile.genesisCompleted:profile.completed;
  const card=gearCard(shopIcon('impact'),'Guardian milestones',(profile.genesisStarted?profile.genesisGuardianClears:profile.guardianClears)+' guardians · '+(profile.genesisStarted?profile.genesisPrimeBossClears:profile.primeBossClears)+' prime bosses · '+Math.floor(completed/1000)+' eras completed');missions.append(card);
  if(profile.legacyWave>1)missions.append(element('p','gearDesc','Previous Rush record: wave '+profile.legacyWave+'. Your energy and purchased upgrades are retained.'));
  missions.append(element('p','gearDesc','Rewards are granted automatically on first clears. No purchase required.'));
 }
}
for(const b of $('shopTabs').querySelectorAll('button'))b.onclick=()=>selectShopTab(b.dataset.shopTab);
function openShop(){aim=null;closeMenu();shopTab='power';$('upgradeStatus').textContent='';renderShop();upgradeDialog.showModal();upgradeDialog.scrollTop=0;}
$('shopOpen').onclick=openShop;$('upgradeClose').onclick=()=>upgradeDialog.close();
$('controlMode').onclick=()=>{profile.control=!profile.control;if(activeRush()&&rush){rush.configure(rushStats());shotHint=null;}persist();status(profile.control?'Standard striker: shots settle before the next launch.':'Upgraded striker: overlapping shots.');updateAmmo();};
const shotNames=Object.fromEntries(Object.entries(YRush.SHOTS).map(([k,s])=>[k,s.name]));
function cycleShot(){if(!shotSelectable()||paused()||rush.failed||rush.complete)return;const next=rush.availableShots.filter(k=>rush.ammo>=YRush.SHOTS[k].cost);if(!next.length)return;shotKind=next[(next.indexOf(shotKind)+1)%next.length];shotHint=null;updateAmmo();}
$('shotCycle').onclick=cycleShot;
let lastAmmoUI='';function updateAmmo(){if(!shotSelectable()||!rush)return;if(rush.ammo>0&&rush.ammo<YRush.SHOTS[shotKind].cost)shotKind='normal';const boss=rush.board.primeBoss?engine.bodies.find(b=>b.primeBoss):null,shielded=!!boss&&YRush.bossShielded(boss);const key=[rush.wave,rush.ammo,rush.ammoMax,shotKind,rush.failed,rush.complete,rush.canFire(shotKind),paused(),engine.counter?.state,engine.integrity,shielded].join(':');if(key===lastAmmoUI)return;lastAmmoUI=key;const shot=YRush.SHOTS[shotKind];$('ammoText').textContent=' / '+rush.ammoMax;$('shotCycle').textContent=shotNames[shotKind]+' · '+shot.cost+' ammo ↻';$('shotCycle').disabled=rush.complete||rush.failed||rush.ammo<2;$('shotCycle').setAttribute('aria-label',shotNames[shotKind]+' shot, '+shot.cost+' ammo. Tap to change');$('shotCycle').setAttribute('data-shot',shotKind);$('gestureHint').textContent=rush.complete?'Journey complete':rush.failed?'Retry this level':engine.counter?.state==='charge'?(rush.canFire(shotKind)?'Counterattack charging · fire now':'Counterattack charging…'):engine.counter?.state==='flight'?(rush.canFire(shotKind)?'Incoming · fire to intercept':'Counterattack incoming!'):rush.ammo===0?'Last shot in flight…':rush.reloading?'Reloading…':!rush.canFire(shotKind)?'Wait for your shot…':rush.level===1?'Pull back, release to shoot':rush.board.primeBoss?(shielded?'Shield active · wait or use Pierce':rush.board.bossDifficulty.shield?'Shield open · fire at will':'Lead the moving boss'):rush.level===4?'Hit the red barrel!':'Pull back to aim · Hint in menu';canvas.dataset.ready=String(rush.canFire(shotKind)&&!paused());}
const clone=x=>JSON.parse(JSON.stringify(x));
function status(msg){$('status').textContent=msg;if(mode==='play'||mode==='daily'||mode==='build'){$('gestureHint').textContent=msg==='Ready to launch.'||msg==='Ready for your next shot.'?'Pull back, release to shoot':msg;canvas.dataset.ready=String(ready());}}
function tone(freq=250,ms=.08,vol=.09){if(!sound)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();let o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(freq*.65,audio.currentTime+ms);g.gain.setValueAtTime(vol,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+ms);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+ms);}catch{}}
function counters(){
 $('targetCaption').textContent=activeRush()?'TARGETS':'CRATES';$('ammoText').hidden=!activeRush();
 $('shotsCaption').textContent=activeRush()?'AMMO':'SHOTS';
 $('comboCaption').textContent='CHAIN';
 $('targets').textContent=activeRush()?rush.engine.remaining:engine.score+' / '+total;
 $('shots').textContent=activeRush()?rush.ammo:shots;if(shotSelectable())updateAmmo();
 $('combo').textContent='×'+Math.max(1,best);
}
function init(data,reset=true){toastUntil=0;$('clearToast').hidden=true;if(reset)engine.reset(data);total=engine.remaining;shots=custom?profile.modes.build.settings.ammo:current.shots;best=0;aim=null;angle=0;power=1;busy=false;shotState="ready";rest=0;outcome=false;acc=0;particles=[];ripples=[];texts=[];trail=[];shake=0;$('overlay').hidden=true;counters();status(mode==='build'?'Tap a clear tile to place an object.':'Ready to launch.');}
function updateHeader(){document.body?.setAttribute('data-mode',mode);$('modeName').textContent=activeRush()?'RUSHSHOT':activeBuild()?'BUILD':activeDaily()?'DAILY':'CAMPAIGN';syncOrientation();
 $('menuHelp').textContent=activeRush()?'Pull back and release to launch. Tap the striker or shot label to cycle shot types. Tap your energy balance to buy upgrades. Get a shooting hint in the pause menu. Pierce breaks armor; Pulse sends a shockwave. The standard striker waits for each shot to settle.':mode==='build'?'Open Tools to build, configure, save or test your arena.':activeBuildTest()?'Test any shot type. Custom rewards never change Campaign or Rushshot progress.':activeDaily()?'A new certified puzzle each UTC day. Fixed standard shots; earn Energy once per day.':'Pull back and release to launch a standard striker. Clear all targets using fixed standard shots. Practice levels do not unlock campaign progress.';
 $('saveNote').textContent=activeRush()?'Level checkpoints, upgrades and energy saved on this device':'Progress saved on this device';
 $('rush').setAttribute('aria-pressed',activeRush());$('dailyMode').setAttribute('aria-pressed',activeDaily());$('rushControls').hidden=false;$('shotCycle').hidden=!shotSelectable();$('editorOpen').hidden=mode!=='build';$('dailyRetry').hidden=!activeDaily();
 $('campaignControls').hidden=!activeCampaign();
 $('previous').parentElement.hidden=!activeCampaign();
 if(activeRush()){
  $('play').setAttribute('aria-pressed','false');$('build').setAttribute('aria-pressed','false');$('playTools').hidden=true;$('editorTools').hidden=true;
  $('title').textContent=rush.complete?(rush.genesis?'Genesis complete':'Rushshot Champion'):current.name;
  $('levelLabel').textContent=(rush.genesis?'GENESIS ':'LEVEL ')+rush.wave.toLocaleString()+' / 10,000';
  $('hint').textContent=rush.board.primeBoss?rush.board.hint:rush.board.bossTarget?'Break the guardian shield, then clear the yard.':rush.board.director.patrols?rush.board.hint+' Patrol targets move between shots.':rush.board.hint;
  $('chapterLabel').textContent=current.title+' · '+current.director.eraName+' · Chapter '+current.chapter+' / 100';
  $('sceneTip').textContent='';updateProgress();
  return;
 }
 $('play').setAttribute('aria-pressed',activeCampaign());$('build').setAttribute('aria-pressed',activeBuild());$('playTools').hidden=mode==='build';$('editorTools').hidden=false;
 $('title').textContent=mode==='build'?'World editor':custom?'Custom yard':current.name;
 $('levelLabel').textContent=activeDaily()?'DAILY CHALLENGE · '+new Date(dailyDay*86400000).toISOString().slice(0,10):mode==='build'?'BUILD MODE':custom?'YOUR CREATION':(practice?'PRACTICE · ':'')+'LEVEL '+level.toLocaleString()+' / 10,000';
 $('hint').textContent=mode==='build'?'Place objects, then test your world.':custom?'Clear every target. Custom weapons, ammo and launcher health are available.':activeCampaignBoss()?'Lead the moving boss. Time shots for the open shield and intercept counterfire.':current.hint;
 $('sceneTip').textContent=mode==='build'?'TAP TO PLACE':'PULL • AIM • RELEASE';
 canvas.dataset.ready=String(mode==='build'||ready());
 $('previous').disabled=custom||level<=1;$('next').disabled=custom||level>=LEVEL_COUNT||(!practice&&level>=unlocked());
 $('chapterLabel').textContent=activeDaily()?'Daily board · fixed rules · UTC reset':activeBuild()?'Your saved creation':current.title+' · Chapter '+current.chapter+' / 100 · '+Object.keys(records).length.toLocaleString()+' cleared';updateProgress();
}
function playLevel(n,p=false){if(!Number.isInteger(n)||n<1||n>LEVEL_COUNT||(!p&&n>unlocked()))return;rush=null;shotHint=null;shotKind='normal';lastAmmoUI='';level=n;practice=p;mode='play';custom=false;testing=false;
 if(YRush.isPrime(n)||YRush.isMastery(n)){rush=new YRush.Rush({startLevel:n,singleLevel:true,stats:{standard:true}});current=rush.board;engine=rush.engine;}else{engine=new Engine(W,H);current=levelFor(n);}
 layout=clone(current.objects);if(!p)profile.modes.campaign.checkpoint=n;profile.modes.active='campaign';init(layout,!rush);updateHeader();persist();}

const modal=$('levelMap'), chapter=$('chapter'), practiceToggle=$('practiceMode');
for(let i=1;i<=100;i++){let opt=document.createElement('option');opt.value=i;opt.textContent='Chapter '+i+' · '+THEMES[Math.floor((i-1)/10)][0];chapter.append(opt);}
function renderMap(){let first=(Number(chapter.value)-1)*100+1;let grid=$('mapGrid');grid.replaceChildren();for(let n=first;n<first+100;n++){let b=document.createElement('button');b.className='levelTile';b.textContent=n.toLocaleString();b.title=YRush.isPrime(n)?'Boss battle':YRush.isMastery(n)?'Mastery challenge':levelFor(n).name;if(n%10===0||YRush.isMastery(n))b.classList.add('mastery');b.disabled=!practiceToggle.checked&&n>unlocked();if(records[n]){b.classList.add('cleared');b.textContent+=' ✦'.repeat(records[n]);}if(n===level)b.setAttribute('aria-current','true');b.onclick=()=>{modal.close();playLevel(n,practiceToggle.checked);};grid.append(b);} $('mapProgress').textContent=Object.keys(records).length.toLocaleString()+' / 10,000 completed';}
$('mapOpen').onclick=()=>{chapter.value=current.chapter;practiceToggle.checked=practice;renderMap();modal.showModal();};$('mapClose').onclick=()=>modal.close();chapter.onchange=renderMap;practiceToggle.onchange=renderMap;
function startCampaign(){playLevel(profile.modes.campaign.checkpoint,false);}
function saveBuildDraft(){profile.modes.build.draft=clone(layout);persist();}
function buildMode(){if(mode==='build')return;engine=new YRush.ArenaEngine(W,H);current={...levelFor(1),theme:THEMES[profile.modes.build.settings.theme]};rush=null;shotHint=null;shotKind='normal';mode='build';practice=false;custom=true;testing=false;history=[];future=[];selectedBuild=-1;layout=clone(profile.modes.build.draft);profile.modes.active='build';init(layout);updateHeader();persist();}
function startDaily(day=RushProgress.utcDay()){rush=null;engine=new Engine(W,H);dailyDay=day;current=levelFor(RushProgress.dailyBoardId(day));mode='daily';practice=false;custom=false;testing=false;layout=clone(current.objects);profile.modes.active='daily';init(layout);updateHeader();persist();}
const editorDialog=$('editorDialog');let selectedBuild=-1; $('editorOpen').onclick=()=>{if(mode==='build'){syncBuildSettings();editorDialog.showModal();$('editorTools').scrollTop=0;drawBuildPreviews();}};$('editorClose').onclick=()=>editorDialog.close();
function closeEditor(){if(editorDialog.open)editorDialog.close();}

function buildProblem(yard=layout,settings=profile.modes.build.settings){if(!RushProgress.validYard(yard))return 'Invalid arena objects.';if(!yard.some(YRush.buildTarget))return 'Place at least one target before testing.';for(let c=1;c<=4;c++)if(yard.filter(o=>o.type==='portal'&&(o.channel||1)===c).length===1)return 'Portal pair '+c+' needs two matching portals.';for(let i=0;i<yard.length;i++){const a=yard[i],r=YRush.buildRadius(a);if(a.x-r<170||a.x+r>931||a.y-r<100||a.y+r>522||yard.slice(i+1).some(b=>Math.hypot(a.x-b.x,a.y-b.y)<r+YRush.buildRadius(b)+5))return 'Objects overlap or extend outside the arena.';}for(let channel=1;channel<=4;channel++)if(yard.some(o=>o.type==='gate'&&(o.channel||1)===channel)&&!yard.some(o=>o.type==='switch'&&(o.channel||1)===channel))return 'Gate '+channel+' needs a matching switch.';if(settings.goal==='survive'&&!yard.some(o=>o.type==='boss'&&o.attack!==false))return 'Survival needs a boss with counterfire enabled.';return '';}
function playCustom(){const problem=buildProblem();if(problem){$('editorStatus').textContent=problem;if(!layout.some(YRush.buildTarget))closeEditor();status(problem);return;}closeEditor();mode='play';custom=true;testing=true;shotKind='normal';shotHint=null;lastAmmoUI='';profile.modes.active='build';rush=new YRush.ArenaSession(layout,profile.modes.build.settings);engine=rush.engine;current={...rush.board,theme:THEMES[profile.modes.build.settings.theme]};init(layout,false);updateHeader();persist();}
function startRush(){
 shotHint=null;mode='rush';profile.modes.active='rush';custom=false;testing=false;shotKind='normal';lastAmmoUI='';const genesis=profile.genesisStarted,completed=genesis?profile.genesisCompleted:profile.completed;rush=new YRush.Rush({startLevel:Math.min(10000,completed+1),points:genesis?profile.genesisScore:profile.journeyScore,complete:completed===10000,stats:rushStats(),evolution:true,genesis});current=rush.board;engine=rush.engine;shotKind=RushProgress.startingShot(profile,rush.ammo,rush.availableShots);
 total=rush.total;best=0;shots=0;aim=null;angle=0;power=1;toastUntil=0;$('clearToast').hidden=true;busy=false;outcome=false;acc=0;particles=[];ripples=[];texts=[];trail=[];shake=0;$('overlay').hidden=true;
 counters();status('Tap the shot label to change shot type.');updateHeader();persist();if(rush.complete)finishRush();
}
function restart(){if(activeRush())return startRush();if(activeDaily())return startDaily();if(activeCampaignCombat())return playLevel(level,practice);if(activeBuildTest())return playCustom();init(layout);updateHeader();}
function haptic(ms){if(sound&&!reducedMotion.matches)try{navigator.vibrate?.(ms);}catch{}}
function fire(a,p){
 if(activeCombat()){if(paused()||outcome||!rush.fire(a,p,shotKind))return false;shotHint=null;aim=null;if(activeCampaignCombat()||activeBuildTest()){shots=rush.ammo;status('Striker launched!');}tone(390,.12);haptic(12);counters();return true;}
 if(paused()||!(mode==='play'||mode==='daily')||busy||outcome||!shots||p<.1)return false;engine.startShot(a,p);shots--;busy=true;shotState='active';rest=0;acc=0;trail=[];aim=null;status('Striker launched!');tone(390,.12);counters();return true;}
function failRush(){outcome=true;$('overlay').hidden=false;$('stars').textContent='◇ ◇ ◇';$('resultTitle').textContent=rush.engine.integrity===0?'Launcher disabled':'Out of ammunition';$('resultText').textContent=(rush.engine.integrity===0?'Your launcher took four hits. Interrupt counterattacks by hitting the boss.':rush.engine.remaining+' targets left.')+' · Retry with full ammo. Your saved energy and upgrades are safe.';$('resultAction').textContent='Retry';$('retry').hidden=true;status(rush.engine.integrity===0?'Launcher disabled. Retry your saved checkpoint.':'Out of ammunition. Retry your saved checkpoint.');updateAmmo();}
function finishRush(){outcome=true;$('overlay').hidden=false;$('stars').textContent='✦ ✦ ✦';$('resultTitle').textContent=rush.genesis?'Genesis Champion!':'Rushshot Champion!';$('resultText').textContent=rush.genesis?'Genesis cleared · '+profile.genesisScore.toLocaleString()+' points':'All 10,000 levels cleared · Genesis unlocked';$('resultAction').textContent=rush.genesis?'Play Campaign':'Enter Genesis';$('retry').textContent='Practice final level';$('retry').hidden=false;status('Your 10,000-level journey is complete!');}
function finish(won){$('retry').hidden=false;$('retry').textContent='Replay';outcome=true;busy=false;let used=activeBuildTest()?rush.spent:current.shots-shots,stars=won?(used<=current.par?3:shots>=1?2:1):0;
 let extra=0;if(activeDaily()){if(won)extra=RushProgress.dailyBoardClear(profile,dailyDay,stars);persist();}else if(custom){RushProgress.buildResult(profile,won,stars);persist();}else if(won&&!practice&&level<=unlocked()){extra=activeCampaignBoss()?RushProgress.campaignBossClear(profile,level,stars):RushProgress.campaignClear(profile,level,stars);persist();}
 $('overlay').hidden=false;$('stars').textContent=won?'✦ '.repeat(stars)+'◇ '.repeat(3-stars):'◇ ◇ ◇';
 $('resultTitle').textContent=won?(activeDaily()?'Daily challenge cleared!':level===LEVEL_COUNT&&!custom&&!practice?'Campaign complete!':!custom&&level%100===0?'Chapter complete!':!custom&&(level%10===0||activeCampaignMastery())?'Mastery cleared!':activeCampaignBoss()?'Boss defeated!':'Yard cleared!'):(activeCombat()&&engine.integrity===0?'Launcher disabled':'Out of shots');
 $('resultText').textContent=won?'Cleared '+total+' targets · best chain ×'+Math.max(1,best)+(practice?' · practice only':'')+(extra?' · +'+extra+' Energy':''):engine.score+' of '+total+' targets cleared. Try a different angle.';
 $('resultAction').textContent=activeDaily()?'Play again':custom?'Back to editor':won&&level<LEVEL_COUNT?'Next yard':won?'Play again':'Retry yard';status(won?'Yard cleared!':'Try a different angle.');updateHeader();if(won)tone(700,.25,.1);}
function pos(e){const r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;return portrait?{x:(1-v)*W,y:u*H}:{x:u*W,y:v*H};}
const buildFields=['angle','size','health','speed','shield','attack','tactic','channel'];
function readBuildObject(type,x,y){const o={type,x,y},keys=['angle','size',...(['armored','guardian','boss'].includes(type)?['health']:[]),...(['moving','movingWall','rotating','boss'].includes(type)?['speed']:[]),...(type==='boss'?['shield','attack','tactic']:[]),...(['portal','switch','gate'].includes(type)?['channel']:[])];for(const k of keys){const el=$('build'+k),v=el.type==='checkbox'?el.checked:Number(el.value);if((k==='angle'&&v===0)||(k==='size'&&v===1))continue;o[k]=v;}return o;}
const settingsFields={ammo:'buildAmmo',integrity:'buildIntegrity',name:'buildName',grid:'buildGrid',theme:'buildTheme',goal:'buildGoal',seconds:'buildTime'};
THEMES.forEach((theme,i)=>{const option=document.createElement('option');option.value=i;option.textContent=theme[0];$('buildTheme').append(option);});
function syncBuildSettings(){const b=profile.modes.build;for(const [key,id] of Object.entries(settingsFields))$(id).value=b.settings[key];$('buildSlot').value=b.slot;$('applyBuild').disabled=selectedBuild<0;$('undo').disabled=!history.length;$('redo').disabled=!future.length;for(const option of $('buildSlot').options){const item=b.slots[Number(option.value)];option.textContent='Arena '+(Number(option.value)+1)+(item?' · '+item.settings.name:'');}}
function updateBuildSettings(){const b=profile.modes.build,raw={};for(const [key,id] of Object.entries(settingsFields))raw[key]=['name','goal'].includes(key)?$(id).value:Number($(id).value);b.settings=RushProgress.buildSettings(raw);b.slot=Number($('buildSlot').value);syncBuildSettings();current={...current,theme:THEMES[b.settings.theme]};shots=b.settings.ammo;counters();persist();}
function rememberBuild(){history.push(clone(layout));if(history.length>100)history.shift();future=[];}
function refreshBuild(msg){selectedBuild=-1;init(layout);saveBuildDraft();syncBuildSettings();closeEditor();status(msg);}
function validPlace(o,ignore=-1){const r=YRush.buildRadius(o);return o.x>=205&&o.x<=905&&o.y>=128&&o.y<=498&&o.x-r>=170&&o.x+r<=931&&o.y-r>=100&&o.y+r<=522&&(ignore>=0||layout.length<65)&&!layout.some((b,i)=>i!==ignore&&Math.hypot(b.x-o.x,b.y-o.y)<YRush.buildRadius(b)+r+5)&&!!RushProgress.validYard([...layout.filter((_,i)=>i!==ignore),o]);}
function place(p){const grid=profile.modes.build.settings.grid,x=Math.max(205,Math.min(905,Math.round(p.x/grid)*grid)),y=Math.max(128,Math.min(498,Math.round(p.y/grid)*grid));if(p.x<205||p.x>905||p.y<128||p.y>498){status('Choose a tile inside the build area.');return;}const i=layout.findIndex(b=>Math.hypot(b.x-p.x,b.y-p.y)<YRush.buildRadius(b)+6);
 if(tool==='move'||tool==='duplicate'){if(selectedBuild<0){if(i<0){status('Select an object first.');return;}selectedBuild=i;status('Tap a free tile to '+tool+' the object.');return;}const o={...layout[selectedBuild],x,y};if(!validPlace(o,tool==='move'?selectedBuild:-1)){status('Choose a free tile.');return;}rememberBuild();if(tool==='move')layout[selectedBuild]=o;else layout.push(o);refreshBuild('Object '+(tool==='move'?'moved.':'duplicated.'));return;}
 if(tool==='edit'){if(i<0){status('Select an object to configure it.');return;}selectedBuild=i;const o=layout[i],defaults={angle:0,size:1,health:o.type==='boss'?6:o.type==='guardian'?4:2,speed:1,shield:true,attack:true,tactic:0,channel:1};for(const k of buildFields){const el=$('build'+k),v=o[k]??defaults[k];if(el.type==='checkbox')el.checked=v;else el.value=v;}syncBuildSettings();$('buildObjectSettings').open=true;$('editorStatus').textContent='Editing '+o.type;editorDialog.showModal();drawBuildPreviews();$('buildObjectSettings').scrollIntoView({block:'start'});return;}
 if(tool==='erase'){if(i<0)return;rememberBuild();layout.splice(i,1);}else{const o=readBuildObject(tool,x,y);if(!validPlace(o)){status('Choose an empty tile (up to four bosses and two portals per pair).');return;}rememberBuild();layout.push(o);}selectedBuild=-1;init(layout);saveBuildDraft();status(tool==='erase'?'Object removed.':'Object placed.');tone(500,.06,.03);}
canvas.addEventListener('pointerdown',e=>{if(e.isPrimary===false||aim||paused())return;e.preventDefault();canvas.focus({preventScroll:true});const p=pos(e);if(mode==='build'){place(p);return;}if(!ready())return;canvas.setPointerCapture(e.pointerId);aim={start:p,x:p.x,y:p.y,screenX:e.clientX,screenY:e.clientY,pointerId:e.pointerId};});
canvas.addEventListener('pointermove',e=>{if(aim&&aim.pointerId===e.pointerId){const p=pos(e);aim.x=p.x;aim.y=p.y;}});
function release(e){if(!aim||aim.pointerId!==e.pointerId)return;const a=aim;aim=null;if(e.type==='pointercancel'||e.type==='lostpointercapture'||paused())return;const p=pos(e),r=canvas.getBoundingClientRect(),sx=a.screenX-e.clientX,sy=a.screenY-e.clientY,dx=portrait?-sy:sx,dy=portrait?sx:sy,d=Math.hypot(dx,dy)/(r.width/(portrait?H:W));if(d>8){angle=Math.atan2(dy,dx);power=clamp(d/85,.12,1);fire(angle,power);}else if(shotSelectable()){if(Math.hypot(p.x-origin.x,p.y-origin.y)<=68)cycleShot();else if(p.x>origin.x)angle=Math.atan2(p.y-origin.y,p.x-origin.x);}}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
canvas.addEventListener('keydown',e=>{if(mode==='build'||paused())return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','s','S'].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')angle-=.025;if(e.key==='ArrowRight')angle+=.025;if(e.key==='ArrowUp')power=clamp(power+.1,.1,1);if(e.key==='ArrowDown')power=clamp(power-.1,.1,1);if(e.key===' '&&!e.repeat)fire(angle,power);if(activeRush()&&['s','S'].includes(e.key)&&!e.repeat)cycleShot();});
$('play').onclick=()=>{closeMenu();if(!activeCampaign())startCampaign()};$('rush').onclick=()=>{closeMenu();if(!activeRush())startRush()};$('build').onclick=()=>{closeMenu();buildMode();};$('dailyMode').onclick=()=>{closeMenu();if(!activeDaily())startDaily();};$('dailyRetry').onclick=()=>startDaily();$('testPlay').onclick=playCustom;$('restart').onclick=()=>{closeMenu();restart();};$('previous').onclick=()=>playLevel(level-1,practice);$('next').onclick=()=>playLevel(level+1,practice);$('retry').onclick=()=>{if(activeRush()&&rush.complete)return playLevel(10000,true);restart();};$('resultAction').onclick=()=>activeRush()?(rush.complete?(rush.genesis?playLevel(unlocked()):(profile.genesisStarted=true,persist(),startRush())):restart()):activeDaily()?startDaily():custom?buildMode():playLevel(outcome&&engine.remaining===0&&level<LEVEL_COUNT?level+1:level,practice);$('sound').onclick=()=>{sound=!sound;$('sound').setAttribute('aria-pressed',sound);$('sound').textContent=sound?'Sound on':'Sound off';tone(500,.1)};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;selectedBuild=-1;if(tool==='boss')$('buildhealth').value=6;else if(tool==='guardian')$('buildhealth').value=4;else if(tool==='armored')$('buildhealth').value=2;document.querySelectorAll('[data-tool]').forEach(n=>n.setAttribute('aria-pressed',n===b));closeEditor();status(tool==='erase'?'Tap an object to erase it.':['edit','move','duplicate'].includes(tool)?'Tap an object to '+tool+'.':'Tap the yard to place a '+tool+'.');});
$('undo').onclick=()=>{if(history.length){future.push(clone(layout));layout=history.pop();refreshBuild('Last edit undone.');}};
$('redo').onclick=()=>{if(future.length){history.push(clone(layout));layout=future.pop();refreshBuild('Edit restored.');}};
$('clear').onclick=()=>{rememberBuild();layout=[];refreshBuild('Yard cleared. Undo to restore.');};
for(const id of Object.values(settingsFields))$(id).onchange=updateBuildSettings;
$('buildSlot').onchange=updateBuildSettings;
$('applyBuild').onclick=()=>{const i=selectedBuild,old=layout[i];if(!old)return;const o=readBuildObject(old.type,old.x,old.y);if(!validPlace(o,i)){$('editorStatus').textContent='Not enough space for that size or portal pair.';return;}rememberBuild();layout[i]=o;refreshBuild('Object settings applied.');};
$('save').onclick=()=>{updateBuildSettings();const b=profile.modes.build;b.slots[b.slot]={yard:clone(layout),settings:clone(b.settings)};if(b.slot===0)b.saved=clone(layout);saveBuildDraft();closeEditor();status('Arena '+(b.slot+1)+' saved on this device.');};
$('load').onclick=()=>{const b=profile.modes.build,data=b.slots[b.slot];if(!data){$('editorStatus').textContent='No saved arena in this slot.';return;}rememberBuild();layout=clone(data.yard);b.settings=clone(data.settings);current={...current,theme:THEMES[b.settings.theme]};refreshBuild('Arena '+(b.slot+1)+' loaded.');};
$('deleteBuild').onclick=()=>{const b=profile.modes.build;if(!b.slots[b.slot]){$('editorStatus').textContent='No save to delete.';return;}if(!confirm('Delete saved arena '+(b.slot+1)+'? Your current draft will be kept.'))return;b.slots[b.slot]=null;if(b.slot===0)b.saved=null;persist();syncBuildSettings();$('editorStatus').textContent='Saved arena deleted.';};
$('validateBuild').onclick=()=>{$('editorStatus').textContent=buildProblem()||'Layout checks passed. Playtest to prove the arena can be won.';};
$('exportBuild').onclick=()=>{$('buildCode').value=RushProgress.arenaCode(layout,profile.modes.build.settings);$('editorStatus').textContent='Arena code ready to share.';};
$('copyBuild').onclick=async()=>{const el=$('buildCode');if(!el.value)$('exportBuild').click();el.select();try{await navigator.clipboard.writeText(el.value);$('editorStatus').textContent='Arena code copied.';}catch{$('editorStatus').textContent='Select and copy the code manually.';}};
$('importBuild').onclick=()=>{const item=RushProgress.parseArenaCode($('buildCode').value);if(!item){$('editorStatus').textContent='Invalid arena code. Existing draft kept.';return;}const problem=buildProblem(item.yard,item.settings);if(problem){$('editorStatus').textContent=problem;return;}rememberBuild();layout=item.yard;profile.modes.build.settings=item.settings;current={...current,theme:THEMES[item.settings.theme]};refreshBuild('Arena imported. Save to keep it.');};
function drawBuildPreviews(){if(editorDialog.dataset.previews)return;const previous=c,orientation=portrait;try{portrait=false;for(const button of $('buildInventory').querySelectorAll('button')){const type=button.dataset.tool,icon=button.querySelector('canvas'),sample=new YRush.ArenaEngine();sample.reset([{type,x:48,y:48}]);c=icon.getContext('2d');c.clearRect(0,0,96,96);if(sample.devices.length)drawBuildDevice(sample.devices[0]);else body(sample.bodies[0]);}}finally{c=previous;portrait=orientation;}editorDialog.dataset.previews='ready';}
function rr(x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
function fill(x,y,w,h,r,color){c.fillStyle=color;rr(x,y,w,h,r);c.fill();}
function line(x,y,X,Y,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
function text(s,x,y,color='#fff',size=14,align='center'){c.save();c.translate(x,y);if(portrait)c.rotate(Math.PI/2);c.fillStyle=color;c.font='800 '+size+'px system-ui';c.textAlign=align;c.fillText(s,0,0);c.restore();}
function circle(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
function background(){YArt.arena(c,current.theme,W,H,portrait);}
function body(b){
 if((activeCombat()||mode==='build')&&b.primeBoss){
  c.save();const {x,y,r}=b;const enraged=b.hp<=b.bossMax/2;
  circle(x,y,r+9,enraged?'#fc6d5038':'#a58aff40');circle(x,y,r+3,'#161329');
  c.save();c.translate(x,y);c.rotate(b.bossPhase);
  for(let i=0;i<6;i++){c.rotate(Math.PI/3);fill(-9,-r-2,18,16,4,enraged?'#ff925b':'#a69bff');}c.restore();
  const g=c.createRadialGradient(x-9,y-9,3,x,y,r);g.addColorStop(0,'#f1e5ff');g.addColorStop(.38,enraged?'#fc9368':'#ad9bff');g.addColorStop(1,'#382050');circle(x,y,r-6,g);
  circle(x,y,13,'#21152d');circle(x,y,8,enraged?'#ff7c45':'#f2dfff');
  if(YRush.bossShielded(b)){c.strokeStyle='#6edfff';c.lineWidth=5;c.beginPath();c.arc(x,y,r+7,0,Math.PI*2);c.stroke();circle(x,y,r+5,'#59caff25');}
  c.restore();c.save();c.translate(x,y);if(portrait)c.rotate(Math.PI/2);
  fill(-35,-r-22,70,8,4,'#1b142a');fill(-34,-r-21,68*b.hp/b.bossMax,6,3,enraged?'#ff8054':'#9af6c7');c.restore();text(b.hp+' / '+b.bossMax,x,y+r+15,'#fff1df',13);return;
 }
 YArt.body(c,b,profile.skinEquipped);if(b.buildType==='gate'){circle(b.x,b.y,b.r*.55,'#172337');text('G'+(b.channel||1),b.x,b.y+5,'#b6ef88',15);}if((activeRush()||activeBuild())&&(b.guardian||b.patrol)){c.save();c.strokeStyle=b.guardian?'#ffb870':'#8df6de';c.lineWidth=b.guardian?3:2;c.beginPath();c.arc(b.x,b.y,b.r+5,0,Math.PI*2);c.stroke();if(b.guardian){for(let i=0;i<b.hp;i++)circle(b.x+(i-(b.hp-1)/2)*9,b.y-b.r-11,3,'#ffb870');}c.restore();}}
function effects(events){for(const e of events)if(e.kind==='device'){texts.push({x:e.x,y:e.y,text:({ammo:'+3 AMMO',health:'HEAL',power:'BOOST',mine:'MINE HIT',portal:'WARP',trap:'SLOWED',switch:'GATE OPEN'})[e.type]||'BOUNCE',life:.8,color:'#b8f7ff'});}for(let e of events){if(e.kind==='hit'){if(time-lastHit>.055){tone(180+e.impact*.28,.055,.035);lastHit=time;}shake=Math.max(shake,Math.min(3,e.impact/180));for(let i=0;i<4;i++)particle(e.x,e.y,'#e9ead1',100,.3);}
if(e.kind==='break'){best=Math.max(best,e.chain);for(let i=0;i<24;i++)particle(e.x,e.y,TYPES[e.type].color,170+Math.random()*150,.75);ripples.push({x:e.x,y:e.y,r:12,life:.35,max:.35,color:'#ffe2a0'});if(isTarget(e.type))texts.push({x:e.x,y:e.y,text:e.chain>1?'CHAIN ×'+e.chain:'CLEARED!',life:1.0,color:'#fff1a6'});tone(330+Math.min(e.chain,12)*75,.09,.065);if(activeRush()&&isTarget(e.type)&&e.chain>=2)haptic(20);shake=Math.max(shake,4);counters();}
if(e.kind==='armor'){shake=6;texts.push({x:e.x,y:e.y,text:activeCombat()&&rush.board.primeBoss?'CORE HIT!':'SHIELD BROKEN!',life:1.2,color:'#c7efff'});for(let i=0;i<19;i++)particle(e.x,e.y,'#b3d9eb',180,.65);tone(500,.16,.07);}
if(e.kind==='bossDamage'&&e.enraged){texts.push({x:e.x,y:e.y-24,text:'ENRAGED!',life:1.15,color:'#ffba76'});tone(260,.2,.075);}
if(e.kind==='bossShield'){texts.push({x:e.x,y:e.y,text:'SHIELDED',life:.8,color:'#77e9ff'});tone(190,.12,.06);}
if(e.kind==='counterLaunch'){ripples.push({x:e.x,y:e.y,r:12,life:.35,max:.35,color:'#ff6b61'});tone(140,.18,.075);}
if(e.kind==='counterBlocked'){texts.push({x:e.x,y:e.y,text:'INTERCEPTED!',life:1,color:'#b0ffda'});tone(700,.12,.08);}
if(e.kind==='counterHit'){texts.push({x:e.x+40,y:e.y,text:'LAUNCHER HIT!',life:1,color:'#ff8c76'});shake=7;haptic(35);tone(90,.18,.08);}
if(e.kind==='pulse'){ripples.push({x:e.x,y:e.y,r:20,life:.55,max:.55,color:'#8df6de'});tone(160,.18,.09);shake=Math.max(shake,5);}
if(e.kind==='blast'){shake=10;ripples.push({x:e.x,y:e.y,r:20,life:.55,max:.55,color:'#ffb36d'});for(let i=0;i<35;i++)particle(e.x,e.y,i%2?'#ffd77f':'#f17843',350,.8);tone(85,.23,.13);}}}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function particle(x,y,color,speed,life){if(reducedMotion.matches||particles.length>=600)return;let a=Math.random()*Math.PI*2,v=Math.random()*speed+20;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life,max:life,color,size:2+Math.random()*5});}
let previewKey='',previewPoints=[],rushPreviewKey='',rushPreviewPaths=[];
function rushAimPath(a,p){
 const range=RushProgress.stats(profile).guide;
 const key=[rush.board.name,engine.devices?.map(d=>[d.type,d.used,d.x,d.y,d.angle].join(',')).join(';'),rush.wave,rush.tick*(rush.engine.shot?1:0),a.toFixed(3),p.toFixed(2),shotKind,rush.speed,rush.mass,range,engine.bodies.map(b=>[b.id,b.x.toFixed(0),b.y.toFixed(0),b.hp].join(',')).join(';')].join(':');
 if(key!==rushPreviewKey){rushPreviewKey=key;rushPreviewPaths=YRush.previewShot(rush,a,p,shotKind,range);}
 return rushPreviewPaths;
}
function aimPath(a,p){const key=level+':'+shots+':'+a.toFixed(3)+':'+p.toFixed(2)+':'+engine.bodies.map(b=>b.id+','+b.x.toFixed(1)+','+b.y.toFixed(1)+','+b.hp).join(';');if(key===previewKey)return previewPoints;previewKey=key;previewPoints=[];const probe=new Engine();probe.bodies=engine.bodies.map(b=>({...b}));probe.nextId=engine.nextId;probe.shotSerial=engine.shotSerial;probe.startShot(a,p);for(let i=0;i<180;i++){probe.step(1/120);const b=probe.bodies.find(o=>o.type==='striker');if(!b)break;if(i%4===0)previewPoints.push({x:b.x,y:b.y});if(probe.drain().some(e=>e.kind==='hit'||e.kind==='break'||e.kind==='armor')){previewPoints.push({x:b.x,y:b.y});break;}}return previewPoints;}
function drawBuildDevice(d){if(d.used)return;if(d.type==='angled'||d.type==='rotating'){const dx=Math.cos(d.angle)*d.r,dy=Math.sin(d.angle)*d.r;line(d.x-dx,d.y-dy,d.x+dx,d.y+dy,d.type==='rotating'?'#ffbd72':'#bfdff5',10);circle(d.x,d.y,5,'#fff');}else{const colors={bumper:'#ffdc6d',portal:'#ad87ff',trap:'#dd955a',mine:'#fc6a64',power:'#ffd96a',health:'#72eda7',ammo:'#6ae5ff',switch:'#b6ef88'},labels={bumper:'↔',portal:'P'+(d.channel||1),trap:'T',mine:'!',power:'⚡',health:'+',ammo:'+3',switch:'S'+(d.channel||1)};circle(d.x,d.y,d.r,colors[d.type]);circle(d.x,d.y,d.r*.72,'#162735');text(labels[d.type],d.x,d.y+5,colors[d.type],15);}}
function render(dt){syncOrientation();const active=String(engine.bodies.filter(b=>b.type==='striker').length);if(canvas.dataset.activeStrikers!==active)canvas.dataset.activeStrikers=active;c.save();if(portrait){c.translate(0,W);c.rotate(-Math.PI/2);}if(shake>.1&&!reducedMotion.matches){c.translate((Math.random()-.5)*Math.min(shake,6),(Math.random()-.5)*Math.min(shake,6));shake*=.86;}background();if(mode==='build'){c.globalAlpha=.55;line(205,125,205,H-61,'#e4edbb',2);c.globalAlpha=1;if(selectedBuild>=0&&layout[selectedBuild]){const o=layout[selectedBuild];c.strokeStyle='#fff1a6';c.lineWidth=3;c.beginPath();c.arc(o.x,o.y,YRush.buildRadius(o)+8,0,Math.PI*2);c.stroke();}}
if(mode!=='build'&&ready()){let a=angle,p=power,puck={...origin};if(aim){const dx=aim.start.x-aim.x,dy=aim.start.y-aim.y,d=Math.hypot(dx,dy);a=Math.atan2(dy,dx);p=clamp(d/85,.1,1);const pull=Math.min(d*.48,42);if(d>0){puck.x-=dx/d*pull;puck.y-=dy/d*pull;}line(origin.x,origin.y,puck.x,puck.y,'#7ae6ef',5);}
 const paths=activeCombat()?rushAimPath(a,p):[aim?aimPath(a,p):RushProgress.railPath(a,160+80*profile.levels.guide)];for(const path of paths)path.forEach((pt,i)=>circle(pt.x,pt.y,i===path.length-1?5:3,activeRush()&&shotKind==='heavy'?'#ffd277':activeRush()&&shotKind==='pierce'?'#ffb870':activeRush()&&shotKind==='pulse'?'#8df6de':'#e7ffffb8'));
 c.strokeStyle=aim?(p>.85?'#f9d66c':'#77eafb'):'#76e0e5';c.lineWidth=aim?4:2;c.beginPath();c.arc(origin.x,origin.y,aim?39:23+Math.sin(time*4)*2,-Math.PI/2,-Math.PI/2+(aim?p:1)*Math.PI*2);c.stroke();body({type:'striker',...puck,r:15});}
let striker=engine.bodies.find(b=>b.type==='striker');if(striker&&(busy||activeCombat())){trail.push({x:striker.x,y:striker.y});if(trail.length>18)trail.shift();trail.forEach((p,i)=>circle(p.x,p.y,2+i*.45,'rgba(91,224,243,'+(i/trail.length*.34)+')'));}
if(activeCombat()&&shotHint&&!rush.engine.shot){if(rush.board.primeBoss&&rush.tick-(shotHint.tick??-100)>12){const h=YRush.findHint(rush);if(h)shotHint={...h,tick:rush.tick};else shotHint={...shotHint,path:[],tick:rush.tick,waiting:true};}const a=shotHint.angle;if(shotHint.waiting){text('WAIT FOR OPEN SHIELD',origin.x+95,origin.y-33,'#fff1ad',12);}else{for(const pt of shotHint.path)circle(pt.x,pt.y,4,'#ffd86a');line(origin.x,origin.y,origin.x+Math.cos(a)*80,origin.y+Math.sin(a)*80,'#ffd86a',4);text('FULL POWER',origin.x+Math.cos(a)*100,origin.y+Math.sin(a)*100-18,'#fff1ad',12);}}
if(engine.devices)for(const d of engine.devices)drawBuildDevice(d);
for(let b of engine.bodies)body(b);
if(activeCombat()&&rush.board.primeBoss){
 const counter=engine.counter;
 if(counter?.state==='charge'){c.save();c.setLineDash([7,7]);line(counter.x,counter.y,105,315,'#ff706da0',3);c.restore();circle(counter.x,counter.y,9+Math.min(1,counter.age/(counter.charge||.72))*11,'#ff754b91');}
 else if(counter?.state==='flight'){line(counter.x,counter.y,counter.x-counter.vx*.07,counter.y-counter.vy*.07,'#ff7666',9);circle(counter.x,counter.y,13,'#ff4b5b');circle(counter.x,counter.y,6,'#fff3c2');}
 if(rush.board.bossDifficulty.attack||activeBuildTest()){c.save();c.translate(105,315);if(portrait)c.rotate(Math.PI/2);for(let i=0;i<4;i++){fill(-25+i*13,51,10,7,2,i<engine.integrity?'#9af6c7':'#4a3149');}c.restore();}
}
 if(activeBuildTest()){text('HP '+engine.integrity+'/'+engine.maxIntegrity,105,375,'#9af6c7',15);if(rush.goal!=='clear')text(Math.max(0,Math.ceil(rush.limit/120-rush.tick/120))+'s',105,401,'#fff1ad',15);}
 if(shotSelectable()){for(const shot of engine.bodies.filter(b=>b.type==='striker')){c.save();c.globalCompositeOperation='lighter';const speed=Math.hypot(shot.vx,shot.vy);if(speed>40){const g=c.createLinearGradient(shot.x,shot.y,shot.x-shot.vx*.065,shot.y-shot.vy*.065);g.addColorStop(0,profile.skinEquipped?'#fff3a0ff':'#8ef9ffff');g.addColorStop(1,profile.skinEquipped?'#ffb33600':'#26a9ff00');line(shot.x,shot.y,shot.x-shot.vx*.065,shot.y-shot.vy*.065,g,shot.special==='heavy'?16:shot.special==='split'?7:10);}c.restore();}}

for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;p.life-=dt;c.globalAlpha=Math.max(0,p.life/p.max);fill(p.x,p.y,p.size,p.size,1,p.color);}particles=particles.filter(p=>p.life>0);
c.globalAlpha=1;for(let r of ripples){r.life-=dt;r.r+=dt*220;c.globalAlpha=Math.max(0,r.life/r.max);c.strokeStyle=r.color;c.lineWidth=4;c.beginPath();c.arc(r.x,r.y,r.r,0,Math.PI*2);c.stroke();}ripples=ripples.filter(r=>r.life>0);c.globalAlpha=1;for(let t of texts){t.life-=dt;t.y-=dt*45;c.globalAlpha=clamp(t.life*2,0,1);text(t.text,t.x,t.y-15,t.color,17);}texts=texts.filter(t=>t.life>0);c.restore();}
function tick(now){let dt=Math.min(.15,(now-last)/1000);last=now;time+=dt;if(activeRush()&&!paused()){
 acc+=dt*1.25;while(acc>=1/120){rush.step();acc-=1/120;}
 const events=rush.drain();if(events.some(e=>e.kind==='wave')){shotHint=null;aim=null;current=rush.board;engine=rush.engine;updateHeader();shotKind=RushProgress.startingShot(profile,rush.ammo,rush.availableShots);status('Level '+rush.wave.toLocaleString()+' — full ammo restored'+(rush.board.primeBoss?' · Boss battle':rush.board.bossTarget?' · Guardian trial':rush.board.mastery?' · Mastery challenge':'')+(rush.level===15?' · Pierce unlocked':rush.level===35?' · Pulse unlocked':'')+'.');tone(620,.18,.07);}
 effects(events);if(events.some(e=>e.kind==='clear'))haptic([18,30,25]);if(events.length){const reward=RushProgress.earnEngaged(profile,events);if(reward.cleared.length){persist();const clear=events.filter(e=>e.kind==='clear').at(-1);const combo=Math.max(0,...events.filter(e=>e.kind==='break'&&isTarget(e.type)).map(e=>e.chain));const msg=(combo>=3?'CHAIN ×'+combo+' · ':'')+'✦'.repeat(clear.medals)+' · Level '+clear.level.toLocaleString()+' cleared · +'+reward.coins+' energy';status(msg);$('clearToast').textContent=msg+(reward.dailyBonus?' · Daily challenge complete':reward.skill?' · Perfect bonus':'')+(clear.primeBoss?' · Boss bounty +'+reward.bossBonus:clear.boss?' · Guardian defeated':'')+(!rush.genesis&&rush.level===15?' · Pierce unlocked':!rush.genesis&&rush.level===35?' · Pulse unlocked':!$('upgradeReady').hidden?' · Upgrade ready':'');$('clearToast').hidden=false;toastUntil=time+2.1;}counters();if(rush.complete&&!outcome)finishRush();else if(rush.failed&&!outcome)failRush();} updateAmmo();
 }else if(activeBuildTest()&&!paused()&&!outcome){
 acc+=dt*1.25;while(acc>=1/120){rush.step();acc-=1/120;}shots=rush.ammo;const events=rush.drain();effects(events);counters();if(rush.complete)finish(true);else if(rush.failed)finish(false);else{status(engine.counter?'Counterattack incoming':engine.shot?'Striker launched!':'Ready for your next shot.');}
 }else if(activeCampaignCombat()&&!paused()&&!outcome){
 acc+=dt*1.25;while(acc>=1/120){rush.step();acc-=1/120;}shots=rush.ammo;const events=rush.drain();effects(events);counters();
 if(rush.complete)finish(true);else if(rush.failed)finish(false);else{const boss=engine.bodies.find(b=>b.primeBoss);const message=activeCampaignMastery()?(engine.shot?'Striker launched!':'Ready for your next shot.'):engine.counter?.state==='flight'?'Counterattack incoming · fire to intercept':engine.counter?.state==='charge'?'Counterattack charging · fire now':YRush.bossShielded(boss)?'Shield active · time your shot':'Lead the moving boss';if($('status').textContent!==message)status(message);else canvas.dataset.ready=String(ready());}
 }else if((mode==='play'||mode==='daily')&&busy&&!outcome&&!paused()){acc+=dt*1.25;while(acc>=1/120&&shotState==='active'){shotState=engine.advanceShot();acc-=1/120;}effects(engine.drain());if(shotState==='won'){rest+=dt;if(rest>.48)finish(true);}else if(shotState==='ready'){acc=0;busy=false;if(shots===0)finish(false);else status('Ready for your next shot.');}}if(toastUntil&&time>=toastUntil){$('clearToast').hidden=true;toastUntil=0;}render(dt);requestAnimationFrame(tick);}
level=profile.modes.campaign.checkpoint;persist();({rush:startRush,campaign:startCampaign,build:buildMode,daily:startDaily}[profile.modes.active]||startRush)();requestAnimationFrame(tick);




