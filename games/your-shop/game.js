'use strict';
const G=window.SHOP,$=s=>document.querySelector(s),fmt=n=>Math.round(n).toLocaleString('en-US'),money=n=>(n<0?'−$':'$')+fmt(Math.abs(n));const decimal=n=>'$'+Number(n).toFixed(2);
const SAVE='your-shop-farm-to-fortune-v1',ARCHIVE=SAVE+'-archive';
const PHANTOM_PREF=SAVE+'-phantom-hidden';let phantomHidden=false;
try{phantomHidden=localStorage.getItem(PHANTOM_PREF)==='1'}catch{}
let state=null,tab='floor',finance='self',manager='diaz',overlay='setup',noticeTimer,receiptView='summary',campaignMode='career',livePaused=true,liveProduct=0,liveSpeed=1,liveOrder='50';
const viewByTab={overview:'goals',floor:'0',town:'map',market:'0',finance:'performance',empire:'location0'};
const PRODUCT_VIEWS=G.PRODUCTS.map((p,i)=>[String(i),p.name]);
const RIBBONS=[
 {id:'overview',label:'Overview',views:[['storefront','Storefront'],['goals','Campaign targets'],['rank','Rival standings']]},
 {id:'town',label:'Town',views:[['map','Neighborhood']]},
 {id:'floor',label:'Trading',views:[['shop','Storefront'],...PRODUCT_VIEWS,['promotion','Marketing & events'],['budget','Order budget']]},
 {id:'market',label:'Market',views:[...PRODUCT_VIEWS,['orders','Wholesale order summary']]},
 {id:'finance',label:'Finance',views:[['performance','Weekly performance'],['balance','Balance sheet'],['totals','Campaign totals']]},
 {id:'empire',label:'Empire',views:[['staff','Your team'],['location0','West Sacramento'],['location1','Yolo Crossing'],['location2','River District'],['cold','Cold storage'],['loyalty','Loyalty club'],['manager','Manager']]}
];
function competitive(){return [1,2].includes(state?.competitionVersion)&&state.rivals?.length}
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function dailyKey(day,version=3,competitionVersion=G.COMPETITION_VERSION){return SAVE+(version>=3?'-live-v3':version>=2?'-live-v2':version?'-live':'')+(competitionVersion===2?'-rules2':'')+'-daily-'+day}
function localBest(day,version=3,competitionVersion=G.COMPETITION_VERSION){try{return JSON.parse(localStorage.getItem(dailyKey(day,version,competitionVersion)))}catch{return null}}
function standings(){if(!competitive())return '<p class="muted">Named competing shops are available in new campaigns. Your current campaign keeps its original rules.</p>';
 return '<div class="standings">'+G.ranking(state).map((r,i,ranked)=>'<div class="standing '+(r.id==='player'?'you':'')+'"><strong class="standing-rank">'+(1+ranked.filter(x=>x.profit>r.profit).length)+'</strong><div><b>'+r.name+'</b><small>'+r.stores+' location'+(r.stores!==1?'s':'')+'</small></div><strong>'+money(r.profit)+'</strong></div>').join('')+'</div><small>Ranked by cumulative operating profit · simulated competitors</small>';
}
function currentView(){return viewByTab[tab]}
function dropdown(id,label,options,selected){return `<div class="select-field"><label for="${id}">${label}</label><select id="${id}">${options.map(([value,text])=>`<option value="${value}" ${value===selected?'selected':''}>${text}</option>`).join('')}</select></div>`}
function renderRibbon(){
 const root=$('#ribbon-root');if(!root)return;
 if(!state||(state.shift&&state.liveVersion<3)){root.innerHTML='';return}
 const active=state.status==='playing',ribbons=(active?RIBBONS:RIBBONS.filter(r=>['overview','market','finance'].includes(r.id))).filter(r=>r.id!=='town'||state.liveVersion>=3);
 if(!ribbons.some(r=>r.id===tab))tab='finance';
 const selected=ribbons.find(r=>r.id===tab);
 const views=selected.views.filter(v=>(competitive()||v[0]!=='rank')&&(state.liveVersion>=2||!['shop','staff'].includes(v[0])));if(!views.some(v=>v[0]===currentView()))viewByTab[tab]=views[0][0];
 root.innerHTML=`<nav class="main-ribbon" aria-label="Game categories">${ribbons.map(r=>`<button type="button" data-action="tab" data-id="${r.id}" class="${tab===r.id?'active':''}" aria-pressed="${tab===r.id}">${state.liveVersion>=3?'<span class="nav-icon" aria-hidden="true">'+({overview:'🏆',town:'🗺️',floor:'🏪',market:'🧺',finance:'💰',empire:'👥'})[r.id]+'</span>':''}<span>${state.liveVersion>=2?({overview:'Goals',town:'Town',floor:'Shop',market:'Market',finance:'Money',empire:'Team'})[r.id]:r.label}</span></button>`).join('')}</nav>`;
}
function subRibbon(){
 const active=state.status==='playing',selected=RIBBONS.find(r=>r.id===tab),views=selected.views.filter(v=>(competitive()||v[0]!=='rank')&&(state.liveVersion>=2||!['shop','staff'].includes(v[0])));
 return `<div class="sub-ribbon">${dropdown('pageView',selected.label+' view',views,currentView())}${tab==='floor'&&currentView()!=='shop'?'<button type="button" class="secondary" data-action="auto">Restock all</button>':tab==='market'&&active?'<button type="button" class="secondary" data-action="market-plan">Set order</button>':''}</div>`;
}


