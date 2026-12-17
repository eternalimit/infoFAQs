
'use strict';
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.Customer=factory()})(typeof window!=='undefined'?window:this,function(){
 const STAGES=['Lead','Qualified','Proposal','Negotiation'], WEIGHTS=[10,30,60,85], REPS=['Alex Morgan','Jordan Lee','Taylor Chen'];
 const COMPANY_KEY='yci-console-001', CUSTOMER_KEY='yci-customer-001';
 const clone=x=>JSON.parse(JSON.stringify(x));
 const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(x);
 function assert(ok,msg){if(!ok)throw Error(msg)}
 const product=d=>d.sku??'rice';
 const skuOk=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(x);
 const termsMatch=(d,o)=>o.qty===d.qty&&o.unitPrice===d.unitPrice&&o.sku==='stock.'+product(d);
 function positive(n){return Number.isSafeInteger(n)&&n>0}
 function str(s,n=120){return typeof s==='string'&&s.trim().length>0&&s.length<=n}
 function cents(s){const m=/^(\d+)(?:\.(\d{1,2}))?$/.exec(String(s).trim());assert(m,'Enter a price with at most two decimal places');const n=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));assert(positive(n),'Price must be positive');return n}
 function qty(s){const n=Number(s);assert(positive(n)&&/^\d+$/.test(String(s)),'Enter a positive whole number');return n}
 function addDays(d,days){let x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+days);return x.toISOString().slice(0,10)}
 function dateOk(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s}
 function seed(today){assert(dateOk(today),'Invalid date');return {schema:1,next:7,accounts:[
  {id:'AC-1',name:'Cedar & Grain Market',contact:'Jamie Park',email:'',owner:REPS[0]},
  {id:'AC-2',name:'Riverbend Pantry',contact:'Morgan Ellis',email:'',owner:REPS[1]},
  {id:'AC-3',name:'Juniper Grocery',contact:'Casey Lane',email:'',owner:REPS[2]}],
  deals:[
   {id:'DEAL-1',accountId:'AC-1',title:'First retail trial',qty:1,unitPrice:350,stage:'Negotiation',owner:REPS[0],close:addDays(today,1),notes:'Confirm the trial order with the buyer.',submission:null},
   {id:'DEAL-2',accountId:'AC-2',title:'Pantry launch',qty:2,unitPrice:325,stage:'Qualified',owner:REPS[1],close:addDays(today,5),notes:'Confirm delivery and quantity.',submission:null},
   {id:'DEAL-3',accountId:'AC-3',title:'New supplier inquiry',qty:3,unitPrice:300,stage:'Lead',owner:REPS[2],close:addDays(today,9),notes:'Introduce the company and establish demand.',submission:null}],
  tasks:[
    {id:'TASK-4',dealId:'DEAL-1',subject:'Confirm purchase agreement',due:today,done:false},
    {id:'TASK-5',dealId:'DEAL-2',subject:'Send pricing proposal',due:addDays(today,1),done:false},
    {id:'TASK-6',dealId:'DEAL-3',subject:'Contact the buyer',due:addDays(today,2),done:false}],
  quotas:{[REPS[0]]:1500,[REPS[1]]:1500,[REPS[2]]:1500}}}
 function reps(s){return Object.keys(s.quotas)}
 function validate(s){
  assert(s&&s.schema===1&&positive(s.next)&&Array.isArray(s.accounts)&&Array.isArray(s.deals)&&Array.isArray(s.tasks)&&s.quotas,'Invalid customer workspace');
  assert(reps(s).length>0&&reps(s).length<=100&&reps(s).every(r=>str(r,80)&&!Object.hasOwn(Object.prototype,r)&&positive(s.quotas[r])),'Invalid representative roster');
  const ids=new Set();function unique(id){assert(idOk(id)&&!ids.has(id),'Duplicate or invalid record ID');ids.add(id)}
  for(const a of s.accounts){unique(a.id);assert(str(a.name)&&str(a.contact)&&typeof a.email==='string'&&a.email.length<=160&&reps(s).includes(a.owner),'Invalid customer record')}
  for(const d of s.deals){unique(d.id);assert(s.accounts.some(a=>a.id===d.accountId)&&str(d.title)&&skuOk(product(d))&&positive(d.qty)&&positive(d.unitPrice)&&positive(d.qty*d.unitPrice)&&[...STAGES,'Lost'].includes(d.stage)&&reps(s).includes(d.owner)&&dateOk(d.close)&&typeof d.notes==='string'&&d.notes.length<=1000,'Invalid opportunity');
   if(d.submission){assert(d.stage==='Negotiation'&&d.submission.orderId===orderId(d)&&['pending','confirmed'].includes(d.submission.status)&&d.submission.qty===d.qty&&d.submission.unitPrice===d.unitPrice&&product(d.submission)===product(d),'Invalid order handoff')}
  }
  for(const t of s.tasks){unique(t.id);assert(s.deals.some(d=>d.id===t.dealId)&&str(t.subject)&&dateOk(t.due)&&typeof t.done==='boolean','Invalid follow-up')}
  for(const rep of reps(s))assert(positive(s.quotas[rep]),'Invalid quota');
  if(s.history!==undefined)assert(Array.isArray(s.history)&&s.history.every(h=>idOk(h.id)&&str(h.action)&&typeof h.at==='string'&&h.before&&typeof h.before==='object'),'Invalid record history');
  return s;
 }
 function orderId(d){return 'CRM-'+d.id}
 function findOrder(d,receipt){return receipt?.sales?.orders.find(o=>o.id===orderId(d))}
 function status(d,receipt){const o=findOrder(d,receipt);if(o){assert(d.submission&&termsMatch(d,o),'Company order conflicts with customer opportunity');switch(o.status){case 'CANCELLED': return 'Cancelled';case 'FULFILLED':return 'Fulfilled';case 'APPROVED':return 'Approved';default:return 'Won'}}if(d.submission)return d.submission.status==='confirmed'?'Order missing':'Handoff pending';return d.stage}
 function createAccount(s,input){s=clone(validate(s));const id='AC-'+s.next++;s.accounts.push({id,name:input.name.trim(),contact:input.contact.trim(),email:input.email.trim(),owner:input.owner});return validate(s)}
 function createDeal(s,input){s=clone(validate(s));const id='DEAL-'+s.next++;s.deals.push({id,accountId:input.accountId,title:input.title.trim(),sku:input.sku||'rice',qty:qty(input.qty),unitPrice:cents(input.price),stage:'Lead',owner:input.owner,close:input.close,notes:input.notes.trim(),submission:null});return validate(s)}
 function createTask(s,input){s=clone(validate(s));s.tasks.push({id:'TASK-'+s.next++,dealId:input.dealId,subject:input.subject.trim(),due:input.due,done:false});return validate(s)}
 function dealById(s,id){const d=s.deals.find(x=>x.id===id);assert(d,'Opportunity not found');return d}
 function changeStage(s,id,stage,receipt){s=clone(validate(s));const d=dealById(s,id);assert(!d.submission&&!findOrder(d,receipt),'An ordered opportunity cannot change stages');assert(d.stage!=='Lost','Lost opportunity is closed');const i=STAGES.indexOf(d.stage);assert(stage==='Lost'||i<STAGES.length-1&&stage===STAGES[i+1],'Advance through the sales stages in order');d.stage=stage;return validate(s)}
 function completeTask(s,id){s=clone(validate(s));const t=s.tasks.find(t=>t.id===id);assert(t&&!t.done,'Follow-up already completed or missing');t.done=true;return validate(s)}
 function setQuota(s,rep,amount){s=clone(validate(s));assert(reps(s).includes(rep),'Unknown sales representative');s.quotas[rep]=cents(amount);return validate(s)}

 function appendHistory(s,id,action,before){s.history??=[];s.history.push({id,action,before,at:new Date().toISOString()});return s}
 function updateAccount(s,id,input){s=clone(validate(s));const a=s.accounts.find(x=>x.id===id);assert(a,'Customer not found');appendHistory(s,id,'Profile edited',clone(a));Object.assign(a,{name:input.name.trim(),contact:input.contact.trim(),email:input.email.trim(),owner:input.owner});return validate(s)}
 function updateDeal(s,id,input,receipt){s=clone(validate(s));const d=dealById(s,id);assert(!d.submission&&!findOrder(d,receipt)&&d.stage!=='Lost','Booked or closed opportunity is immutable');appendHistory(s,id,'Opportunity edited',clone(d));Object.assign(d,{title:input.title.trim(),sku:input.sku||product(d),qty:qty(input.qty),unitPrice:cents(input.price),owner:input.owner,close:input.close,notes:input.notes.trim()});return validate(s)}
 function updateTask(s,id,input){s=clone(validate(s));const t=s.tasks.find(x=>x.id===id);assert(t,'Follow-up not found');appendHistory(s,id,'Follow-up edited',clone(t));Object.assign(t,{subject:input.subject.trim(),due:input.due});return validate(s)}
 function taskAction(s,id,action){s=clone(validate(s));const t=s.tasks.find(x=>x.id===id);assert(t,'Follow-up not found');assert(['reopen','delete'].includes(action),'Invalid task action');appendHistory(s,id,action,clone(t));if(action==='delete')s.tasks=s.tasks.filter(x=>x.id!==id);else{assert(t.done,'Follow-up is already open');t.done=false}return validate(s)}
 function addRep(s,name,amount){s=clone(validate(s));name=name.trim();assert(str(name,80)&&!Object.hasOwn(Object.prototype,name)&&!Object.hasOwn(s.quotas,name),'Invalid or duplicate representative');s.quotas[name]=cents(amount);return validate(s)}
 function removeRep(s,name){s=clone(validate(s));assert(reps(s).length>1&&reps(s).includes(name)&&!s.accounts.some(a=>a.owner===name)&&!s.deals.some(d=>d.owner===name),'Reassign all customer and opportunity records first');delete s.quotas[name];return validate(s)}
 function backup(s,Y){const state=clone(validate(s));return {schema:1,kind:'YCI-CRM',checksum:Y.sha256(JSON.stringify(state)),state}}
 function restoreBackup(b,Y,receipt){assert(b?.schema===1&&b.kind==='YCI-CRM'&&Y.sha256(JSON.stringify(b.state))===b.checksum,'CRM backup checksum mismatch');const s=validate(b.state);for(const d of s.deals){const st=status(d,receipt);assert(st!=='Order missing','Restore corresponding company backup first')}for(const o of receipt?.sales?.orders||[])if(o.id.startsWith('CRM-'))assert(s.deals.some(d=>orderId(d)===o.id&&d.submission),'Backup would orphan a company order');return clone(s)}
 function verifyCompany(raw,Y){
  const e=raw===null?clone(Y.baseline):JSON.parse(raw),b=Y.baseline.state;
  assert(e&&Y.sha256(JSON.stringify(e.state))===e.checksum,'Company state checksum mismatch');
  const a=e.state;
  assert(JSON.stringify(a.order)===JSON.stringify(b.order)&&Array.isArray(a.steps)&&a.steps.length>=b.steps.length&&JSON.stringify(a.steps.slice(0,b.steps.length))===JSON.stringify(b.steps),'Company state does not descend from the verified starting point');
  return {state:a,receipt:Y.workflow.replay(a)}
 }
 function envelope(s,Y){return JSON.stringify({checksum:Y.sha256(JSON.stringify(s)),state:s})}
 function prepareWin(s,id,receipt){s=clone(validate(s));const d=dealById(s,id);assert(d.stage==='Negotiation','Opportunity must reach negotiation before closing');const order=findOrder(d,receipt);if(order){assert(d.submission&&termsMatch(d,order),'Conflicting order already exists');d.submission.status='confirmed';return validate(s)}assert(!d.submission||d.submission.status==='pending','Confirmed order missing; restore the company records before proceeding');assert(receipt.catalog.some(p=>p.sku===product(d)),'Product is not in company catalog');d.submission={orderId:orderId(d),qty:d.qty,unitPrice:d.unitPrice,sku:product(d),status:'pending'};return validate(s)}
 function handoff(s,id,state,Y){s=clone(validate(s));const d=dealById(s,id);assert(d.submission,'Prepare the customer order first');const receipt=Y.workflow.replay(state),existing=findOrder(d,receipt);
  if(existing){assert(termsMatch(d,existing),'Sales order terms conflict');d.submission.status='confirmed';return {crm:validate(s),state,receipt,created:false}}
  assert(d.submission.status==='pending','Confirmed order missing; restore the company records before proceeding');
  const x=Y.workflow.transition(state,{action:'sales-order',order:{id:orderId(d),sku:product(d),qty:d.qty,unitPrice:d.unitPrice}});d.submission.status='confirmed';return {crm:validate(s),state:x.next,receipt:x.receipt,created:true}
 }
 function stats(s,receipt){validate(s);let open=0,weighted=0,booked=0,realized=0,lost=0,won=0;const roster=reps(s).map(name=>({name,quota:s.quotas[name],booked:0,realized:0,commission:0}));
  for(const d of s.deals){const val=d.qty*d.unitPrice,st=status(d,receipt),r=roster.find(x=>x.name===d.owner);
   if(STAGES.includes(st)){open+=val;weighted+=Math.round(val*WEIGHTS[STAGES.indexOf(st)]/100)}
   else if(['Won','Approved','Fulfilled'].includes(st)){booked+=val;r.booked+=val;won++;if(st==='Fulfilled'){realized+=val;r.realized+=val}}
   else if(['Lost','Cancelled'].includes(st))lost++;
  }
  for(const r of roster)r.commission=Math.floor(r.realized*5/100);
  return {open,weighted,booked,realized,lost,won,rate:won+lost?won/(won+lost):null,reps:roster};
 }
 return {STAGES,WEIGHTS,REPS,product,termsMatch,reps,updateAccount,updateDeal,updateTask,taskAction,addRep,removeRep,backup,restoreBackup,COMPANY_KEY,CUSTOMER_KEY,seed,validate,cents,qty,orderId,status,findOrder,createAccount,createDeal,createTask,changeStage,completeTask,setQuota,verifyCompany,envelope,prepareWin,handoff,stats};
});

