/* Single shared simulation workflow: Node CLI and browser console. */
'use strict';
const F=require('./engine'), Sales=require('./employee-sales'), Replenishment=require('./employee-replenishment'), Expenses=require('./employee-expenses');
const crypto=require('node:crypto');
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function validateOrder(x){
  if(!x||typeof x.id!=='string'||! /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(x.id))throw Error('Invalid work-order ID');
  if(typeof x.sku!=='string'||! /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(x.sku))throw Error('Invalid product SKU');
  for(const k of ['qty','unitCost','openingCash'])if(!Number.isSafeInteger(x[k])||x[k]<=0)throw Error('Invalid '+k);
  if(!Number.isSafeInteger(x.qty*x.unitCost))throw Error('Work-order cost exceeds safe range');
  return {id:x.id,sku:x.sku,qty:x.qty,unitCost:x.unitCost,openingCash:x.openingCash};
}
function initial(order){return {schema:1,simulationOnly:true,order:validateOrder(order),steps:[]}}
function replay(state){
  if(state?.schema!==1||state.simulationOnly!==true||!Array.isArray(state.steps))throw Error('Invalid skill state');
  const o=validateOrder(state.order),fingerprint=digest(o),amount=o.qty*o.unitCost;
  const stored='stock.'+o.sku,receiving='receiving.'+o.id;
  let ledger=F.create(),status='AWAITING_APPROVAL',inspection=null;
  const salesOrders=new Map(),purchaseOrders=new Map(),expenseOrders=new Map();
  ledger=F.apply(ledger,{id:o.id+':fund',type:'fund',amount:o.openingCash});
  for(const step of state.steps){
    switch(step.action){
      case 'approve':
        if(status!=='AWAITING_APPROVAL'||step.fingerprint!==fingerprint||step.approver!=='SIMULATION-OWNER')throw Error('Approval missing or mismatched');
        status='APPROVED';break;
      case 'receive':
        if(status!=='APPROVED')throw Error('Receiving requires an unused approved work order');
        ledger=F.apply(ledger,{id:o.id+':receive',type:'buy',sku:receiving,qty:o.qty,amount});
        status='RECEIVED';break;
      case 'inspect':
        if(status!=='RECEIVED')throw Error('Inspection requires received inventory');
        if(!Number.isSafeInteger(step.accepted)||step.accepted<0||step.accepted>o.qty)throw Error('Invalid accepted quantity');
        inspection={inspected:o.qty,accepted:step.accepted,rejected:o.qty-step.accepted};
        status=inspection.rejected?'QC_HOLD':'QC_PASSED';break;
      case 'store':
        if(status!=='QC_PASSED')throw Error('Storage requires a passed inspection');
        // Use the same cost-conserving inventory conversion as factory production:
        // a location reclassification with equal quantity and zero conversion cost.
        ledger=F.apply(ledger,{id:o.id+':store',type:'produce',sku:stored,qty:o.qty,inputs:[{sku:receiving,qty:o.qty}],conversionCost:0});
        status='STORED';break;
      default:
        if(Sales.actions.includes(step.action)){
          if(status!=='STORED')throw Error('Sales require cleared stock in storage');
          ledger=Sales.execute(ledger,salesOrders,step,o);break;
        }
        if(Replenishment.actions.includes(step.action)){
          if(status!=='STORED')throw Error('Replenishment requires cleared initial stock');
          ledger=Replenishment.execute(ledger,purchaseOrders,step,o,Expenses.committed(expenseOrders));break;
        }
        if(Expenses.actions.includes(step.action)){
          if(status!=='STORED')throw Error('Operating expenses require an established company');
          ledger=Expenses.execute(ledger,expenseOrders,step,o,Replenishment.metrics(purchaseOrders).committedCash);break;
        }
        throw Error('Unknown skill action');
    }
  }
  const statements=F.statements(ledger);
  if(!statements.balanced)throw Error('Financial statements do not balance');
  return {workOrder:o.id,simulationOnly:true,approvalFingerprint:fingerprint,status,inspection,authorizedCost:amount,
    receiving:ledger.inventory[receiving]||F.pool(),stored:ledger.inventory[stored]||F.pool(),
    statements,journal:ledger.journal,...(salesOrders.size?{sales:Sales.report(ledger,salesOrders,o)}:{}),
    ...(purchaseOrders.size?{replenishment:Replenishment.report(ledger,purchaseOrders)}:{}),
    ...(expenseOrders.size?{expenses:Expenses.report(ledger,expenseOrders,Replenishment.metrics(purchaseOrders).committedCash)}:{})};
}
function transition(state,step){
  // Derive from the immutable action log. Invalid or duplicate commands cannot write.
  const next={...state,steps:[...state.steps,step]};
  const receipt=replay(next);
  return {next,receipt};
}
module.exports={initial,replay,transition};