let persisted=null,saveBlocked=false,corruptRaw=null;
let leaseReady=!window.navigator?.locks,releaseLease=null;
function requestLease(){if(!window.navigator?.locks)return;leaseReady=false;window.navigator.locks.request(SAVE+'-writer',{ifAvailable:true},lock=>{if(!lock){saveWarning('Another tab controls this campaign. Close it and reload to edit.');return}leaseReady=true;return new Promise(resolve=>{releaseLease=resolve})}).catch(()=>saveWarning('Could not obtain exclusive save access. Reload.'))}
requestLease();
window.addEventListener?.('pagehide',()=>{releaseLease?.();releaseLease=null;leaseReady=!window.navigator?.locks});
window.addEventListener?.('pageshow',e=>{if(e.persisted)requestLease()});
function validCampaign(s){return !!(s&&s.version===1&&G.FINANCE.some(f=>f.id===s.finance)&&G.MANAGERS.some(m=>m.id===s.manager)&&['playing','won','finished','bankrupt','lost'].includes(s.status)&&Number.isFinite(s.cash)&&Number.isInteger(s.week)&&s.week>=1&&s.week<=17&&Array.isArray(s.history)&&['stock','orders','prices'].every(k=>Array.isArray(s[k])&&s[k].length===4&&s[k].every(n=>Number.isFinite(n)&&n>=0)))}
function saveWarning(text){livePaused=true;const n=$('#save-warning');if(n){n.hidden=false;n.textContent=text};}
try{persisted=localStorage.getItem(SAVE);if(persisted!==null){const saved=JSON.parse(persisted);if(!validCampaign(saved))throw Error('Invalid campaign');state=G.hydrate(saved);if(state.liveVersion>=2){viewByTab.floor='shop';viewByTab.empire='staff';if(state.needsPlan){state=G.auto(state);delete state.needsPlan}}overlay=state.status==='playing'?'':'ending'}}catch{state=null;corruptRaw=persisted;saveBlocked=true}
function transferSafe(next){try{window.CompanyHQ.assertTransferSave(k=>localStorage.getItem(k),"shop",next);return true}catch(e){saveWarning(e.message);return false}}
function canWrite(){if(!transferSafe(null))return false;if(!leaseReady){saveWarning('Another tab controls this campaign or save access is pending. Close it and reload to edit.');return false}try{if(saveBlocked||localStorage.getItem(SAVE)!==persisted){saveBlocked=true;saveWarning(corruptRaw!==null?'Saved campaign is invalid. Download or quarantine it before starting again.':'Campaign changed in another tab. Reload before making changes.');return false}return true}catch{saveBlocked=true;saveWarning('Storage unavailable. Export your records and reload.');return false}}
function save(next=state){if(!canWrite()||!transferSafe(next))return false;try{const raw=next===null?null:JSON.stringify(next);if(raw===null)localStorage.removeItem(SAVE);else localStorage.setItem(SAVE,raw);persisted=raw;if(next&&next.challenge&&next.status!=='playing'){const best=localBest(next.challenge,next.liveVersion||0,next.competitionVersion||0);if(!best||next.profit>best.profit)try{localStorage.setItem(dailyKey(next.challenge,next.liveVersion||0,next.competitionVersion||0),JSON.stringify({profit:next.profit,stores:next.stores,status:next.status}))}catch{}} return true}catch{saveWarning('Unable to save. Export your records and reload.');saveBlocked=true;return false}}
async function backupDigest(payload){if(!window.crypto?.subtle)throw Error('Backup checksum unavailable');const bytes=new TextEncoder().encode(JSON.stringify(payload));return Array.from(new Uint8Array(await window.crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')}
function downloadRaw(){const raw=corruptRaw??persisted;if(raw===null)return;const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='YOUR-SHOP-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function quarantine(){if(!leaseReady||corruptRaw===null)return;try{if(localStorage.getItem(SAVE)!==persisted)throw Error('Changed');if(!confirm('Preserve the invalid save in recovery storage and start again?'))return;let key=SAVE+'-recovery-'+Date.now();localStorage.setItem(key,corruptRaw);localStorage.removeItem(SAVE);persisted=null;corruptRaw=null;saveBlocked=false;const warning=$('#save-warning');if(warning)warning.hidden=true;render()}catch{saveWarning('Recovery could not be saved. Download the original and retain it.')}}
function recoveryControls(){return (corruptRaw!==null?'<section role="alert"><p>Saved campaign cannot be read. Your original data has not been changed.</p><button data-action="recover-download">Download original save</button><button data-action="recover-quarantine">Quarantine and start over</button></section>':'')+'<label>Restore external backup <input type="file" style="max-width:100%" id="campaign-import" accept=".json,application/json"></label>'}
async function importCampaign(file){try{if(!leaseReady)throw Error('Another tab controls this campaign');if(!file||file.size>8000000)throw Error('Invalid backup size');const b=JSON.parse(await file.text()),payload=b.kind==='YOUR-SHOP-backup'?b.payload:b;if(b.kind==='YOUR-SHOP-backup'&&(b.schema!==2||b.checksum!==await backupDigest(payload)))throw Error('Backup checksum mismatch');const candidate=payload.campaign??payload, incoming=payload.archived??[];if(!Array.isArray(incoming)||!incoming.every(x=>validCampaign(x)))throw Error('Invalid archived campaigns');if(!validCampaign(candidate))throw Error('Invalid campaign backup');if(!transferSafe(candidate))return;if(!confirm('Restore this campaign? Current saved bytes will be preserved first.'))return;if(localStorage.getItem(SAVE)!==persisted)throw Error('Campaign changed in another tab; reload');if(persisted!==null)localStorage.setItem(SAVE+'-recovery-'+Date.now(),persisted);const priorArchive=localStorage.getItem(ARCHIVE);if(priorArchive!==null)localStorage.setItem(ARCHIVE+'-recovery-'+Date.now(),priorArchive);const combined=[...archives(),...incoming];const unique=[...new Map(combined.map(x=>[JSON.stringify(x),x])).values()];if(unique.length)localStorage.setItem(ARCHIVE,JSON.stringify(unique));saveBlocked=false;corruptRaw=null;const next=G.hydrate(candidate);if(!save(next))throw Error('Could not persist restored campaign');state=next;const warning=$('#save-warning');if(warning)warning.hidden=true;overlay=state.status==="playing"?"":"ending";tab="floor";viewByTab.floor=state.liveVersion>=2?"shop":"0";livePaused=true;render();toast('Campaign restored from backup.')}catch{saveWarning('Backup rejected. Existing saved records were not replaced.')}}
window.addEventListener?.('storage',e=>{if(e.key===SAVE&&e.newValue!==persisted)canWrite()});
function archives(){try{return JSON.parse(localStorage.getItem(ARCHIVE))||[]}catch{return []}}
function archiveCurrent(){if(!state)return true;try{const all=archives().filter(x=>(x.campaignId||x.seed)!==(state.campaignId||state.seed)||x.challenge!==state.challenge);all.unshift(state);localStorage.setItem(ARCHIVE,JSON.stringify(all));return true}catch{toast('Unable to save a campaign backup. Export the records before starting over.');return false}}
function archiveMarkup(){const all=archives();return all.length?'<details class="saved-campaigns"><summary>Saved campaigns ('+all.length+')</summary>'+all.map((x,i)=>'<button class="ghost full" data-action="restore" data-i="'+i+'">'+(x.challenge?'Daily '+x.challenge:'Career')+' · Week '+Math.min(x.week,16)+' · '+money(x.cash)+' · '+x.status+'</button>').join('')+'</details>':''}
async function downloadRecords(){if(!state)return;const payload={campaign:state,archived:archives()};let data;try{data=JSON.stringify({kind:'YOUR-SHOP-backup',schema:2,checksum:await backupDigest(payload),payload},null,2)}catch{data=JSON.stringify(payload,null,2)}const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='YOUR-SHOP-campaign-records.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function toast(msg){$('#toast-root').innerHTML='<div class="toast">'+msg+'</div>';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#toast-root').innerHTML='',2400)}
function set(n){if(!n||!save(n))return false;state=n;render();return true}
// The Phantom explains the market; it never changes the market or plays for you.
// All amounts come from the current campaign or settled accounting records.
function phantomSignal(s,phase,context={}){
 const name=i=>G.PRODUCTS[i].name, event=()=>G.eventFor(s);
 const say=(key,text)=>({key,text});
 const sum=a=>a.reduce((n,q)=>n+q,0);
 if(!s)return say('welcome','Every great market begins with a shopkeeper. Choose your capital and manager; I’ll watch the market while you run the store.');
 if(phase==='close'){
  const r=s.last;if(!r)return say('no-record','The books are not closed yet.');
  if(s.status==='bankrupt')return say('bankrupt','The market doesn’t forgive unpaid bills. Cash ended at '+money(r.cash)+'. Your records will show where the money went.');
  const missed=r.live?sum(r.live.stockouts)+sum(r.live.abandoned):Math.max(0,sum(r.demand)-sum(r.sales));
  if(r.operating<0)return say('loss','You rang up '+money(r.revenue)+', but operations lost '+money(-r.operating)+'. Review the costs before your next opening.');
  if(missed>0)return say('missed','You earned '+money(r.operating)+' in operating profit, but missed '+fmt(missed)+' potential sales. Empty shelves and long lines have a price.');
  if(r.operating>0)return say('profit','The market rewarded your choices: '+money(r.operating)+' in operating profit. Keep enough cash for the next delivery.');
  return say('break-even','You broke even on operations. Look for a better balance between price, sales volume and expenses.');
 }
 if(phase==='live'&&s.shift){
  const sh=s.shift,stats=G.shiftStats(s),i=context.product??0;
  if(context.paused)return say('paused','Time stands still while you plan. Check your stock, prices or cash, then resume when you’re ready.');
  const bills=G.overhead(s)+Math.min(s.debt,500)+s.debt*.01;
  if(stats.cash<bills)return say('reserve','Cash is '+money(stats.cash)+', below estimated wages, overhead and debt payments of '+money(bills)+'. Be careful buying more stock.');
  if(context.tab==='market'){
   const p=sh.purchases[i],remaining=Math.max(0,p.available-p.filled);
   if(!remaining)return say('wholesale-empty-'+i,name(i)+' has no supplier units left this week. Scarcity is real; try another product or wait for the next harvest.');
   return say('wholesale-'+i,'The growers have '+fmt(remaining)+' '+name(i)+' units left for you. Purchases use up those lots; choose the delivery size with cash in mind.');
  }
  if(context.tab==='finance')return say('cash','So far: '+money(stats.revenue)+' sales received, '+money(stats.cash)+' cash. Inventory expense and operating profit settle when the week closes.');
  if(context.tab==='empire')return say('staff','Your checkout capacity is '+fmt(stats.capacity)+' sales per trading pulse. '+(sh.clerk?'Your extra cashier is already on duty.':'An extra cashier costs '+money(180*s.stores)+' this week; hire only if the line justifies it.'));
  if(context.tab==='overview')return say('rivals','Your rivals compete for the same harvest and customers. Standings update at the end of each week; more revenue alone is not victory.');
  if(stats.queued>0){
   if(sh.assistTick!==sh.tick)return say('queue','I see '+fmt(stats.queued)+' waiting at checkout. Ring up before they lose patience.');
   return say('queue-served','There are still '+fmt(stats.queued)+' waiting. You’ve helped this pulse.'+(sh.clerk?' Let the checkout team work.':' An extra cashier may improve throughput.'));
  }
  const low=sh.shelf.findIndex((q,j)=>q<=Math.floor(G.shelfCapacity(s)/3)&&sh.backroom?.[j]>0);
  if(low>=0)return say('refill-'+low,name(low)+' is down to '+fmt(sh.shelf[low])+' on the shelf. Refill from the '+fmt(sh.backroom[low])+' already paid for in your backroom.');
  const empty=sh.shelf.findIndex((q,j)=>q===0&&!sh.backroom?.[j]);
  if(empty>=0){const remaining=Math.max(0,sh.purchases[empty].available-sh.purchases[empty].filled);return say('empty-'+empty,remaining?name(empty)+' is out of sellable stock. The Market has '+fmt(remaining)+' units left this week.':name(empty)+' is out of stock and suppliers are sold out. You can’t buy what the market doesn’t have.');}
  if(sh.tick===0)return say('doors','The doors are open. Watch what the neighborhood chooses to buy; the customers set the pace.');
  if(sh.lastMissed>0)return say('misses',fmt(sh.lastMissed)+' potential sales were missed this pulse. Check for stock shortages or checkout delays.');
  if(sh.tick%5===0){const p=sh.purchases[i],r=(p.rivals||[]).filter(x=>x.price<s.prices[i]).sort((a,b)=>a.price-b.price)[0];if(r)return say('rival-'+i,r.name+' offers '+name(i)+' at '+decimal(r.price)+', versus your '+decimal(s.prices[i])+'. Lower prices may attract more demand, but reduce margin.');}
  const room=sh.shelf.some((q,j)=>q<G.shelfCapacity(s)&&sh.backroom?.[j]>0);
  if(room)return say('steady-refill','Sales are coming in. You can refill shelves with inventory you already own—no new wholesale charge.');
  return say('steady','I counted '+fmt(sh.lastServed)+' completed sales this pulse. Keep an eye on customer demand and your cash reserve.');
 }
 if(G.budget(s)>s.cash)return say('opening-risk','Your opening plan is '+money(G.budget(s)-s.cash)+' more than you have in cash. Reduce orders or optional expenses before opening.');
 const product=context.product??0;
 if(context.tab==='market'){
  const m=G.market(s,product),q=G.quote(s,product);
  return say('open-market-'+product,name(product)+': '+fmt(m.available)+' units remain after competing buyers; best quote '+decimal(m.lowPrice)+(q.short?'. Your order is short '+fmt(q.short)+' units.':'. Compare actual supplier lots before committing.'));
 }
 if(context.tab==='finance')return say('opening-cash','You have '+money(s.cash)+' cash and a '+money(G.budget(s))+' opening commitment. Cash on hand and profit are different things.');
 if(context.tab==='empire')return say('opening-team','Employees reduce missed sales only when they solve a real capacity problem. Their wages are due even on quiet weeks.');
 if(context.tab==='overview')return say('opening-goal','Build three locations, earn 85 reputation and beat both rivals in cumulative operating profit by week 16.');
 const short=G.PRODUCTS.findIndex((p,i)=>G.quote(s,i).short>0);
 if(short>=0)return say('opening-short-'+short,name(short)+' is in short supply. Your order cannot be fully filled. Check the Market before opening.');
 const order=sum(G.PRODUCTS.map((p,i)=>G.quote(s,i).filled));
 if(s.week===1)return say('first',order?'Your manager has planned '+fmt(order)+' units for your first delivery. Open the doors when you’re ready; I’ll watch the market.':'Your lease is signed. Plan your first stock order before welcoming customers.');
 const changes=G.PRODUCTS.map((p,i)=>({i,m:G.market(s,i)})).sort((a,b)=>Math.abs(b.m.priceChange)-Math.abs(a.m.priceChange)),move=changes[0];
 if(move.m.priceChange!==0)return say('market-move-'+move.i,'New week, new prices. '+name(move.i)+' wholesale is '+(move.m.priceChange>0?'up ':'down ')+decimal(Math.abs(move.m.priceChange))+' from last week, now from '+decimal(move.m.lowPrice)+'. '+event().name+'.');
 return say('new-week',event().text+' The opening order is ready to review.');
}
const PHANTOM_SLOTS=['setup','opening','planning','live','close'];
function phantomCard(slot,signal,legacyId=''){
 const safe=signal.text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
 return '<section class="phantom-card" id="phantom-'+slot+'" aria-label="The Invisible Hand"><div class="phantom-head"><span class="phantom-mark" aria-hidden="true"><i></i><i></i></span><div><b>The Invisible Hand</b><small>Phantom · Market narrator</small></div><button type="button" class="phantom-toggle" id="phantom-toggle-'+slot+'" data-action="phantom-toggle" aria-expanded="'+(!phantomHidden)+'" aria-label="'+(phantomHidden?'Show':'Hide')+' Invisible Hand">'+(phantomHidden?'Show':'Hide')+'</button></div><p id="'+(legacyId||'phantom-message-'+slot)+'" data-phantom-message '+(phantomHidden?'hidden':'')+'>'+safe+'</p></section>';
}
function updatePhantom(s,context){
 const el=$('#nextMove');if(!el)return;
 const signal=phantomSignal(s,'live',context);
 // Refresh only changed text; the message always agrees with the live figures,
 // and never schedules its own simulation or modifies the campaign.
 if(el.textContent!==signal.text)el.textContent=signal.text;
}
function togglePhantom(){
 phantomHidden=!phantomHidden;try{localStorage.setItem(PHANTOM_PREF,phantomHidden?'1':'0')}catch{}
 for(const slot of PHANTOM_SLOTS){const message=$(slot==='live'?'#nextMove':'#phantom-message-'+slot),btn=$('#phantom-toggle-'+slot);if(message)message.hidden=phantomHidden;if(btn){btn.textContent=phantomHidden?'Show':'Hide';btn.setAttribute('aria-expanded',String(!phantomHidden));btn.setAttribute('aria-label',(phantomHidden?'Show':'Hide')+' Invisible Hand');}}
}
// Neighborhood stories are derived only from settled product fulfillment,
// current stock/queues and existing market events. No extra sales, currency,
// demand modifier, random event, or save-state schema is introduced.
const STORY_CAST=[
 {name:'Maya Ortiz',role:'Nurse on her way home',favorite:0,skin:'#b97856',hair:'#392b2b',shirt:'#398d85',style:'bob',line:'A cold lemonade is my little reward after work.'},
 {name:'Eli Chen',role:'Lunch break regular',favorite:1,skin:'#e2b478',hair:'#26292c',shirt:'#a45c35',style:'short',line:'A rice bowl keeps me going through the afternoon.'},
 {name:'Rosa Vega',role:'Parent in the neighborhood',favorite:2,skin:'#996448',hair:'#302623',shirt:'#9467a1',style:'bun',line:'I’m looking for something good for the little ones.'},
 {name:'Sam Brooks',role:'Sunday breakfast enthusiast',favorite:3,skin:'#eac495',hair:'#b6b1a2',shirt:'#5478a3',style:'short',line:'Those lemon jars remind me of my old kitchen.'}
];
const STORY_OWNERS={delta:{name:'Dana Mercer',skin:'#a36a50',hair:'#322527',shirt:'#b54842',style:'bob'},orchard:{name:'Theo Vale',skin:'#e0b080',hair:'#5a4639',shirt:'#777f49',style:'short'}};
function storyPortrait(person){return '<span class="story-portrait '+person.style+'" aria-hidden="true" style="--skin:'+person.skin+';--hair:'+person.hair+';--shirt:'+person.shirt+'"><i class="portrait-hair"></i><i class="portrait-face"><i></i></i><i class="portrait-shirt"></i></span>';}
function storyChapter(week){return ['Opening the doors','Word of mouth','The crossroads','The final stretch'][Math.min(3,Math.floor((Math.max(1,week)-1)/4))];}
function storyRegular(week){return STORY_CAST[(Math.max(1,week)-1)%STORY_CAST.length];}
function storyLoyalty(s,i,through=Infinity){
 let score=0;for(const r of s.history||[]){if(r.week>through)break;const d=r.demand?.[i]||0;if(!d)continue;const fulfillment=(r.sales?.[i]||0)/d;score=Math.max(0,Math.min(8,score+(fulfillment>=.9?2:fulfillment>=.65?1:-2)));}
 return score;
}
function storyLoyaltyName(n){return n>=6?'Loyal regular':n>=3?'Regular':n>=1?'Familiar face':'New face';}
function storyHearts(n){return '<span class="story-hearts" aria-label="'+storyLoyaltyName(n)+'">'+Array.from({length:4},(_,j)=>'<i class="'+(n>=2*(j+1)?'earned':'')+'" aria-hidden="true">♥</i>').join('')+'</span>';}
function storyMarket(s){
 const e=G.eventFor(s),markets=G.PRODUCTS.map((p,i)=>({i,m:G.market(s,i)}));
 // Real weekly supplier and demand conditions, not a new scripted shock.
 const eventLines={
 'Early heat wave':'The heat is here. Cold drinks rise in demand while citrus harvests tighten.',
 'Rainy forecast':'Rain hits harvests and walk-in traffic. A quieter week may leave more inventory unsold.',
 'Grower harvest glut':'A larger harvest reaches growers this week. Check their available lots before buying.',
 'New competitor':'A new discount campaign is putting pressure on neighborhood foot traffic.',
 'Farmers market weekend':'Families are heading downtown; expect a busier neighborhood.',
 'Local school fundraiser':'Families are gathering for the fundraiser. Joining the event can strengthen your reputation.',
 'Community festival':'The festival brings extra foot traffic. Be ready for a faster checkout line.',
 'Quiet trading week':'A quiet week is a chance to build trust with regulars.'
 };
 const prior=s.last?.market||[],cuts=[];
 if(prior.length)for(const {i,m} of markets)for(const r of m.rivals){const before=prior[i]?.rivals?.find(x=>x.id===r.id);if(before&&r.price<before.price)cuts.push({i,r,delta:Math.round((before.price-r.price)*100)/100});}
 cuts.sort((a,b)=>b.delta-a.delta);
 const risk=markets.find(x=>x.m.condition==='Sold out')||markets.find(x=>x.m.condition==='Tight supply'),move=markets.slice().sort((a,b)=>Math.abs(b.m.priceChange)-Math.abs(a.m.priceChange))[0];
 const signal=risk?G.PRODUCTS[risk.i].name+': '+fmt(risk.m.available)+' supplier units left.':cuts[0]?cuts[0].r.name+' cut '+G.PRODUCTS[cuts[0].i].name+' by '+decimal(cuts[0].delta)+'.':G.PRODUCTS[move.i].name+' wholesale starts at '+decimal(move.m.lowPrice)+'.';
 return {headline:e.name,description:eventLines[e.name]||e.text,signal,product:(risk||cuts[0]||move).i};
}
function storyRival(s,i=0){
 if(![1,2].includes(s.competitionVersion)||!s.rivals?.length)return null;
 const delta=s.rivals.find(x=>x.id==='delta')||s.rivals[0],owner=STORY_OWNERS[delta.id]||STORY_OWNERS.delta;
 const offer=G.market(s,i).rivals.find(x=>x.id===delta.id),leader=G.ranking(s).find(x=>x.id!=='player'),gap=leader.profit-s.profit;
 const standing=gap>0?'Trail '+leader.name+' by '+money(gap):gap<0?'Lead the closest rival by '+money(-gap):'Level with the closest rival';
 const ahead=s.profit>delta.profit,chapter=Math.min(3,Math.floor((s.week-1)/4));
 const taunts=['“West Sacramento already knows my prices. Give them a reason to switch.”','“A few repeat customers won’t pay your rent. Mine keep coming back.”','“You want more locations? That means more bills every week.”','“Sixteen weeks. Let’s see which shopkeeper can actually turn a profit.”'];
 const challenge=['“Enjoy the head start. My customers know a bargain.”','“Word gets around quickly in this town. I’m watching you.”','“I underestimated your shop. Don’t get comfortable.”','“You’re ahead of me. One last stretch. Don’t waste it.”'];
 const quote=delta.cash<=0?'“The register is quiet. I have no cash for fresh stock.”':ahead?challenge[chapter]:taunts[chapter];
 return {owner,company:'Delta Discount',quote,standing,price:offer?offer.price:null,product:i};
}
function storyCastList(s){
 const loyal=STORY_CAST.filter((_,i)=>storyLoyalty(s,i)>=6).length;
 return '<details class="story-cast"><summary>Meet the neighborhood · '+loyal+'/4 loyal</summary>'+STORY_CAST.map((p,i)=>'<div class="story-cast-person">'+storyPortrait(p)+'<div><b>'+p.name+'</b><small>'+p.role+' · '+G.PRODUCTS[p.favorite].name+'</small><small>'+storyLoyaltyName(storyLoyalty(s,i))+'</small></div>'+storyHearts(storyLoyalty(s,i))+'</div>').join('')+'<small class="story-disclosure">These characters represent favorite-product shopper groups. Relationship hearts reflect actual fulfillment; they add no separate economic bonuses.</small></details>';
}
function storyGreeting(s,p,n){
 const product=G.PRODUCTS[p.favorite].name.toLowerCase(),last=s.last;
 if(last?.demand?.[p.favorite]&&last.sales[p.favorite]/last.demand[p.favorite]<.65)return 'Last week it was hard to find '+product+'. I’m hoping this week is better.';
 if(n>=6)return 'I’ve been telling my neighbors about your '+product+'. Keep a little on the shelf for us!';
 if(n>=3)return 'Good to see you again. I came back for the '+product+'.';
 return p.line;
}
function storyOpening(s){
 const p=storyRegular(s.week),i=p.favorite,n=storyLoyalty(s,i),news=storyMarket(s),r=storyRival(s,news.product);
 return '<section class="story-week" aria-label="Neighborhood story"><div class="chapter-line"><b>'+storyChapter(s.week)+'</b><span>Chapter '+(Math.floor((s.week-1)/4)+1)+'/4</span></div><button class="story-bulletin" data-action="story-rival" data-i="'+news.product+'" aria-label="Review '+news.headline+' market"><span aria-hidden="true">🗞️</span><div><b>'+news.headline+'</b><small>'+news.description+'</small><strong>'+news.signal+'</strong></div><span aria-hidden="true">›</span></button>'+(r?'<button class="story-character rival-character" data-action="story-rival" data-i="'+r.product+'" aria-label="Compare Dana’s rival prices">'+storyPortrait(r.owner)+'<div><b>'+r.owner.name+' <small>· '+r.company+'</small></b><p>'+r.quote+'</p><small class="rival-gap">'+r.standing+(r.price===null?'':' · '+G.PRODUCTS[r.product].name+' '+decimal(r.price))+'</small></div><span aria-hidden="true">›</span></button>':'')+'<button class="story-character regular-character" data-action="story-favorite" data-i="'+i+'" aria-label="Review '+p.name+'’s favorite product">'+storyPortrait(p)+'<div><b>'+p.name+' <small>· '+storyLoyaltyName(n)+'</small></b><p>“'+storyGreeting(s,p,n)+'”</p><small>'+G.PRODUCTS[i].name+' · '+fmt(s.stock[i]+G.quote(s,i).filled)+' planned</small></div>'+storyHearts(n)+'</button>'+storyCastList(s)+'</section>';
}
function storyLiveSignal(s){
 const p=storyRegular(s.week),i=p.favorite,sh=s.shift,label=G.PRODUCTS[i].name;
 if(!sh)return p.line;
 if(sh.shelf[i]===0&&sh.backroom?.[i]>0)return '“Could you bring more '+label.toLowerCase()+' out? The shelf is empty.”';
 if(sh.shelf[i]===0&&!sh.backroom?.[i])return '“No '+label.toLowerCase()+' left? I hope the next delivery comes soon.”';
 if(sh.queue.some(q=>q.i===i&&q.qty>0))return '“We’re waiting at checkout. Can you help?”';
 if(sh.sales[i]>0&&sh.shelf[i]<=Math.floor(G.shelfCapacity(s)/3))return '“Looks popular today. Don’t let that shelf run empty!”';
 if(sh.sales[i]>0)return '“Glad to see '+label.toLowerCase()+' selling! Keep the shelf stocked.”';
 return '“'+p.line+'”';
}
function storyLive(s){
 const p=storyRegular(s.week),n=storyLoyalty(s,p.favorite);
 return '<button class="story-character live-character" data-action="story-favorite" data-i="'+p.favorite+'" aria-label="Check '+p.name+'’s favorite product">'+storyPortrait(p)+'<div><b>'+p.name+' <small>· '+storyLoyaltyName(n)+'</small></b><p id="storyLiveLine">'+storyLiveSignal(s)+'</p></div><span aria-hidden="true">›</span></button>';
}
function storyClosing(s){
 const r=s.last,p=storyRegular(r.week),i=p.favorite,prior=storyLoyalty(s,i,r.week-1),now=storyLoyalty(s,i,r.week),prev=s.history?.[s.history.length-2];
 const total=(a)=>a.reduce((n,x)=>n+x,0),missed=Math.max(0,total(r.demand)-total(r.sales)),ratio=r.demand[i]?r.sales[i]/r.demand[i]:0;
 let title,detail;
 if(s.status==='bankrupt'){title='The lights go out';detail='Cash closed at '+money(r.cash)+'. Your business cannot open next week.';}
 else if(r.operating<0){title='A hard week';detail='Operations lost '+money(-r.operating)+'. '+fmt(missed)+' potential sales were missed.';}
 else if(r.stores>(prev?.stores||1)){title='A new location opens!';detail='Your business now has '+r.stores+' operating shops. They are visible in the storefront.';}
 else if(r.rep>=85&&(prev?.rep||42)<85){title='Neighborhood favorite';detail='Reputation reached '+fmt(r.rep)+'/100. You earned the trust required for victory.';}
 else if(r.rep>=65&&(prev?.rep||42)<65){title='The neighborhood knows you';detail='Reputation reached '+fmt(r.rep)+'/100. Check the expansion requirements.';}
 else if(r.operating>0&&!s.history.slice(0,-1).some(x=>x.operating>0)){title='Your first profitable week!';detail='You earned '+money(r.operating)+' in operating profit. Keep the momentum.';}
 else if(now>=6&&prior<6){title=p.name+' is a loyal regular!';detail='Consistent fulfillment built a lasting relationship in the neighborhood.';}
 else if(r.operating>=0&&missed>0){title='Good trade, missed opportunity';detail=money(r.operating)+' operating profit, but '+fmt(missed)+' unmet purchases. Every empty shelf matters.';}
 else {title='A week well traded';detail=money(r.operating)+' operating profit. The next week brings a new market.';}
 const voice=ratio>=.9?'“I can count on this shop when I need '+G.PRODUCTS[i].name.toLowerCase()+'.”':ratio>=.65?'“I like the shop. Keep working on those shelves.”':'“I wish '+G.PRODUCTS[i].name.toLowerCase()+' had been easier to get.”';
 const rinfo=s.rivals?.length?G.ranking(s).find(x=>x.id!=='player'):null;
 const gap=rinfo?rinfo.profit-s.profit:null;
 return '<section class="story-finale '+(r.operating<0?'story-setback':'story-reward')+'" aria-label="Weekly story outcome"><div class="story-result-icon" aria-hidden="true">'+(r.operating<0?'☁️':'✨')+'</div><h3>'+title+'</h3><p>'+detail+'</p><div class="story-character closing-character">'+storyPortrait(p)+'<div><b>'+p.name+' · '+storyLoyaltyName(now)+'</b><p>'+voice+'</p><small>'+fmt(r.sales[i])+'/'+fmt(r.demand[i])+' favorite-product sales fulfilled · '+(now>prior?'Loyalty grew':now<prior?'Loyalty slipped':'Loyalty steady')+'</small></div>'+storyHearts(now)+'</div>'+(rinfo?'<p class="story-race">'+(gap>0?'You trail '+rinfo.name+' by '+money(gap):gap<0?'You lead the closest rival by '+money(-gap):'You are tied with the closest rival')+'.</p>':'')+storyCastList(s)+'</section>';
}
function metric(g){if(g.name==='Lead rival operating profit')return (g.current<0?'−':'')+decimal(Math.abs(g.current))+' / '+decimal(g.target);return g.name.includes('value')||g.name.includes('profit')?money(g.current)+' / '+money(g.target):fmt(g.current)+' / '+g.target}
function goals(){return G.metrics(state).map(g=>'<div><div class="goal-label"><span>'+g.name+'</span><span>'+metric(g)+'</span></div><div class="bar"><span style="width:'+Math.max(0,Math.min(100,g.current/g.target*100))+'%"></span></div></div>').join('')}
function setup(){
 const day=today(),best=localBest(day),daily=campaignMode==='daily';
 const f=G.FINANCE.find(x=>x.id===(daily?'self':finance)),m=G.MANAGERS.find(x=>x.id===(daily?'diaz':manager));
 return `<div class="hero-setup"><div class="welcome-icon" aria-hidden="true">🏪</div><h2>Your own little shop.</h2><p>Start with a neighborhood market. Welcome your first customers, then grow into a local business empire.</p></div>
 <div class="setup-select">${dropdown('campaignMode','Game mode',[['career','Live shop campaign'],['daily','Daily live challenge · '+day]],campaignMode)}${daily?'<p class="muted">Rule set 2 · Same starting conditions and traffic for everyone. Personal best on this browser: '+(best?money(best.profit):'—')+'. No online leaderboard yet.</p>':''}</div>
 <div class="setup-select">${daily?'<b>Fixed financing: Bootstrap</b>':dropdown('financeChoice','Financing',G.FINANCE.map(x=>[x.id,x.name+' · '+money(x.cash)]),finance)}<p class="muted">${f.desc}</p></div>
 <div class="setup-select">${daily?'<b>Fixed manager: Alex Diaz</b>':dropdown('managerChoice','Manager',G.MANAGERS.map(x=>[x.id,x.name+' · '+money(x.wage)+'/wk']),manager)}<p class="muted"><b>${m.role}</b> · ${m.desc}</p></div>
 <div class="setup-total"><div><b>Signed lease & recruitment</b><small style="display:block">Opening costs: $6,800</small></div><strong>${money(f.cash-6800)} left</strong></div>
 ${phantomCard('setup',phantomSignal(null,'setup'))}<button class="primary full" data-action="start">Open my shop</button>${archiveMarkup()}${recoveryControls()}`;
}
function productCards(only=null){
return G.PRODUCTS.map((p,i)=>{
  if(only!==null&&only!==i)return '';
  const m=G.market(state,i),q=G.quote(state,i),cost=q.average??m.lowPrice,f=G.weeklyForecast(state,i),
    priceMove=m.priceChange===0?'—':(m.priceChange>0?'+':'−')+decimal(Math.abs(m.priceChange));
  return `<article class="product"><div class="product-head"><div class="product-icon" style="background:${p.color}">${p.icon}</div><div><h3>${p.name}</h3><small>${p.source}</small></div></div>
  <div class="product-content"><div class="stock-line"><span>Stock <b>${fmt(state.stock[i])}</b></span><span>Expected demand <b>${fmt(G.estimate(state,i))}</b></span></div>
  <div class="market-quote"><div><span>Wholesale from</span><b>${decimal(m.lowPrice)} <small class="${m.priceChange>0?'negative':'positive'}">${priceMove}</small></b></div><div><span>Available lots</span><b>${fmt(m.available)} units</b></div></div>
  <div class="control"><span>Sell price</span><div class="stepper"><button aria-label="Lower ${p.name} price" data-action="price" data-i="${i}" data-d="-0.5" ${state.prices[i]<=p.min?'disabled':''}>−</button><strong>${decimal(state.prices[i])}</strong><button aria-label="Raise ${p.name} price" data-action="price" data-i="${i}" data-d="0.5" ${state.prices[i]>=p.max?'disabled':''}>+</button></div></div>
  <div class="control"><span>Order units</span><div class="stepper"><button aria-label="Order 50 fewer ${p.name}" data-action="order" data-i="${i}" data-d="-50">−</button><input type="number" min="0" max="3000" step="1" value="${state.orders[i]}" aria-label="${p.name} units to order" data-order="${i}"><button aria-label="Order 50 more ${p.name}" data-action="order" data-i="${i}" data-d="50">+</button></div></div>
  <div class="cost-note">${q.filled?decimal(q.average)+' average order cost · '+money(q.cost)+' total':decimal(m.lowPrice)+' best available quote'} · ${decimal(state.prices[i]-cost)} projected unit margin</div>
  <div class="forecast-strip"><div><small>Likely sales</small><b>${fmt(f.sold)} / ${fmt(f.demand)}</b></div><div><small>Est. gross profit</small><b>${money(f.margin)}</b></div></div>
  ${m.rivals.length?'<div class="rival-quotes">'+m.rivals.map(r=>'<span>'+r.name+' <b>'+decimal(r.price)+'</b></span>').join('')+'</div>':''}
  ${q.short?'<div class="warning">Only '+fmt(q.filled)+' of '+fmt(q.requested)+' requested units available.</div>':''}</div></article>`;
}).join('');
}
function marketPage(){
 const chosen=currentView();
 if(state.status!=='playing'){
  const r=state.last;if(!r?.market)return '<section class="panel compact-panel"><h2>Wholesale records</h2><p>No wholesale settlement saved.</p></section>';
  const products=chosen==='orders'?r.market:r.market.filter((q,i)=>String(i)===chosen);
  return '<section class="panel compact-panel"><h2>Week '+r.week+' wholesale settlement</h2>'+products.map(q=>'<div class="asset"><h3>'+G.PRODUCTS.find(p=>p.id===q.product).name+'</h3><div class="summary-grid"><div><span>Filled units</span><b>'+fmt(q.filled)+'</b></div><div><span>Purchase cost</span><b>'+money(q.cost)+'</b></div></div></div>').join('')+'</section>';
 }
 const offers=G.PRODUCTS.map((p,i)=>{
  if(chosen!=='all'&&String(i)!==chosen)return '';
  const m=G.market(state,i),q=G.quote(state,i),prev=m.priceChange,
    move=prev===0?'Unchanged':(prev>0?'Up ':'Down ')+decimal(Math.abs(prev));
  return `<section class="asset market-card"><div class="market-heading"><span class="product-icon" style="background:${p.color}">${p.icon}</span><div><h3>${p.name}</h3><small>${m.condition}</small></div></div>
  <div class="market-quote"><div><span>Best wholesale quote</span><strong>${decimal(m.lowPrice)}</strong></div><div><span>${state.week===1?'Vs opening benchmark':'Change from last week'}</span><b class="${prev>0?'negative':'positive'}">${move}</b></div></div>
  <div class="summary-grid"><div><span>Grower supply</span><b>${fmt(m.gross)} units</b></div><div><span>Rival buy orders</span><b>${fmt(m.outsideDemand)} units</b></div><div><span>Rival purchases filled</span><b>${fmt(m.competitorFilled)} units</b></div><div class="total"><span>Available to YOUR.SHOP</span><b>${fmt(m.available)}</b></div></div>
  <div class="bar" title="Share of supply bought by rival firms"><span style="width:${m.gross?100*m.competitorFilled/m.gross:100}%"></span></div>
  <small>Share purchased by competing buyers</small>
  ${m.rivals.length?'<div class="rival-quotes">'+m.rivals.map(r=>'<span>'+r.name+'<b>'+decimal(r.price)+' retail · '+fmt(r.filled)+' bought</b></span>').join('')+'</div>':''}
  <div class="offer-list">${m.offers.map(o=>`<div><span><b>${o.supplier}</b><small>${fmt(o.quantity)} units offered</small></span><strong>${decimal(o.unitPrice)}</strong></div>`).join('')}</div>
  <div class="market-order"><span>Your pending order: <b>${fmt(q.filled)} units</b></span><b>${money(q.cost)}</b></div>${q.short?'<div class="warning">'+fmt(q.short)+' units cannot be filled at current supply.</div>':''}
  </section>`;
 }).join('');
 if(chosen==='orders')return '<section class="panel compact-panel"><h2>Wholesale order summary</h2><div class="summary-grid"><div><span>Requested units</span><b>'+fmt(state.orders.reduce((a,b)=>a+b,0))+'</b></div><div><span>Units available to fill</span><b>'+fmt(G.PRODUCTS.reduce((a,p,i)=>a+G.quote(state,i).filled,0))+'</b></div><div class="total"><span>Purchase cost</span><b>'+money(G.orderCost(state))+'</b></div></div><button class="primary full" data-action="market-plan">Change orders & prices</button></section>';
 return '<section class="panel compact-panel"><div class="panel-heading"><div><h2>Local wholesale exchange</h2><p>Quotes recalculate each week.</p></div></div>'+offers+'<button class="primary full" data-action="market-plan">Set price & order</button></section>';
}
function storefront(){
 const e=G.eventFor(state),order=G.orderCost(state),last=state.last,friendly=state.liveVersion>=3,ready=G.budget(state)<=state.cash;
 return `<section class="storefront panel compact-panel">
 <div class="store-hero"><canvas id="scene" width="600" height="210" aria-label="Your market in the Sacramento Valley"></canvas><span class="store-sign">READY TO OPEN</span><span class="store-place">${state.stores===1?'West Sacramento':state.stores+' shops'} · Week ${state.week}</span></div>
 <div class="store-head"><div><h2>${state.week===1?'Your first shop':'Ready for week '+state.week}?</h2><small>${friendly?(state.stores===1?'Your neighborhood market':state.stores+' neighborhood markets'):e.name+' · '+e.text}</small></div></div>
 ${friendly?storyOpening(state):''}
 ${friendly?'<div class="opening-guide compact-ready"><span aria-hidden="true">'+(ready?'✓':'!')+'</span><b>'+(ready?'Opening plan ready':'Adjust your opening order')+'</b></div>'+phantomCard('opening',phantomSignal(state,'opening',{tab:'floor'}))+subRibbon():''}
 <div class="opening-shelves">${G.PRODUCTS.map((p,i)=>{const q=G.quote(state,i);return `<button class="opening-item" data-action="plan-product" data-i="${i}"><span class="product-icon" style="background:${p.color}">${p.icon}</span><span><b>${p.name}</b><small>${fmt(state.stock[i]+q.filled)} ready · ${fmt(G.estimate(state,i))} expected</small></span><strong>${decimal(state.prices[i])}</strong></button>`}).join('')}</div>
 <div class="opening-tools"><button class="secondary" data-action="auto">Plan stock</button><button class="secondary" data-action="promo">Promote shop</button></div>
 <div class="opening-cost"><span>Stock purchase <b>${money(order)}</b></span><span>Weekly bills <b>${money(G.overhead(state)+Math.min(state.debt,500)+state.debt*.01)}</b></span></div>
 ${last?`<div class="week-note"><b>Last week: ${money(last.operating)} operating profit</b><span>${last.live?.stockouts?.some(Boolean)?'Some shelves ran empty. Adjust stock or hire a stock clerk.':last.operating<0?'Watch prices and costs before opening.':'Keep the momentum going.'}</span></div>`:''}
 ${state.stores<3&&G.expand(state)?'<button class="primary full" data-action="expand">Open next shop · $8,500</button>':''}
 </section>`;
}
function teamPage(){
 const m=G.MANAGERS.find(x=>x.id===state.manager);
 return `<section class="panel compact-panel team-panel"><h2>Your team</h2><p class="muted">One team per location. Wages scale as you expand.</p>
 <div class="team-role"><span class="role-icon">👩‍💼</span><div><h3>${m.name} · Manager</h3><small>${m.desc}</small><b>${money(m.wage*state.stores)}/week</b></div></div>
 ${G.STAFF.map(role=>{const hired=Boolean(state.staff?.[role.id]);return `<div class="team-role"><span class="role-icon">${role.id==='cashier'?'🧑‍💻':'📦'}</span><div><h3>${role.name} ${hired?'· Hired':''}</h3><small>${role.desc}</small><b>${money(role.wage*state.stores)}/week</b><button class="${hired?'ghost':'primary'}" data-action="staff" data-id="${role.id}" ${!hired&&state.cash<role.hire*state.stores?'disabled':''}>${hired?'Release employee':'Hire · '+money(role.hire*state.stores)}</button></div></div>`}).join('')}
 <div class="opening-cost"><span>Total weekly staff wages <b>${money(m.wage*state.stores+G.staffWages(state))}</b></span></div>
 </section>`;
}
function floor(){
 const v=currentView(),e=G.eventFor(state),cost=G.budget(state),orderCost=G.orderCost(state);
 if(v==='shop')return storefront();
 if(v==='promotion')return `<div class="view-stack"><section class="panel event"><div class="eyebrow">This week’s opportunity</div><h3>${e.name}</h3><p>${e.text}</p><label class="event-choice"><input type="checkbox" id="eventCheck" ${state.acceptEvent?'checked':''}><span>${e.offer}<small>${money(e.cost)} · boosts demand and reputation</small></span></label></section><section class="panel"><h3>Marketing</h3><div class="summary-grid"><div><span>Weekly promotion</span><b id="marketingAmount">${money(state.marketing)}</b></div></div><input aria-label="Weekly marketing spend" class="range" type="range" min="0" max="600" step="50" value="${state.marketing}" id="marketing"><small>More promotion increases customer demand.</small></section></div>`;
 if(v==='budget')return `<section class="panel compact-panel"><h2>Opening budget</h2><div class="summary-grid"><div><span>Inventory order</span><b>${money(orderCost)}</b></div><div><span>Marketing</span><b>${money(state.marketing)}</b></div><div><span>Event participation</span><b>${money(state.acceptEvent?e.cost:0)}</b></div><div class="total"><span>Cash required</span><b>${money(cost)}</b></div><div><span>Weekly fixed costs</span><b>${money(G.overhead(state))}</b></div><div><span>Cash after orders</span><b class="${state.cash-cost<0?'negative':''}">${money(state.cash-cost)}</b></div></div>${cost>state.cash?'<div class="warning">Not enough cash. Reduce orders or promotions.</div>':''}</section>`;
 const i=Number(v);return '<section class="panel compact-panel"><div class="panel-heading"><div><h2>Stock the shelves</h2><p>Set the price and order quantity for this product.</p></div></div><div class="single-product">'+productCards(i)+'</div><div class="product-nav"><button class="secondary" data-action="prev-product" '+(i===0?'disabled':'')+'>Previous</button><button class="secondary" data-action="next-product" '+(i===G.PRODUCTS.length-1?'disabled':'')+'>Next product</button></div></section>';
}
function financePage(){
 const v=currentView();
 if(v==='balance')return '<section class="panel compact-panel"><h2>Balance sheet</h2><div class="summary-grid"><div><span>Cash</span><b>'+money(state.cash)+'</b></div><div><span>Inventory value</span><b>'+money(G.inventoryValue(state))+'</b></div><div><span>Shop assets</span><b>'+money(state.stores*4500)+'</b></div><div><span>Loan balance</span><b>'+money(state.debt)+'</b></div><div class="total"><span>Business value</span><b>'+money(G.value(state))+'</b></div></div><small>Game valuation: cash + inventory at actual weighted purchase cost + shop assets − debt.</small></section>';
 if(v==='totals')return '<section class="panel compact-panel"><h2>Campaign totals</h2><div class="summary-grid"><div><span>Gross sales</span><b>'+money(state.revenue)+'</b></div><div><span>Units sold</span><b>'+fmt(state.served)+'</b></div><div><span>Operating profit</span><b>'+money(state.profit)+'</b></div><div><span>Investor share</span><b>'+Math.round(state.share*100)+'%</b></div></div></section>';
 const rows=state.history.slice().reverse().map(r=>'<tr><td>Week '+r.week+'</td><td>'+money(r.revenue)+'</td><td>'+money(r.cogs)+'</td><td>'+money(r.fixed+r.promo+r.wasteCost+(r.hiringCost||0))+'</td><td class="'+(r.operating>=0?'positive':'negative')+'">'+money(r.operating)+'</td><td>'+money(r.net)+'</td><td>'+money(r.cash)+'</td></tr>').join('');
 return '<section class="panel compact-panel"><div class="panel-heading"><div><h2>Performance</h2><p>Weekly revenue and operating profit</p></div></div><div class="chart"><canvas id="chart" width="640" height="160" aria-label="Weekly revenue and operating profit chart"></canvas></div><div style="display:flex;gap:16px;font-size:13px;margin:0 0 10px"><span>🟩 Revenue</span><span>🟨 Operating profit</span></div><div class="ledger">'+(rows?'<table><thead><tr><th>Period</th><th>Revenue</th><th>COGS</th><th>Other costs</th><th>Op. profit</th><th>Net profit</th><th>Cash</th></tr></thead><tbody>'+rows+'</tbody></table>':'<div class="empty">Close your first week to see your trading performance.</div>')+'</div></section>';
}
function empire(){
 const v=currentView(),required=state.stores===1?65:80,eligible=state.stores<3&&state.rep>=required&&state.cash>=G.EXPAND_COST+2000&&state.week-(state.lastExpansion||0)>=3;
 if(v==='staff')return teamPage();
 if(v==='manager'){
  const m=G.MANAGERS.find(x=>x.id===state.manager);
  return '<section class="panel compact-panel"><h2>Your manager</h2><h3 style="margin-top:12px">'+m.name+'</h3><p class="muted">'+m.desc+'</p><div class="summary-grid"><div><span>Wage per shop</span><b>'+money(m.wage)+'/wk</b></div><div><span>Open locations</span><b>'+state.stores+'</b></div></div></section>';
 }
 if(v==='cold'||v==='loyalty'){
  const u=G.UPGRADES.find(x=>x.id===v);
  return '<section class="panel compact-panel"><div class="asset"><div class="large">'+(u.id==='cold'?'❄️':'🎟️')+'</div><h2>'+u.name+'</h2><p class="muted">'+u.desc+'</p><button class="primary" data-action="upgrade" data-id="'+u.id+'" '+(state.upgrades.includes(u.id)||state.cash<u.cost+1000?'disabled':'')+'>'+(state.upgrades.includes(u.id)?'Installed':'Buy · '+money(u.cost))+'</button></div></section>';
 }
 const i=Number(v.replace('location','')),name=['West Sacramento','Yolo Crossing','River District'][i];
 return '<section class="panel compact-panel"><div class="asset"><div class="large">'+(i<state.stores?'🏪':'🔒')+'</div><h2>'+name+'</h2><small>'+(i<state.stores?'Open · 1,200 sq ft':'Not yet opened')+'</small>'+(i===state.stores?'<p class="muted">Expansion requires '+required+' reputation, '+money(G.EXPAND_COST)+' setup and $2,000 reserve. At least 3 weeks between expansions.</p><button class="primary" data-action="expand" '+(!eligible?'disabled':'')+'>Open location · '+money(G.EXPAND_COST)+'</button>':i>state.stores?'<p class="muted">Open the previous location first.</p>':'<p class="muted">This location is operating.</p>')+'</div></section>';
}
function receipt(){
 const r=state.last,available=[['summary','Week summary'],['sales','Retail sales'],...(r.market?[['wholesale','Wholesale settlement']]:[]),...(r.rivals?[['rank','Rival standings']]:[]),...(r.live?[['shift','Shop floor report']]:[])];
 if(!available.some(x=>x[0]===receiptView))receiptView='summary';
 let detail='';
 if(receiptView==='sales')detail='<table class="receipt-table"><thead><tr><th>Product</th><th>Sold</th><th>Missed</th><th>Left</th></tr></thead><tbody>'+G.PRODUCTS.map((p,i)=>'<tr><td>'+p.icon+' '+p.name+'</td><td>'+r.sales[i]+'</td><td>'+Math.max(0,r.demand[i]-r.sales[i])+'</td><td>'+r.stock[i]+'</td></tr>').join('')+'</tbody></table>';
 else if(receiptView==='wholesale')detail='<table class="receipt-table"><thead><tr><th>Product</th><th>Ordered</th><th>Filled</th><th>Avg cost</th></tr></thead><tbody>'+r.market.map((q,i)=>'<tr><td>'+G.PRODUCTS[i].icon+' '+G.PRODUCTS[i].name+'</td><td>'+q.requested+'</td><td>'+q.filled+'</td><td>'+(q.average===null?'—':decimal(q.average))+'</td></tr>').join('')+'</tbody></table><div class="summary-grid"><div><span>Actual wholesale purchases</span><b>'+money(r.procurement)+'</b></div></div>';
 else if(receiptView==='rank')detail=standings()+(state.competitionVersion===2?'<div class="rival-accounting"><h3>Rival accounting this week</h3>'+r.rivals.map((rival,i)=>'<details><summary>'+G.RIVALS.find(x=>x.id===rival.id).name+' · '+money(rival.operating)+'</summary><div class="summary-grid"><div><span>Sales received</span><b>'+money(rival.revenue)+'</b></div><div><span>Wholesale paid</span><b>'+money(rival.procurement)+'</b></div><div><span>Cost of goods sold</span><b>'+money(rival.cogs)+'</b></div><div><span>Spoilage</span><b>'+money(rival.wasteCost)+'</b></div><div><span>Fixed costs</span><b>'+money(rival.fixed)+'</b></div><div><span>Ending inventory book</span><b>'+money(rival.inventory.reduce((a,x)=>a+x.endingBook,0))+'</b></div><div class="total"><span>Operating profit</span><b>'+money(rival.operating)+'</b></div><div><span>Ending cash</span><b>'+money(rival.cash)+'</b></div></div></details>').join('')+'</div>':'');
 else if(receiptView==='shift')detail='<div class="summary-grid"><div><span>Customers served</span><b>'+fmt(r.sales.reduce((a,b)=>a+b,0))+'</b></div><div><span>Empty shelf losses</span><b>'+fmt(r.live.stockouts.reduce((a,b)=>a+b,0))+'</b></div><div><span>Left checkout line</span><b>'+fmt(r.live.abandoned.reduce((a,b)=>a+b,0))+'</b></div><div><span>Temporary cashier wages</span><b>'+money(r.live.staffCost)+'</b></div><div><span>Units restocked during trading</span><b>'+fmt((r.live.restocked||[]).reduce((a,b)=>a+b,0))+'</b></div></div>';
 else detail='<div class="summary-grid"><div><span>Cost of goods sold</span><b>'+money(r.cogs)+'</b></div><div><span>Spoilage</span><b>'+money(r.wasteCost)+'</b></div><div><span>Fixed costs, hiring & promotions</span><b>'+money(r.fixed+r.promo+(r.hiringCost||0))+'</b></div><div><span>Interest & investor share</span><b>'+money(r.interest+r.share)+'</b></div><div><span>Loan principal paid</span><b>'+money(r.principal)+'</b></div><div class="total"><span>Net profit</span><b>'+money(r.net)+'</b></div></div>';
 return '<div class="eyebrow">Trading results</div><h2>Week '+r.week+' complete</h2><p>'+r.event+' · '+fmt(r.sales.reduce((a,x)=>a+x,0))+' products sold.</p>'+(state.liveVersion>=3?storyClosing(state)+phantomCard('close',phantomSignal(state,'close')):'')+'<div class="receipt-metrics"><div class="stat"><small>Revenue</small><strong>'+money(r.revenue)+'</strong></div><div class="stat"><small>Operating profit</small><strong class="'+(r.operating>=0?'positive':'negative')+'">'+money(r.operating)+'</strong></div><div class="stat"><small>Ending cash</small><strong>'+money(r.cash)+'</strong></div><div class="stat"><small>Reputation</small><strong>'+Math.round(r.rep)+'/100</strong></div></div>'+dropdown('receiptView','Receipt details',available,receiptView)+detail+'<button class="primary full" data-action="continue">'+(state.status==='playing'?'Plan week '+state.week:'See campaign result')+'</button>';
}
function storyEnding(s){
 const rival=s.rivals?.length?G.ranking(s).find(x=>x.id!=='player'):null;
 const loyal=STORY_CAST.filter((p)=>storyLoyalty(s,p.favorite)>=6).length,won=s.status==='won',dead=s.status==='bankrupt';
 const title=won?'The neighborhood is yours':dead?'The last customer leaves':rival&&s.profit>rival.profit?'You won the street, not every goal':'The story isn’t over';
 const detail=won?'Dana watches as your shops become a neighborhood institution.':dead?'Your regulars will miss their shop. A new campaign is a fresh start.':rival&&s.profit>rival.profit?'You finished ahead of the closest competitor. Next time, aim for every empire goal.':'Your rivals are still in business. Use what you learned to build a stronger shop.';
 return '<section class="story-finale '+(dead?'story-setback':'story-reward')+'" aria-label="Neighborhood story ending"><h3>'+title+'</h3><p>'+detail+'</p><p class="story-race">'+s.stores+' '+(s.stores===1?'shop':'shops')+' · '+loyal+'/4 loyal regulars'+(rival?' · '+(s.profit>=rival.profit?'Ahead of ':'Behind ')+rival.name+' by '+money(Math.abs(s.profit-rival.profit)):'')+'</p>'+storyCastList(s)+'</section>';
}
function ending(){let won=state.status==='won',dead=state.status==='bankrupt';return '<div class="result-badge">'+(won?'🏆':dead?'📉':'🏪')+'</div><div class="eyebrow">Campaign complete</div><h2>'+(won?'Retail empire achieved!':dead?'The shop ran out of cash.':'Good business. Not yet an empire.')+'</h2><p>'+(won?'You reached every campaign target and built a thriving local business.':dead?'Your liabilities exceeded available cash. Try smaller orders and lower fixed costs next time.':'Review the objectives below, adjust your strategy, and try another campaign.')+'</p>'+(state.liveVersion>=3?storyEnding(state):'')+'<div class="end-goals">'+G.metrics(state).map(g=>'<div class="end-goal"><span>'+(g.current>=g.target?'✅':'◻️')+' '+g.name+'</span><span>'+metric(g)+'</span></div>').join('')+'</div>'+(competitive()?standings():'')+'<div class="receipt-metrics"><div class="stat"><small>Total sales</small><strong>'+money(state.revenue)+'</strong></div><div class="stat"><small>Products sold</small><strong>'+fmt(state.served)+'</strong></div></div><button class="primary full" data-action="reset-confirm">Start another campaign</button><button class="ghost full" style="width:100%;margin-top:10px" data-action="review">Review business records</button>'}
function help(){
 const currentGoals=!state||competitive();
 const modern=!state||state.liveVersion>=2;
 const financeLabel=modern?'Money':'Finance',teamLabel=modern?'Team':'Empire';
 const goal=currentGoals
   ?'By the end of week 16, own three stores, reach 85 reputation, and earn a positive total operating profit higher than both rivals’.'
   :'By the end of week 16, own three stores, reach 85 reputation, build $110,000 in business value, and earn $100,000 in cumulative operating profit.';
 const week=state&&!state.liveVersion
   ?'Tap <strong>Trade &amp; close week</strong>, then check <strong>'+financeLabel+'</strong> after the week closes.'
   :'Tap <strong>Open doors</strong>. Keep shelves stocked, help at checkout when lines build, and check <strong>'+financeLabel+'</strong> after the week closes.';
 return `<h2>How to play</h2>
 <p>You have 16 weeks to build a three-store business.</p>
 <div class="help-list">
 <div><h3>1. Open your shop.</h3><p>Choose financing and a manager, then tap <strong>Open my shop</strong>.</p></div>
 <div><h3>2. Stock up and set prices.</h3><p>Compare suppliers in <strong>Market</strong>, order inventory, and set what customers pay.</p></div>
 <div><h3>3. Run the week.</h3><p>${week}</p></div>
 <div><h3>4. Expand when you’re ready.</h3><p>Open another store in <strong>${teamLabel}</strong>. Each location costs $8,500 and requires enough cash, reputation, and time since your last expansion.</p></div>
 </div>
 ${!state||state.liveVersion>=3?'<p><strong>Town:</strong> Tap a building to walk inside, or tap a sidewalk to move there. Tap <strong>Outside</strong> or <strong>Back to town</strong> to return.</p>':''}
 <p><strong>Win:</strong> ${goal}</p>
 <p><strong>Lose:</strong> End a week with negative cash, or reach the end of week 16 without meeting ${currentGoals?'all three goals':'all your goals'}.</p>
 <button class="primary full" data-action="close">Back to game</button>`;
}
function renderModal(){if(overlay&&townWalking){cancelTownWalk();updateTownAvatar()}const root=$('#modal-root');if(!overlay){root.innerHTML='';return}let body=overlay==='setup'?setup():overlay==='receipt'?receipt():overlay==='ending'?ending():overlay==='help'?help()+recoveryControls():'<h2>Start a new game?</h2><p>Your current campaign and its financial records will be archived on this device.</p><button class="primary full" data-action="reset-confirm">Start new campaign</button><button class="ghost" style="width:100%;margin-top:12px" data-action="close">Keep playing</button>'+archiveMarkup();root.innerHTML='<div class="modal"><div class="dialog" role="dialog" aria-modal="true" aria-label="'+overlay+'"><nav class="modal-nav" aria-label="Game navigation"><a class="home-link" href="/" aria-label="Return to InfoFAQs home">InfoFAQs Home</a>'+(['receipt','ending'].includes(overlay)?'<a class="home-link" href="/yci/company/">Career jobs</a>':'')+'</nav>'+body+'</div></div>'}
function overview(){
 if(currentView()==='rank')return '<section class="panel compact-panel"><h2>Rival standings</h2>'+standings()+'</section>';
 if(currentView()==='goals')return '<section class="mission compact-panel"><div class="eyebrow">Campaign objective</div><h2>Build a retail empire.</h2><p>'+(competitive()?'Outprofit your competitors by week 16.':'Hit every target before the end of week 16.')+'</p><div class="goals">'+goals()+'</div></section>';
 return '<section class="scene compact-panel"><canvas id="scene" width="600" height="210" aria-label="Illustration of the local retail shop"></canvas><div class="scene-label">West Sacramento · '+state.stores+' location'+(state.stores>1?'s':'')+'</div><div class="scene-bottom"><b>YOUR.SHOP · Local goods</b><span>'+G.MANAGERS.find(m=>m.id===state.manager).name+' · Manager</span></div></section>';
}
function liveOrderSize(){if(liveOrder!=='smart')return Number(liveOrder);const sh=state.shift,i=liveProduct,remaining=G.SHIFT_TICKS-sh.tick;return Math.max(0,Math.ceil(G.estimate(state,i)*remaining/G.SHIFT_TICKS*1.06)-sh.shelf[i]-sh.backroom[i]);}
// The neighborhood is a navigation layer over the frozen shop simulation.
// Visiting a building never creates a separate inventory, clock or economic action.
let townPlace='map';
const TOWN_LOCATIONS=['West Sacramento','Yolo Crossing','River District'];
// The avatar and pedestrian network are UI state only. Each doorway leads to
// exactly one existing destination; routes never debit money, move stock or run a pulse.
const TOWN_DOORS=[
 ['shop','YOUR.SHOP',1,0],['market','Farm exchange',3,0],['delta','Delta Discount',5,0],
 ['plaza','Market square',1,1],['orchard','Orchard Select',3,1],['office','Back office',5,1],
 ['location1','Yolo Crossing',1,2],['location2','River District',3,2],['team','Staff room',5,2]
];
const TOWN_X=[3.5,19,34.5,50,65.5,81,96.5],TOWN_Y=[29,62,95];
let townPosition=[1,0],townWalkTimer=null,townWalking=false,townWalkGeneration=0,townInterior='';
const townDoor=id=>TOWN_DOORS.find(d=>d[0]===id);
const townHere=()=>TOWN_DOORS.find(d=>d[2]===townPosition[0]&&d[3]===townPosition[1]);
function townValid(p){return Array.isArray(p)&&Number.isInteger(p[0])&&Number.isInteger(p[1])&&p[0]>=0&&p[0]<TOWN_X.length&&p[1]>=0&&p[1]<TOWN_Y.length;}
function townNeighbors(p){
 const [x,y]=p;
 return [[x-1,y],[x+1,y],...(x%2===0?[[x,y-1],[x,y+1]]:[])].filter(townValid);
}
function townRoute(from,to){
 if(!townValid(from)||!townValid(to))return [];
 const key=p=>p.join(','),queue=[[from]],seen=new Set([key(from)]);
 for(let k=0;k<queue.length;k++){const route=queue[k],here=route[route.length-1];if(key(here)===key(to))return route.slice(1);for(const next of townNeighbors(here))if(!seen.has(key(next))){seen.add(key(next));queue.push([...route,next]);}}
 return [];
}
function townAvatarMarkup(){
 return '<div class="town-avatar" id="townAvatar" aria-hidden="true" style="left:'+TOWN_X[townPosition[0]]+'%;top:'+TOWN_Y[townPosition[1]]+'%" data-col="'+townPosition[0]+'" data-row="'+townPosition[1]+'"><span class="town-avatar-label">YOU</span><i class="town-avatar-shadow"></i><i class="town-avatar-leg left"></i><i class="town-avatar-leg right"></i><i class="town-avatar-body"><i></i></i><i class="town-avatar-head"></i></div>';
}
function townWalkStatus(){
 const here=townHere(),label=here?'Outside '+here[1]:'On the sidewalk';
 return '<div class="town-walk-status" id="townWalkStatus" aria-live="polite">'+label+'</div>';
}
function updateTownAvatar(){
 const avatar=$('#townAvatar');if(!avatar)return;
 avatar.style.left=TOWN_X[townPosition[0]]+'%';avatar.style.top=TOWN_Y[townPosition[1]]+'%';avatar.setAttribute('data-col',String(townPosition[0]));avatar.setAttribute('data-row',String(townPosition[1]));avatar.setAttribute('data-walking',String(townWalking));
 const here=townHere(),status=$('#townWalkStatus');
 if(status)status.textContent=townWalking?'Walking…':here?'Outside '+here[1]:'On the sidewalk';
}
function cancelTownWalk(){
 townWalkGeneration++;if(townWalkTimer!==null){clearTimeout(townWalkTimer);townWalkTimer=null}
 townWalking=false;
}
function resetTownWalk(){cancelTownWalk();townPosition=[1,0];townInterior='';townPlace='map';}
function inTownMap(){return !!state&&state.liveVersion>=3&&state.status==='playing'&&tab==='town'&&townPlace==='map'&&!overlay;}
function townWalkTo(target,entry=''){
 if(!inTownMap()||!townValid(target)||townWalking)return;
 const route=townRoute(townPosition,target),token=++townWalkGeneration,reduce=typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const finish=()=>{townWalkTimer=null;townWalking=false;updateTownAvatar();if(entry&&townHere()?.[0]===entry&&inTownMap())visitTown(entry)};
 if(!route.length){finish();return;}
 if(reduce){townPosition=target.slice();finish();return;}
 townWalking=true;updateTownAvatar();
 const move=()=>{
  if(token!==townWalkGeneration||!inTownMap()){cancelTownWalk();updateTownAvatar();return;}
  if(!route.length){finish();return;}
  const next=route.shift(),avatar=$('#townAvatar');if(!avatar){cancelTownWalk();return;}
  const duration=next[1]===townPosition[1]?100:180;
  avatar.style.transitionDuration=duration+'ms';avatar.style.left=TOWN_X[next[0]]+'%';avatar.style.top=TOWN_Y[next[1]]+'%';
  avatar.setAttribute('data-facing',next[0]<townPosition[0]?'left':next[0]>townPosition[0]?'right':next[1]<townPosition[1]?'up':'down');
  townWalkTimer=setTimeout(()=>{if(token!==townWalkGeneration)return;townPosition=next;updateTownAvatar();move();},duration);
 };
 move();
}
function townStep(dir){
 if(!inTownMap()||townWalking)return;
 const [x,y]=townPosition,target=dir==='left'?[x-1,y]:dir==='right'?[x+1,y]:dir==='up'?[x,y-1]:dir==='down'?[x,y+1]:null;
 if(townValid(target))townWalkTo(target);
}
function townEnter(){if(inTownMap()&&!townWalking){const here=townHere();if(here)visitTown(here[0]);}}
function townGroundClick(e){
 if(!inTownMap()||townWalking)return;
 const map=e.target.closest('.town-map');if(!map)return;
 const box=map.getBoundingClientRect(),x=100*(e.clientX-box.left)/box.width,y=100*(e.clientY-box.top)/box.height;
 const nodes=TOWN_X.flatMap((a,i)=>TOWN_Y.map((b,j)=>({p:[i,j],dist:(a-x)**2+(b-y)**2}))).sort((a,b)=>a.dist-b.dist);
 townWalkTo(nodes[0].p);
}
// Optional contextual counter greeting: the actual purchase/order/price controls
// remain the existing market and player controls (there is no new haggling rule).
function townVendorLine(){
 const i=state.shift?liveProduct:Math.max(0,Math.min(3,Number(currentView())||0)),p=G.PRODUCTS[i],sh=state.shift,q=sh?sh.purchases[i]:G.market(state,i);
 const left=q.available-(sh?q.filled:0);
 return left?'“We have '+fmt(left)+' '+p.name.toLowerCase()+' units available. Review the lots before placing your order.”':'“The '+p.name.toLowerCase()+' lots are sold out for this week.”';
}
function townArrival(){
 if(tab==='town'||tab!==({shop:'floor',market:'market',office:'finance',team:'empire'})[townInterior])return '';
 const d=townDoor(townInterior);if(!d||!['shop','market','office','team'].includes(townInterior))return '';
 const who={shop:['Your shop','Back at the counter'],market:['Farm exchange','Compare the growers’ remaining lots and set your order.'],office:['Back office','The ledger is ready to review.'],team:['Staff room','Talk to your team and manage your staffing.']}[townInterior];
 return '<div class="town-arrival">'+(townInterior==='market'?storyPortrait({name:'Exchange clerk',skin:'#bf8b61',hair:'#493c30',shirt:'#81934d',style:'short'}):'')+'<span><b>'+who[0]+(townInterior==='market'?' · Exchange clerk':'')+'</b><small id="townArrivalLine">'+(townInterior==='market'?townVendorLine():who[1])+'</small></span><button type="button" class="secondary" data-action="town-back" aria-label="Walk back outside">Outside ↗</button></div>';
}

function townMap(){
 const sh=state.shift,events=G.eventFor(state),rivals=state.rivals||[];
 const lot=G.PRODUCTS.reduce((n,p,i)=>n+(sh?sh.purchases[i].available-sh.purchases[i].filled:G.market(state,i).available),0);
 const rivalLabel=id=>{const r=rivals.find(x=>x.id===id);return r?money(r.profit)+' profit':'Not in campaign'};
 const building=(id,sign,caption,theme,icon,extra='')=>{const d=townDoor(id),x=TOWN_X[d[2]],y=TOWN_Y[d[3]];return '<button type="button" class="town-building '+theme+'" data-action="town-visit" data-id="'+id+'" aria-label="Visit '+sign+'" style="left:'+x+'%;top:'+(y-26)+'%"><span class="town-building-art" aria-hidden="true"><i class="town-roof"></i><i class="town-front"><i></i><i class="town-door"></i><i></i></i><i class="town-sign">'+icon+'</i></span><b>'+sign+'</b><small '+extra+'>'+caption+'</small></button>'};
 const owned=i=>i<state.stores;
 const plot=i=>building('location'+i,TOWN_LOCATIONS[i],owned(i)?'Your shop':i===state.stores?'For lease':'Future location',owned(i)?'town-owned':'town-vacant',owned(i)?'SHOP':'LEASE');
 const alleys=TOWN_X.filter((_,i)=>i%2===0).map(x=>'<i class="town-alley" style="left:'+x+'%" aria-hidden="true"></i>').join('');
 const roads=TOWN_Y.map((y,i)=>'<div class="town-road walk-road '+(i===1?'town-road-two':'')+'" style="top:'+y+'%" aria-hidden="true"><span class="town-car"></span></div>').join('');
 const pathControls=TOWN_Y.flatMap((y,j)=>TOWN_X.map((x,i)=>'<button type="button" class="town-path" data-action="town-path" data-i="'+i+'" data-d="'+j+'" tabindex="-1" aria-hidden="true" aria-label="Walk to crossing '+(i+1)+', street '+(j+1)+'" style="left:'+x+'%;top:'+y+'%"></button>')).join('');
 const stops=TOWN_DOORS.map(d=>'<i class="town-doorstep" aria-hidden="true" style="left:'+TOWN_X[d[2]]+'%;top:'+TOWN_Y[d[3]]+'%"></i>').join('');
 return '<section class="town-page" aria-label="Playable neighborhood"><header class="town-heading"><div><h2>West Sacramento</h2><p>'+events.name+' · Week '+state.week+'</p></div><span class="town-owned-badge">'+state.stores+'/3 shops</span></header><div class="town-map walk-map" aria-label="Walkable neighborhood map">'+alleys+roads+pathControls+stops+building('shop','YOUR.SHOP',sh?'Open now':'Prepare to open','town-owned','SHOP')+building('market','Farm exchange',fmt(lot)+' units left','town-market','FARM','id="townLots"')+building('delta','Delta Discount',rivalLabel('delta'),'town-delta','SAVE')+building('plaza','Market square',events.name,'town-plaza','EVENT')+building('orchard','Orchard Select',rivalLabel('orchard'),'town-orchard','FRESH')+building('office','Back office',sh?'Trading accounts':'Money & records','town-office','BOOKS')+plot(1)+plot(2)+building('team','Staff room','Hire & manage','town-team','TEAM')+townAvatarMarkup()+'</div>'+townWalkStatus()+'<div class="town-footer">Tap a building to walk inside, or tap the sidewalk to move.'+(sh?' Trading continues while you explore.':'')+'</div></section>';
}
function townVisit(){
 if(townPlace==='map')return townMap();
 const back='<button type="button" class="town-back secondary" data-action="town-back">‹ Back to town</button>';
 const sh=state.shift;
 if(['delta','orchard'].includes(townPlace)){
  const r=state.rivals?.find(x=>x.id===townPlace),profile=G.RIVALS.find(x=>x.id===townPlace),person=STORY_OWNERS[townPlace];
  if(!r)return back+'<section class="panel"><h2>'+profile.name+'</h2><p>This campaign predates named rivals.</p></section>';
  const gap=state.profit-r.profit;
  const quote=townPlace==='delta'?storyRival(state,0)?.quote:gap>0?'“Your shop is doing well. We’ll see who earns the neighborhood’s loyalty.”':'“Good products bring people back. Cheap isn’t everything.”';
  return back+'<section class="town-visit rival-visit" aria-label="'+profile.name+' storefront"><div class="town-visit-awning '+(townPlace==='delta'?'town-delta':'town-orchard')+'"><h2>'+profile.name+'</h2><small>'+profile.approach+'</small></div><div class="town-owner">'+storyPortrait(person)+'<div><b>'+person.name+'</b><p>'+quote+'</p></div></div><div class="town-score"><span>'+r.stores+' location'+(r.stores===1?'':'s')+' · '+money(r.profit)+' profit</span><b>'+(gap>0?'You lead by '+money(gap):gap<0?'You trail by '+money(-gap):'You are tied')+'</b></div><h3>Compare shelf prices</h3><div class="town-compare">'+G.PRODUCTS.map((p,i)=>{const q=(sh?sh.purchases[i]:G.market(state,i)).rivals.find(x=>x.id===r.id);return '<button type="button" data-action="town-price" data-i="'+i+'" aria-label="Review your '+p.name+' price"><span class="product-icon" style="background:'+p.color+'">'+p.icon+'</span><span><b>'+p.name+'</b><small>Rival '+(q?decimal(q.price):'Unavailable')+' · Yours '+decimal(state.prices[i])+'</small></span><span aria-hidden="true">›</span></button>'}).join('')+'</div><small class="muted">Rivals trade and settle accounts weekly. Tap a product to change your own price.</small></section>';
 }
 if(townPlace==='plaza'){
  const e=G.eventFor(state);
  return back+'<section class="town-visit"><div class="town-visit-awning town-plaza"><h2>Market square</h2><small>'+storyChapter(state.week)+'</small></div><div class="town-plaza-scene" aria-hidden="true"><span>🌳</span><span>🎪</span><span>🌳</span></div><h3>'+e.name+'</h3><p>'+e.text+'</p>'+(!sh?'<button class="primary full" data-action="promo">Plan '+e.offer.toLowerCase()+'</button>':'<p class="muted">This week is already underway. Plan promotions before opening.</p>')+storyCastList(state)+'</section>';
 }
 const i=Number(townPlace.replace('location',''));
 if([1,2].includes(i)){
  const owned=i<state.stores,eligible=i===state.stores&&!sh&&!!G.expand(state);
  return back+'<section class="town-visit"><div class="town-visit-awning '+(owned?'town-owned':'town-vacant')+'"><h2>'+TOWN_LOCATIONS[i]+'</h2><small>'+(owned?'YOUR.SHOP · 1,200 sq ft':'Retail space · 1,200 sq ft')+'</small></div><div class="town-property-art" aria-hidden="true"><span class="town-property-window"></span><b>'+(owned?'OPEN':'FOR LEASE')+'</b><span class="town-property-window"></span></div>'+(owned?'<p>Your location is part of the same shop network. Inventory, staff and trading are managed together.</p><button class="primary full" data-action="town-visit" data-id="shop">Manage your shop</button>':i>state.stores?'<p>Open '+TOWN_LOCATIONS[i-1]+' first.</p>':'<h3>Open a new shop</h3><div class="town-requirements"><span>Setup & reserve <b>'+money(G.EXPAND_COST+2000)+'</b></span><span>Reputation <b>'+Math.round(state.rep)+' / '+(state.stores===1?65:80)+'</b></span><span>Wait after expansion <b>'+Math.min(3,state.week-(state.lastExpansion||0))+' / 3 weeks</b></span></div><p>'+(sh?'Finish this trading week before expanding.':'Opening this location adds capacity and recurring costs under the existing rules.')+'</p><button type="button" class="primary full" data-action="expand" '+(eligible?'':'disabled')+'>Open location · '+money(G.EXPAND_COST)+'</button>')+'</section>';
 }
 return townMap();
}
function visitTown(id){
 const d=townDoor(id);if(!d)return;townPosition=[d[2],d[3]];townInterior=id;
 if(id==='shop'){tab='floor';viewByTab.floor='shop';}
 else if(id==='market'){tab='market';viewByTab.market=String(liveProduct);}
 else if(id==='office'){tab='finance';viewByTab.finance='performance';}
 else if(id==='team'){tab='empire';viewByTab.empire='staff';}
 else if(['delta','orchard','plaza','location1','location2'].includes(id)){tab='town';townPlace=id;}
 else return;
 render();window.scrollTo({top:0,behavior:'auto'});
}

function liveSecondary(){
 if(tab==='town')return townVisit();
 if(tab==='market')return '<section class="live-side"><h2>Wholesale market</h2><p>Buy from the remaining weekly harvest. Deliveries go to your backroom.</p>'+dropdown('liveMarketProduct','Product',PRODUCT_VIEWS,String(liveProduct))+dropdown('liveMarketQuantity','Delivery quantity',[['25','25 units'],['50','50 units'],['100','100 units'],['250','250 units'],['500','500 units'],['smart','Forecast for remaining week']],liveOrder)+'<div class="summary-grid"><div><span id="supplier0"></span><b id="supplierQuote0"></b></div><div><span id="supplier1"></span><b id="supplierQuote1"></b></div><div><span>Supplier stock remaining</span><b id="marketRemaining"></b></div><div><span>Your backroom</span><b id="marketBackroom"></b></div><div><span>Next delivery</span><b id="marketQuote"></b></div><div><span>Available cash</span><b id="marketCash"></b></div></div><button type="button" class="primary full" id="liveMarketBuy" data-action="live-market-buy">Buy delivery</button><p class="muted" id="marketNote"></p></section>';
 if(tab==='finance')return '<section class="live-side"><h2>Trading this week</h2><div class="summary-grid"><div><span>Cash after purchases and sales</span><b id="moneyCash"></b></div><div><span>Sales received</span><b id="moneyRevenue"></b></div><div><span>Wholesale purchases</span><b id="moneyPurchases"></b></div><div><span>Payroll and fixed bills at closing</span><b id="moneyBills"></b></div><div><span>Operating profit, previous weeks</span><b>'+money(state.profit)+'</b></div></div><p class="muted">Full inventory expense, spoilage, interest and profit are reconciled at weekly close.</p></section>';
 if(tab==='empire')return '<section class="live-side"><h2>Team on duty</h2><div class="summary-grid"><div><span>Cashiers / shop</span><b id="teamCashiers"></b></div><div><span>Stock clerk</span><b>'+(state.staff?.stocker?'On duty':'Not hired')+'</b></div><div><span>Checkout capacity</span><b id="teamCapacity"></b></div></div><button type="button" class="secondary full" id="liveTeamHire" data-action="live-hire">Hire extra cashier</button><p class="muted">Temporary checkout help lasts this week. Hire permanent staff and expand between trading weeks.</p></section>';
 return '<section class="live-side"><h2>Rival standings</h2>'+standings()+'<p class="muted">Standings update when all stores close their weekly accounts.</p>'+goals()+'</section>';
}
// Real world objects use the original engine actions. All scenery is a read-only view.
const WORLD_NAMES=['Lemonade','Rice bowls','Sprout bites','Lemon jars'];
function worldShelf(p,i,s){
 const sh=s.shift;
 return '<button type="button" class="shelf-item world-shelf" data-action="live-select" data-i="'+i+'" aria-label="Select '+p.name+' shelf" aria-pressed="'+(liveProduct===i)+'" style="--product-color:'+p.color+'"><span class="world-shelf-label"><b>'+WORLD_NAMES[i]+'</b><strong id="shelfPrice'+i+'">'+decimal(s.prices[i])+'</strong></span><span class="world-fixture" aria-hidden="true">'+Array.from({length:8},(_,j)=>'<i class="world-package p'+i+'" id="worldPack'+i+'-'+j+'"><span>'+p.icon+'</span></i>').join('')+'</span><span class="world-shelf-count"><strong id="shelf'+i+'">'+fmt(sh.shelf[i])+'</strong> / '+G.shelfCapacity(s)+'<span class="backroom-count">Stock <b id="backroom'+i+'"></b></span></span><span class="shelf-meter" aria-hidden="true"><i id="shelfBar'+i+'"></i></span></button>';
}
function worldControls(){
 return '<div class="world-controls"><div class="live-price"><div><small>Price tag</small><b id="liveProductName"></b></div><div class="stepper"><button type="button" data-action="live-price" data-d="-0.5" aria-label="Lower selected product price">−</button><strong id="livePrice"></strong><button type="button" data-action="live-price" data-d="0.5" aria-label="Raise selected product price">+</button></div></div><div class="live-restock"><button type="button" class="primary" data-action="live-restock" id="liveRestock"></button><small id="livePriceHint"></small><small id="liveRestockNote"></small></div></div>';
}
function worldAisle(){
 return '<div class="shop-aisle world-aisle" id="shopAisle" aria-hidden="true"><span class="aisle-entry">ENTRANCE</span><span class="aisle-exit">EXIT</span><div id="arrivalWalkers" class="walkers"></div><div id="exitWalkers" class="walkers"></div></div>';
}
function worldCounter(active){
 const refill=active?' id="liveRefill" data-action="live-refill"':' disabled';
 const ring=active?' id="liveAssist" data-action="live-assist"':' disabled';
 return '<div class="world-service"><button type="button" class="world-storeroom"'+refill+' aria-label="Refill shelves from stockroom"><span class="world-crates" aria-hidden="true"><i></i><i></i><i></i></span><b>Stockroom</b><span id="worldBackroom"></span><strong '+(active?'id="liveRefillLabel"':'')+'>Refill shelves</strong></button><div class="world-queue"><span id="liveQueue">0 waiting</span><div id="queuePeople" class="queue-people" aria-hidden="true"></div></div><button type="button" class="world-register"'+ring+' aria-label="Ring up customers at register"><span class="world-till" aria-hidden="true"><i></i><i></i><i></i></span><span id="liveCapacity"></span><b>Register</b><strong '+(active?'id="liveAssistLabel"':'')+'>Ring up</strong><small id="liveCashier"></small></button></div>';
}
function worldLiveBoard(){
 const sh=state.shift,showFloor=tab==='floor',location=state.stores===1?'West Sacramento':state.stores+' locations';
 const marketDock='<div class="live-dock v3-dock"><div class="live-actions"><button type="button" class="primary" id="liveAssist" data-action="live-assist">Ring up</button><button type="button" class="primary" id="liveRefill" data-action="live-refill">Refill shelves</button></div><div class="live-dock-status" id="liveDockStatus"></div></div>';
 const world='<div class="world-interior" data-tier="'+(state.rep>=85?'favorite':state.rep>=65?'known':'new')+'" aria-label="Interactive shop interior"><div class="world-wall"><span class="world-window" aria-hidden="true"><i></i><i></i></span><div class="world-store-name">YOUR.SHOP<small>'+location+'</small></div><span class="world-open-sign" id="streetSign">OPEN</span></div><div class="world-floor"><div class="shelf-grid world-shelves">'+G.PRODUCTS.map((p,i)=>worldShelf(p,i,state)).join('')+'</div>'+worldAisle()+worldCounter(showFloor)+'</div><div class="world-event" id="liveNews" aria-live="off"></div></div>';
 $('#app').innerHTML='<section class="shop-live world-live" aria-label="Live shop floor"><div class="live-top"><div><span class="live-open" id="liveStatus"></span><h2>Week '+state.week+' · '+location+'</h2></div><button type="button" class="secondary live-toggle" data-action="live-pause" id="livePause">Pause</button></div><div class="live-progress"><span id="liveProgress"></span></div><div class="live-time"><span id="liveTime"></span><strong id="liveCash"></strong><button type="button" class="speed" data-action="live-speed" id="liveSpeed">1× speed</button></div>'+
  (!showFloor?townArrival()+(tab==='town'?liveSecondary()+phantomCard('live',phantomSignal(state,'live',{paused:livePaused,tab,product:liveProduct}),'nextMove'):phantomCard('live',phantomSignal(state,'live',{paused:livePaused,tab,product:liveProduct}),'nextMove')+liveSecondary()):'')+
  '<div class="live-floor-content" '+(showFloor?'':'hidden')+'>'+(showFloor?townArrival():'')+'<div class="world-hud"><div><small>Sales</small><strong id="liveRevenue"></strong></div><div><small>Served</small><strong id="liveServed"></strong></div><div><small>Missed</small><strong id="liveMissed"></strong></div></div>'+storyLive(state)+world+worldControls()+(showFloor?phantomCard('live',phantomSignal(state,'live',{paused:livePaused,tab,product:liveProduct}),'nextMove'):'')+'</div>'+(!showFloor?marketDock:'')+'</section>';
 updateLive();
}
function liveBoard(){if(state.liveVersion>=3)worldLiveBoard();else legacyLiveBoard();}
function legacyLiveBoard(){
 const sh=state.shift,stats=G.shiftStats(state),v3=state.liveVersion>=3,showFloor=!v3||tab==='floor',location=state.stores===1?'West Sacramento':state.stores+' locations';
 const aisle='<div class="shop-aisle" id="shopAisle" aria-hidden="true"><span class="aisle-entry">ENTRANCE</span><span class="aisle-exit">EXIT</span><div id="arrivalWalkers" class="walkers"></div><div id="exitWalkers" class="walkers"></div></div>';
 const queue='<div class="checkout-area"><div class="checkout-queue"><b>CHECKOUT LINE</b><div id="queuePeople" class="queue-people"></div><span id="liveQueue">0 waiting</span></div><div class="register"><span>REGISTER</span><strong>▤</strong><small id="liveCapacity"></small><span id="liveCashier"></span></div></div>';
 const scores='<div class="live-score"><div><small>Sales this shift</small><strong id="liveRevenue"></strong></div><div><small>Served</small><strong id="liveServed"></strong></div><div><small>Missed sales</small><strong id="liveMissed"></strong></div></div>';
 $('#app').innerHTML=`<section class="shop-live" aria-label="Live shop floor">
 <div class="live-top"><div><span class="live-open" id="liveStatus"></span><h2>Week ${state.week} · ${location}</h2></div><button type="button" class="secondary live-toggle" data-action="live-pause" id="livePause">Pause</button></div>
 <div class="live-progress"><span id="liveProgress"></span></div><div class="live-time"><span id="liveTime"></span><strong id="liveCash"></strong><button type="button" class="speed" data-action="live-speed" id="liveSpeed">1× speed</button></div>
 ${v3&&!showFloor?phantomCard('live',phantomSignal(state,'live',{paused:livePaused,tab,product:liveProduct}),'nextMove')+liveSecondary():''}<div class="live-floor-content" ${showFloor?'':'hidden'}>
 ${v3?'<div class="live-street"><canvas id="scene" width="600" height="210" aria-label="Illustration of your local shop, with animated customers on the sidewalk"></canvas><span class="street-sign" id="streetSign">Open</span>'+aisle+'</div>'+storyLive(state)+queue+(showFloor?phantomCard('live',phantomSignal(state,'live',{paused:livePaused,tab,product:liveProduct}),'nextMove'):'')+scores:''}
 <div class="shop-scene"><div class="shop-scene-title"><b>${v3?'Your shelves':'YOUR.SHOP'}</b><span>${v3?'Tap to set price':'FARM FRESH MARKET'}</span></div>
 <div class="shelf-grid">${G.PRODUCTS.map((p,i)=>`<button type="button" class="shelf-item" data-action="live-select" data-i="${i}" aria-pressed="${liveProduct===i}" style="--product-color:${p.color}"><span class="shelf-icon">${p.icon}</span><span class="shelf-name">${p.name}</span><strong id="shelf${i}">${sh.shelf[i]}</strong><small>${v3?"on shelf / "+G.shelfCapacity(state):"on shelf"}</small>${v3?'<small class="backroom-count">Stockroom <b id="backroom'+i+'"></b></small>':''}<span class="shelf-meter"><i id="shelfBar${i}"></i></span><b id="shelfPrice${i}">${decimal(state.prices[i])}</b></button>`).join('')}</div>
 ${v3?'':aisle+queue}
 </div>
 ${v3?'':scores}
 <div class="live-news" id="liveNews"></div>${v3&&state.week===1?'<p class="live-tip">Tap a product to change its price. Refill shelves from your stockroom; buy more in Market. Ring up when queues grow.</p>':''}
 ${v3?'':'<div class="live-dock"><div class="live-actions"><button type="button" class="primary" id="liveAssist" data-action="live-assist">Help checkout</button><button type="button" class="secondary" id="liveHire" data-action="live-hire"></button></div>'}
 <div class="live-price"><div><small>Selected shelf · change price</small><b id="liveProductName"></b></div><div class="stepper"><button type="button" data-action="live-price" data-d="-0.5" aria-label="Lower selected product price">−</button><strong id="livePrice"></strong><button type="button" data-action="live-price" data-d="0.5" aria-label="Raise selected product price">+</button></div></div>
 ${state.liveVersion>=2?'<div class="live-restock"><button type="button" class="primary" data-action="live-restock" id="liveRestock"></button><small id="liveRestockNote"></small><small id="livePriceHint"></small></div>':''}
 <div class="closing-note">Weekly bills are paid at closing. Progress saves on this device.</div>${v3?'':'</div>'}</div>
 ${v3?'<div class="live-dock v3-dock"><div class="live-actions"><button type="button" class="primary" id="liveAssist" data-action="live-assist">Ring up</button><button type="button" class="primary" id="liveRefill" data-action="live-refill">Refill shelves</button></div><div class="live-dock-status" id="liveDockStatus"></div></div>':''}
 </section>`;
 drawScene(v3);updateLive();
}
// A visual crowd represents actual arrivals and completed checkouts; the engine
// remains the only source of customers, stock and revenue. No animation timer
// changes trading state or replays a pulse on an unrelated control click.
const WALK_COLORS=['#c8614b','#347c71','#d59b35','#8060ad','#416e9e'];
let arrivalLayer=null,exitLayer=null,arrivalPulse=-1,exitPulse=-1,exitServed=-1,queueLayer=null,queueCount=-1;
function renderShopWalkers(sh,stats){
 const lane=$('#shopAisle'),arrivals=$('#arrivalWalkers'),exits=$('#exitWalkers'),queue=$('#queuePeople');
 const motion=(kind,count,max)=>Array.from({length:Math.min(max,Math.ceil(Math.max(0,count||0)/Math.max(1,state.stores*9)))},(_,i)=>
   '<span class="walker '+kind+'" style="--shirt:'+WALK_COLORS[(i+sh.tick)%WALK_COLORS.length]+';--offset:'+i+';--skin:'+['#bd8962','#805338','#e7b991'][(i+sh.tick)%3]+'"><i class="walker-head"></i><i class="walker-torso"></i><i class="walker-leg left"></i><i class="walker-leg right"></i>'+(kind==='departing'?'<i class="walker-bag"></i>':'')+'</span>').join('');
 if(lane&&arrivals&&exits){
  lane.setAttribute('data-paused',String(livePaused));
  lane.setAttribute('data-speed',String(liveSpeed));
  if(arrivalLayer!==arrivals||arrivalPulse!==sh.tick){arrivalLayer=arrivals;arrivalPulse=sh.tick;arrivals.innerHTML=motion('arriving',sh.lastArrivals,5);}
  if(exitLayer!==exits||exitPulse!==sh.tick||exitServed!==sh.lastServed){exitLayer=exits;exitPulse=sh.tick;exitServed=sh.lastServed;exits.innerHTML=motion('departing',sh.lastServed,3);}
 }
 const count=Math.min(6,Math.ceil(stats.queued/Math.max(1,state.stores*10)));
 if(queue&&(queueLayer!==queue||queueCount!==count)){queueLayer=queue;queueCount=count;queue.innerHTML=count?Array.from({length:count},(_,i)=>'<span class="shopper" aria-hidden="true" style="--shirt:'+WALK_COLORS[i%WALK_COLORS.length]+'"></span>').join(''):'Line clear';}
}
function updateLive(){
 if(!state?.shift||!$('#liveTime'))return;
 const sh=state.shift,stats=G.shiftStats(state),put=(id,t)=>{const e=$('#'+id);if(e)e.textContent=t};
 put('liveStatus',livePaused?'● PAUSED':'● OPEN FOR BUSINESS');put('streetSign',livePaused?'Paused':'Open');
 put('livePause',livePaused?'Resume':'Pause');put('liveSpeed',liveSpeed+'× speed');
 $('#liveProgress').style.width=100*sh.tick/G.SHIFT_TICKS+'%';
 put('liveTime',state.liveVersion>=3?['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][Math.min(6,Math.floor(sh.tick*7/G.SHIFT_TICKS))]+' · '+sh.tick+'/'+G.SHIFT_TICKS:'Trading '+sh.tick+' / '+G.SHIFT_TICKS);put('liveCash','Cash '+money(stats.cash));put('liveQueue',fmt(stats.queued)+' waiting');
 if(townInterior==='market'&&$('#townArrivalLine'))put('townArrivalLine',townVendorLine());const map=$('.town-map');if(map)map.setAttribute('data-paused',String(livePaused));put('townLots',fmt(sh.purchases.reduce((a,q)=>a+q.available-q.filled,0))+' units left');put('liveRevenue',money(stats.revenue));put('liveServed',fmt(stats.sold));put('liveMissed',fmt(stats.missed));
 put('liveCapacity',stats.capacity+' per pulse');put('liveCashier',(1+Number(sh.clerk)+Number(!!state.staff?.cashier))+' CASHIERS / SHOP');
 renderShopWalkers(sh,stats);put('storyLiveLine',storyLiveSignal(state));
 put('liveNews',sh.tick===0?'Doors open. Shoppers are on their way.':fmt(sh.lastArrivals)+' arrived · '+fmt(sh.lastServed)+' checked out'+(sh.lastMissed?' · '+fmt(sh.lastMissed)+' left without buying':''));
 for(let i=0;i<G.PRODUCTS.length;i++){put('shelf'+i,fmt(sh.shelf[i]));put('backroom'+i,fmt(sh.backroom?.[i]||0));put('shelfPrice'+i,decimal(state.prices[i]));const cap=sh.backroom?G.shelfCapacity(state):sh.initialStock[i];$('#shelfBar'+i).style.width=(cap?Math.min(100,100*sh.shelf[i]/cap):0)+'%';
  const b=$('.shelf-item[data-i="'+i+'"]');if(b)b.setAttribute('aria-pressed',String(i===liveProduct));
  for(let j=0;j<8;j++){const pack=$('#worldPack'+i+'-'+j);if(pack)pack.setAttribute('data-stocked',String(j<Math.ceil(8*sh.shelf[i]/Math.max(1,cap))));}
  if(b&&sh.backroom)b.setAttribute('data-stock',sh.shelf[i]===0?'empty':sh.shelf[i]<=cap/4?'low':'ready');
 }
 put('liveProductName',G.PRODUCTS[liveProduct].name);put('livePrice',decimal(state.prices[liveProduct])); $('[data-action="live-price"][data-d="-0.5"]').disabled=state.prices[liveProduct]<=G.PRODUCTS[liveProduct].min; $('[data-action="live-price"][data-d="0.5"]').disabled=state.prices[liveProduct]>=G.PRODUCTS[liveProduct].max;
 $('#liveAssist').disabled=livePaused||!stats.queued||sh.assistTick===sh.tick;
 for(const id of ['liveHire','liveTeamHire']){put(id,sh.clerk?'Extra cashier hired':'Hire cashier · '+money(180*state.stores));if($('#'+id))$('#'+id).disabled=sh.clerk;}
 if(sh.backroom){const room=sh.shelf.reduce((a,q,i)=>a+Math.min(sh.backroom[i],Math.max(0,G.shelfCapacity(state)-q)),0);
  put($('#liveRefillLabel')?'liveRefillLabel':'liveRefill',room?'Refill '+fmt(room):'Refill shelves');put('worldBackroom',fmt(sh.backroom.reduce((a,b)=>a+b,0))+' in stock');$('#liveRefill').disabled=!room;
  put($('#liveAssistLabel')?'liveAssistLabel':'liveAssist',stats.queued?'Ring up · '+fmt(stats.queued):'Ring up');
  put('liveDockStatus',fmt(stats.sold)+' sold · '+money(stats.cash)+' cash · '+fmt(sh.backroom.reduce((a,b)=>a+b,0))+' in backroom');
  updatePhantom(state,{paused:livePaused,tab,product:liveProduct});
  const quote=G.restockQuote(state,liveProduct,liveOrderSize()),current=sh.purchases[liveProduct];for(let j=0;j<current.offers.length;j++){const o=current.offers[j],used=current.fills.filter(f=>f.supplier===o.supplier).reduce((a,f)=>a+f.quantity,0);put('supplier'+j,o.supplier);put('supplierQuote'+j,decimal(o.unitPrice)+' · '+fmt(o.quantity-used)+' left');}
  put('marketRemaining',fmt(current.available-current.filled));put('marketBackroom',fmt(sh.backroom[liveProduct]));put('marketQuote',fmt(quote.filled)+' · '+money(quote.cost));put('marketCash',money(stats.cash));put('marketNote',quote.filled?'Your order uses only the remaining supplier lots.':quote.requested?'Suppliers are sold out for this week.':'Your remaining stock covers the forecast.');put('liveMarketBuy',quote.filled?'Buy '+fmt(quote.filled)+' · '+decimal(quote.cost):quote.requested?'Sold out':'Stock sufficient');if($('#liveMarketBuy'))$('#liveMarketBuy').disabled=!quote.filled||quote.cost>stats.cash;
  put('moneyCash',money(stats.cash));put('moneyRevenue',money(stats.revenue));put('moneyPurchases',money(sh.purchases.reduce((a,q)=>a+q.cost,0)));put('moneyBills',money(G.overhead(state)+sh.staffCost+Math.min(state.debt,500)+state.debt*.01));put('teamCashiers',1+Number(sh.clerk)+Number(!!state.staff?.cashier));put('teamCapacity',stats.capacity+' per pulse');
 }
 if(state.liveVersion>=2){const q=G.restockQuote(state,liveProduct,50*state.stores);put('liveRestock',q.filled?(sh.backroom?'Buy '+fmt(q.filled)+' for backroom':'Restock '+fmt(q.filled))+' · '+decimal(q.cost):'Supplier sold out');$('#liveRestock').disabled=!q.filled||q.cost>stats.cash;const current=sh.purchases[liveProduct],units=sh.initialStock[liveProduct],unitCost=units?(G.stockBook(state,liveProduct)+current.cost)/units:current.lowPrice;put('livePriceHint','Unit margin '+decimal(state.prices[liveProduct]-unitCost)+' · rival prices '+(current.rivals?.length?current.rivals.map(r=>decimal(r.price)).join(' / '):'not available'));put('liveRestockNote',state.staff?.stocker?'Stock clerk on duty · manual orders are optional':q.cost>stats.cash?'Not enough cash for this delivery':sh.backroom?'Delivery to backroom · use Refill to stock shelves':'Instant wholesale delivery · remaining market supply is finite');}

}
function worldFeedback(effect){
 const world=$('.world-interior');if(!world)return;
 world.setAttribute('data-effect',effect);
 setTimeout(()=>world.setAttribute('data-effect',''),450);
}
function saveLive(next){if(!next||!save(next))return false;state=next;updateLive();return true}
let nextPulse=0;
function liveTick(){
 if(!state?.shift||livePaused||overlay||document.hidden||!canWrite())return;
 const now=Date.now();if(now<nextPulse)return;
 nextPulse=now+Math.round(1500/liveSpeed);
 if(state.shift.tick<G.SHIFT_TICKS)saveLive(G.stepShift(state));
 if(state.shift.tick===G.SHIFT_TICKS){const next=G.finishShift(state);if(next){livePaused=true;receiptView='summary';overlay='receipt';tab='overview';if(next.liveVersion>=2&&next.status==='playing')next.needsPlan=true;set(next)}}
}
function beginLive(){townInterior='';townPosition=[1,0];
 const n=G.startShift(state);if(!n){toast('Reduce the order to fit your cash.');return}
 livePaused=false;liveProduct=0;liveSpeed=1;liveOrder='50';tab='floor';nextPulse=Date.now()+1500;set(n);window.scrollTo({top:0,behavior:'auto'});
}
function render(){
 cancelTownWalk();
 document.body?.classList.toggle('friendly',Boolean(state?.liveVersion>=3));document.body?.classList.toggle('modern',Boolean(state?.liveVersion>=2&&(!state.shift||state.liveVersion>=3)));document.body?.classList.toggle('live-v3',Boolean(state?.liveVersion>=3&&state.shift));
 renderRibbon();
 if(state?.shift){liveBoard();renderModal();return}
 if(!state){
  $('#app').innerHTML='<div class="scene"><canvas id="scene" width="600" height="210"></canvas><div class="scene-label">West Sacramento, California</div><div class="scene-bottom"><b>YOUR.SHOP</b><span>Ready to open</span></div></div>';drawScene();renderModal();return;
 }
 const time=Math.min(state.week,G.MAX_WEEKS),active=state.status==='playing';const rank=competitive()?1+G.ranking(state).filter(r=>r.profit>state.profit).length:null;
 const content=tab==='town'?townVisit():tab==='overview'?overview():tab==='floor'&&active?floor():tab==='market'?marketPage():tab==='empire'&&active?empire():financePage();
 $('#app').innerHTML=`<div class="weekbar"><h2>${active?'Week '+time:'Campaign complete'}</h2><span class="weekpill">${active?(state.challenge?'Daily · ':'')+(17-time)+' weeks remaining':state.status==='won'?'Victory':'Finished'}</span></div><div class="weeks">${Array.from({length:16},(_,i)=>'<div class="'+(i+1<state.week?'past':i+1===state.week?'current':'')+'"></div>').join('')}</div>${townArrival()}
 <section class="stats compact-stats"><div class="stat"><small>Cash</small><strong class="num ${state.cash<0?'negative':''}">${money(state.cash)}</strong></div><div class="stat"><small>Op. profit</small><strong class="num">${money(state.profit)}</strong></div><div class="stat"><small>Reputation</small><strong>${Math.round(state.rep)}/100</strong></div><div class="stat"><small>Locations</small><strong>${state.stores}/3</strong></div></section>${rank?'<div class="race-status"><span>Race for profit · <b>Rank '+rank+' of 3'+(G.ranking(state).filter(r=>r.profit===state.profit).length>1?' (tied)':'')+'</b></span><button data-action="rank">Standings ›</button></div>':''}${active&&!(state.liveVersion>=2)?'<div class="migration compact-panel"><button class="primary full" data-action="enable-live">Switch to live trading</button><small>Keep your cash, stock, goals and all historical records. Live trading adds customer queues and staffing.</small></div>':''}${state.liveVersion>=3&&active&&tab!=='town'&&!(tab==='floor'&&currentView()==='shop')?phantomCard('planning',phantomSignal(state,'opening',{tab,product:PRODUCT_VIEWS.some(v=>v[0]===currentView())?Number(currentView()):0})):''}${state.liveVersion>=3&&(tab==='town'||tab==='floor'&&currentView()==='shop')?'':subRibbon()}${content}${tab==='finance'?'<button class="ghost export-records" data-action="export">Export campaign records</button>':''}
 <p class="foot"><a href="/" style="color:inherit">InfoFAQs home</a> · YOUR.UNIVERSITY · © 2026 Richard Nathan Stein. All rights reserved. Your Company Incorporated.</p>
 <div class="bottom"><div><small>${active?'Opening order':'Final business value'}</small><strong>${money(active?G.budget(state):G.value(state))}</strong></div><button class="primary gold" data-action="${active?'advance':'ending'}" ${active&&G.budget(state)>state.cash?'disabled':''}> ${active?(state.liveVersion?'Open doors':'Trade & close week'):'View campaign result'}</button></div>`;
 drawScene();drawChart();renderModal();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b){townGroundClick(e);return}if(b.disabled)return;const a=b.dataset.action,i=Number(b.dataset.i),d=Number(b.dataset.d),id=b.dataset.id;if(a==='recover-download'){downloadRaw();return}if(a==='recover-quarantine'){quarantine();return}if(!['export','help','close','finance','manager'].includes(a)&&!canWrite())return;switch(a){
case 'town-path':townWalkTo([i,d]);break;
case 'town-visit':if(state?.liveVersion>=3&&state.status==='playing'){const d=townDoor(id);if(d&&inTownMap())townWalkTo([d[2],d[3]],id);else if(d&&!overlay)visitTown(id);}break;
case 'town-back':townInterior='';townPlace='map';tab='town';render();window.scrollTo({top:0,behavior:'auto'});break;
case 'town-price':if(G.PRODUCTS[i]){townInterior='';townPosition=[1,0];tab='floor';if(state.shift)liveProduct=i;else viewByTab.floor=String(i);render();window.scrollTo({top:0,behavior:'auto'});}break;
case 'phantom-toggle':togglePhantom();break;
case 'story-favorite':if(G.PRODUCTS[i]){if(state?.shift){liveProduct=i;updateLive();const priceBox=$('.live-price');if(state.liveVersion<3&&priceBox?.scrollIntoView)priceBox.scrollIntoView({block:'center',behavior:'auto'});}else{tab='floor';viewByTab.floor=String(i);render();window.scrollTo({top:0,behavior:'auto'});}}break;
case 'story-rival':if(G.PRODUCTS[i]){tab='market';viewByTab.market=String(i);if(state?.shift)liveProduct=i;render();window.scrollTo({top:0,behavior:'auto'});}break;
case 'finance':finance=id;renderModal();break;case 'manager':manager=id;renderModal();break;
case 'start':resetTownWalk();state=campaignMode==='daily'?G.daily(today()):G.create(finance,manager);state=G.enableLive(state,3);state.campaignId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);overlay='';tab='floor';viewByTab.market='0';viewByTab.floor='shop';viewByTab.empire='staff';set(G.auto(state));break;
case 'help':if(state?.shift){livePaused=true;updateLive()}overlay='help';renderModal();break;case 'close':overlay=state?'':'setup';renderModal();break;case 'reset':if(state?.shift){livePaused=true;updateLive()}overlay=state?'reset':'setup';renderModal();break;
case 'reset-confirm':if(!archiveCurrent())break;if(!save(null))break;state=null;overlay='setup';tab='floor';viewByTab.floor='0';viewByTab.market='0';viewByTab.overview='goals';render();break;
case 'rank':tab='overview';viewByTab.overview='rank';render();window.scrollTo({top:0,behavior:'auto'});break;case 'tab':townInterior='';if(id==='town')townPlace='map';else if(id==='floor')townPosition=[1,0];if((tab==='floor'&&id==='market')||(tab==='market'&&id==='floor')){if(PRODUCT_VIEWS.some(v=>v[0]===currentView()))viewByTab[id]=currentView()}if(state?.liveVersion>=3&&!state.shift&&id==='floor')viewByTab.floor='shop';tab=id;render();window.scrollTo({top:0,behavior:'auto'});break;case 'prev-product':case 'next-product':viewByTab.floor=String(Math.max(0,Math.min(G.PRODUCTS.length-1,Number(currentView())+(a==='prev-product'?-1:1))));render();break;case 'price':set(G.amend(state,'price',i,state.prices[i]+d));break;
case 'order':set(G.amend(state,'order',i,state.orders[i]+d));break;case 'auto':set(G.auto(state));toast('Forecast stock order updated.');break;
case 'live-pause':livePaused=!livePaused;nextPulse=Date.now()+Math.round(1500/liveSpeed);updateLive();break;
case 'live-speed':liveSpeed=liveSpeed===1?2:liveSpeed===2?4:1;nextPulse=Date.now()+Math.round(1500/liveSpeed);updateLive();break;
case 'enable-live':{const n=G.enableLive(state);if(n){viewByTab.floor='shop';viewByTab.empire='staff';tab='floor';set(n)}break}
case 'market-plan':{const chosen=currentView();tab='floor';viewByTab.floor=PRODUCT_VIEWS.some(v=>v[0]===chosen)?chosen:'0';render();window.scrollTo({top:0,behavior:'auto'});break}
case 'plan-product':tab='floor';viewByTab.floor=String(i);render();window.scrollTo({top:0,behavior:'auto'});break;
case 'promo':tab='floor';viewByTab.floor='promotion';render();break;
case 'staff':{const n=G.staffChange(state,id,!state.staff?.[id]);if(n)set(n);else toast('Cannot change staff right now.');break}
case 'export':downloadRecords();break;
case 'restore':{resetTownWalk();const target=archives()[i];if(!target||!transferSafe(target)||!archiveCurrent())break;state=G.hydrate(target);overlay=state.status==='playing'?'':'ending';tab='floor';viewByTab.floor=state.liveVersion>=2?'shop':'0';viewByTab.empire=state.liveVersion>=2?'staff':'location0';livePaused=true;set(state);break}
case 'live-refill':if(!saveLive(G.refillShelves(state)))toast('Shelves are full or backroom is empty.');else worldFeedback('restocked');break;
case 'live-market-buy':if(!saveLive(G.restock(state,liveProduct,liveOrderSize())))toast('This delivery is unavailable.');break;
case 'live-restock':if(!saveLive(G.restock(state,liveProduct,50*state.stores)))toast('This delivery is unavailable.');break;
case 'live-select':liveProduct=i;updateLive();break;
case 'live-price':saveLive(G.shiftPrice(state,liveProduct,d));break;
case 'live-assist':if(!livePaused&&saveLive(G.assistCheckout(state)))worldFeedback('checkout');break;
case 'live-hire':if(!saveLive(G.hireClerk(state)))toast('Extra wages exceed available funds.');break;
case 'advance':{if(!state.orders.some(x=>x>0)&&!state.stock.some(x=>x>0)&&!confirm('No products on your shelves. Trade anyway?'))break;if(state.liveVersion){beginLive();break}const n=G.advance(state);if(n){receiptView='summary';overlay='receipt';set(n)}else toast('Reduce your order to fit available cash.');break}
case 'continue':overlay=state.status==='playing'?'':'ending';tab=state.status==='playing'?(state.liveVersion>=2?'floor':'market'):'overview';if(state.status==='playing'&&state.liveVersion>=2){viewByTab.floor='shop';state=G.auto(state);delete state.needsPlan;save()}render();window.scrollTo({top:0,behavior:'auto'});break;
case 'expand':{let n=G.expand(state);if(set(n&&n.liveVersion>=2?G.auto(n):n))toast('New store opened. Stock plan updated for your larger network!');else toast('Expansion requirements are not yet met.');break}
case 'upgrade':{if(set(G.upgrade(state,id)))toast('Upgrade installed.');break}
case 'ending':overlay='ending';renderModal();break;case 'review':overlay='';tab='finance';render();break;
}});
document.addEventListener('keydown',e=>{if(!inTownMap()||e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName||''))return;const dir={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down'}[e.key];if(dir){e.preventDefault();townStep(dir)}else if(e.key==='Enter'&&e.target?.tagName!=='BUTTON'){e.preventDefault();townEnter()}});
document.addEventListener('change',e=>{const t=e.target;if(['campaign-import','campaign-import-header'].includes(t.id)){importCampaign(t.files?.[0]);return}if(!canWrite())return;
 if(t.id==='campaignMode'){campaignMode=t.value;renderModal();return}
 if(t.id==='financeChoice'){finance=t.value;renderModal();return}
 if(t.id==='managerChoice'){manager=t.value;renderModal();return}
 if(t.id==='liveMarketProduct'){liveProduct=Number(t.value);updateLive();return}
 if(t.id==='liveMarketQuantity'){liveOrder=t.value;updateLive();return}
 if(t.id==='receiptView'){receiptView=t.value;renderModal();return}
 if(t.id==='pageView'){const r=RIBBONS.find(r=>r.id===tab);if(r?.views.some(x=>x[0]===t.value)){viewByTab[tab]=t.value;render();window.scrollTo({top:0,behavior:'auto'})}return}
 if(!state)return;if(t.matches('[data-order]'))set(G.amend(state,'order',Number(t.dataset.order),Number(t.value)||0));if(t.id==='marketing')set(G.amend(state,'marketing',0,Number(t.value)));if(t.id==='eventCheck')set(G.amend(state,'event',0,t.checked))});
document.addEventListener('input',e=>{if(e.target.id==='marketing')$('#marketingAmount').textContent=money(Number(e.target.value))});
function drawChart(){const c=$('#chart');if(!c)return;const ctx=c.getContext('2d'),w=c.width,h=c.height,rows=state.history;ctx.clearRect(0,0,w,h);const max=Math.max(1,...rows.map(r=>r.revenue)),min=Math.min(0,...rows.map(r=>r.operating)),span=max-min,base=h-20+min/span*(h-36);ctx.font='11px system-ui';ctx.strokeStyle='#d6dbd0';for(let i=0;i<=3;i++){let y=12+i*(h-32)/3;ctx.beginPath();ctx.moveTo(35,y);ctx.lineTo(w,y);ctx.stroke();ctx.fillStyle='#647a6d';ctx.fillText('$'+Math.round((max-i*span/3)/1000)+'k',1,y+4)}const width=(w-40)/16;rows.forEach((r,i)=>{const x=38+i*width;ctx.fillStyle='#49835b';let v=r.revenue/span*(h-32);ctx.fillRect(x,base-v,width*.42,v);ctx.fillStyle='#e7b443';v=r.operating/span*(h-32);ctx.fillRect(x+width*.44,Math.min(base,base-v),width*.4,Math.abs(v));ctx.fillStyle='#61796d';ctx.fillText(r.week,x,h-3)});}
function drawScene(live=false){let c=$('#scene');if(!c)return;const x=c.getContext('2d'),W=c.width,H=c.height;const rect=(a,b,w,h,col)=>{x.fillStyle=col;x.fillRect(a,b,w,h)},line=(a,b,c,d,col,w=2)=>{x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke()},poly=(pts,col)=>{x.fillStyle=col;x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath();x.fill()},text=(a,b,t,size,col)=>{x.fillStyle=col;x.font='900 '+size+'px system-ui';x.fillText(t,a,b)};
rect(0,0,W,H,'#b9d8c0');rect(0,0,W,66,'#b6dacf');rect(0,66,W,37,'#c6e2bd');x.fillStyle='#f9e7a2';x.beginPath();x.arc(509,31,19,0,7);x.fill();for(let i=0;i<5;i++){const a=32+i*113,b=24+(i%2)*13;rect(a,b,28,5,'#e8f0d5');rect(a+8,b-4,17,4,'#e8f0d5')};poly([[0,92],[88,44],[146,70],[220,40],[333,89],[380,55],[479,94],[600,59],[600,133],[0,133]],'#8bb59c');poly([[0,114],[130,78],[210,104],[318,70],[420,112],[490,90],[600,108],[600,153],[0,153]],'#71a17e');rect(0,112,W,47,'#779d56');for(let i=0;i<6;i++)poly([[0,116+i*6],[600,114+i*7],[600,116+i*7],[0,120+i*6]],i%2?'#b9be75':'#96ae68');rect(0,156,W,54,'#e5cf9e');rect(0,189,W,21,'#9bac9c');rect(0,187,W,2,'#879d8b');for(let i=0;i<12;i++)rect(6+i*54,199,24,2,'#dce2d3');
function tree(a,b){rect(a+10,b+15,6,35,'#775e3b');rect(a,b+6,26,25,'#477a51');rect(a+4,b,18,28,'#63965e');rect(a+13,b+6,17,17,'#568b53');for(let i=0;i<3;i++)rect(a+6+i*7,b+10+(i%2)*9,4,4,'#f5c653')};tree(32,104);tree(520,100);tree(562,106);
const N=state?.stores||1,showcase=(state?.rep||0)>=65,celebrated=(state?.rep||0)>=85;function shop(a,b,width,height,main){const top=b-height;rect(a-4,b-4,width+8,8,'#b2a479');rect(a,top+13,width,height-13,'#eaddbb');rect(a,top+13,7,height-13,'#cfbc90');rect(a+width-7,top+13,7,height-13,'#bfaf85');rect(a-6,top-6,width+12,18,celebrated?'#d4a441':'#285e46');rect(a-8,top+8,width+16,4,'#173e32');rect(a+8,top+18,width-16,20,'#f9f3dc');text(a+15,top+33,main?'YOUR.SHOP':'YOUR.SHOP',main?16:12,'#225a42');let aw=width-18;for(let j=0;j<Math.ceil(aw/13);j++){let off=j*13;rect(a+9+off,top+42,Math.min(13,aw-off),15,j%2?'#fff6db':showcase?'#4c9165':'#e9b941')};rect(a+8,top+57,width-16,4,'#947443');let door=width*.29;rect(a+width/2-door/2,top+62,door,b-top-62,'#3c594a');rect(a+width/2-door/2+3,top+65,door-6,b-top-69,'#93baa7');rect(a+width/2+door/2-6,top+78,3,5,'#f9d76d');for(let j of [a+9,a+width-width*.29-9]){rect(j,top+65,width*.29,24,'#466b58');rect(j+3,top+68,width*.29-6,18,'#a7cab5');rect(j+4,top+81,width*.29-8,4,'#e2b44b');rect(j+width*.145,top+67,2,20,'#648471');}rect(a+4,b-2,width-8,4,'#bfa786');
 if(state?.upgrades?.includes('cold')){rect(a+12,b-21,16,18,'#8ac7dc');rect(a+13,b-20,14,5,'#d9f6ff');text(a+15,b-8,'❄',8,'#245b72')}
 if(state?.upgrades?.includes('loyalty')){rect(a+width-25,top+22,18,14,'#c75c61');text(a+width-23,top+33,'♥',12,'#fff5dc')}
 if(showcase){for(const z of [a-2,a+width-15]){rect(z,b-10,17,13,'#a77840');rect(z-2,b-22,20,14,'#4f8851');rect(z+4,b-23,6,6,'#f7b848');rect(z+13,b-22,4,5,'#ed7c65')}}
 if(celebrated){rect(a+width/2-39,top-20,78,12,'#285e46');text(a+width/2-34,top-11,'LOCAL FAVORITE',8,'#fff7ce')}
 }
if(N===1)shop(175,176,245,124,true);else if(N===2){shop(102,176,195,119,true);shop(316,176,195,119,false)}else{shop(55,176,151,112,true);shop(221,176,151,112,false);shop(387,176,151,112,false)}
for(let i=0;i<3;i++){let a=16+i*26;rect(a,171,22,13,'#886946');rect(a+2,168,18,5,'#ad8755');for(let j=0;j<4;j++)rect(a+3+j*4,168+(j%2)*2,4,4,i===1?'#b6cc78':'#f1c44e')}
let count=live?0:state?Math.min(9,Math.max(3,Math.round(state.rep/12))):3;
for(let i=0;i<count;i++){let a=100+((i*91+31)%450),b=172+(i%3)*7,col=['#3a7465','#c88156','#e8b746','#6776a1','#b9737a'][i%5];rect(a,b-15,7,7,'#bd895e');rect(a-1,b-17,9,3,'#554b38');rect(a-2,b-8,11,8,col);rect(a,b,3,8,'#4d6656');rect(a+4,b,3,8,'#4d6656');rect(a+8,b-6,4,7,'#e2cc95')}
if(state?.liveVersion>=3){
 const event=G.eventFor(state).name;
 if(event==='Rainy forecast'){rect(0,0,W,H,'#536b8827');for(let j=0;j<24;j++){const a=(j*71+14)%580,b=(j*37+8)%145;line(a,b,a-5,b+13,'#d9edf0',1)}}
 if(event==='Community festival'||event==='Farmers market weekend'){line(45,36,555,47,'#71623f',2);for(let j=0;j<15;j++){const a=50+j*33,b=36+j*.72;poly([[a,b],[a+21,b],[a+10,b+17]],['#d86b53','#f2c454','#55987c','#76a9be'][j%4])}}
 }
 rect(466,175,20,10,'#727f56');rect(469,171,14,5,'#f4d76c');text(12,17,'SACRAMENTO VALLEY',8,'#436a50');
}
if(typeof setInterval==='function'){setInterval(liveTick,100);document.addEventListener('visibilitychange',()=>{if(document.hidden&&townWalking){cancelTownWalk();updateTownAvatar()}if(document.hidden&&state?.shift){livePaused=true;if(canWrite())save();updateLive()}})}
if(saveBlocked)saveWarning(corruptRaw!==null?'Saved campaign is invalid. Use recovery controls.':'Storage unavailable; progress is blocked.');
render();
