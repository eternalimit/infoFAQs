'use strict';
(()=>{
const C=window.Customer,Y=window.YCI,view=document.getElementById('view'),notice=document.getElementById('notice'),dialog=document.getElementById('dialog'),form=document.getElementById('dialog-form');
const today=new Date().toLocaleDateString('en-CA'),day=/^\d{4}-\d{2}-\d{2}$/.test(today)?today:new Date().toISOString().slice(0,10);
const esc=x=>String(x??'').replace(/[&<>"']/g,z=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]));
const money=x=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(x/100);
const shortDate=x=>new Date(x+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
let crm,crmRaw=null,company=null,companyRaw=null,storageOK=true,blocked=false,companyError='',tab='overview',filter='All',modalType='',modalId=null;
const title={overview:'Sales overview',pipeline:'Sales pipeline',accounts:'Customers',activities:'Follow-ups',orders:'Customer orders',team:'Sales team'};
const badge=(s)=>'<span class="badge '+(['Fulfilled','Approved','Won'].includes(s)?'good':['Lost','Cancelled','Order missing'].includes(s)?'bad':['Negotiation','Handoff pending'].includes(s)?'warn':'')+'">'+esc(s)+'</span>';
const btn=(label,a,id='',cls='secondary')=>'<button class="'+cls+'" data-action="'+a+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+esc(label)+'</button>';
const panel=(label,body,action='')=>'<section class="panel"><div class="panel-head"><h2>'+esc(label)+'</h2>'+action+'</div>'+body+'</section>';
const acc=id=>crm.accounts.find(a=>a.id===id);
const deal=id=>crm.deals.find(d=>d.id===id);
const receipt=()=>company?.receipt;
const status=d=>company?C.status(d,receipt()):d.submission?'Order unavailable':d.stage;
function msg(text,error=false){notice.textContent=text;notice.className='notice'+(error?' error':'');notice.hidden=false}
function readCompany(){try{companyRaw=localStorage.getItem(C.COMPANY_KEY);company=C.verifyCompany(companyRaw,Y);companyError=''}catch(e){company=null;companyError=e.message}}
function load(){try{
 crmRaw=localStorage.getItem(C.CUSTOMER_KEY);
 crm=crmRaw===null?C.seed(day):C.validate(JSON.parse(crmRaw));
 if(crmRaw===null){const raw=JSON.stringify(crm);localStorage.setItem(C.CUSTOMER_KEY,raw);crmRaw=raw}
 }catch(e){blocked=true;storageOK=false;crm=C.seed(day);msg('Customer records could not be loaded. Changes are disabled: '+e.message,true)}
 readCompany();if(companyError)msg('Company records could not be reconciled. Order handoff is disabled: '+companyError,true)}
function save(next){if(blocked||!storageOK)throw Error('Customer workspace is not writable');C.validate(next);if(localStorage.getItem(C.CUSTOMER_KEY)!==crmRaw)throw Error('Customer records changed in another tab. Refresh before continuing.');const s=JSON.stringify(next);localStorage.setItem(C.CUSTOMER_KEY,s);crm=next;crmRaw=s}
function refresh(){try{if(blocked)return;const raw=localStorage.getItem(C.CUSTOMER_KEY);if(raw!==crmRaw){if(raw===null)throw Error('Customer records were removed. Reload to start again.');crm=C.validate(JSON.parse(raw));crmRaw=raw}readCompany();render()}catch(e){blocked=true;msg(e.message,true);render()}}
function win(id){if(!company)throw Error('Company records are unavailable');if(blocked)throw Error('Customer workspace is not writable');
 const currentRaw=localStorage.getItem(C.COMPANY_KEY),current=C.verifyCompany(currentRaw,Y);
 save(C.prepareWin(crm,id,current.receipt));
 const result=C.handoff(crm,id,current.state,Y);
 if(result.created){if(localStorage.getItem(C.COMPANY_KEY)!==currentRaw)throw Error('Company records changed. Refresh and retry the pending handoff.');localStorage.setItem(C.COMPANY_KEY,C.envelope(result.state,Y))}
 readCompany();
 save(result.crm);msg(result.created?'Customer order '+C.orderId(deal(id))+' sent to YOUR.MANAGER for approval.':'Customer order already exists; handoff reconciled.');render()
}
const stats=()=>company?C.stats(crm,receipt()):null;
function metric(label,n,sub){return '<div class="metric"><small>'+esc(label)+'</small><strong>'+esc(n)+'</strong><div class="sub">'+esc(sub)+'</div></div>'}
function openDeals(){return crm.deals.filter(d=>C.STAGES.includes(status(d)))}
function taskRows(tasks){return tasks.length?'<div class="tasks">'+tasks.map(t=>{const d=deal(t.dealId);return '<div class="list-row"><span class="task-dot '+(t.done?'done':'')+'"></span><div><strong>'+esc(t.subject)+'</strong><small>'+esc(acc(d.accountId).name)+' · '+shortDate(t.due)+(t.due<day&&!t.done?' · Overdue':'')+'</small></div>'+(t.done?badge('Completed'):btn('Complete','complete-task',t.id))+'</div>'}).join('')+'</div>':'<p class="empty">No follow-ups due.</p>'}
function overview(){const s=stats(),open=openDeals(),due=crm.tasks.filter(x=>!x.done).sort((a,b)=>a.due.localeCompare(b.due));
 const m=s?metric('Open pipeline',money(s.open),open.length+' open opportunities')+metric('Weighted forecast',money(s.weighted),'Based on current sales stages')+metric('Booked orders',money(s.booked),s.won+' accepted opportunities')+metric('Fulfilled revenue',money(s.realized),'Recognized on fulfillment'):metric('Company records','Unavailable','Resolve company records to see sales totals');
 const max=Math.max(s?.open||0,1);const stages=C.STAGES.map((st,i)=>{const ds=open.filter(d=>d.stage===st),v=ds.reduce((a,d)=>a+d.qty*d.unitPrice,0);return '<div class="stage-row"><div><strong>'+st+'</strong><small>'+ds.length+' opportunities · '+C.WEIGHTS[i]+'% forecast probability</small><div class="bar"><span style="width:'+Math.max(0,v/max*100)+'%"></span></div></div><strong>'+money(v)+'</strong></div>'}).join('');
 return '<div class="metrics">'+m+'</div><div class="split">'+panel('Pipeline by stage',stages,btn('View pipeline','go-pipeline'))+panel('Upcoming follow-ups',taskRows(due.slice(0,4)),btn('All follow-ups','go-activities'))+'</div><div class="close-section">'+panel('Company order status',orderTable(),'<a class="secondary" href="/yci/console/">YOUR.MANAGER ↗</a>')+'</div>'
}
function repOptions(selected){return C.REPS.map(r=>'<option'+(r===selected?' selected':'')+'>'+esc(r)+'</option>').join('')}
function accountOptions(selected){return crm.accounts.map(a=>'<option value="'+esc(a.id)+'"'+(a.id===selected?' selected':'')+'>'+esc(a.name)+'</option>').join('')}
function dealOptions(){return crm.deals.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.title)+'</option>').join('')}
function filters(){return '<div class="filter-row"><label for="rep-filter">Sales representative</label><select id="rep-filter" style="max-width:230px"><option'+(filter==='All'?' selected':'')+'>All</option>'+repOptions(filter)+'</select></div>'}
function card(d){const i=C.STAGES.indexOf(d.stage),closed=d.submission;return '<article class="deal"><h3>'+esc(d.title)+'</h3><p>'+esc(acc(d.accountId).name)+'</p><div class="money">'+money(d.qty*d.unitPrice)+'</div><p>'+esc(d.owner)+' · '+shortDate(d.close)+'<br>'+d.qty+' units of '+esc(Y.baseline.state.order.sku)+' at '+money(d.unitPrice)+'</p><div class="deal-actions">'+btn('Details','detail',d.id)+(closed?btn('Retry handoff','win',d.id,'primary'):i===3?btn('Win order','win',d.id,'primary'):btn('Advance','advance',d.id,'primary'))+(closed?'':btn('Lost','lose',d.id,'danger'))+'</div></article>'}
function pipeline(){const all=crm.deals.filter(d=>filter==='All'||filter===d.owner),lanes=C.STAGES.map((st,i)=>{const ds=all.filter(d=>d.stage===st&&([st,'Handoff pending'].includes(status(d)))),value=ds.reduce((a,d)=>a+d.qty*d.unitPrice,0);return '<section class="lane"><div class="lane-head"><h3>'+st+'</h3><b>'+ds.length+'</b></div><p>'+money(value)+' · '+C.WEIGHTS[i]+'% forecast</p>'+(ds.length?ds.map(card).join(''):'<p class="empty">No open opportunities</p>')+'</section>'}).join('');
 const closed=all.filter(d=>!C.STAGES.includes(status(d))&&status(d)!=='Handoff pending');
 return filters()+'<div class="pipeline">'+lanes+'</div><div class="close-section">'+panel('Closed opportunities',closed.length?'<div class="table-wrap"><table><thead><tr><th>Opportunity</th><th>Customer</th><th>Value</th><th>Status</th></tr></thead><tbody>'+closed.map(d=>'<tr><td>'+esc(d.title)+'</td><td>'+esc(acc(d.accountId).name)+'</td><td>'+money(d.qty*d.unitPrice)+'</td><td>'+badge(status(d))+'</td></tr>').join('')+'</tbody></table></div>':'<p class="empty">Close your first opportunity to begin building a sales history.</p>')+'</div>'
}
function accounts(){return '<div class="panel-head"><h2>'+crm.accounts.length+' customers</h2>'+btn('+ Add customer','new-account','', 'primary')+'</div><div class="account-grid">'+crm.accounts.map(a=>{const deals=crm.deals.filter(d=>d.accountId===a.id);const amount=deals.filter(d=>['Won','Approved','Fulfilled'].includes(status(d))).reduce((s,d)=>s+d.qty*d.unitPrice,0);return '<article class="account"><div class="avatar">'+esc(a.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase())+'</div><div class="name">'+esc(a.name)+'</div><p>'+esc(a.contact)+(a.email?' · '+esc(a.email):'')+'</p><p>Account owner: '+esc(a.owner)+'</p><div class="stage-row"><div><small>Opportunities</small><strong>'+deals.length+'</strong></div><div><small>Booked value</small><strong>'+money(amount)+'</strong></div></div>'+btn('New opportunity','account-deal',a.id)+'</article>'}).join('')+'</div>'}
function activities(){const pending=crm.tasks.filter(t=>!t.done).sort((a,b)=>a.due.localeCompare(b.due)),done=crm.tasks.filter(t=>t.done);return '<div class="split">'+panel('Open follow-ups ('+pending.length+')',taskRows(pending),btn('+ New follow-up','new-task','', 'primary'))+panel('Completed follow-ups',taskRows(done))+'</div>'}
function orderTable(){if(!company)return '<p class="empty">Company records unavailable. Order handoff is disabled.</p>';const ds=crm.deals.filter(d=>d.submission);return ds.length?'<div class="table-wrap"><table><thead><tr><th>Order / customer</th><th>Quantity</th><th>Value</th><th>Status</th><th>Next action</th></tr></thead><tbody>'+ds.map(d=>{const st=status(d);return '<tr><td><strong>'+esc(C.orderId(d))+'</strong><small>'+esc(acc(d.accountId).name)+'</small></td><td>'+d.qty+'</td><td>'+money(d.qty*d.unitPrice)+'</td><td>'+badge(st)+'</td><td>'+(st==='Handoff pending'?btn('Retry','win',d.id):['Won','Approved'].includes(st)?'<a class="secondary" href="/yci/console/">Manage order ↗</a>':st==='Order missing'?'Restore company records':'—')+'</td></tr>'}).join('')+'</tbody></table></div>':'<p class="empty">Won opportunities create sales orders here and in YOUR.MANAGER.</p>'}
function orders(){return panel('Orders',orderTable(),'<a class="secondary" href="/yci/console/">Open YOUR.MANAGER ↗</a>')}
function team(){const s=stats();if(!s)return panel('Sales team','<p class="empty">Company records unavailable.</p>');return '<div class="account-grid">'+s.reps.map(r=>'<article class="account"><div class="avatar">'+esc(r.name.split(' ').map(x=>x[0]).join(''))+'</div><h2>'+esc(r.name)+'</h2><p>Sales representative</p><div class="stage-row"><div><small>Booked orders</small><strong>'+money(r.booked)+'</strong></div><div><small>Quota</small><strong>'+money(r.quota)+'</strong></div></div><div class="bar"><span style="width:'+Math.min(100,r.booked/r.quota*100)+'%"></span></div><p>'+Math.round(r.booked/r.quota*100)+'% of sales quota</p><div class="stage-row"><div><small>Fulfilled revenue</small><strong>'+money(r.realized)+'</strong></div><div><small>Calculated commission · 5%</small><strong>'+money(r.commission)+'</strong></div></div>'+btn('Set quota','set-quota',r.name)+'</article>').join('')+'</div>'}
function render(){document.getElementById('title').textContent=title[tab];document.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('selected',b.dataset.tab===tab);if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});const n=crm.tasks.filter(x=>!x.done).length;document.getElementById('tasks-count').textContent=n||'';document.getElementById('saved').textContent=blocked?'Customer workspace read-only':'Saved in this browser';document.getElementById('company-status').textContent=company?'Company ledger connected':'Company ledger unavailable';
 try{view.innerHTML=blocked?panel('Customer records need attention','<p>Reload the workspace after resolving the saved record issue.</p>'):({overview,pipeline,accounts,activities,orders,team}[tab])()}catch(e){view.innerHTML=panel('Records need attention','<p>'+esc(e.message)+'</p>');msg(e.message,true)}
}
function nav(t){tab=t;render();window.scrollTo({top:0,behavior:'instant'})}
const field=(label,name,attrs='')=>'<label><span class="label">'+label+'</span><input name="'+name+'" '+attrs+'></label>';
const select=(label,name,options)=>'<div><label class="label" for="field-'+name+'">'+label+'</label><select id="field-'+name+'" name="'+name+'" required>'+options+'</select></div>';
function modal(type,id){modalType=type;modalId=id;const content=document.getElementById('dialog-body'),submit=document.getElementById('dialog-submit');document.getElementById('dialog-error').textContent='';submit.hidden=false;
 let heading='',body='';
 if(type==='new-account'){heading='Add a customer';body=field('Company name','name','required maxlength="120"')+field('Contact name','contact','required maxlength="120"')+field('Email (optional)','email','type="email" maxlength="160"')+select('Account owner','owner',repOptions(C.REPS[0]));submit.textContent='Add customer'}
 if(type==='new-deal'){heading='New opportunity';body=select('Customer','accountId',accountOptions(id))+field('Opportunity name','title','required maxlength="120"')+'<div class="field-pair">'+field('Quantity','qty','type="number" min="1" required value="1"')+field('Unit price ($)','price','inputmode="decimal" required value="3.50"')+'</div>'+select('Sales representative','owner',repOptions(id?acc(id).owner:C.REPS[0]))+field('Expected close date','close','type="date" required value="'+day+'"')+'<label><span class="label">Notes</span><textarea name="notes" maxlength="1000"></textarea></label>';submit.textContent='Create opportunity'}
 if(type==='new-task'){heading='Schedule follow-up';body=select('Opportunity','dealId',dealOptions())+field('Subject','subject','required maxlength="120"')+field('Due date','due','type="date" required value="'+day+'"');submit.textContent='Schedule'}
 if(type==='set-quota'){heading='Set sales quota';body='<p>'+esc(id)+'</p>'+field('Quota ($)','amount','inputmode="decimal" required value="'+(crm.quotas[id]/100).toFixed(2)+'"');submit.textContent='Save quota'}
 if(type==='detail'){const d=deal(id);heading=d.title;body='<p>'+esc(acc(d.accountId).name)+' · '+esc(d.owner)+'</p>'+badge(status(d))+'<p><strong>'+money(d.qty*d.unitPrice)+'</strong> · '+d.qty+' units · '+shortDate(d.close)+'</p><p>'+esc(d.notes||'No notes')+'</p>';submit.hidden=true}
 if(type==='lose'){heading='Mark opportunity lost?';body='<p>'+esc(deal(id).title)+' will close without sending an order.</p>';submit.textContent='Mark lost'}
 if(type==='win'){const d=deal(id);heading='Send order to YOUR.MANAGER?';body='<p>Confirm '+esc(acc(d.accountId).name)+' for <strong>'+money(d.qty*d.unitPrice)+'</strong> ('+d.qty+' units).</p><p>The order will require manager approval and stock fulfillment before revenue is recognized.</p>';submit.textContent='Send order'}
 document.getElementById('dialog-title').textContent=heading;content.innerHTML='<div class="fields">'+body+'</div>';dialog.showModal()
}
form.addEventListener('submit',e=>{e.preventDefault();const input=Object.fromEntries(new FormData(form));try{
 if(modalType==='new-account'){save(C.createAccount(crm,input));msg('Customer added');tab='accounts'}
 else if(modalType==='new-deal'){save(C.createDeal(crm,input));msg('Opportunity created');tab='pipeline'}
 else if(modalType==='new-task'){save(C.createTask(crm,input));msg('Follow-up scheduled');tab='activities'}
 else if(modalType==='set-quota'){save(C.setQuota(crm,modalId,input.amount));msg('Sales quota updated')}
 else if(modalType==='lose'){save(C.changeStage(crm,modalId,'Lost',receipt()));msg('Opportunity closed as lost')}
 else if(modalType==='win'){win(modalId);tab='orders'}
 dialog.close();render()
 }catch(err){document.getElementById('dialog-error').textContent=err.message;render()}
});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.tab){nav(b.dataset.tab);return}const a=b.dataset.action,id=b.dataset.id;if(!a)return;
 try{if(a==='close-dialog')dialog.close();else if(a==='go-pipeline')nav('pipeline');else if(a==='go-activities')nav('activities');else if(['new-account','new-deal','new-task','set-quota','detail','lose','win'].includes(a))modal(a,id);
 else if(a==='account-deal')modal('new-deal',id);else if(a==='advance'){const d=deal(id);save(C.changeStage(crm,id,C.STAGES[C.STAGES.indexOf(d.stage)+1],receipt()));msg('Opportunity advanced to '+deal(id).stage);render()}else if(a==='complete-task'){save(C.completeTask(crm,id));msg('Follow-up completed');render()}
 }catch(err){msg(err.message,true)}
});
document.addEventListener('change',e=>{if(e.target.id==='rep-filter'){filter=e.target.value;render()}});
window.addEventListener('storage',e=>{if([C.COMPANY_KEY,C.CUSTOMER_KEY].includes(e.key))refresh()});window.addEventListener('pageshow',()=>refresh());
load();render();
})();
