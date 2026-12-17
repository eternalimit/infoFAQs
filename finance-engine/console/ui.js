'use strict';
(()=>{
const {workflow,expenses,replenishment,sha256,baseline}=window.YCI;
const storageKey='yci-console-001',ws=document.getElementById('workspace'),notice=document.getElementById('notice'),saveStatus=document.getElementById('save-state');
let state,receipt,tab='overview',kind='sale',historyOpen=false,storageOK=true,blocked=false,storedValue=null,policy={reorderPoint:2,targetStock:5,unitCost:150},prefill=null;
const esc=x=>String(x??'').replace(/[&<>"']/g,z=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]));
const dollars=x=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(x===0?0:x/100);
const count=x=>new Intl.NumberFormat('en-US').format(x);
const money=x=>{const m=/^(\d+)(?:\.(\d{1,2}))?$/.exec(String(x).trim());if(!m)throw Error('Enter a dollar amount with at most two decimal places');const n=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));if(!Number.isSafeInteger(n)||n<=0)throw Error('Amount must be positive');return n};
const whole=x=>{if(!/^\d+$/.test(String(x)))throw Error('Enter a whole quantity');const n=Number(x);if(!Number.isSafeInteger(n))throw Error('Quantity is too large');return n};
const copy=x=>JSON.parse(JSON.stringify(x));
const envelope=s=>({checksum:sha256(JSON.stringify(s)),state:s});
function verify(e){
 if(!e||e.checksum!==sha256(JSON.stringify(e.state)))throw Error('State checksum mismatch');
 const a=e.state,b=baseline.state;
 if(JSON.stringify(a.order)!==JSON.stringify(b.order)||!Array.isArray(a.steps)||a.steps.length<b.steps.length||JSON.stringify(a.steps.slice(0,b.steps.length))!==JSON.stringify(b.steps))throw Error('State does not descend from the verified YCI starting point');
 return workflow.replay(a);
}
function load(){
 const b=copy(baseline);
 state=b.state;receipt=verify(b);
 try{storedValue=localStorage.getItem(storageKey);if(storedValue){const e=JSON.parse(storedValue);receipt=verify(e);state=e.state}}
 catch(e){
  if(storedValue){blocked=true;message('Saved state could not be read. Export it from this browser before resetting, or import a valid backup: '+e.message,true)}
  else{storageOK=false;message('Browser storage is unavailable. Export your state to keep progress.',true)}
 }
}
function message(s,error=false){notice.textContent=s;notice.hidden=false;notice.className='notice'+(error?' error':'')}
function save(next,nextReceipt,replace=false){
 const text=JSON.stringify(envelope(next));
 if(storageOK){
  let current;
  try{current=localStorage.getItem(storageKey)}catch(e){storageOK=false}
  if(storageOK&&!replace&&current!==storedValue)throw Error('State changed in another browser tab. Reload before continuing.');
  if(storageOK){try{localStorage.setItem(storageKey,text);storedValue=text}catch(e){storageOK=false}}
 }
 state=next;receipt=nextReceipt;blocked=false;
}
function commit(step,label){
 if(blocked)throw Error('Resolve the invalid saved state in settings first');
 const result=workflow.transition(state,step);
 save(result.next,result.receipt);
 message(label+(storageOK?' · saved locally':' · not saved; export state'));
 render();
}
function lists(){
 const out=[];
 for(const o of receipt.sales?.orders||[])out.push({...o,kind:'sale',label:'Sales order'});
 for(const o of receipt.replenishment?.orders||[])out.push({...o,kind:'purchase',label:'Purchase order'});
 for(const o of receipt.expenses?.orders||[])out.push({...o,kind:'expense',label:'Expense'});
 return out;
}
const terminal=o=>['CANCELLED','FULFILLED','STORED','PAID'].includes(o.status);
const statuses={AWAITING_APPROVAL:'Needs approval',APPROVED:'Approved',RECEIVED:'Received · inspect',QC_PASSED:'QC passed',QC_HOLD:'QC hold',STORED:'Stored',CANCELLED:'Cancelled',FULFILLED:'Fulfilled',PAID:'Paid'};
const status=o=>'<span class="chip '+(o.status==='QC_HOLD'?'fail':o.status==='AWAITING_APPROVAL'||o.status==='RECEIVED'?'wait':terminal(o)&&o.status!=='CANCELLED'?'ok':'')+'">'+esc(statuses[o.status]||o.status)+'</span>';
const row=(label,value,cls='')=>'<tr><td>'+esc(label)+'</td><td class="'+cls+'">'+esc(value)+'</td></tr>';
const button=(label,action,id,kind,primary=true)=>'<button class="'+(primary?'primary':'secondary')+'" data-action="'+action+'" data-id="'+esc(id)+'" data-kind="'+kind+'">'+label+'</button>';
const jump=(label,sub,kind)=>'<button class="jump" data-action="new" data-kind="'+kind+'"><strong>'+label+'</strong><span>'+sub+'</span></button>';
function metric(label,value,sub,cls=''){return '<div class="metric"><div class="label">'+label+'</div><strong class="'+cls+'">'+value+'</strong><small>'+sub+'</small></div>'}
function panel(title,body,extra=''){return '<section class="panel"><div class="panel-head"><h2>'+title+'</h2>'+extra+'</div>'+body+'</section>'}
function plan(){return replenishment.plan(receipt,policy)}
function actions(){return '<div class="actions">'+jump('New sale','Fulfill an order','sale')+jump('Replenish','Buy inventory','purchase')+jump('New expense','Record overhead','expense')+'</div>'}
function overview(){
 const f=expenses.financials(receipt),s=receipt.statements,avail=receipt.sales?.available??receipt.stored.qty,active=lists().filter(o=>!terminal(o)),p=plan();
 const denom=Math.max(s.revenue,s.cogs+s.expenses+Math.max(0,s.net),1),seg=(n,c)=>'<span class="'+c+'" style="width:'+Math.max(0,n/denom*100)+'%"></span>';
 const income='<table class="statement">'+row('Revenue',dollars(s.revenue))+row('Cost of goods sold','−'+dollars(s.cogs))+row('Gross profit',dollars(f.grossProfit))+row('Operating expenses','−'+dollars(s.expenses))+row('Net income',dollars(s.net),s.net>=0?'positive':'negative')+'</table><div class="bar" aria-label="Revenue breakdown">'+seg(s.cogs,'cost')+seg(s.expenses,'overhead')+seg(Math.max(0,s.net),'profit')+'</div><div class="legend"><span><i style="background:#8aa09b"></i>COGS</span><span><i style="background:#e1b85f"></i>Overhead</span><span><i style="background:#25856a"></i>Profit</span></div>';
 const recommend=p.decision==='REQUEST_PURCHASE'?'Request '+count(p.proposedQty)+' units for '+dollars(p.proposedCost):p.decision==='AWAIT_INBOUND'?'Wait for incoming stock':p.decision==='REVIEW_QC'?'Review held inventory':p.decision==='HOLD_CASH'?'Hold cash: insufficient funds':'Hold stock: no reorder needed';
 const manager='<div class="inline-stat"><span>Manager recommendation</span><span class="chip '+(p.requiresApproval?'wait':'ok')+'">'+(p.requiresApproval?'Review':'Monitor')+'</span></div><h3 style="margin:12px 0">'+esc(recommend)+'</h3><p class="sub">Available '+count(p.available)+' · inbound '+count(p.inbound)+' · target '+count(p.targetStock)+'</p>'+(p.requiresApproval?'<button class="primary" style="margin-top:14px" data-action="plan-purchase">Draft purchase</button>':'')+'<button class="quiet" style="margin:14px 0 0 6px" data-tab="inventory">View inventory</button>';
 return '<div class="metrics">'+metric('Cash',dollars(s.cash),'Uncommitted '+dollars(f.uncommittedCash))+metric('Net income',dollars(s.net),s.revenue?'Net margin '+(100*s.net/s.revenue).toFixed(1)+'%':'No revenue',s.net>=0?'positive':'negative')+metric('Inventory',dollars(s.inventory),count(avail)+(avail===1?' sellable unit':' sellable units'))+metric('Equity',dollars(s.equity),'Opening capital '+dollars(state.order.openingCash))+'</div>'+actions()+'<div class="two">'+panel('Income statement',income,'<span class="chip '+(s.net>=0?'ok':'fail')+'">'+f.result+'</span>')+'<div class="stack">'+panel('Manager',manager)+panel('Work queue',active.length?'<p class="sub">'+active.length+' open assignment'+(active.length===1?'':'s')+'</p><button class="primary" style="margin-top:12px" data-tab="work">Review assignments</button>':'<p class="sub">No open assignments.</p><button class="secondary" style="margin-top:12px" data-tab="operate">Start an assignment</button>')+'</div></div>';
}
function operate(){
 const avail=receipt.sales?.available??receipt.stored.qty,defaultQty=prefill?.qty??(kind==='sale'?1:3),defaultPrice=prefill?.price??(kind==='sale'?'2.50':'1.50');
 const form=kind==='sale'?'<div class="form-grid"><label>Quantity<input name="qty" type="number" min="1" required value="'+defaultQty+'"></label><label>Unit price ($)<input name="price" inputmode="decimal" required value="'+esc(defaultPrice)+'"></label></div><p class="sub">'+count(avail)+' units available. Approved sales reserve stock.</p>':kind==='purchase'?'<div class="form-grid"><label>Quantity<input name="qty" type="number" min="1" required value="'+defaultQty+'"></label><label>Unit cost ($)<input name="price" inputmode="decimal" required value="'+esc(defaultPrice)+'"></label></div><p class="sub">Receiving and quality inspection are required before stock becomes sellable.</p>':'<label>Category<select name="category">'+['rent','labor','utilities','marketing','shipping','maintenance','other'].map(c=>'<option value="'+c+'">'+c[0].toUpperCase()+c.slice(1)+'</option>').join('')+'</select></label><label>Reference<input name="reference" required maxlength="80" placeholder="E.g. UTIL-003"></label><label>Amount ($)<input name="amount" inputmode="decimal" required value="0.50"></label>';
 return '<div class="two">'+panel('New assignment','<div class="segments">'+['sale','purchase','expense'].map(k=>'<button type="button" class="'+(kind===k?'active':'')+'" data-kind="'+k+'" data-action="type">'+({sale:'Sale',purchase:'Purchase',expense:'Expense'}[k])+'</button>').join('')+'</div><form id="assignment" class="fields">'+form+'<button class="primary" type="submit">Create '+kind+' order</button></form>')+panel('Company controls','<div class="inline-stat"><span>Sellable stock</span><strong>'+count(avail)+'</strong></div><div class="inline-stat"><span>Uncommitted cash</span><strong>'+dollars(expenses.financials(receipt).uncommittedCash)+'</strong></div><div class="inline-stat"><span>Approval</span><span class="chip wait">Required</span></div><p class="sub" style="margin-top:14px">Creating an order does not move cash or inventory. Review and approve it in the work queue.</p>')+'</div>';
}
function card(o,readonly=false){
 const id=esc(o.id),k=o.kind;
 const detail=k==='expense'?esc(o.category)+' · '+esc(o.reference):count(o.qty)+(o.qty===1?' unit · ':' units · ')+dollars(o.unitPrice??o.unitCost)+' each';
 let controls='';
 if(!readonly){
  if(o.status==='AWAITING_APPROVAL')controls=button('Approve','approve',id,k)+button('Cancel','cancel',id,k,false);
  else if(o.status==='APPROVED')controls=button(k==='sale'?'Fulfill sale':k==='purchase'?'Receive stock':'Pay expense','execute',id,k)+button('Cancel','cancel',id,k,false);
  else if(o.status==='RECEIVED')controls='<label>Accepted <input type="number" min="0" max="'+o.qty+'" value="'+o.qty+'" aria-label="Accepted quantity" class="qc-qty"></label>'+button('Inspect','inspect',id,k);
  else if(o.status==='QC_PASSED')controls=button('Move to storage','store',id,k);
  else if(o.status==='QC_HOLD')controls='<span class="chip fail">Held for manager review</span>';
 }
 return '<article class="work-card"><div class="work-top"><div><h3>'+o.label+'</h3><small>'+id+'</small></div>'+status(o)+'</div><div class="work-body"><span>'+detail+'</span><strong class="numbers">'+dollars(o.amount)+'</strong></div>'+(controls?'<div class="work-actions">'+controls+'</div>':'')+'</article>';
}
function work(){
 const items=lists(),active=items.filter(o=>!terminal(o)),closed=items.filter(terminal).reverse();
 return '<div class="two">'+panel('Open assignments',active.length?active.map(o=>card(o)).join(''):'<div class="empty">No pending work. Create a new assignment to continue.</div>','<span class="chip">'+active.length+' open</span>')+panel('Completed and cancelled','<button class="secondary" data-action="toggle-history">'+(historyOpen?'Hide':'Show')+' '+closed.length+' records</button>'+(historyOpen?'<div style="margin-top:12px">'+closed.map(o=>card(o,true)).join('')+'</div>':''))+'</div>';
}
function inventory(){
 const p=plan(),s=receipt.stored,available=receipt.sales?.available??s.qty,reserved=receipt.sales?.reserved??0;
 const planText={REQUEST_PURCHASE:'Request replenishment',AWAIT_INBOUND:'Wait for incoming stock',REVIEW_QC:'Review held stock',HOLD_CASH:'No uncommitted cash',HOLD_STOCK:'Stock level sufficient'}[p.decision];
 return '<div class="two">'+panel('Stock position','<div class="product"><div class="product-icon">'+esc(state.order.sku.slice(0,2).toUpperCase())+'</div><div><h3>'+esc(state.order.sku[0].toUpperCase()+state.order.sku.slice(1))+'</h3><div class="stock-num">'+count(s.qty)+' <small style="font-size:14px">units</small></div></div></div><div class="inline-stat"><span>Available to sell</span><strong>'+count(available)+'</strong></div><div class="inline-stat"><span>Reserved</span><strong>'+count(reserved)+'</strong></div><div class="inline-stat"><span>Incoming</span><strong>'+count(p.inbound)+'</strong></div><div class="inline-stat"><span>QC hold</span><strong>'+count(p.held)+'</strong></div><div class="inline-stat"><span>Stored book value</span><strong>'+dollars(s.cost)+'</strong></div><div class="inline-stat"><span>Average cost</span><strong>'+(s.qty?dollars(s.cost/s.qty):'—')+'</strong></div>')+panel('Replenishment policy','<form class="fields" id="policy"><div class="form-grid"><label>Reorder at<input name="point" type="number" min="0" value="'+policy.reorderPoint+'" required></label><label>Target stock<input name="target" type="number" min="1" value="'+policy.targetStock+'" required></label></div><label>Assumed unit cost ($)<input name="cost" value="'+(policy.unitCost/100).toFixed(2)+'" inputmode="decimal" required></label><button class="secondary">Update policy</button></form><div style="margin-top:16px"><h3>'+planText+'</h3><p class="sub">'+count(p.proposedQty)+' proposed units · '+dollars(p.proposedCost)+' · '+dollars(p.uncommittedCash)+' uncommitted cash</p>'+(p.requiresApproval?'<button class="primary" style="margin-top:12px" data-action="plan-purchase">Draft recommended purchase</button>':'')+'</div>')+'</div>';
}
function ledger(){
 const f=expenses.financials(receipt),s=receipt.statements;
 const names={fund:'Capital contribution',buy:'Inventory purchase',produce:'Inventory transfer',sell:'Sales fulfillment',expense:'Operating expense'};
 const entries=[...receipt.journal].reverse().map(j=>'<details class="ledger-entry"><summary><span class="event-title">'+esc(names[j.event.type]||j.event.type)+'<small>'+esc(j.event.id)+'</small></span><span>'+dollars(j.event.amount||0)+'</span></summary>'+(j.lines.length?'<table><thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>'+j.lines.map(l=>'<tr><td>'+esc(l.account)+'</td><td>'+dollars(l.debit)+'</td><td>'+dollars(l.credit)+'</td></tr>').join('')+'</tbody></table>':'<p class="sub">Internal inventory transfer — no GL amount.</p>')+'</details>').join('');
 return '<div class="two">'+panel('Balance sheet','<table class="statement">'+row('Cash',dollars(s.cash))+row('Inventory',dollars(s.inventory))+row('Equipment',dollars(s.equipment))+row('Assets',dollars(s.assets))+row('Liabilities',dollars(s.liabilities))+row('Equity',dollars(s.equity))+'</table><div class="inline-stat"><span>Ledger reconciles</span><span class="chip ok">'+(s.balanced?'Balanced':'Unbalanced')+'</span></div><div class="inline-stat"><span>Committed cash</span><strong>'+dollars(f.committedCash)+'</strong></div>')+panel('Transaction journal',entries,'<span class="chip">'+receipt.journal.length+' entries</span>')+'</div>';
}
const titles={overview:'Company overview',operate:'Operate',work:'Work queue',inventory:'Inventory',ledger:'Ledger'};
function render(){
 document.getElementById('page-title').textContent=titles[tab];document.querySelectorAll('.nav').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 const n=lists().filter(o=>!terminal(o)).length;document.getElementById('queue-count').textContent=n||'';
 saveStatus.textContent=blocked?'Saved state blocked':storageOK?'Browser-local state':'Not persisted · export required';
 ws.innerHTML=blocked?'<section class="panel"><h2>Saved state needs attention</h2><p>Use workspace settings to import a valid backup or reset. No new orders will be accepted.</p><button class="primary" data-action="settings" style="margin-top:12px">Open settings</button></section>':({overview,operate,work,inventory,ledger}[tab])();
}
function nav(t){tab=t;render();window.scrollTo({top:0,behavior:'instant'})}
function exportState(){
 const value=blocked&&storedValue?storedValue:JSON.stringify(envelope(state),null,2)+'\n';
 const url=URL.createObjectURL(new Blob([value],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='YCI-company-state.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const a=b.dataset.action,k=b.dataset.kind,id=b.dataset.id;
 if(b.dataset.tab){nav(b.dataset.tab);return}
 if(!a)return;
 try{
 if(a==='settings'){document.getElementById('settings').showModal();return}
 if(a==='export'){exportState();return}
 if(a==='reset'){if(confirm('Reset this browser to the verified starting company? Export first to keep your work.')){const v=verify(baseline);save(copy(baseline.state),v,true);document.getElementById('settings').close();message('Verified starting state restored');nav('overview')}return}
 if(a==='new'||a==='type'){kind=k;prefill=null;nav('operate');return}
 if(a==='plan-purchase'){const p=plan();if(!p.requiresApproval)throw Error('Manager has no purchase recommendation');kind='purchase';prefill={qty:p.proposedQty,price:(p.unitCost/100).toFixed(2)};nav('operate');return}
 if(a==='toggle-history'){historyOpen=!historyOpen;render();return}
 const o=lists().find(x=>x.kind===k&&x.id===id);if(!o)throw Error('Order not found');
 const suffix={sale:'sale',purchase:'purchase',expense:'expense'}[k];
 let step;
 if(a==='approve')step={action:'approve-'+suffix,id,fingerprint:o.fingerprint,approver:'SIMULATION-OWNER'};
 else if(a==='cancel')step={action:'cancel-'+suffix,id};
 else if(a==='execute')step={action:{sale:'fulfill-sale',purchase:'receive-purchase',expense:'pay-expense'}[k],id};
 else if(a==='inspect')step={action:'inspect-purchase',id,accepted:whole(b.closest('.work-card').querySelector('.qc-qty').value)};
 else if(a==='store')step={action:'store-purchase',id};
 else return;
 commit(step,({approve:'Approved',cancel:'Cancelled',execute:{sale:'Sale fulfilled',purchase:'Stock received',expense:'Expense paid'}[k],inspect:'Inspection recorded',store:'Moved to stock'})[a]+' · '+id);
 }catch(err){message(err.message,true)}
});
document.addEventListener('submit',e=>{
 if(!['assignment','policy'].includes(e.target.id))return;e.preventDefault();
 try{
 const data=new FormData(e.target);
 if(e.target.id==='policy'){const next={reorderPoint:whole(data.get('point')),targetStock:whole(data.get('target')),unitCost:money(data.get('cost'))};replenishment.plan(receipt,next);policy=next;message('Manager policy updated');render();return}
 const id='CONSOLE-'+kind.toUpperCase()+'-'+String(state.steps.length+1).padStart(4,'0');
 const order=kind==='expense'?{id,reference:String(data.get('reference')).trim(),category:data.get('category'),amount:money(data.get('amount'))}:kind==='sale'?{id,qty:whole(data.get('qty')),unitPrice:money(data.get('price'))}:{id,qty:whole(data.get('qty')),unitCost:money(data.get('price'))};
 commit({action:kind==='sale'?'sales-order':kind==='purchase'?'purchase-order':'expense-order',order},'Assignment created · '+id);prefill=null;nav('work');
 }catch(err){message(err.message,true)}
});
document.getElementById('state-file').addEventListener('change',async e=>{
 try{const file=e.target.files[0];if(!file)return;if(file.size>2000000)throw Error('State file is too large');const parsed=JSON.parse(await file.text()),r=verify(parsed);if(!confirm('Replace current browser simulation with this valid saved state?'))return;save(parsed.state,r,true);document.getElementById('settings').close();message('State imported and reconciled');nav('overview')}catch(err){message(err.message,true)}finally{e.target.value=''}
});
load();render();
})();
