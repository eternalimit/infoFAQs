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
const TABS=[['factory','🏭','Factory'],['market','🐟','Supply'],['orders','📦','Orders'],['team','👷','Crew'],['money','💰','Money']];
const names=['You','Mina','Rosa','Eli'];
let state=null,tab='factory',selected=0,station='dock',modal='setup',finance='self',paused=true,speed=1,walking=false,walkToken=0,timer=0,lastTick=0,toastTimer=0;
try{const saved=JSON.parse(localStorage.getItem(SAVE));if(G.valid(saved)){state=saved;modal=state.status==='playing'?'':'end';station=state.crew[0]}}catch{}
function save(){try{if(state)localStorage.setItem(SAVE,JSON.stringify(state));else localStorage.removeItem(SAVE)}catch{toast('Device storage unavailable. Export your campaign.');}}
function archived(){try{return JSON.parse(localStorage.getItem(ARCHIVE))||[]}catch{return []}}
function archive(){if(!state)return;try{const a=archived();a.unshift({savedAt:Date.now(),campaign:state});localStorage.setItem(ARCHIVE,JSON.stringify(a.slice(0,20)))}catch{toast('Could not archive this campaign.');return false}return true}
function toast(t){const el=$('#toast');el.innerHTML='<div class="toast">'+t+'</div>';clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.innerHTML='',2200)}
function commit(next,message){if(!next)return false;state=next;save();render();if(message)toast(message);return true}
function btn(act,label,cls='btn',disabled=false,attrs=''){return '<button type="button" class="'+cls+'" data-act="'+act+'" '+attrs+(disabled?' disabled':'')+'>'+label+'</button>'}
function row(label,val){return '<div class="row"><span>'+label+'</span><b>'+val+'</b></div>'}
function qty(k){return state.inventory[k].qty}
function active(){return state.status==='playing'}
function activeShift(){return !!state.shift&&state.shift.tick<G.TICKS&&active()}
function orders(){return state.shift?state.shift.orders:G.demand(state)}
function goalText(){return '3 lines · 85 reputation · beat Dana’s operating profit'}
function hint(){const sh=state.shift,m=G.market(state);
 if(state.status!=='playing')return 'Campaign complete. Review your results.';
 if(!sh){if(!qty('tuna')||!qty('tins'))return 'Captain Rosa: tap the loading dock and stock both materials.';if(G.expand(state))return 'Mina: you can open another production line!';return m.event.line}
 if(sh.jam)return 'Mina: filler jam! Tap the flashing repair station.';
 if(sh.tick===G.TICKS)return 'IFFY: shift complete. Close the week to pay bills.';
 if(qty('sealed'))return 'Mina: inspect the sealed cans at QC.';
 if(qty('finished')&&G.sum(sh.remaining))return 'Eli: truck ready. Dispatch the finished cans!';
 if(!qty('tuna')||!qty('tins'))return 'Captain Rosa: we’re low on materials. Tap the loading dock.';
 return 'Dana: “Try to beat my price!” Your line is running.';
}
function board(){
 const sh=state.shift,running=activeShift()&&!paused&&(!sh.tick||sh.last.fill+sh.last.seal+sh.last.inspect>0),shipping=sh&&!paused&&sh.last.ship>0;
 const labels={dock:qty('tuna')+' fish',prep:qty('tuna')+' ready',fill:qty('wip')+' filled',seal:qty('sealed')+' sealed',jam:sh?.jam?'JAM!':'OK',inspect:qty('sealed')+' QA',dispatch:qty('finished')+' cans'};
 const workers=state.crew.map((k,i)=>{const a=STATION[k],offset=(i%2===1?-1:1)*Math.min(i,2)*2.5;return '<span class="worker '+(selected===i?'selected':'')+'" id="worker-'+i+'" style="left:'+(a.x+offset)+'%;top:'+(a.y-9-Math.floor(i/2)*3)+'%" title="'+names[i]+'">👷<small>'+names[i]+'</small></span>'}).join('');
 return '<div class="board-shell"><div class="board '+(running?'running ':'')+(shipping?'shipping':'')+'" aria-label="Interactive tuna cannery game board">'+
 '<span class="flow-can" style="left:42%;top:45%">🥫</span><span class="flow-can" style="left:68%;top:73%;animation-delay:.4s">🥫</span><span class="flow-can" style="left:51%;top:77%;animation-delay:.8s">🥫</span><span class="tuna-truck">🚚</span>'+
 Object.entries(STATION).map(([k,a])=>'<button type="button" class="hotspot '+(station===k?'active ':'')+(k==='jam'&&sh?.jam?'jammed':'')+'" style="left:'+a.x+'%;top:'+a.y+'%" data-act="station" data-id="'+k+'" aria-label="'+a.name+'"><span>'+a.icon+'</span>'+a.label+'<small>'+labels[k]+'</small></button>').join('')+workers+'</div><div class="board-caption"><span>Tap a station to move <strong>'+names[selected]+'</strong></span><span>'+Array.from({length:state.lines},(_,i)=>'⚙️'+(i+1)).join(' ')+' / 3 lines '+(sh?.jam?'· ⚠ JAM':'')+'</span></div></div>';
}
function crewPicker(){return '<div class="crew"><label>WORKER</label>'+state.crew.map((k,i)=>btn('worker','👷 '+names[i]+'<small>'+STATION[k].label+'</small>',''+(selected===i?'selected':''),false,'data-i="'+i+'"')).join('')+'</div>'}
function inventoryStrip(){return '<div class="stats">'+[['🐟','Tuna',qty('tuna')],['⚪','Cans',qty('tins')],['⚙️','Filled',qty('wip')],['🔍','QC',qty('sealed')],['🥫','Ready',qty('finished')]].map(([i,k,n])=>'<div><small>'+i+' '+k+'</small><b>'+num(n)+'</b></div>').join('')+'</div>'}
function supplies(){const m=G.market(state),q=G.quotePlan(state);return '<div class="inventory-pool">'+[['tuna','🐟 Tuna portions',m.tuna],['tins','⚪ Empty cans',m.tins]].map(([k,title,v])=>'<div><h3>'+title+'</h3><p>'+money(v.price)+'/unit · '+num(v.left)+' left</p><b>'+num(qty(k))+' on hand</b><div class="actions">'+btn('buy','+100','btn small',!v.left||state.cash<v.price,'data-id="'+k+'" data-q="100"')+btn('buy','+500','btn secondary small',!v.left||state.cash<v.price,'data-id="'+k+'" data-q="500"')+'</div></div>').join('')+'</div>'+(state.shift?'':'<div class="actions">'+btn('plan','📦 Stock recommended', 'btn gold',!q.tuna&&!q.tins)+'</div>')}
function stationPanel(){const a=STATION[station],sh=state.shift,at=state.crew[selected]===station;let body='';
 if(station==='dock')body=supplies();
 if(station==='prep'||station==='fill')body='<p>One tuna portion + one empty can = one filled can. Your worker increases filling capacity.</p><div class="actions">'+btn('boost','⚙️ Boost next cycle','btn gold',!activeShift()||!at||!!sh?.jam||sh?.boostTick===sh?.tick||sh?.tick>=G.TICKS-2)+'</div>';
 if(station==='seal')body='<p>'+num(qty('wip'))+' filled cans waiting. Assigned workers increase sealing capacity.</p><div class="actions">'+btn('inspect-go','Go to inspection','btn secondary')+'</div>';
 if(station==='jam')body='<p>'+(sh?.jam?'The line is jammed. Clear it before the next cycle.':'Machine ready. Service it before a shift to prevent jams.')+'</p><div class="actions">'+(sh?btn('clear','🔧 Clear jam','btn red',!sh.jam||!at||!activeShift()):btn('service','Service · $90','btn secondary',state.maintained||state.cash<9000))+'</div>';
 if(station==='inspect')body='<p>'+num(qty('sealed'))+' sealed cans awaiting quality inspection. Inspected cans become sellable.</p><div class="actions">'+btn('inspect','🔍 Inspect batch','btn gold',!activeShift()||!at||!qty('sealed')||sh?.inspectTick===sh?.tick)+'</div>';
 if(station==='dispatch')body='<p>'+num(qty('finished'))+' ready · '+num(sh?G.sum(sh.remaining):G.sum(orders()))+' ordered</p><div class="actions">'+btn('dispatch','🚚 Dispatch truck','btn gold',!activeShift()||!at||!qty('finished')||!G.sum(sh?.remaining||[])||sh?.rushTick===sh?.tick)+'</div>';
 return '<section class="card"><div class="station-head"><h2>'+a.icon+' '+a.name+'</h2><small>'+(walking?'Walking…':names[selected]+' assigned')+'</small></div>'+body+'</section>';
}
function factory(){return board()+crewPicker()+inventoryStrip()+stationPanel()}
function marketPage(){const m=G.market(state);return '<section class="card"><h2>Captain Rosa’s supply market</h2><p>'+m.event.line+'</p>'+row('Tuna catch',num(m.grossTuna))+row('Dana’s tuna allocation',num(m.rivalQty))+row('Your available tuna',num(m.tuna.left))+supplies()+'</section>'}
function ordersPage(){const d=orders(),sh=state.shift,m=G.market(state);return '<section class="card"><h2>Buyer orders</h2>'+row('Your price per can',money(state.price))+row('Dana’s price',money(m.rivalPrice))+'<div class="actions">'+btn('price','− $0.25','btn secondary',!!sh||state.price===G.PRICE_MIN,'data-d="-25"')+btn('price','+ $0.25','btn secondary',!!sh||state.price===G.PRICE_MAX,'data-d="25"')+'</div><p>Price changes before opening affect actual demand.</p>'+G.BUYERS.map((b,i)=>'<div class="row"><span>'+b.name+'</span><b>'+num(sh?sh.byBuyer[i]:0)+' / '+num(d[i])+'</b></div><div class="progress"><i style="width:'+Math.min(100,100*(sh?sh.byBuyer[i]:0)/Math.max(1,d[i]))+'%"></i></div>').join('')+'</section><section class="card"><h3>Rival: Dana’s Canning Co.</h3>'+row('Your career operating profit',money(state.totalProfit))+row('Dana',money(state.rivalProfit))+'</section>'}
function teamPage(){let next=G.expand(state);return '<section class="card"><h2>Factory crew</h2>'+row('Production lines',state.lines+'/3')+row('Base cans per pulse',G.capacity(state))+row('Weekly fixed costs',money(G.fixed(state)))+crewPicker()+'<div class="actions">'+btn('hire','Hire worker · $300','btn',!!state.shift||state.staff>=state.lines||state.cash<30000)+btn('release','Release','btn secondary',!!state.shift||!state.staff)+'</div></section><section class="card"><h2>Expand factory</h2><p>Line 2: week 3+, 60 reputation. Line 3: week 6+, 75 reputation. $2,200 plus $600 reserve.</p><div class="actions">'+btn('expand','🏭 Build line · $2,200','btn gold',!next)+'</div></section>'}
function moneyPage(){const r=state.history.slice().reverse();return '<section class="card"><h2>Factory ledger</h2>'+row('Cash',money(state.cash))+row('Raw & finished inventory',money(G.book(state)))+row('Debt',money(state.debt))+row('Operating profit',money(state.totalProfit))+row('Total sales',money(state.totalRevenue))+row('Finished cans produced',num(state.produced))+row('Cans shipped',num(state.sold))+'<div class="actions">'+btn('export','Export records','btn secondary')+'</div></section><section class="card"><h3>Weekly financial records</h3><div class="ledger"><table><thead><tr><th>Week</th><th>Sales</th><th>COGS</th><th>Fixed + other</th><th>Profit</th><th>Closing cash</th></tr></thead><tbody>'+r.map(x=>'<tr><td>'+x.week+'</td><td>'+money(x.revenue)+'</td><td>'+money(x.cogs)+'</td><td>'+money(x.bills+x.waste+x.hiring+x.maintenance)+'</td><td>'+money(x.operating)+'</td><td>'+money(x.closingCash)+'</td></tr>').join('')+'</tbody></table></div></section>'}
function hud(){const sh=state.shift;return '<div class="hud"><div><small>CASH</small><strong class="'+(state.cash<0?'negative':'')+'">'+money(state.cash)+'</strong></div><div><small>WEEK</small><strong>'+Math.min(state.week,G.WEEKS)+'/16</strong></div><div><small>REPUTATION</small><strong>'+state.rep+'/100</strong></div><div><small>SHIPPED</small><strong>'+num(sh?sh.sold:state.sold)+'</strong></div></div><div class="meter"><i style="width:'+(sh?100*sh.tick/G.TICKS:100*(state.week-1)/G.WEEKS)+'%"></i></div>'}
function renderBottom(){if(!state||!active()){$('#bottom').innerHTML='';return}const sh=state.shift;let action=sh?(sh.tick>=G.TICKS?btn('close-week','Close week','btn gold'):btn('pause',paused?'▶ Resume':'⏸ Pause','btn gold')):btn('start-shift','▶ Start shift','btn gold');let extra=sh&&sh.tick<G.TICKS?btn('speed',speed+'×','btn secondary'):'';$('#bottom').innerHTML='<div class="bottom"><div class="summary">'+(sh?'PULSE':'BUYER ORDERS')+'<strong>'+(sh?sh.tick+'/'+G.TICKS:num(G.sum(orders())))+'</strong></div>'+action+extra+'</div>'}
function renderModal(){
 if(!modal){$('#modal').innerHTML='';return}let content='';
 if(modal==='setup'){content='<img class="hero" src="cannery.webp" alt="Your tuna cannery production floor"><h2>Run the cannery.</h2><p>Stock. Produce. Ship. Beat Dana.</p><label for="finance">Financing</label><select id="finance">'+G.FINANCE.map(f=>'<option value="'+f.id+'" '+(finance===f.id?'selected':'')+'>'+f.name+' · '+money(f.cash)+' cash</option>').join('')+'</select><p>Lease and setup paid. Start with one line and one worker.</p><div class="actions">'+btn('start-game','🏭 Start my factory','btn gold')+'</div>'+archived().map((a,i)=>'<div class="row"><span>Saved campaign · week '+Math.min(a.campaign.week,16)+'</span>'+btn('restore','Restore','btn secondary small',false,'data-i="'+i+'"')+'</div>').join('')}
 if(modal==='help')content='<h2>Run the factory</h2><ol class="guide"><li><b>Dock:</b> buy tuna and cans.</li><li><b>Floor:</b> tap stations to move workers. Fill, seal, inspect.</li><li><b>Truck:</b> dispatch finished orders. Clear jams quickly.</li></ol><p><b>Win by week 16:</b> '+goalText()+'. Negative cash at closing means bankruptcy.</p><div class="actions">'+btn('dismiss','Back to factory','btn gold')+'</div>';
 if(modal==='new')content='<h2>Start a new campaign?</h2><p>Your current factory will be archived.</p><div class="actions">'+btn('new-confirm','New factory','btn gold')+btn('dismiss','Keep playing','btn secondary')+'</div>';
 if(modal==='receipt'){const r=state.history.at(-1);content='<h2>Week '+r.week+' complete</h2><p>'+num(r.sold)+' cans dispatched · '+r.rep+' reputation</p>'+row('Sales',money(r.revenue))+row('Operating profit',money(r.operating))+row('Closing cash',money(r.closingCash))+row('Dana’s profit',money(r.rival.operating))+'<div class="actions">'+btn('dismiss','Plan week '+state.week,'btn gold')+'</div>'}
 if(modal==='end')content='<h2>'+(state.status==='won'?'🏆 Cannery champion!':state.status==='bankrupt'?'The cannery is bankrupt.':'Campaign finished.')+'</h2>'+row('Production lines',state.lines+'/3')+row('Reputation',state.rep+'/100')+row('Your operating profit',money(state.totalProfit))+row('Dana’s profit',money(state.rivalProfit))+'<div class="actions">'+btn('new-confirm','New campaign','btn gold')+btn('dismiss','Review records','btn secondary')+'</div>';
 $('#modal').innerHTML='<div class="modal"><section class="dialog" role="dialog" aria-modal="true" aria-label="'+modal+'"><nav><a href="/">InfoFAQs Home</a>'+(modal==='setup'?'':btn('dismiss','Close','btn secondary small'))+'</nav>'+content+'</section></div>';
}
function render(){
 if(!state){$('#app').innerHTML='<section class="card"><h2>YOUR.FACTORY</h2><p>Your factory is waiting.</p></section>';renderBottom();renderModal();return}
 $('#app').innerHTML=hud()+'<div class="hint" aria-live="polite"><span>👻</span><p><strong>The Invisible Hand</strong> · '+hint()+'</p></div>'+
 '<nav class="nav" aria-label="Factory areas">'+TABS.map(([id,icon,n])=>btn('tab','<span>'+icon+'</span>'+n,tab===id?'active':'',false,'data-id="'+id+'"')).join('')+'</nav><div class="tab-panel">'+(tab==='factory'?factory():tab==='market'?marketPage():tab==='orders'?ordersPage():tab==='team'?teamPage():moneyPage())+'</div><p class="foot">© 2026 Richard Nathan Stein. All rights reserved. Your Company Incorporated. Fictional game economy.</p>';
 renderBottom();renderModal();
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
function exportRecords(){const url=URL.createObjectURL(new Blob([JSON.stringify({campaign:state,archives:archived()},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='YOUR-FACTORY-cannery-records.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
document.addEventListener('change',e=>{if(e.target.id==='finance')finance=e.target.value});
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const a=b.dataset.act,k=b.dataset.id,i=Number(b.dataset.i),d=Number(b.dataset.d),q=Number(b.dataset.q);
 if(a==='help'){paused=true;modal='help';cancelWalk();render();return}
 if(a==='new'){paused=true;modal=state?'new':'setup';cancelWalk();render();return}
 if(a==='dismiss'){modal=state?'':'setup';if(state&&!active())tab='money';render();return}
 if(a==='start-game'){state=G.create(finance);selected=0;station='dock';tab='factory';modal='';paused=true;save();render();return}
 if(a==='new-confirm'){if(state&&archive()===false)return;cancelWalk();state=null;selected=0;station='dock';tab='factory';modal='setup';paused=true;save();render();return}
 if(a==='restore'){const data=archived()[i]?.campaign;if(G.valid(data)){state=data;selected=0;station=state.crew[0];paused=true;modal=active()?'':'end';tab='factory';save();render()}return}
 if(!state||!active()&&a!=='tab'&&a!=='export')return;
 if(a==='tab'){cancelWalk();tab=k;render();return}
 if(a==='worker'){cancelWalk();selected=i;station=state.crew[i];render();return}
 if(a==='station'){moveTo(k);return}
 if(a==='inspect-go'){moveTo('inspect');return}
 if(a==='plan'){commit(G.plan(state),'Materials delivered.');return}
 if(a==='buy'){commit(G.buy(state,k,q),'Delivery unloaded.');return}
 if(a==='price'){commit(G.price(state,d));return}
 if(a==='hire'){commit(G.hire(state),'Crew member hired.');return}
 if(a==='release'){const n=G.release(state);if(n){selected=Math.min(selected,n.crew.length-1);station=n.crew[selected];commit(n)}return}
 if(a==='expand'){commit(G.expand(state),'New production line opened!');return}
 if(a==='service'){commit(G.service(state),'Machines serviced.');return}
 if(a==='start-shift'){if(!qty('tuna')||!qty('tins')){toast('Stock tuna and empty cans at the loading dock first.');tab='factory';moveTo('dock');render();return}const n=G.start(state);if(n){paused=false;lastTick=Date.now();tab='factory';commit(n)}return}
 if(a==='pause'){paused=!paused;lastTick=Date.now();render();return}
 if(a==='speed'){speed=speed===1?2:1;lastTick=Date.now();render();return}
 if(a==='boost'){commit(G.boost(state,selected),'Next filling cycle boosted.');return}
 if(a==='clear'){commit(G.clearJam(state,selected),'Jam cleared!');return}
 if(a==='inspect'){commit(G.inspect(state,selected),'Batch inspected.');return}
 if(a==='dispatch'){commit(G.rush(state,selected),'Truck dispatched!');return}
 if(a==='close-week'){const n=G.close(state);if(n){paused=true;modal=n.status==='playing'?'receipt':'end';commit(n)}return}
 if(a==='export'){exportRecords();return}
});
setInterval(()=>{if(!state||paused||modal||document.hidden||walking||!activeShift())return;const now=Date.now();if(now-lastTick<1500/speed)return;lastTick=now;const n=G.tick(state);if(n){if(n.shift.tick===G.TICKS)paused=true;commit(n)}},150);
render();
