'use strict';
const G=window.FACTORY,$=q=>document.querySelector(q),money=c=>(c<0?'−':'')+'$'+(Math.abs(c)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),num=n=>Number(n).toLocaleString('en-US');
const SAVE='your-factory-cannery-v1',ARCHIVE=SAVE+'-archive';
const STATION={
 dock:{x:17,y:42,icon:'🚚',name:'Loading dock',label:'DOCK'},
 prep:{x:37,y:44,icon:'🐟',name:'Prep table',label:'PREP'},
 fill:{x:59,y:40,icon:'⚙️',name:'Filler',label:'FILL'},
 seal:{x:85,y:52,icon:'🔥',name:'Sealer',label:'SEAL'},
 jam:{x:58,y:65,icon:'🔧',name:'Maintenance',label:'REPAIR'},
 inspect:{x:76,y:76,icon:'🔍',name:'Inspection',label:'QC'},
 dispatch:{x:20,y:77,icon:'📦',name:'Dispatch dock',label:'SHIP'}
};
const TABS=[['market','🚚','Supply'],['machines','⚙️','Machines'],['team','👷','Crew'],['money','💰','Finance']];
const names=['You','Mina','Rosa','Eli'];
let state=null,tab='factory',selected=0,station='dock',modal='setup',finance='self',mode='career',paused=true,speed=1,walking=false,walkToken=0,timer=0,lastTick=0,toastTimer=0;

