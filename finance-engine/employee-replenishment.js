/* Simulated repeat purchasing on the existing company financial ledger. */
'use strict';
const F=require('./engine'),{createHash}=require('node:crypto');
const actions=Object.freeze(['purchase-order','approve-purchase','receive-purchase','inspect-purchase','store-purchase','cancel-purchase']);
const positive=(x,name)=>{if(!Number.isSafeInteger(x)||x<=0)throw Error('Invalid '+name);return x};
const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('Unsafe total');return n};
function idOf(id){if(typeof id!=='string'||! /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(id))throw Error('Invalid purchase order ID');return id}
function metrics(orders){
 const all=[...orders.values()];
 return {
   committedCash:all.filter(o=>o.status==='APPROVED').reduce((a,o)=>add(a,o.amount),0),
   inbound:all.filter(o=>['APPROVED','RECEIVED','QC_PASSED'].includes(o.status)).reduce((a,o)=>add(a,o.qty),0),
   held:all.filter(o=>o.status==='QC_HOLD').reduce((a,o)=>add(a,o.qty),0)
 };
}
function execute(ledger,orders,step,source,expenseCommitments=0){
 const stock='stock.'+source.sku;
 if(step.action==='purchase-order'){
   const x=step.order;if(!x)throw Error('Purchase order details required');
   const id=idOf(x.id),qty=positive(x.qty,'purchase quantity'),unitCost=positive(x.unitCost,'purchase unit cost');
   if(id===source.id||orders.has(id))throw Error('Duplicate purchase order ID');
   const amount=positive(qty*unitCost,'purchase amount'),terms={id,companyOrder:source.id,sku:stock,qty,unitCost};
   const fingerprint=createHash('sha256').update(JSON.stringify(terms)).digest('hex');
   orders.set(id,{...terms,amount,fingerprint,status:'AWAITING_APPROVAL'});return ledger;
 }
 const id=idOf(step.id),o=orders.get(id);
 if(!o)throw Error('Unknown purchase order');
 const receiving='replenishment.'+id;
 switch(step.action){
   case 'approve-purchase':
     if(o.status!=='AWAITING_APPROVAL'||step.approver!=='SIMULATION-OWNER'||step.fingerprint!==o.fingerprint)throw Error('Purchase approval missing or mismatched');
     if(o.amount>F.statements(ledger).cash-metrics(orders).committedCash-expenseCommitments)throw Error('Insufficient uncommitted virtual cash');
     o.status='APPROVED';return ledger;
   case 'cancel-purchase':
     if(!['AWAITING_APPROVAL','APPROVED'].includes(o.status))throw Error('Only unreceived purchase orders can be cancelled');
     o.status='CANCELLED';return ledger;
   case 'receive-purchase':{
     if(o.status!=='APPROVED')throw Error('Receiving requires an unused approved purchase order');
     const n=F.apply(ledger,{id:'purchase:'+id+':receive',type:'buy',sku:receiving,qty:o.qty,amount:o.amount});
     o.status='RECEIVED';return n;
   }
   case 'inspect-purchase':
     if(o.status!=='RECEIVED')throw Error('Purchase inspection requires received inventory');
     if(!Number.isSafeInteger(step.accepted)||step.accepted<0||step.accepted>o.qty)throw Error('Invalid accepted quantity');
     o.inspection={inspected:o.qty,accepted:step.accepted,rejected:o.qty-step.accepted};
     o.status=o.inspection.rejected?'QC_HOLD':'QC_PASSED';return ledger;
   case 'store-purchase':{
     if(o.status!=='QC_PASSED')throw Error('Purchase storage requires passed inspection');
     const n=F.apply(ledger,{id:'purchase:'+id+':store',type:'produce',sku:stock,qty:o.qty,inputs:[{sku:receiving,qty:o.qty}],conversionCost:0});
     o.status='STORED';return n;
   }
   default:throw Error('Unknown purchase action');
 }
}
function report(ledger,orders){
 const totals=metrics(orders);
 if(totals.committedCash>F.statements(ledger).cash)throw Error('Committed cash exceeds virtual cash');
 return {...totals,orders:[...orders.values()].map(o=>({...o,receiving:ledger.inventory['replenishment.'+o.id]||F.pool()}))};
}
function plan(receipt,policy){
 if(receipt.status!=='STORED')throw Error('Manager planning requires cleared initial inventory');
 if(!policy||!Number.isSafeInteger(policy.reorderPoint)||policy.reorderPoint<0)throw Error('Invalid reorder point');
 const target=positive(policy.targetStock,'target stock'),unitCost=positive(policy.unitCost,'forecast unit cost'),point=policy.reorderPoint;
 if(target<=point)throw Error('Target stock must exceed reorder point');
 const available=receipt.sales?.available??receipt.stored.qty;
 const {committedCash:purchaseCommitments=0,inbound=0,held=0}=receipt.replenishment||{};
 const committedCash=add(purchaseCommitments,receipt.expenses?.committedCash||0);
 const cash=receipt.statements.cash,uncommittedCash=cash-committedCash,position=add(available,inbound);
 const qty=held||available>point?0:Math.min(Math.max(0,target-position),Math.floor(uncommittedCash/unitCost));
 const decision=held?'REVIEW_QC':available>point?'HOLD_STOCK':position>=target?'AWAIT_INBOUND':qty?'REQUEST_PURCHASE':'HOLD_CASH';
 return {simulationOnly:true,decision,available,inbound,held,cash,committedCash,uncommittedCash,reorderPoint:point,targetStock:target,unitCost,proposedQty:qty,proposedCost:qty*unitCost,requiresApproval:qty>0};
}
module.exports={actions,execute,report,plan,metrics};
