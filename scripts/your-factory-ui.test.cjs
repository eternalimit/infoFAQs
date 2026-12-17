const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),G=require('../games/your-factory/engine.js');
const source=fs.readFileSync(require.resolve('../games/your-factory/game.js'),'utf8'),html=fs.readFileSync(require.resolve('../games/your-factory/index.html'),'utf8');
const SAVE='your-factory-cannery-v1',SHOP='your-shop-farm-to-fortune-v1',OUTLET='your-factory-outlet-v1';
function client(store=new Map()){
 let now=Date.UTC(2026,11,16),loop,handlers={},nodes={};const noop=()=>{},roots=Object.fromEntries(['app','bottom','modal','toast'].map(id=>[id,{innerHTML:'',style:{}}]));
 const all=()=>html+Object.values(roots).map(r=>r.innerHTML).join('');
 const attr=(tag,key)=>new RegExp('(?:^|\\s)'+key+'="([^"]*)"').exec(tag)?.[1];
 const query=sel=>{if(roots[sel.slice(1)])return roots[sel.slice(1)];if(sel.startsWith('#')&&all().includes('id="'+sel.slice(1)+'"'))return nodes[sel]??=( {style:{}} );return null};
 const box={window:{CompanyHQ:require("../yci/core/company.js"),FACTORY:G,FactorySkills:require('../yci/core/factory-skills.js'),matchMedia:()=>({matches:true})},document:{querySelector:query,hidden:false,addEventListener:(n,f)=>handlers[n]=f},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},Date:class extends Date{static now(){return now}},setTimeout:()=>1,clearTimeout:noop,setInterval:f=>loop=f,URL:{createObjectURL:()=>'',revokeObjectURL:noop},Blob,console,confirm:()=>true};
 vm.createContext(box);vm.runInContext(source,box);
 const click=(act,attrs={})=>{const b=[...all().matchAll(/<button\b[^>]*>/g)].map(x=>x[0]).find(t=>attr(t,'data-act')===act&&Object.entries(attrs).every(([k,v])=>attr(t,'data-'+k)===String(v)));assert.ok(b,'missing '+act+JSON.stringify(attrs));assert.doesNotMatch(b,/\sdisabled(?:\s|>)/,'disabled '+act);const dataset=Object.fromEntries([...b.matchAll(/data-([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));handlers.click({target:{closest:()=>({dataset,disabled:false})}})};
 return {all,click,state:()=>JSON.parse(store.get(SAVE)||'null'),tick:()=>{now+=1600;loop()},view:x=>vm.runInContext(x,box),reload:()=>client(store),store};
}
const store=new Map([[SHOP,'{"shop":"original"}'],[OUTLET,'{"outlet":"original"}']]);let c=client(store);
assert.match(c.all(),/Start my factory/);c.click('start-game');assert.equal(c.state().crew[0],'dock');assert.equal((c.all().match(/data-act="station"/g)||[]).length,7);
c.click('plan');assert.ok(c.state().inventory.tuna.qty>0);c.click('station',{id:'fill'});assert.equal(c.state().crew[0],'fill');
c.click('start-shift');c.tick();c.tick();assert.ok(c.state().inventory.sealed.qty>0);
const before=G.book(c.state());c.click('station',{id:'inspect'});assert.equal(c.state().crew[0],'inspect');assert.ok(c.state().inventory.finished.qty>0);assert.equal(G.book(c.state()),before);
const cash=c.state().cash;c.click('station',{id:'dispatch'});assert.equal(c.state().crew[0],'dispatch');assert.ok(c.state().cash>cash);
c.click('pause');const snapshot=c.state();c.tick();assert.deepEqual(c.state(),snapshot);c=c.reload();assert.deepEqual(c.state(),snapshot);c.click('pause');while(c.state().shift.tick<G.TICKS)c.tick();c.click('close-week');assert.equal(c.state().week,2);assert.match(c.all(),/Week 1 complete/);assert.match(c.all(),/IFFY · Acting manager/);assert.match(c.all(),/Beat Dana in week 2/);assert.match(c.all(),/Business skills/);assert.match(c.all(),/XP/);assert.match(c.all(),/Estimate, not a guarantee|No tested plan/);c.click('dismiss');c.click('tab',{id:'team'});c.click('hire');assert.equal(c.state().crew.length,2);c.click('worker',{i:1});c.click('station',{id:'inspect'});assert.equal(c.state().crew[1],'inspect');
c.click('tab',{id:'money'});assert.match(c.all(),/Weekly financial records/);assert.equal((c.all().match(/data-act="station"/g)||[]).length,7);c.click('tab',{id:'ledger'});assert.match(c.all(),/Factory ledger/);const latest=c.state();c.click('menu');c.click('new');c.click('new-confirm');assert.equal(c.state(),null);c.click('restore',{i:0});assert.deepEqual(c.state(),latest);assert.equal(store.get(SHOP),'{"shop":"original"}');assert.equal(store.get(OUTLET),'{"outlet":"original"}');
console.log('PASS actual board controls: seven stations, stock, worker travel, fill/seal, manual QC, truck dispatch, pause/reload, week close, hire, move worker, records, archive/restore and independent saves.');
// Exercise every unlock using the real UI controls and a saved, genuinely played previous level.
let campaign=G.createCareer('self',42);
for(let level=0;level<G.LEVELS.length;level++){
 const q=G.LEVELS[level];while(campaign.status==='playing'){
  campaign=G.expand(campaign)||campaign;campaign=G.hire(campaign)||campaign;campaign=G.assign(campaign,0,'dispatch');for(let i=1;i<campaign.crew.length;i++)campaign=G.assign(campaign,i,i===1?'fill':'inspect');campaign=G.plan(campaign)||campaign;campaign=G.start(campaign);
  while(campaign.shift.tick<G.TICKS){if(campaign.shift.jam){campaign=G.assign(campaign,0,'jam');campaign=G.clearJam(campaign)||campaign;campaign=G.assign(campaign,0,'dispatch')}campaign=G.tick(campaign)}campaign=G.close(campaign);
 }
 assert.equal(campaign.status,'won');const local=new Map([[SAVE,JSON.stringify(campaign)]]);let ui=client(local);assert.match(ui.all(),new RegExp('Level '+(level+1)));assert.match(ui.all(),new RegExp(q.name));ui.click('dismiss');ui.click('result');
 if(level<4){ui.click('next-level');campaign=ui.state();assert.equal(campaign.career.level,level+1);assert.equal(campaign.career.completed.length,level+1);assert.match(ui.all(),new RegExp(G.LEVELS[level+1].name));assert.equal(campaign.sold,0);assert.equal(ui.reload().state().career.level,level+1);ui.click('plan');assert.ok(ui.state().inventory.tuna.qty>0)}
 else{assert.match(ui.all(),/Factory empire champion/);assert.equal(G.nextLevel(campaign),null)}
}
let old=G.create('self',13);const classic=client(new Map([[SAVE,JSON.stringify(old)]]));assert.deepEqual(classic.state(),old);assert.doesNotMatch(classic.all(),/class="career quota"/);classic.click('plan');assert.equal(classic.state().career,undefined);
console.log('PASS five career result screens, real unlock controls, saved progress, and unchanged classic saves');

let testMenu=client();testMenu.click('start-game');const beforeMenus=testMenu.state();testMenu.click('tab',{id:'machines'});assert.match(testMenu.all(),/Filler/);testMenu.click('tab',{id:'market'});testMenu.click('tab',{id:'supply-detail'});assert.match(testMenu.all(),/Supply market/);testMenu.click('tab',{id:'money'});testMenu.click('tab',{id:'orders'});assert.match(testMenu.all(),/Maya/);testMenu.click('tab',{id:'money'});testMenu.click('tab',{id:'career'});assert.match(testMenu.all(),/Auto assembly/);assert.deepEqual(testMenu.state(),beforeMenus);assert.equal((testMenu.all().match(/data-act="station"/g)||[]).length,7);console.log('PASS persistent board and nested menus do not change campaign state');

// Real next-week scenario rehearsal: the advice never changes the live campaign.
let manager=client();manager.click('start-game');let startSnapshot=manager.state();
manager.click('tab',{id:'team'});manager.click('ask-manager');assert.match(manager.all(),/IFFY · Acting manager/);assert.match(manager.all(),/Dana’s price is/);assert.deepEqual(manager.state(),startSnapshot);
let advice=JSON.parse(JSON.stringify(manager.view('managerBriefing(state)')));
assert.ok(advice.projection);assert.ok(advice.projection.price>=G.bounds(startSnapshot)[0]&&advice.projection.price<=G.bounds(startSnapshot)[1]);
let rehearsal=G.price(startSnapshot,advice.projection.price-startSnapshot.price);for(let i=0;i<advice.projection.layout.length;i++)rehearsal=G.assign(rehearsal,i,advice.projection.layout[i]);rehearsal=G.plan(rehearsal)||rehearsal;rehearsal=G.start(rehearsal);
while(rehearsal.shift.tick<G.TICKS){if(rehearsal.shift.jam){let prior=rehearsal.crew[0];rehearsal=G.assign(rehearsal,0,'jam');rehearsal=G.clearJam(rehearsal);rehearsal=G.assign(rehearsal,0,prior)}rehearsal=G.tick(rehearsal)}
let closed=G.close(rehearsal),report=closed.history.at(-1);assert.equal(advice.projection.sold,report.sold);assert.equal(advice.projection.operating,report.operating);assert.equal(advice.projection.rival,report.rival.operating);assert.equal(advice.projection.lead,report.operating-report.rival.operating);
manager.click('dismiss');manager.click('hire');let hired=manager.state();manager.click('ask-manager');assert.match(manager.all(),/Mina · Shift manager/);assert.deepEqual(manager.state(),hired);
let low=G.createCareer('self',42);low.cash=0;low.weekOpenCash=0;let lowClient=client(new Map([[SAVE,JSON.stringify(low)]]));lowClient.click('tab',{id:'team'});lowClient.click('ask-manager');assert.match(lowClient.all(),/Cash is tight/);assert.deepEqual(lowClient.state(),low);
let live=G.start(G.plan(G.createCareer('self',42)));let liveUI=client(new Map([[SAVE,JSON.stringify(live)]]));liveUI.click('tab',{id:'team'});liveUI.click('ask-manager');assert.match(liveUI.all(),/Beat Dana this shift/);assert.match(liveUI.all(),/orders remain/);assert.deepEqual(liveUI.state(),live);assert.equal(liveUI.view('managerBriefing(state).projection'),null);
console.log('PASS manager briefing, actual competition forecast, independent replay, hired manager voice attribution, cash warning, shift-specific guidance and untouched saves');

// Skills derive only from actual completed production/financial records.
const skillClient=s=>client(new Map([[SAVE,JSON.stringify(s)]]));
const profile=s=>JSON.parse(JSON.stringify(skillClient(s).view('skillsProfile(state)')));
let zero=G.createCareer('self',42);assert.equal(profile(zero).total,0);
let inProgress=G.start(G.plan(zero));inProgress=G.tick(G.tick(inProgress));assert.equal(profile(inProgress).total,0);
let idleSkill=G.start(zero);while(idleSkill.shift.tick<G.TICKS)idleSkill=G.tick(idleSkill);idleSkill=G.close(idleSkill);assert.equal(profile(idleSkill).total,0);
let skillCampaign=G.createCareer('self',42),finalProfile=null;
for(let factory=0;factory<G.LEVELS.length;factory++){
 while(skillCampaign.status==='playing'){
  const before=profile(skillCampaign);
  skillCampaign=G.expand(skillCampaign)||skillCampaign;skillCampaign=G.hire(skillCampaign)||skillCampaign;
  skillCampaign=G.assign(skillCampaign,0,'dispatch');
  for(let i=1;i<skillCampaign.crew.length;i++)skillCampaign=G.assign(skillCampaign,i,i===1?'fill':'inspect');
  skillCampaign=G.plan(skillCampaign)||skillCampaign;skillCampaign=G.start(skillCampaign);
  while(skillCampaign.shift.tick<G.TICKS){if(skillCampaign.shift.jam){skillCampaign=G.assign(skillCampaign,0,'jam');skillCampaign=G.clearJam(skillCampaign)||skillCampaign;skillCampaign=G.assign(skillCampaign,0,'dispatch')}skillCampaign=G.tick(skillCampaign)}
  skillCampaign=G.close(skillCampaign);
  const after=profile(skillCampaign);assert.equal(after.total,before.total+after.values.reduce((n,v)=>n+v.lastXP,0));
  assert.equal(after.weeks,before.weeks+1);
  for(let i=0;i<after.values.length;i++){
   const a=after.values[i],b=before.values[i];assert.ok(a.xp>=b.xp&&a.rank>=b.rank);assert.ok(a.lastXP>=0&&a.lastXP<=15);
   for(let j=0;j<2;j++){if(a.completed[j]&&!b.completed[j])assert.ok(b.rank>=[2,4][j],'credential awarded before unlock');if(b.completed[j])assert.ok(a.completed[j],'credential lost')}
  }
  assert.deepEqual(profile(JSON.parse(JSON.stringify(skillCampaign))),after);
 }
 assert.equal(skillCampaign.status,'won');finalProfile=profile(skillCampaign);
 if(factory<4){skillCampaign=G.nextLevel(skillCampaign);assert.deepEqual(profile(skillCampaign),finalProfile)}
}
assert.ok(finalProfile.total>0);assert.ok(finalProfile.credentials>=6);assert.ok(finalProfile.values.every(v=>v.rank>=4));console.log('Full career skills',finalProfile.total,'XP,',finalProfile.credentials,'credentials',finalProfile.values.map(v=>v.id+':'+v.rank).join(', '));
let skillsUI=skillClient(skillCampaign),snapshotSkills=skillsUI.state();skillsUI.click('open-skills');assert.match(skillsUI.all(),/Business skills/);skillsUI.click('tab',{id:'skill-finance'});assert.match(skillsUI.all(),/Market leader/);assert.match(skillsUI.all(),/Business assignments/);assert.equal((skillsUI.all().match(/data-act="station"/g)||[]).length,7);assert.deepEqual(skillsUI.state(),snapshotSkills);
let starter=skillClient(zero);starter.click('tab',{id:'team'});starter.click('tab',{id:'skills'});starter.click('tab',{id:'skill-sales'});assert.match(starter.all(),/Unlocks Lv 2/);assert.match(starter.all(),/Unlocks Lv 4/);assert.deepEqual(starter.state(),zero);
console.log('PASS six skills, earned-only XP, chronological assignment unlocks, no duplicate XP after reload, career portability, no economy/save changes');
// M02/M04: stale writer cannot erase stock; corrupted bytes must be quarantined.
{
 const a=client();a.click('start-game');const b=a.reload();a.click('plan');const updated=a.state();assert.ok(updated.inventory.tuna.qty>0);
 b.click('station',{id:'fill'});assert.deepEqual(a.state(),updated);
 const raw=new Map([[SAVE,'{broken']]);const bad=client(raw);assert.match(bad.all(),/Saved campaign cannot be read/);bad.click('start-game');assert.equal(raw.get(SAVE),'{broken');bad.click('recover-quarantine');assert.equal(raw.has(SAVE),false);assert.ok([...raw.entries()].some(([key,value])=>key.startsWith(SAVE+'-recovery-')&&value==='{broken'));bad.click('start-game');assert.ok(G.valid(bad.state()));
 console.log('PASS M02/M04: stale tab and corrupt-save quarantine');
}
(async()=>{const a=client();a.click('start-game');const first=a.state(),next=G.createCareer('self',99);
 await a.view('importCampaign({size:100,text:async()=>'+JSON.stringify(JSON.stringify({campaign:next,archives:[{savedAt:1,campaign:first}]}))+'})');
 assert.equal(a.state().seed,99);assert.ok(a.store.get(SAVE+'-archive'));const raw=a.store.get(SAVE);
 await a.view('importCampaign({size:100,text:async()=>"{broken"})');assert.equal(a.store.get(SAVE),raw);console.log('PASS M10 Factory external backup restore and malformed rejection');
})().catch(e=>{console.error(e);process.exitCode=1});