let persisted=null,saveBlocked=false,corruptRaw=null;
let leaseReady=!window.navigator?.locks,releaseLease=null;
function requestLease(){if(!window.navigator?.locks)return;leaseReady=false;window.navigator.locks.request(SAVE+'-writer',{ifAvailable:true},lock=>{if(!lock){saveWarning('Another tab controls this campaign. Close it and reload to edit.');return}leaseReady=true;return new Promise(resolve=>{releaseLease=resolve})}).catch(()=>saveWarning('Could not obtain exclusive save access. Reload.'))}
requestLease();
window.addEventListener?.('pagehide',()=>{releaseLease?.();releaseLease=null;leaseReady=!window.navigator?.locks});
window.addEventListener?.('pageshow',e=>{if(e.persisted)requestLease()});
function validCampaign(s){return G.valid(s)}
function saveWarning(text){paused=true;cancelWalk();const n=$('#save-warning');if(n){n.hidden=false;n.textContent=text};}
try{persisted=localStorage.getItem(SAVE);if(persisted!==null){const saved=JSON.parse(persisted);if(!validCampaign(saved))throw Error('Invalid campaign');state=saved;modal=state.status==='playing'?'':'end';station=state.crew[0]}}catch{state=null;corruptRaw=persisted;saveBlocked=true}
function transferSafe(next){try{window.CompanyHQ.assertTransferSave(k=>localStorage.getItem(k),"factory",next);return true}catch(e){saveWarning(e.message);return false}}
function canWrite(){if(!transferSafe(null))return false;if(!leaseReady){saveWarning('Another tab controls this campaign or save access is pending. Close it and reload to edit.');return false}try{if(saveBlocked||localStorage.getItem(SAVE)!==persisted){saveBlocked=true;saveWarning(corruptRaw!==null?'Saved campaign is invalid. Download or quarantine it before starting again.':'Campaign changed in another tab. Reload before making changes.');return false}return true}catch{saveBlocked=true;saveWarning('Storage unavailable. Export your records and reload.');return false}}
function save(next=state){if(!canWrite()||!transferSafe(next))return false;try{const raw=next===null?null:JSON.stringify(next);if(raw===null)localStorage.removeItem(SAVE);else localStorage.setItem(SAVE,raw);persisted=raw; return true}catch{saveWarning('Unable to save. Export your records and reload.');saveBlocked=true;return false}}
async function backupDigest(payload){if(!window.crypto?.subtle)throw Error('Backup checksum unavailable');const bytes=new TextEncoder().encode(JSON.stringify(payload));return Array.from(new Uint8Array(await window.crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')}
function downloadRaw(){const raw=corruptRaw??persisted;if(raw===null)return;const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='YOUR-FACTORY-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function quarantine(){if(!leaseReady||corruptRaw===null)return;try{if(localStorage.getItem(SAVE)!==persisted)throw Error('Changed');if(!confirm('Preserve the invalid save in recovery storage and start again?'))return;let key=SAVE+'-recovery-'+Date.now();localStorage.setItem(key,corruptRaw);localStorage.removeItem(SAVE);persisted=null;corruptRaw=null;saveBlocked=false;const warning=$('#save-warning');if(warning)warning.hidden=true;render()}catch{saveWarning('Recovery could not be saved. Download the original and retain it.')}}
function recoveryControls(){return (corruptRaw!==null?'<section role="alert"><p>Saved campaign cannot be read. Your original data has not been changed.</p><button data-act="recover-download">Download original save</button><button data-act="recover-quarantine">Quarantine and start over</button></section>':'')+'<label>Restore external backup <input type="file" style="max-width:100%" id="campaign-import" accept=".json,application/json"></label>'}
async function importCampaign(file){try{if(!leaseReady)throw Error('Another tab controls this campaign');if(!file||file.size>8000000)throw Error('Invalid backup size');const b=JSON.parse(await file.text()),payload=b.kind==='YOUR-FACTORY-backup'?b.payload:b;if(b.kind==='YOUR-FACTORY-backup'&&(b.schema!==2||b.checksum!==await backupDigest(payload)))throw Error('Backup checksum mismatch');const candidate=payload.campaign??payload, incoming=payload.archives??[];if(!Array.isArray(incoming)||!incoming.every(x=>x&&Number.isFinite(x.savedAt)&&validCampaign(x.campaign)))throw Error('Invalid archived campaigns');if(!validCampaign(candidate))throw Error('Invalid campaign backup');if(!transferSafe(candidate))return;if(!confirm('Restore this campaign? Current saved bytes will be preserved first.'))return;if(localStorage.getItem(SAVE)!==persisted)throw Error('Campaign changed in another tab; reload');if(persisted!==null)localStorage.setItem(SAVE+'-recovery-'+Date.now(),persisted);const priorArchive=localStorage.getItem(ARCHIVE);if(priorArchive!==null)localStorage.setItem(ARCHIVE+'-recovery-'+Date.now(),priorArchive);const combined=[...archived(),...incoming];const unique=[...new Map(combined.map(x=>[JSON.stringify(x),x])).values()];if(unique.length)localStorage.setItem(ARCHIVE,JSON.stringify(unique));saveBlocked=false;corruptRaw=null;const next=candidate;if(!save(next))throw Error('Could not persist restored campaign');state=next;const warning=$('#save-warning');if(warning)warning.hidden=true;modal=state.status==="playing"?"":"end";station=state.crew[0];selected=0;tab="factory";paused=true;render();toast('Campaign restored from backup.')}catch{saveWarning('Backup rejected. Existing saved records were not replaced.')}}
window.addEventListener?.('storage',e=>{if(e.key===SAVE&&e.newValue!==persisted)canWrite()});
function archived(){try{return JSON.parse(localStorage.getItem(ARCHIVE))||[]}catch{return []}}
function archive(){if(!state)return;try{const a=archived();a.unshift({savedAt:Date.now(),campaign:state});localStorage.setItem(ARCHIVE,JSON.stringify(a.slice(0,20)))}catch{toast('Could not archive this campaign.');return false}return true}
function toast(t){const el=$('#toast');el.innerHTML='<div class="toast">'+t+'</div>';clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.innerHTML='',2200)}
function commit(next,message){if(!next||!save(next))return false;state=next;render();if(message)toast(message);return true}
function btn(act,label,cls='btn',disabled=false,attrs=''){return '<button type="button" class="'+cls+'" data-act="'+act+'" '+attrs+(disabled?' disabled':'')+'>'+label+'</button>'}
function row(label,val){return '<div class="row"><span>'+label+'</span><b>'+val+'</b></div>'}
function qty(k){return state.inventory[k].qty}
function active(){return state.status==='playing'}
function activeShift(){return !!state.shift&&state.shift.tick<G.TICKS&&active()}
function orders(){return state.shift?state.shift.orders:G.demand(state)}
const level=()=>G.rules(state),units=()=>level().product.toLowerCase();
const stationInfo=k=>({...STATION[k],...(k==='prep'?{icon:level().rawIcon}:k==='fill'?{name:level().machine}:k==='seal'?{name:level().finish}:{})});
function goalText(){return state?.career?num(level().quota)+' '+units()+' shipped with positive operating profit by week '+level().weeks:'3 lines · 85 reputation · beat Dana’s operating profit by week 16'}
function careerBanner(){
 if(!state.career)return '<div class="quota classic"><span>Classic challenge</span><span>'+state.rep+'/100 reputation</span></div>';
 const q=level(),pct=Math.min(100,Math.floor(state.sold*100/q.quota));
 return '<section class="career quota"><span class="sr-only">Level '+(state.career.level+1)+' · '+q.name+'</span><div class="progress"><i style="width:'+pct+'%"></i></div><span>'+pct+'% of quota</span></section>';
}
function factoryScenery(){if(!state.career||state.career.level===0)return '';const q=level();return '<div class="factory-scenery" aria-hidden="true"><div class="factory-sign">'+q.name+'</div><div class="conveyor conveyor-top"></div><div class="conveyor conveyor-bottom"></div><div class="conveyor conveyor-right"></div><div class="floor-unit dock-art">🚚<span>'+q.rawIcon+' '+q.rawIcon+'</span></div><div class="floor-unit prep-art">'+q.rawIcon+'<span>'+q.rawIcon+' '+q.rawIcon+'</span></div><div class="floor-unit fill-art">⚙️<span>'+q.icon+'</span></div><div class="floor-unit seal-art">🏭<span>'+q.packIcon+'</span></div><div class="floor-unit qc-art">🔬<span>'+q.icon+'</span></div><div class="floor-unit ship-art">🚚<span>📦 📦</span></div></div>'}

function hint(){const sh=state.shift,m=G.market(state);
 if(state.status!=='playing')return 'Campaign complete. Review your results.';
 if(!sh){if(qty('tuna')<level().rawRatio||qty('tins')<level().packRatio)return 'Tap the loading dock and stock both materials.';if(G.expand(state))return 'Mina: you can open another production line!';return m.event.line}
 if(sh.jam)return 'Mina: machine jam! Tap the flashing repair station.';
 if(sh.tick===G.TICKS)return 'IFFY: shift complete. Close the week to pay bills.';
 if(qty('sealed'))return 'Mina: inspect the completed batch at QC.';
 if(qty('finished')&&G.sum(sh.remaining))return 'Eli: truck ready. Dispatch the finished '+units()+'!';
 if(qty('tuna')<level().rawRatio||qty('tins')<level().packRatio)return 'We’re low on materials. Tap the loading dock.';
 return 'Dana: “Try to beat my price!” Your line is running.';
}
function board(){
 const sh=state.shift,running=activeShift()&&!paused&&(!sh.tick||sh.last.fill+sh.last.seal+sh.last.inspect>0),shipping=sh&&!paused&&sh.last.ship>0;
 const labels={dock:qty('tuna')+' raw',prep:qty('tuna')+' ready',fill:qty('wip')+' WIP',seal:qty('sealed')+' done',jam:sh?.jam?'JAM!':'OK',inspect:qty('sealed')+' QA',dispatch:qty('finished')+' ready'};
 const workers=state.crew.map((k,i)=>{const a=STATION[k],offset=(i%2===1?-1:1)*Math.min(i,2)*2.5;return '<span class="worker '+(selected===i?'selected':'')+'" id="worker-'+i+'" style="left:'+(a.x+offset)+'%;top:'+(a.y-9-Math.floor(i/2)*3)+'%" title="'+names[i]+'">👷<small>'+names[i]+'</small></span>'}).join('');
 return '<div class="board-shell"><div class="board level-'+(state.career?.level||0)+' '+(running?'running ':'')+(shipping?'shipping':'')+'" aria-label="Interactive '+level().name+' game board">'+factoryScenery()+
 '<span class="flow-can" style="left:42%;top:45%">'+level().icon+'</span><span class="flow-can" style="left:68%;top:73%;animation-delay:.4s">'+level().icon+'</span><span class="flow-can" style="left:51%;top:77%;animation-delay:.8s">'+level().icon+'</span><span class="tuna-truck">🚚</span>'+
 Object.keys(STATION).map(k=>[k,stationInfo(k)]).map(([k,a])=>'<button type="button" class="hotspot '+(station===k?'active ':'')+(k==='jam'&&sh?.jam?'jammed':'')+'" style="left:'+a.x+'%;top:'+a.y+'%" data-act="station" data-id="'+k+'" aria-label="'+a.name+'"><span>'+a.icon+'</span>'+a.label+'<small>'+labels[k]+'</small></button>').join('')+workers+'</div></div>';
}
function crewPicker(){return '<div class="crew"><label>WORKER</label>'+state.crew.map((k,i)=>btn('worker','👷 '+names[i]+'<small>'+STATION[k].label+'</small>',''+(selected===i?'selected':''),false,'data-i="'+i+'"')).join('')+'</div>'}
function inventoryStrip(){return '<div class="stats">'+[[level().rawIcon,'Raw',qty('tuna')],[level().packIcon,'Pack',qty('tins')],['⚙️','WIP',qty('wip')],['🔍','QC',qty('sealed')],[level().icon,'Ready',qty('finished')]].map(([i,k,n])=>'<div><small>'+i+' '+k+'</small><b>'+num(n)+'</b></div>').join('')+'</div>'}
function supplies(){const m=G.market(state),q=G.quotePlan(state);return '<div class="inventory-pool">'+[['tuna',level().rawIcon+' '+level().raw,m.tuna],['tins',level().packIcon+' '+level().pack,m.tins]].map(([k,title,v])=>'<div><h3>'+title+'</h3><p>'+money(v.price)+'/unit · '+num(v.left)+' left</p><b>'+num(qty(k))+' on hand</b><div class="actions">'+btn('buy','+100','btn small',!v.left||state.cash<v.price,'data-id="'+k+'" data-q="100"')+btn('buy','+500','btn secondary small',!v.left||state.cash<v.price,'data-id="'+k+'" data-q="500"')+'</div></div>').join('')+'</div>'+(state.shift?'':'<div class="actions">'+btn('plan','📦 Stock recommended', 'btn gold',!q.tuna&&!q.tins)+'</div>')}
function dockPanel(){const m=G.market(state),planned=state.shift?null:G.plan(state);return '<section class="quick-panel"><div class="panel-title"><h2>🚚 Supply dock</h2><span class="compact-stock">'+level().rawIcon+' '+num(qty('tuna'))+' · '+level().packIcon+' '+num(qty('tins'))+'</span></div><div class="dock-stock">'+[['tuna',level().rawIcon,level().raw,m.tuna],['tins',level().packIcon,level().pack,m.tins]].map(([k,icon,label,v])=>'<div><small>'+icon+' '+label+'</small><b>'+num(qty(k))+'</b><small>'+money(v.price)+' / unit</small></div>').join('')+'</div><div class="actions">'+(state.shift?'':btn('plan',planned?'Stock · '+money(state.cash-planned.cash):'Stock recommended','btn',!planned,'aria-label="Stock recommended"'))+btn('tab',state.shift?'Buy supplies':'More ›','btn secondary',false,'data-id="supply-detail"')+'</div></section>'}
function stationPanel(){const a=stationInfo(station),sh=state.shift,at=state.crew[selected]===station;let body='';
 if(station==='dock')return dockPanel();
 if(station==='prep'||station==='fill')body='<p>'+level().rawRatio+' '+level().raw.toLowerCase()+' + '+level().packRatio+' '+level().pack.toLowerCase()+' → 1 '+level().unit+'</p><div class="actions">'+btn('boost','⚙️ Boost next cycle','btn gold',!activeShift()||!at||!!sh?.jam||sh?.boostTick===sh?.tick||sh?.tick>=G.TICKS-2)+'</div>';
 if(station==='seal')body='<p>'+num(qty('wip'))+' units in process.</p><div class="actions">'+btn('inspect-go','Go to inspection','btn secondary')+'</div>';
 if(station==='jam')body='<p>'+(sh?.jam?'Machine jammed.':'Machine ready.')+'</p><div class="actions">'+(sh?btn('clear','🔧 Clear jam','btn red',!sh.jam||!at||!activeShift()):btn('service','Service · $90','btn secondary',state.maintained||state.cash<9000))+'</div>';
 if(station==='inspect')body='<p>'+num(qty('sealed'))+' units awaiting inspection.</p><div class="actions">'+btn('inspect','🔍 Inspect batch','btn gold',!activeShift()||!at||!qty('sealed')||sh?.inspectTick===sh?.tick)+'</div>';
 if(station==='dispatch')body='<p>'+num(qty('finished'))+' ready · '+num(sh?G.sum(sh.remaining):G.sum(orders()))+' ordered</p><div class="actions">'+btn('dispatch','🚚 Dispatch truck','btn gold',!activeShift()||!at||!qty('finished')||!G.sum(sh?.remaining||[])||sh?.rushTick===sh?.tick)+'</div>';
 return '<section class="quick-panel"><div class="panel-title"><h2>'+a.icon+' '+a.name+'</h2><span>'+(walking?'Walking…':names[selected])+'</span></div>'+body+'</section>';
}
// The manager is advisory only. Rehearse feasible next-week choices using the
// existing engine on temporary states; nothing is committed, bought or saved.
const managerCache=new WeakMap();
function managerBriefing(s){
 const cached=managerCache.get(s);if(cached)return cached;
 const speaker=s.staff>0?'Mina · Shift manager':'IFFY · Acting manager',r=s.history.at(-1),gap=r?r.operating-r.rival.operating:0;
 const result=r?(gap>0?'We beat Dana by '+money(gap)+' last week.':gap<0?'Dana beat us by '+money(-gap)+' last week.':'We tied Dana last week.'): 'Let’s beat Dana from the first shift.';
 const done=(plan,estimate='',projection=null)=>{const info={speaker,result,plan,estimate,projection};managerCache.set(s,info);return info};
 if(s.status!=='playing')return done(s.status==='bankrupt'?'We ran out of cash. In the next campaign, protect the cash reserve before buying materials.':s.status==='won'?'Good work. Our factory met its goal. Review the financial records before moving on.':'We missed the goal. Prioritize profitable orders and shipping capacity in the next campaign.');
 const m=G.market(s),sh=s.shift;
 if(sh){
  if(sh.tick===G.TICKS)return done('The shift is complete. Close the week and I’ll compare our results with Dana.');
  const left=G.sum(sh.remaining);
  return done('Dana charges '+money(m.rivalPrice)+'. '+(sh.jam?'Clear the jam now; we’re losing production time.':s.inventory.finished.qty&&left?'Move a worker to Ship; '+num(s.inventory.finished.qty)+' ready units can leave now.':s.inventory.sealed.qty?'Move a worker to QC; '+num(s.inventory.sealed.qty)+' units await inspection.':s.inventory.tuna.qty<G.rules(s).rawRatio||s.inventory.tins.qty<G.rules(s).packRatio?'Check the dock for materials if orders remain.':'Keep the line moving and dispatch when stock is ready.')+' '+num(left)+' orders remain.');
 }
 // These are rehearsals, not future guarantees. No automatic orders, pricing or hiring.
 const layouts=[s.crew.slice(),s.crew.map((x,i)=>i===0?'dispatch':i===1?'fill':'inspect'),s.crew.map((x,i)=>i===0?'inspect':i===1?'dispatch':'fill'),s.crew.map((x,i)=>i===0?'fill':i===1?'dispatch':'inspect')];
 const unique=[...new Map(layouts.map(a=>[a.join(','),a])).values()];let best=null;
 for(const delta of [0,25,-25,50,-50])for(const layout of unique){
  let t=G.price(s,delta)||s;
  for(let i=0;i<layout.length;i++)if(t.crew[i]!==layout[i])t=G.assign(t,i,layout[i])||t;
  const base=t,stock=G.plan(t);if(stock)t=stock;
  const q=G.rules(t);
  if(!t.career&&(t.inventory.tuna.qty<q.rawRatio||t.inventory.tins.qty<q.packRatio))continue;
  t=G.start(t);if(!t)continue;
  while(t.shift.tick<G.TICKS){if(t.shift.jam){const previous=t.crew[0];t=G.assign(t,0,'jam')||t;t=G.clearJam(t,0)||t;t=G.assign(t,0,previous)||t}t=G.tick(t)}
  const final=G.close(t),week=final.history.at(-1);
  if(final.cash<0)continue;
  const lead=week.operating-week.rival.operating,score=week.operating>0?1:0,change=layout.filter((k,i)=>k!==s.crew[i]).length+Math.abs(base.price-s.price)/25;
  if(!best||score>best.score||score===best.score&&(lead>best.lead||lead===best.lead&&(week.operating>best.week.operating||week.operating===best.week.operating&&change<best.change)))best={score,lead,week,layout,price:base.price,stock:!!stock,change};
 }
 if(!best)return done('Dana charges '+money(m.rivalPrice)+'. Cash is tight; sell ready stock, avoid hiring or expanding and only buy materials you can afford.','No tested plan closes with nonnegative cash.');
 const price=best.price===s.price?'Hold our '+money(s.price)+' price':'Set our price to '+money(best.price)+' in Finance → Buyer orders';
 const staff=best.layout.map((k,i)=>i===0?'You at '+STATION[k].label:names[i]+' at '+STATION[k].label).join(', ');
 const win=best.lead>0&&best.week.operating>0;
 const plan='Dana’s price is '+money(m.rivalPrice)+'. '+price+'; '+staff+'. '+(best.stock?'Stock recommended materials. ':'No new stock order in this rehearsal. ')+'Clear jams promptly.';
 const estimate=win?'Rehearsal: '+num(best.week.sold)+' shipments; '+money(best.lead)+' operating profit ahead of Dana.':best.week.operating<=0?'No tested cash-safe option turns a profit. Limit spending; the scenario still risks a loss.':'Rehearsal: '+num(best.week.sold)+' shipments; '+(best.lead<0?money(-best.lead)+' behind Dana.':'ties Dana.')+' Focus on reducing the gap.';
 return done(plan,estimate+' Estimate, not a guarantee.',{price:best.price,layout:best.layout,stock:best.stock,sold:best.week.sold,operating:best.week.operating,rival:best.week.rival.operating,lead:best.lead});
}
function managerBlock(){const b=managerBriefing(state),canSpeak=typeof window.speechSynthesis!=='undefined'&&typeof window.SpeechSynthesisUtterance==='function';return '<section class="manager-brief"><div class="manager-heading"><span aria-hidden="true">👷</span><div><strong>'+b.speaker+'</strong><small>'+(!active()?'Campaign review':'Beat Dana'+(state.shift?' this shift':' in week '+state.week))+'</small></div>'+(canSpeak?btn('speak-manager','🔊 Listen','btn secondary small',false,'aria-label="Listen to the manager"'):'')+'</div><p><b>'+b.result+'</b> '+b.plan+'</p>'+(b.estimate?'<p class="manager-estimate">'+b.estimate+'</p>':'')+'</section>'}
// Skills are earned exclusively from completed, costed weekly records. Replay
// all prior factories in order; no new save field, XP purchases or engine edits.
const {RANK_XP,RANK_NAME,skillDefinitions,skillRank,skillsProfile,nextAssignment}=window.FactorySkills;
function skillBar(v){const floor=RANK_XP[v.rank-1],ceil=RANK_XP[v.rank]??floor;return '<div class="progress skill-progress" aria-label="Skill level progress"><i style="width:'+(ceil===floor?100:Math.min(100,Math.floor((v.xp-floor)*100/(ceil-floor))))+'%"></i></div>'}
function nextJob(){const n=nextAssignment(state);return n?'<div class="skill-job next-assignment"><strong>Next job: '+n.title+'</strong><p>'+(n.unlocked?n.target:'Earn '+n.xpNeeded+' XP in '+skillDefinitions.find(d=>d.id===n.id).name+' to unlock this assignment.')+'</p></div>':'<div class="skill-job next-assignment"><strong>All 12 credentials earned!</strong></div>'}
function skillsPage(){const p=skillsProfile(state);return compactMenu('Business skills','<div class="skill-summary"><b>'+num(p.total)+' XP</b><span>'+p.credentials+'/12 credentials</span></div>'+nextJob()+'<div class="submenu-list">'+skillDefinitions.map((d,i)=>{const v=p.values[i];return btn('tab','<div class="skill-label"><strong>'+d.icon+' '+d.name+'</strong><small>Lv '+v.rank+' · '+RANK_NAME[v.rank-1]+' · '+v.xp+' XP</small>'+skillBar(v)+'</div><span aria-hidden="true">›</span>','submenu skill-link',false,'data-id="skill-'+d.id+'"')}).join('')+'</div>','team')}
function skillPage(id){const i=skillDefinitions.findIndex(d=>d.id===id);if(i<0)return skillsPage();const d=skillDefinitions[i],v=skillsProfile(state).values[i],next=RANK_XP[v.rank];return compactMenu(d.icon+' '+d.name,'<div class="skill-summary"><b>Lv '+v.rank+' · '+RANK_NAME[v.rank-1]+'</b><span>'+v.xp+' XP</span></div>'+skillBar(v)+'<p class="skill-focus">'+d.focus+(next===undefined?' · Max level':' · '+(next-v.xp)+' XP to next level')+'</p><h3 class="skill-head">Business assignments</h3>'+d.jobs.map(([title,target],j)=>'<div class="skill-job"><strong>'+title+'</strong><span class="'+(v.completed[j]?'earned':v.rank>=[2,4][j]?'available':'locked')+'">'+(v.completed[j]?'✓ Earned':v.rank>=[2,4][j]?'Open':'Unlocks Lv '+[2,4][j])+'</span><p>'+target+'</p></div>').join(''),'skills')}
function skillsReceipt(){const p=skillsProfile(state);if(!p.weeks)return '';const n=nextAssignment(state),xp=p.values.reduce((n,v)=>n+v.lastXP,0),rankups=p.values.filter(v=>v.rank>v.lastRank).map(v=>skillDefinitions.find(d=>d.id===v.id).name+' Lv '+v.rank),jobs=p.values.flatMap(v=>v.lastJobs);return '<section class="skill-receipt"><div><strong>+'+xp+' XP · Business skills</strong><small>'+([jobs.length?jobs.length+' credential'+(jobs.length===1?'':'s')+' earned':'',rankups.length?rankups.join(' · '):''].filter(Boolean).join(' · ')||num(p.total)+' career XP')+'</small><small>'+(n?'Next: '+n.title+(n.unlocked?'':' · '+n.xpNeeded+' XP to unlock'):'All credentials earned')+'</small></div>'+btn('open-skills','Skills ›','btn secondary small')+'</section>'}
function submenu(k,label){return btn('tab',label+' <span aria-hidden="true">›</span>','submenu',false,'data-id="'+k+'"')}
function back(k='factory'){return btn('tab','‹ Back','btn secondary small',false,'data-id="'+k+'"')}
function compactMenu(title,body,previous='factory'){return '<section class="menu-panel"><div class="panel-title"><h2>'+title+'</h2>'+back(previous)+'</div>'+body+'</section>'}
function machineMenu(){return compactMenu('Machines','<div class="submenu-list">'+['fill','seal','jam'].map(k=>btn('station-menu',stationInfo(k).icon+' '+stationInfo(k).name+' <span aria-hidden="true">›</span>','submenu',false,'data-id="'+k+'"')).join('')+'</div>')}
function financeMenu(){return compactMenu('Finance','<div class="submenu-list">'+submenu('orders','📦 Buyer orders & prices')+submenu('ledger','💰 Weekly financial records')+submenu('career','🏆 Career & results')+'</div>')}
function careerPage(){return compactMenu('Career',state.career?G.LEVELS.map((q,i)=>row(q.icon+' '+q.name,i<state.career.level?'✓ Complete':i===state.career.level?num(state.sold)+' / '+num(q.quota):'Locked')).join(''):row('Classic goal',goalText()),'money')}
function crewMenu(){return compactMenu('Crew',btn('ask-manager','👷 Ask '+(state.staff>0?'Mina':'IFFY')+' · manager briefing','submenu')+crewPicker()+'<div class="actions">'+btn('hire','Hire · $300','btn',!!state.shift||state.staff>=state.lines||state.cash<30000)+btn('release','Release','btn secondary',!!state.shift||!state.staff)+'</div><div class="submenu-list">'+submenu('skills','🏆 Business skills')+submenu('team-detail','🏭 Expansion & capacity')+'</div>')}
function pane(){switch(tab){case 'factory':return stationPanel();case 'market':return dockPanel();case 'supply-detail':return compactMenu('Supply market',marketPage(),'market');case 'machines':return machineMenu();case 'team':return crewMenu();case 'team-detail':return compactMenu('Expansion',teamPage(),'team');case 'money':return financeMenu();case 'orders':return compactMenu('Buyer orders',ordersPage(),'money');case 'ledger':return compactMenu('Financial records',moneyPage(),'money');case 'career':return careerPage();case 'skills':return skillsPage();default:return tab.startsWith('skill-')?skillPage(tab.slice(6)):stationPanel()}}
function marketPage(){const m=G.market(state);return '<section class="card"><h2>Supply market</h2><p>'+m.event.line+'</p>'+row('Total '+level().raw.toLowerCase(),num(m.grossTuna))+row('Dana’s raw allocation',num(m.rivalQty*level().rawRatio))+row('Your available materials',num(m.tuna.left))+supplies()+'</section>'}
function ordersPage(){const d=orders(),sh=state.shift,m=G.market(state);return '<section class="card"><h2>Buyer orders</h2>'+row('Your price per unit',money(state.price))+row('Dana’s price',money(m.rivalPrice))+'<div class="actions">'+btn('price','− $0.25','btn secondary',!!sh||state.price===G.bounds(state)[0],'data-d="-25"')+btn('price','+ $0.25','btn secondary',!!sh||state.price===G.bounds(state)[1],'data-d="25"')+'</div><p>Price changes before opening affect actual demand.</p>'+G.BUYERS.map((b,i)=>'<div class="row"><span>'+b.name+'</span><b>'+num(sh?sh.byBuyer[i]:0)+' / '+num(d[i])+'</b></div><div class="progress"><i style="width:'+Math.min(100,100*(sh?sh.byBuyer[i]:0)/Math.max(1,d[i]))+'%"></i></div>').join('')+'</section><section class="card"><h3>Rival: Dana’s competing factory</h3>'+row('Your career operating profit',money(state.totalProfit))+row('Dana',money(state.rivalProfit))+'</section>'}
function teamPage(){let next=G.expand(state);return '<section class="card"><h2>Factory crew</h2>'+row('Production lines',state.lines+'/3')+row('Base units per pulse',G.capacity(state))+row('Weekly fixed costs',money(G.fixed(state)))+crewPicker()+'<div class="actions">'+btn('hire','Hire worker · $300','btn',!!state.shift||state.staff>=state.lines||state.cash<30000)+btn('release','Release','btn secondary',!!state.shift||!state.staff)+'</div></section><section class="card"><h2>Expand factory</h2><p>Line 2: week 3+, 60 reputation. Line 3: week 6+, 75 reputation. $2,200 plus $600 reserve.</p><div class="actions">'+btn('expand','🏭 Build line · $2,200','btn gold',!next)+'</div></section>'}
function moneyPage(){const r=state.history.slice().reverse();return (state.career?.completed.length?'<section class="card"><h2>Completed factories</h2>'+state.career.completed.map(c=>row(G.LEVELS[c.level].icon+' '+c.name+' · '+num(c.sold)+' shipped',money(c.profit))).join('')+'</section>':'')+ '<section class="card"><h2>Factory ledger</h2>'+row('Cash',money(state.cash))+row('Raw & finished inventory',money(G.book(state)))+row('Debt',money(state.debt))+row('Operating profit',money(state.totalProfit))+row('Total sales',money(state.totalRevenue))+row('Finished units produced',num(state.produced))+row('Units shipped',num(state.sold))+'<div class="actions">'+btn('export','Export records','btn secondary')+'</div></section><section class="card"><h3>Weekly financial records</h3><div class="ledger"><table><thead><tr><th>Week</th><th>Sales</th><th>COGS</th><th>Fixed + other</th><th>Profit</th><th>Closing cash</th></tr></thead><tbody>'+r.map(x=>'<tr><td>'+x.week+'</td><td>'+money(x.revenue)+'</td><td>'+money(x.cogs)+'</td><td>'+money(x.bills+x.waste+x.hiring+x.maintenance)+'</td><td>'+money(x.operating)+'</td><td>'+money(x.closingCash)+'</td></tr>').join('')+'</tbody></table></div></section>'}
function hud(){return '<div class="hud"><div><small>CASH</small><strong class="'+(state.cash<0?'negative':'')+'">'+money(state.cash)+'</strong></div><div><small>SHIPPED</small><strong>'+num(state.sold)+(state.career?' / '+num(level().quota):'')+'</strong></div><div><small>WEEK</small><strong>'+Math.min(state.week,level().weeks)+' / '+level().weeks+'</strong></div></div>'}
function renderBottom(){
 if(!state){$('#bottom').innerHTML='';return}
 const sh=state.shift,group=tab==='factory'?(station==='dock'?'market':'machines'):tab==='supply-detail'?'market':(tab==='team-detail'||tab==='skills'||tab.startsWith('skill-'))?'team':['orders','ledger','career'].includes(tab)?'money':tab;
 const nav='<nav class="nav" aria-label="Factory areas">'+TABS.map(([id,icon,n])=>btn('tab','<span>'+icon+'</span>'+n,group===id?'active':'',false,'data-id="'+id+'"')).join('')+'</nav>';
 const action=!active()?btn('result',G.nextLevel(state)?'Open next factory':'View results','btn gold'):sh?(sh.tick>=G.TICKS?btn('close-week','Close week','btn gold'):btn('pause',paused?'▶ Resume':'⏸ Pause','btn gold')):btn('start-shift','▶ Start shift','btn gold');
 const extra=sh&&sh.tick<G.TICKS&&active()?btn('speed',speed+'×','btn secondary'):'';
 $('#bottom').innerHTML='<footer class="bottom">'+nav+'<div class="shift-bar"><div class="summary">'+(sh?'PULSE':'ORDERS')+'<strong>'+(sh?sh.tick+'/'+G.TICKS:num(G.sum(orders())))+'</strong></div>'+action+extra+'</div></footer>';
}
function renderModal(){
 if(!modal){$('#modal').innerHTML='';return}let content='';
 if(modal==='setup'){content='<img class="hero" src="cannery.webp" alt="Your tuna cannery production floor"><h2>Build your factory empire.</h2><p>Stock. Produce. Ship. Unlock the next industry.</p><label for="mode">Game mode</label><select id="mode"><option value="career" '+(mode==='career'?'selected':'')+'>Career · 5 factories</option><option value="classic" '+(mode==='classic'?'selected':'')+'>Classic · 16-week tuna challenge</option></select><label for="finance">Financing</label><select id="finance">'+G.FINANCE.map(f=>'<option value="'+f.id+'" '+(finance===f.id?'selected':'')+'>'+f.name+' · '+money(f.cash)+' cash</option>').join('')+'</select><p>Lease and setup paid. Start with one line and one worker.</p><div class="actions">'+btn('start-game','🏭 Start my factory','btn gold')+'</div>'+archived().map((a,i)=>'<div class="row"><span>Saved campaign · week '+Math.min(a.campaign.week,16)+'</span>'+btn('restore','Restore','btn secondary small',false,'data-i="'+i+'"')+'</div>').join('')}
 if(modal==='setup')content+=recoveryControls();
 if(modal==='manager')content='<h2>Manager briefing</h2>'+managerBlock()+'<div class="actions">'+btn('dismiss','Back to factory','btn gold')+'</div>';
 if(modal==='menu')content='<h2>YOUR.FACTORY</h2><div class="submenu-list">'+btn('help','How to play','submenu')+'<a class="submenu" href="/yci/company/">Business career <span aria-hidden="true">›</span></a>'+btn('new','New campaign','submenu')+btn('dismiss','Back to factory','submenu')+'</div><p>© 2026 Richard Nathan Stein. All rights reserved. Your Company Incorporated.</p>';
 if(modal==='help')content='<h2>Run the factory</h2><ol class="guide"><li><b>Dock:</b> stock the recommended materials.</li><li><b>Floor:</b> tap stations to move workers. Fill, seal, inspect.</li><li><b>Truck:</b> dispatch finished orders. Clear jams quickly.</li></ol><p><b>Goal:</b> '+goalText()+'. Negative cash means bankruptcy.</p><div class="actions">'+btn('dismiss','Back to factory','btn gold')+'</div>';
 if(modal==='menu')content+=recoveryControls();
 if(modal==='new')content='<h2>Start a new campaign?</h2><p>Your current factory will be archived.</p><div class="actions">'+btn('new-confirm','New factory','btn gold')+btn('dismiss','Keep playing','btn secondary')+'</div>';
 if(modal==='receipt'){const r=state.history.at(-1);content='<h2>Week '+r.week+' complete</h2><p>'+num(r.sold)+' units dispatched · '+r.rep+' reputation</p>'+row('Sales',money(r.revenue))+row('Operating profit',money(r.operating))+row('Closing cash',money(r.closingCash))+row('Dana’s profit',money(r.rival.operating))+skillsReceipt()+managerBlock()+'<div class="actions">'+btn('dismiss','Plan week '+state.week,'btn gold')+'</div>'}
 if(modal==='end'){const next=G.nextLevel(state),career=state.career,won=state.status==='won';content='<h2>'+(won?(next?'🏆 Quota achieved!':career?'🏆 Factory empire champion!':'🏆 Cannery champion!'):state.status==='bankrupt'?'Factory bankrupt.':'Campaign finished.')+'</h2>'+(career?row('Shipment quota',num(state.sold)+' / '+num(level().quota)):row('Production lines',state.lines+'/3'))+row('Reputation',state.rep+'/100')+row('Your operating profit',money(state.totalProfit))+row('Dana’s profit',money(state.rivalProfit))+(next?'<p>Next: '+G.rules(next).icon+' '+G.rules(next).name+' · '+num(G.rules(next).quota)+' shipments. New financing; previous factory records are retained.</p>':'')+skillsReceipt()+managerBlock()+'<div class="actions">'+(next?btn('next-level','Open next factory','btn gold'):btn('new-confirm','New campaign','btn gold'))+btn('dismiss','Review records','btn secondary')+'</div>'}

 $('#modal').innerHTML='<div class="modal"><section class="dialog" role="dialog" aria-modal="true" aria-label="'+modal+'"><nav><a href="/">InfoFAQs Home</a>'+(modal==='setup'?'':btn('dismiss','Close','btn secondary small'))+'</nav>'+content+'</section></div>';
}
function render(){
 if(!state){$('#app').innerHTML='<section class="card"><h2>YOUR.FACTORY</h2><p>Your factory is waiting.</p></section>';renderBottom();renderModal();return}
 const previous=$('#context-panel'),scroll=previous?.getAttribute?.('data-panel')===tab?previous.scrollTop:0;
 $('#app').innerHTML=hud()+careerBanner()+board()+'<div class="hint" aria-live="polite"><span>👻</span><p>'+hint()+'</p></div><div id="context-panel" data-panel="'+tab+'" class="context-panel '+(['factory','market'].includes(tab)?'quick':'details')+'">'+pane()+'</div>';
 const context=$('#context-panel');if(context&&scroll)context.scrollTop=scroll;
 const title=$('#factory-name');if(title)title.textContent=(state.career?'Level '+(state.career.level+1)+' · ':'')+level().name;const mark=$('#factory-icon');if(mark)mark.textContent=level().icon;renderBottom();renderModal();
}
function moveTo(k){if(!STATION[k]||!active()||walking)return;tab='factory';station=k;
 const i=selected,token=++walkToken,node=$('#worker-'+i),a=STATION[k],offset=(i%2===1?-1:1)*Math.min(i,2)*2.5;
 walking=true;
 if(node){node.style.left=(a.x+offset)+'%';node.style.top=(a.y-9-Math.floor(i/2)*3)+'%'}
 const done=()=>{if(token!==walkToken)return;walking=false;let n=G.assign(state,i,k);if(n){let next=null,message='';
  if(k==='jam'||k==='fill'){next=G.clearJam(n,i);if(next)message='Jam cleared!'}
  if(!next&&(k==='fill'||k==='prep')){next=G.boost(n,i);if(next)message='Filling cycle boosted.'}
  if(k==='inspect'){next=G.inspect(n,i);if(next)message='Batch inspected.'}
  if(k==='dispatch'){next=G.rush(n,i);if(next)message='Truck dispatched!'}
  commit(next||n,message);
 }else render();};
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)done();else setTimeout(done,460);
}
function cancelWalk(){walkToken++;walking=false}
async function exportRecords(){const payload={campaign:state,archives:archived()};let data;try{data=JSON.stringify({kind:'YOUR-FACTORY-backup',schema:2,checksum:await backupDigest(payload),payload},null,2)}catch{data=JSON.stringify(payload,null,2)}const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='YOUR-FACTORY-records.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
document.addEventListener('change',e=>{if(['campaign-import','campaign-import-header'].includes(e.target.id)){importCampaign(e.target.files?.[0]);return}if(!canWrite())return;if(e.target.id==='finance')finance=e.target.value;if(e.target.id==='mode')mode=e.target.value});
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const a=b.dataset.act,k=b.dataset.id,i=Number(b.dataset.i),d=Number(b.dataset.d),q=Number(b.dataset.q);if(a==='recover-download'){downloadRaw();return}if(a==='recover-quarantine'){quarantine();return}if(!['export','menu','help','dismiss'].includes(a)&&!canWrite())return;
 if(a==='open-skills'&&state){window.speechSynthesis?.cancel?.();paused=true;modal='';tab='skills';cancelWalk();render();return}
 if(a==='ask-manager'&&state){paused=true;modal='manager';cancelWalk();render();return}
 if(a==='speak-manager'&&state){const b=managerBriefing(state);if(window.speechSynthesis&&window.SpeechSynthesisUtterance){try{window.speechSynthesis.cancel();const u=new window.SpeechSynthesisUtterance(b.result+' '+b.plan+' '+b.estimate);u.rate=.95;window.speechSynthesis.speak(u)}catch{toast('Voice unavailable on this device.')}}return}
 if(a==='menu'){paused=true;modal='menu';cancelWalk();render();return}
 if(a==='help'){paused=true;modal='help';cancelWalk();render();return}
 if(a==='new'){paused=true;modal=state?'new':'setup';cancelWalk();render();return}
 if(a==='dismiss'){window.speechSynthesis?.cancel?.();modal=state?'':'setup';if(state&&!active())tab='money';render();return}
 if(a==='start-game'){state=mode==='career'?G.createCareer(finance):G.create(finance);selected=0;station='dock';tab='factory';modal='';paused=true;save();render();return}
 if(a==='next-level'){window.speechSynthesis?.cancel?.();const n=state&&G.nextLevel(state);if(n){cancelWalk();selected=0;station='dock';tab='factory';modal='';paused=true;commit(n,'New factory unlocked!')}return}
 if(a==='new-confirm'){window.speechSynthesis?.cancel?.();if(state&&archive()===false)return;cancelWalk();if(!save(null))return;state=null;selected=0;station='dock';tab='factory';modal='setup';paused=true;render();return}
 if(a==='restore'){const data=archived()[i]?.campaign;if(G.valid(data)&&transferSafe(data)){state=data;selected=0;station=state.crew[0];paused=true;modal=active()?'':'end';tab='factory';save();render()}return}
 if(!state||!active()&&a!=='tab'&&a!=='export'&&a!=='result')return;
 if(a==='result'){modal='end';render();return}
 if(a==='tab'){cancelWalk();tab=k;render();return}
 if(a==='worker'){cancelWalk();selected=i;station=state.crew[i];render();return}
 if(a==='station'||a==='station-menu'){moveTo(k);return}
 if(a==='inspect-go'){moveTo('inspect');return}
 if(a==='plan'){commit(G.plan(state),'Materials delivered.');return}
 if(a==='buy'){commit(G.buy(state,k,q),'Delivery unloaded.');return}
 if(a==='price'){commit(G.price(state,d));return}
 if(a==='hire'){commit(G.hire(state),'Crew member hired.');return}
 if(a==='release'){const n=G.release(state);if(n){selected=Math.min(selected,n.crew.length-1);station=n.crew[selected];commit(n)}return}
 if(a==='expand'){commit(G.expand(state),'New production line opened!');return}
 if(a==='service'){commit(G.service(state),'Machines serviced.');return}
 if(a==='start-shift'){if(!state.career&&(qty('tuna')<level().rawRatio||qty('tins')<level().packRatio)){toast('Stock the required materials at the loading dock first.');tab='factory';moveTo('dock');render();return}const n=G.start(state);if(n){paused=false;lastTick=Date.now();tab='factory';commit(n)}return}
 if(a==='pause'){paused=!paused;lastTick=Date.now();render();return}
 if(a==='speed'){speed=speed===1?2:1;lastTick=Date.now();render();return}
 if(a==='boost'){commit(G.boost(state,selected),'Next filling cycle boosted.');return}
 if(a==='clear'){commit(G.clearJam(state,selected),'Jam cleared!');return}
 if(a==='inspect'){commit(G.inspect(state,selected),'Batch inspected.');return}
 if(a==='dispatch'){commit(G.rush(state,selected),'Truck dispatched!');return}
 if(a==='close-week'){const n=G.close(state);if(n){paused=true;modal=n.status==='playing'?'receipt':'end';commit(n)}return}
 if(a==='export'){exportRecords();return}
});
setInterval(()=>{if(!state||paused||modal||document.hidden||walking||!activeShift()||!canWrite())return;const now=Date.now();if(now-lastTick<1500/speed)return;lastTick=now;const n=G.tick(state);if(n){if(n.shift.tick===G.TICKS)paused=true;commit(n)}},150);
if(saveBlocked)saveWarning(corruptRaw!==null?'Saved campaign is invalid. Use recovery controls.':'Storage unavailable; progress is blocked.');
render();
