/* Simulated sales and fulfillment skill. All prices are integer cents. */
'use strict';
const F=require('./engine'),{createHash}=require('node:crypto');
const actions=Object.freeze(['sales-order','approve-sale','fulfill-sale','cancel-sale']);
function validateId(id){if(typeof id!=='string'||! /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(id))throw Error('Invalid sales order ID');return id}
function positive(x,name){if(!Number.isSafeInteger(x)||x<=0)throw Error('Invalid '+name);return x}
function reserve(orders){return [...orders.values()].filter(o=>o.status==='APPROVED').reduce((a,o)=>a+o.qty,0)}
function execute(ledger,orders,step,source){
  const sku='stock.'+source.sku;
  if(step.action==='sales-order'){
    const input=step.order;
    if(!input)throw Error('Sales order details required');
    const id=validateId(input.id),qty=positive(input.qty,'sales quantity'),unitPrice=positive(input.unitPrice,'sales price'),amount=positive(qty*unitPrice,'sales amount');
    if(orders.has(id))throw Error('Duplicate sales order ID');
    const terms={id,sourceWorkOrder:source.id,sku,qty,unitPrice};
    const fingerprint=createHash('sha256').update(JSON.stringify(terms)).digest('hex');
    orders.set(id,{...terms,amount,fingerprint,status:'AWAITING_APPROVAL'});return ledger;
  }
  const id=validateId(step.id),o=orders.get(id);
  if(!o)throw Error('Unknown sales order');
  if(step.action==='approve-sale'){
    if(o.status!=='AWAITING_APPROVAL'||step.approver!=='SIMULATION-OWNER'||step.fingerprint!==o.fingerprint)throw Error('Sale approval missing or mismatched');
    if(o.qty>(ledger.inventory[sku]?.qty||0)-reserve(orders))throw Error('Insufficient unreserved inventory');
    o.status='APPROVED';return ledger;
  }
  if(step.action==='cancel-sale'){
    if(!['AWAITING_APPROVAL','APPROVED'].includes(o.status))throw Error('Only unfulfilled sales orders can be cancelled');
    o.status='CANCELLED';return ledger;
  }
  if(step.action==='fulfill-sale'){
    if(o.status!=='APPROVED')throw Error('Fulfillment requires an unused approved sales order');
    const n=F.apply(ledger,{id:'sale:'+id+':fulfill',type:'sell',sku,qty:o.qty,amount:o.amount});
    o.status='FULFILLED';
    o.cogs=n.journal.at(-1).lines.filter(l=>l.account==='cogs').reduce((a,l)=>a+l.debit,0);
    return n;
  }
  throw Error('Unknown sales action');
}
function report(ledger,orders,source){
  const qty=ledger.inventory['stock.'+source.sku]?.qty||0,reserved=reserve(orders);
  if(reserved>qty)throw Error('Reserved inventory exceeds stock');
  return {orders:[...orders.values()],reserved,available:qty-reserved};
}
module.exports={actions,execute,report};
