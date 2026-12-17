/* Simulated operating-expense approval and payment on the common ledger. */
'use strict';
const F=require('./engine'),{createHash}=require('node:crypto');
const actions=Object.freeze(['expense-order','approve-expense','pay-expense','cancel-expense']);
const categories=Object.freeze(['rent','labor','utilities','marketing','shipping','maintenance','other']);
function identifier(x,label){if(typeof x!=='string'||! /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(x))throw Error('Invalid '+label);return x}
function add(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error('Unsafe expense total');return n}
function committed(orders){return [...orders.values()].filter(o=>o.status==='APPROVED').reduce((a,o)=>add(a,o.amount),0)}
function execute(ledger,orders,step,source,purchaseCommitments=0){
 if(step.action==='expense-order'){
   const x=step.order;if(!x)throw Error('Expense details required');
   const id=identifier(x.id,'expense ID'),reference=identifier(x.reference,'expense reference'),category=x.category,amount=x.amount;
   if(!categories.includes(category))throw Error('Invalid expense category');
   if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Invalid expense amount');
   if(orders.has(id)||[...orders.values()].some(o=>o.reference===reference))throw Error('Duplicate expense ID or reference');
   const terms={id,companyOrder:source.id,reference,category,amount},fingerprint=createHash('sha256').update(JSON.stringify(terms)).digest('hex');
   orders.set(id,{...terms,fingerprint,status:'AWAITING_APPROVAL'});return ledger;
 }
 const id=identifier(step.id,'expense ID'),o=orders.get(id);
 if(!o)throw Error('Unknown expense order');
 if(step.action==='approve-expense'){
   if(o.status!=='AWAITING_APPROVAL'||step.approver!=='SIMULATION-OWNER'||step.fingerprint!==o.fingerprint)throw Error('Expense approval missing or mismatched');
   if(o.amount>F.statements(ledger).cash-committed(orders)-purchaseCommitments)throw Error('Insufficient uncommitted virtual cash');
   o.status='APPROVED';return ledger;
 }
 if(step.action==='cancel-expense'){
   if(!['AWAITING_APPROVAL','APPROVED'].includes(o.status))throw Error('Only unpaid expense orders can be cancelled');
   o.status='CANCELLED';return ledger;
 }
 if(step.action==='pay-expense'){
   if(o.status!=='APPROVED')throw Error('Payment requires an unused approved expense order');
   const n=F.apply(ledger,{id:'expense:'+id+':pay',type:'expense',amount:o.amount});
   o.status='PAID';return n;
 }
 throw Error('Unknown expense action');
}
function report(ledger,orders,purchaseCommitments=0){
 const all=[...orders.values()],paid=all.filter(o=>o.status==='PAID');
 const byCategory=Object.fromEntries(categories.map(c=>[c,paid.filter(o=>o.category===c).reduce((a,o)=>add(a,o.amount),0)]));
 const paidTotal=paid.reduce((a,o)=>add(a,o.amount),0),committedCash=committed(orders);
 if(paidTotal!==F.statements(ledger).expenses)throw Error('Expense detail does not reconcile');
 if(add(committedCash,purchaseCommitments)>F.statements(ledger).cash)throw Error('Cash commitments exceed virtual cash');
 return {paidTotal,byCategory,committedCash,orders:all};
}
function financials(receipt){
 const s=receipt.statements,committedCash=add(receipt.replenishment?.committedCash||0,receipt.expenses?.committedCash||0);
 return {simulationOnly:true,revenue:s.revenue,cogs:s.cogs,grossProfit:s.revenue-s.cogs,waste:s.waste,operatingExpenses:s.expenses,operatingProfit:s.operating,interest:s.interest,netIncome:s.net,
   result:s.net>0?'PROFIT':s.net===0?'BREAK_EVEN':'LOSS',cash:s.cash,committedCash,uncommittedCash:s.cash-committedCash,inventory:s.inventory,assets:s.assets,liabilities:s.liabilities,equity:s.equity,balanced:s.balanced};
}
module.exports={actions,execute,report,committed,financials};
