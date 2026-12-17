/* YCI simulated workforce skill: inventory receiving and quality inspection. */
'use strict';
const F=require('./engine'), Sales=require('./employee-sales'), Replenishment=require('./employee-replenishment'), Expenses=require('./employee-expenses');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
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
function load(file){
  const envelope=JSON.parse(fs.readFileSync(file,'utf8'));
  if(envelope.checksum!==digest(envelope.state))throw Error('State checksum mismatch');
  replay(envelope.state);
  return envelope.state;
}
function persist(file,state){
  // Same-directory atomic replacement; data and containing directory flushed on Linux.
  const temp=file+'.tmp-'+process.pid+'-'+crypto.randomBytes(8).toString('hex');
  let fd;
  try{
    fd=fs.openSync(temp,'wx',0o600);
    fs.writeFileSync(fd,JSON.stringify({checksum:digest(state),state},null,2)+'\n');
    fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
    fs.renameSync(temp,file);
    const dir=fs.openSync(path.dirname(file),'r');
    try{fs.fsyncSync(dir)}finally{fs.closeSync(dir)}
  }finally{
    if(fd!==undefined)fs.closeSync(fd);
    if(fs.existsSync(temp))fs.unlinkSync(temp);
  }
}
function exclusive(file,fn){
  const lock=file+'.lock';
  try{fs.mkdirSync(lock)}catch(err){if(err.code==='EEXIST')throw Error('State is locked; check active writer');throw err}
  try{return fn()}finally{fs.rmdirSync(lock)}
}
function cli([command,file,...args]){
  if(!command||!file)throw Error('Usage: node employee-receiving.js <init|approve|receive|inspect|store|sales-order|approve-sale|fulfill-sale|cancel-sale|purchase-order|approve-purchase|receive-purchase|inspect-purchase|store-purchase|cancel-purchase|expense-order|approve-expense|pay-expense|cancel-expense|manager-plan|manager-financials|status> <state-file> [value]');
  file=path.resolve(file);
  if(command==='status'){if(args.length)throw Error('Unexpected arguments');return replay(load(file))}
  if(command==='manager-financials'){if(args.length)throw Error('Unexpected arguments');return Expenses.financials(replay(load(file)))}
  if(command==='manager-plan'){if(args.length!==1)throw Error('Manager plan requires a policy');return Replenishment.plan(replay(load(file)),JSON.parse(args[0]))}
  return exclusive(file,()=>{
    if(command==='init'){
      if(args.length!==1||fs.existsSync(file))throw Error('Init requires one order and a new state file');
      const state=initial(JSON.parse(args[0])),receipt=replay(state);persist(file,state);return receipt;
    }
    const state=load(file);
    let step;
    if(command==='approve'&&args.length===1)step={action:'approve',fingerprint:args[0],approver:'SIMULATION-OWNER'};
    else if(command==='inspect'&&args.length===1&&/^\d+$/.test(args[0]))step={action:'inspect',accepted:Number(args[0])};
    else if(['receive','store'].includes(command)&&!args.length)step={action:command};
    else if(command==='sales-order'&&args.length===1)step={action:command,order:JSON.parse(args[0])};
    else if(command==='approve-sale'&&args.length===2)step={action:command,id:args[0],fingerprint:args[1],approver:'SIMULATION-OWNER'};
    else if(['fulfill-sale','cancel-sale'].includes(command)&&args.length===1)step={action:command,id:args[0]};
    else if(command==='purchase-order'&&args.length===1)step={action:command,order:JSON.parse(args[0])};
    else if(command==='approve-purchase'&&args.length===2)step={action:command,id:args[0],fingerprint:args[1],approver:'SIMULATION-OWNER'};
    else if(command==='inspect-purchase'&&args.length===2&&/^\d+$/.test(args[1]))step={action:command,id:args[0],accepted:Number(args[1])};
    else if(['receive-purchase','store-purchase','cancel-purchase'].includes(command)&&args.length===1)step={action:command,id:args[0]};
    else if(command==='expense-order'&&args.length===1)step={action:command,order:JSON.parse(args[0])};
    else if(command==='approve-expense'&&args.length===2)step={action:command,id:args[0],fingerprint:args[1],approver:'SIMULATION-OWNER'};
    else if(['pay-expense','cancel-expense'].includes(command)&&args.length===1)step={action:command,id:args[0]};
    else throw Error('Invalid command or arguments');
    const {next,receipt}=transition(state,step);persist(file,next);return receipt;
  });
}
if(require.main===module){
  try{console.log(JSON.stringify(cli(process.argv.slice(2)),null,2))}
  catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={initial,replay,transition};
