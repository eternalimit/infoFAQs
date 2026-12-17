
(function(){'use strict';const factories={"node:crypto":function(require,module,exports){
/* Browser-only SHA-256 adapter for simulation fingerprints; not authentication. */
'use strict';
const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
const r=(x,n)=>(x>>>n)|(x<<(32-n));
function sha256(text){
 const bytes=new TextEncoder().encode(text),len=Math.ceil((bytes.length+9)/64)*64,buffer=new Uint8Array(len),view=new DataView(buffer.buffer);
 buffer.set(bytes);buffer[bytes.length]=128;
 const bits=BigInt(bytes.length)*8n;view.setUint32(len-8,Number(bits>>32n));view.setUint32(len-4,Number(bits&0xffffffffn));
 const h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64);
 for(let off=0;off<len;off+=64){
  for(let i=0;i<16;i++)w[i]=view.getUint32(off+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=(w[i-16]+(r(a,7)^r(a,18)^(a>>>3))+w[i-7]+(r(b,17)^r(b,19)^(b>>>10)))>>>0}
  let [a,b,c,d,e,f,g,z]=h;
  for(let i=0;i<64;i++){const t1=(z+(r(e,6)^r(e,11)^r(e,25))+((e&f)^(~e&g))+K[i]+w[i])>>>0,t2=((r(a,2)^r(a,13)^r(a,22))+((a&b)^(a&c)^(b&c)))>>>0;z=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0}
  [a,b,c,d,e,f,g,z].forEach((v,i)=>h[i]=(h[i]+v)>>>0);
 }
 return h.map(v=>v.toString(16).padStart(8,'0')).join('');
}
function createHash(name){if(name!=='sha256')throw Error('Unsupported hash');let parts='';return {update(s){if(typeof s!=='string')throw Error('Text required');parts+=s;return this},digest(format){if(format!=='hex')throw Error('Hex required');return sha256(parts)}}}
module.exports={createHash,sha256};

},
"./engine":function(require,module,exports){
/* YCI financial kernel v0.1 — simulation only. All money is integer cents. */
(function(root){
'use strict';
function integer(x,label='value',signed=false){
  if(!Number.isSafeInteger(x)||(!signed&&x<0))throw Error('Invalid '+label);
  return x;
}
const sum=xs=>xs.reduce((a,b)=>integer(a+integer(b,'amount',true),'total',true),0);
function ratio(amount,n,d){
  integer(amount);integer(n);integer(d);if(!d)throw Error('Zero denominator');
  const a=BigInt(amount)*BigInt(n),b=BigInt(d);
  return integer(Number((2n*a+b)/(2n*b)));
}
function pool(qty=0,cost=0){integer(qty,'quantity');integer(cost,'book cost');if(!qty&&cost)throw Error('Cost without inventory');return {qty,cost}}
function receive(p,qty,cost){pool(p.qty,p.cost);pool(qty,cost);return pool(sum([p.qty,qty]),sum([p.cost,cost]))}
function issue(p,qty){
  pool(p.qty,p.cost);integer(qty,'quantity');if(qty>p.qty)throw Error('Insufficient inventory');
  const cost=qty===p.qty?p.cost:ratio(p.cost,qty,p.qty);
  return {pool:pool(p.qty-qty,p.cost-cost),cost};
}
function settleInventory({opening=pool(),purchased=pool(),sold=0,spoiled=0}){
  const sale=issue(receive(opening,purchased.qty,purchased.cost),sold);
  const waste=issue(sale.pool,spoiled);
  return {closing:waste.pool,cogs:sale.cost,waste:waste.cost};
}
// Common weekly financial formulas. Policies belong to the caller.
function closePeriod({openingCash,openingDebt,openingBook,revenue,cogs,waste=0,expenses=0,procurement=0,production=0,capex=0,interestBps=100,principalLimit=0,shareBps=0,shareAfterInterest=false,rateRounding="exact"}){
  integer(openingCash,'cash',true);
  for(const [k,v] of Object.entries({openingDebt,openingBook,revenue,cogs,waste,expenses,procurement,production,capex,interestBps,principalLimit,shareBps}))integer(v,k);
  if(shareBps>10000||interestBps>10000||typeof shareAfterInterest!=='boolean'||!['exact','legacy-dollar'].includes(rateRounding))throw Error('Invalid rate policy');
  const operating=sum([revenue,-cogs,-waste,-expenses]);
  const rate=(amount,bps)=>rateRounding==='legacy-dollar'?integer(Math.round(amount/100*(bps/10000)*100)):ratio(amount,bps,10000);
  const interest=rate(openingDebt,interestBps),principal=Math.min(openingDebt,principalLimit);
  const share=rate(Math.max(0,operating-(shareAfterInterest?interest:0)),shareBps);
  const closingBook=integer(sum([openingBook,procurement,production,-cogs,-waste]),'closing book');
  const closingCash=sum([openingCash,revenue,-procurement,-production,-expenses,-capex,-interest,-principal,-share]);
  return {operating,interest,principal,share,net:sum([operating,-interest,-share]),closingCash,closingDebt:openingDebt-principal,closingBook};
}
const accounts=Object.freeze({cash:'asset',inventory:'asset',equipment:'asset',debt:'liability',capital:'equity',distribution:'contra-equity',revenue:'income',cogs:'expense',waste:'expense',expense:'expense',interest:'expense'});
function create(){return {version:1,balances:Object.fromEntries(Object.keys(accounts).map(k=>[k,0])),inventory:{},journal:[]}}
const copy=x=>JSON.parse(JSON.stringify(x));
function sku(x){if(typeof x!=='string'||! /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(x)||Object.hasOwn(Object.prototype,x))throw Error('Invalid SKU');return x}
function positive(n,label){integer(n,label);if(!n)throw Error(label+' must be positive');return n}
function apply(state,event){
  if(state?.version!==1||!Array.isArray(state.journal))throw Error('Invalid state');
  if(!event||typeof event.id!=='string'||!event.id.trim()||event.id.length>120)throw Error('Transaction ID required');
  if(state.journal.some(x=>x.event.id===event.id))throw Error('Duplicate transaction ID');
  const s=copy(state),e=copy(event),lines=[];
  const post=(account,amount)=>{integer(amount,'posting',true);s.balances[account]=sum([s.balances[account],amount]);if(amount)lines.push({account,debit:Math.max(0,amount),credit:Math.max(0,-amount)})};
  const money=()=>positive(e.amount,'amount');
  const get=k=>s.inventory[sku(k)]||pool();
  const put=(k,p)=>{s.inventory[sku(k)]=p};
  const spend=a=>{if(s.balances.cash<a)throw Error('Insufficient cash');post('cash',-a)};
  const remove=(k,q)=>{const r=issue(get(k),positive(q,'quantity'));put(k,r.pool);return r.cost};
  switch(e.type){
    case 'fund': {const a=money();post('cash',a);post('capital',-a);break}
    case 'borrow': {const a=money();post('cash',a);post('debt',-a);break}
    case 'buy': {const a=money();put(e.sku,receive(get(e.sku),positive(e.qty,'quantity'),a));spend(a);post('inventory',a);break}
    case 'produce': {
      if(!Array.isArray(e.inputs)||!e.inputs.length)throw Error('Production inputs required');
      const q=positive(e.qty,'quantity'),extra=integer(e.conversionCost??0,'conversion cost');
      if(e.inputs.some(x=>x.sku===e.sku))throw Error('Output SKU cannot also be an input');
      const c=sum(e.inputs.map(x=>remove(x.sku,x.qty)));
      spend(extra);put(e.sku,receive(get(e.sku),q,sum([c,extra])));post('inventory',extra);break
    }
    case 'sell': {const a=money(),c=remove(e.sku,e.qty);post('cash',a);post('revenue',-a);post('inventory',-c);post('cogs',c);break}
    case 'returnPurchase': {const c=remove(e.sku,e.qty);post('inventory',-c);post('cash',c);break}
    case 'writeOff': {const c=remove(e.sku,e.qty);post('inventory',-c);post('waste',c);break}
    case 'expense': {const a=money();spend(a);post('expense',a);break}
    case 'interest': {const a=money();spend(a);post('interest',a);break}
    case 'capex': {const a=money();spend(a);post('equipment',a);break}
    case 'repay': {const a=money();if(a>-s.balances.debt)throw Error('Repayment exceeds debt');spend(a);post('debt',a);break}
    case 'distribute': {const a=money();spend(a);post('distribution',a);break}
    default:throw Error('Unknown transaction type');
  }
  if(sum(Object.values(s.balances))!==0||sum(Object.values(s.inventory).map(p=>p.cost))!==s.balances.inventory)throw Error('Ledger does not reconcile');
  if(sum(lines.map(l=>l.debit-l.credit))!==0)throw Error('Unbalanced transaction');
  s.journal.push({event:e,lines});return s;
}
function replay(events){if(!Array.isArray(events))throw Error('Events required');return events.reduce(apply,create())}
function statements(s){
  const b=s.balances,operating=sum([-b.revenue,-b.cogs,-b.waste,-b.expense]),net=sum([operating,-b.interest]);
  const assets=sum([b.cash,b.inventory,b.equipment]),liabilities=-b.debt,equity=sum([-b.capital,-b.distribution,net]);
  return {cash:b.cash,inventory:b.inventory,equipment:b.equipment,revenue:-b.revenue,cogs:b.cogs,waste:b.waste,expenses:b.expense,interest:b.interest,operating,net,assets,liabilities,equity,balanced:assets===sum([liabilities,equity])};
}
const api=Object.freeze({version:'0.1.0',pool,receive,issue,settleInventory,closePeriod,create,apply,replay,statements});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.YCIFinance=api;
})(globalThis);

},
"./employee-sales":function(require,module,exports){
/* Simulated sales and fulfillment skill. All prices are integer cents. */
'use strict';
const F=require('./engine'),{createHash}=require('node:crypto');
const actions=Object.freeze(['sales-order','approve-sale','fulfill-sale','cancel-sale']);
function validateId(id){if(typeof id!=='string'||! /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(id))throw Error('Invalid sales order ID');return id}
function positive(x,name){if(!Number.isSafeInteger(x)||x<=0)throw Error('Invalid '+name);return x}
function reserve(orders,sku){return [...orders.values()].filter(o=>o.status==='APPROVED'&&(!sku||o.sku===sku)).reduce((a,o)=>a+o.qty,0)}
function execute(ledger,orders,step,source){
  if(step.action==='sales-order'){
    const input=step.order;
    if(!input)throw Error('Sales order details required');
    const id=validateId(input.id),qty=positive(input.qty,'sales quantity'),unitPrice=positive(input.unitPrice,'sales price'),amount=positive(qty*unitPrice,'sales amount');
    if(orders.has(id))throw Error('Duplicate sales order ID');
    const sku='stock.'+(input.sku||source.sku),terms={id,sourceWorkOrder:source.id,sku,qty,unitPrice};
    const fingerprint=createHash('sha256').update(JSON.stringify(terms)).digest('hex');
    orders.set(id,{...terms,amount,fingerprint,status:'AWAITING_APPROVAL'});return ledger;
  }
  const id=validateId(step.id),o=orders.get(id);
  if(!o)throw Error('Unknown sales order');
  const sku=o.sku;
  if(step.action==='approve-sale'){
    if(o.status!=='AWAITING_APPROVAL'||step.approver!==source.approver||step.fingerprint!==o.fingerprint)throw Error('Sale approval missing or mismatched');
    if(o.qty>(ledger.inventory[sku]?.qty||0)-reserve(orders,sku))throw Error('Insufficient unreserved inventory');
    o.status='APPROVED';o.approvedBy=step.approver;return ledger;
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
  const qty=ledger.inventory['stock.'+source.sku]?.qty||0,reserved=reserve(orders,'stock.'+source.sku);
  if(reserved>qty)throw Error('Reserved inventory exceeds stock');
  return {orders:[...orders.values()],reserved,available:qty-reserved};
}
module.exports={actions,execute,report};

},
"./employee-replenishment":function(require,module,exports){
/* Simulated repeat purchasing on the existing company financial ledger. */
'use strict';
const F=require('./engine'),{createHash}=require('node:crypto');
const actions=Object.freeze(['purchase-order','approve-purchase','receive-purchase','inspect-purchase','store-purchase','cancel-purchase','reinspect-purchase','resolve-purchase-qc']);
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
 if(step.action==='purchase-order'){
   const x=step.order;if(!x)throw Error('Purchase order details required');
   const id=idOf(x.id),qty=positive(x.qty,'purchase quantity'),unitCost=positive(x.unitCost,'purchase unit cost');
   if(id===source.id||orders.has(id))throw Error('Duplicate purchase order ID');
   const amount=positive(qty*unitCost,'purchase amount'),terms={id,companyOrder:source.id,sku:'stock.'+(x.sku||source.sku),qty,unitCost};
   const fingerprint=createHash('sha256').update(JSON.stringify(terms)).digest('hex');
   orders.set(id,{...terms,amount,fingerprint,status:'AWAITING_APPROVAL'});return ledger;
 }
 const id=idOf(step.id),o=orders.get(id);
 if(!o)throw Error('Unknown purchase order');
 const receiving='replenishment.'+id,stock=o.sku;
 switch(step.action){
   case 'approve-purchase':
     if(o.status!=='AWAITING_APPROVAL'||step.approver!==source.approver||step.fingerprint!==o.fingerprint)throw Error('Purchase approval missing or mismatched');
     if(o.amount>F.statements(ledger).cash-metrics(orders).committedCash-expenseCommitments)throw Error('Insufficient uncommitted virtual cash');
     o.status='APPROVED';o.approvedBy=step.approver;return ledger;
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
   case 'reinspect-purchase':
     if(o.status!=='QC_HOLD'||step.approver!==source.approver)throw Error('Manager authorization and QC hold required');
     if(!Number.isSafeInteger(step.accepted)||step.accepted<0||step.accepted>o.qty)throw Error('Invalid accepted quantity');
     o.inspectionHistory=[...(o.inspectionHistory||[]),o.inspection];
     o.inspection={inspected:o.qty,accepted:step.accepted,rejected:o.qty-step.accepted};
     o.status=o.inspection.rejected?'QC_HOLD':'QC_PASSED';return ledger;
   case 'resolve-purchase-qc':{
     if(o.status!=='QC_HOLD'||step.approver!==source.approver||!['return','scrap'].includes(step.disposition))throw Error('Authorized QC disposition required');
     const {accepted,rejected}=o.inspection;
     let n=ledger;
     if(accepted)n=F.apply(n,{id:'purchase:'+id+':accepted',type:'produce',sku:stock,qty:accepted,inputs:[{sku:receiving,qty:accepted}],conversionCost:0});
     if(rejected)n=F.apply(n,{id:'purchase:'+id+':'+step.disposition,type:step.disposition==='return'?'returnPurchase':'writeOff',sku:receiving,qty:rejected});
     o.disposition={accepted,rejected,method:step.disposition,approver:step.approver};o.status='QC_RESOLVED';return n;
   }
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
function plan(receipt,policy,sku=receipt.defaultSku){
 if(receipt.status!=='STORED')throw Error('Manager planning requires cleared initial inventory');
 if(!policy||!Number.isSafeInteger(policy.reorderPoint)||policy.reorderPoint<0)throw Error('Invalid reorder point');
 const target=positive(policy.targetStock,'target stock'),unitCost=positive(policy.unitCost,'forecast unit cost'),point=policy.reorderPoint;
 if(target<=point)throw Error('Target stock must exceed reorder point');
 const product=receipt.catalog?.find(p=>p.sku===sku);if(!product)throw Error('Unknown product');
 const {available,inbound,held}=product;
 const purchaseCommitments=receipt.replenishment?.committedCash||0;
 const committedCash=add(purchaseCommitments,receipt.expenses?.committedCash||0);
 const cash=receipt.statements.cash,uncommittedCash=cash-committedCash,position=add(available,inbound);
 const qty=held||available>point?0:Math.min(Math.max(0,target-position),Math.floor(uncommittedCash/unitCost));
 const decision=held?'REVIEW_QC':available>point?'HOLD_STOCK':position>=target?'AWAIT_INBOUND':qty?'REQUEST_PURCHASE':'HOLD_CASH';
 return {simulationOnly:true,decision,available,inbound,held,cash,committedCash,uncommittedCash,reorderPoint:point,targetStock:target,unitCost,proposedQty:qty,proposedCost:qty*unitCost,requiresApproval:qty>0};
}
module.exports={actions,execute,report,plan,metrics};

},
"./employee-expenses":function(require,module,exports){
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
   if(o.status!=='AWAITING_APPROVAL'||step.approver!==source.approver||step.fingerprint!==o.fingerprint)throw Error('Expense approval missing or mismatched');
   if(o.amount>F.statements(ledger).cash-committed(orders)-purchaseCommitments)throw Error('Insufficient uncommitted virtual cash');
   o.status='APPROVED';o.approvedBy=step.approver;return ledger;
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

},
"./employee-workflow":function(require,module,exports){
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
  let ledger=F.create(),status='AWAITING_APPROVAL',inspection=null,policy={reorderPoint:2,targetStock:5,unitCost:150};
  const salesOrders=new Map(),purchaseOrders=new Map(),expenseOrders=new Map(),transfers=[],catalog=new Map([[o.sku,{sku:o.sku,name:o.sku,policy}]]);let approver='SIMULATION-OWNER';
  ledger=F.apply(ledger,{id:o.id+':fund',type:'fund',amount:o.openingCash});
  for(const step of state.steps){
    switch(step.action){
      case 'approve':
        if(status!=='AWAITING_APPROVAL'||step.fingerprint!==fingerprint||step.approver!==approver)throw Error('Approval missing or mismatched');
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
      case 'register-product': {
        const p=step.product;
        if(!p||typeof p.sku!=='string'||! /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(p.sku)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||catalog.has(p.sku)||catalog.size>=100)throw Error('Invalid or duplicate product');
        catalog.set(p.sku,{sku:p.sku,name:p.name,policy:{reorderPoint:2,targetStock:5,unitCost:150}});break;
      }
      case 'set-approver':
        if(typeof step.name!=='string'||!step.name.trim()||step.name.length>80||step.name==='SIMULATION-OWNER')throw Error('Enter a named local manager');
        approver=step.name;break;
      case 'campaign-capital': {
        const t=step.transfer;
        if(!t||!['shop','factory'].includes(t.source)||typeof t.campaign!=='string'||!t.campaign.startsWith(t.source+':')||t.campaign.length>160||! /^[a-f0-9]{64}$/.test(t.id)||! /^[a-f0-9]{64}$/.test(t.evidence)||!Number.isSafeInteger(t.amount)||t.amount<=0||!Number.isSafeInteger(t.before)||!Number.isSafeInteger(t.after)||t.before-t.amount!==t.after||t.after<0||transfers.some(x=>x.id===t.id||x.campaign===t.campaign))throw Error('Invalid or duplicate campaign transfer');
        ledger=F.apply(ledger,{id:'capital:'+t.id,type:'fund',amount:t.amount,source:t.source,campaign:t.campaign,evidence:t.evidence});
        transfers.push({...t});break;
      }
      case 'update-policy':
        if(!step.policy||!Number.isSafeInteger(step.policy.reorderPoint)||step.policy.reorderPoint<0||!Number.isSafeInteger(step.policy.targetStock)||step.policy.targetStock<=step.policy.reorderPoint||!Number.isSafeInteger(step.policy.unitCost)||step.policy.unitCost<=0)throw Error('Invalid replenishment policy');
        const item=catalog.get(step.sku||o.sku);if(!item)throw Error('Unknown product');item.policy={reorderPoint:step.policy.reorderPoint,targetStock:step.policy.targetStock,unitCost:step.policy.unitCost};if(item.sku===o.sku)policy=item.policy;break;
      default:
        if(Sales.actions.includes(step.action)){
          if(status!=='STORED')throw Error('Sales require cleared stock in storage');
          if(step.action==='sales-order'&&!catalog.has(step.order?.sku||o.sku))throw Error('Unknown product');ledger=Sales.execute(ledger,salesOrders,step,{...o,approver});break;
        }
        if(Replenishment.actions.includes(step.action)){
          if(status!=='STORED')throw Error('Replenishment requires cleared initial stock');
          if(step.action==='purchase-order'&&!catalog.has(step.order?.sku||o.sku))throw Error('Unknown product');ledger=Replenishment.execute(ledger,purchaseOrders,step,{...o,approver},Expenses.committed(expenseOrders));break;
        }
        if(Expenses.actions.includes(step.action)){
          if(status!=='STORED')throw Error('Operating expenses require an established company');
          ledger=Expenses.execute(ledger,expenseOrders,step,{...o,approver},Replenishment.metrics(purchaseOrders).committedCash);break;
        }
        throw Error('Unknown skill action');
    }
  }
  const statements=F.statements(ledger);
  if(!statements.balanced)throw Error('Financial statements do not balance');
  return {workOrder:o.id,simulationOnly:true,approvalFingerprint:fingerprint,status,inspection,authorizedCost:amount,
    receiving:ledger.inventory[receiving]||F.pool(),stored:ledger.inventory[stored]||F.pool(),
    statements,journal:ledger.journal,policy,transfers,approver,defaultSku:o.sku,catalog:[...catalog.values()].map(p=>{
      const sku='stock.'+p.sku,stock=ledger.inventory[sku]||F.pool(),reserved=[...salesOrders.values()].filter(x=>x.sku===sku&&x.status==='APPROVED').reduce((n,x)=>n+x.qty,0),purchases=[...purchaseOrders.values()].filter(x=>x.sku===sku);
      return {...p,...stock,reserved,available:stock.qty-reserved,inbound:purchases.filter(x=>['APPROVED','RECEIVED','QC_PASSED'].includes(x.status)).reduce((n,x)=>n+x.qty,0),held:purchases.filter(x=>x.status==='QC_HOLD').reduce((n,x)=>n+x.qty,0)};
    }),...(salesOrders.size?{sales:Sales.report(ledger,salesOrders,o)}:{}),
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

}},cache={};function require(name){if(!Object.hasOwn(factories,name))throw Error('Unknown module '+name);if(!cache[name]){const m={exports:{}};cache[name]=m;factories[name](require,m,m.exports)}return cache[name].exports}const workflow=require('./employee-workflow');window.YCI=Object.freeze({workflow,expenses:require('./employee-expenses'),replenishment:require('./employee-replenishment'),sha256:require('node:crypto').sha256,baseline:{"checksum":"2d78348a0a26e2de95a06d223e13ecaecc64ef50da4215befc5db2c739838043","state":{"schema":1,"simulationOnly":true,"order":{"id":"YCI-RECEIVE-001","sku":"rice","qty":3,"unitCost":125,"openingCash":10000},"steps":[{"action":"approve","fingerprint":"0146c2070566cf3265655551d0be53357974d40c377e3043e4d3ed4a1dfa7d11","approver":"SIMULATION-OWNER"},{"action":"receive"},{"action":"inspect","accepted":3},{"action":"store"},{"action":"sales-order","order":{"id":"YCI-SALE-001","qty":2,"unitPrice":200}},{"action":"approve-sale","id":"YCI-SALE-001","fingerprint":"d253f0609eca8eda6684344cd3527bcc68aa1b04c39e99b96e3a9a5ca2a57284","approver":"SIMULATION-OWNER"},{"action":"sales-order","order":{"id":"YCI-SALE-002","qty":2,"unitPrice":200}},{"action":"cancel-sale","id":"YCI-SALE-002"},{"action":"sales-order","order":{"id":"YCI-SALE-003","qty":1,"unitPrice":200}},{"action":"approve-sale","id":"YCI-SALE-003","fingerprint":"ab99d1a36b654aea5e991d68e1fdc5db409b17ccd0e5f6b4632612d884877131","approver":"SIMULATION-OWNER"},{"action":"cancel-sale","id":"YCI-SALE-003"},{"action":"fulfill-sale","id":"YCI-SALE-001"},{"action":"purchase-order","order":{"id":"YCI-REPLENISH-001","qty":4,"unitCost":150}},{"action":"approve-purchase","id":"YCI-REPLENISH-001","fingerprint":"af5e28fcaf40b288334b753fa9709fa6b763b25297d50fed3d991fb538a912bf","approver":"SIMULATION-OWNER"},{"action":"purchase-order","order":{"id":"YCI-REPLENISH-OVER","qty":100,"unitCost":100}},{"action":"cancel-purchase","id":"YCI-REPLENISH-OVER"},{"action":"purchase-order","order":{"id":"YCI-REPLENISH-CANCEL","qty":1,"unitCost":100}},{"action":"approve-purchase","id":"YCI-REPLENISH-CANCEL","fingerprint":"a7e9fe3333d464733f2ffaebd8171683a47c3b31301d3e7867f40742935430f4","approver":"SIMULATION-OWNER"},{"action":"cancel-purchase","id":"YCI-REPLENISH-CANCEL"},{"action":"receive-purchase","id":"YCI-REPLENISH-001"},{"action":"inspect-purchase","id":"YCI-REPLENISH-001","accepted":4},{"action":"store-purchase","id":"YCI-REPLENISH-001"},{"action":"sales-order","order":{"id":"YCI-SALE-006","qty":3,"unitPrice":250}},{"action":"approve-sale","id":"YCI-SALE-006","fingerprint":"100db401110e31a72a2ea74ba72775c076cc29c313a73288e0492cbd7cedf2f9","approver":"SIMULATION-OWNER"},{"action":"fulfill-sale","id":"YCI-SALE-006"},{"action":"expense-order","order":{"id":"YCI-EXP-RENT","reference":"RENT-CYCLE-1-2","category":"rent","amount":150}},{"action":"approve-expense","id":"YCI-EXP-RENT","fingerprint":"5b3f3a2b1c288312a9289a70c958a7a38ea03cd01aff75bab3e00f0395b7434e","approver":"SIMULATION-OWNER"},{"action":"expense-order","order":{"id":"YCI-EXP-CANCEL","reference":"CANCELLED","category":"marketing","amount":500}},{"action":"approve-expense","id":"YCI-EXP-CANCEL","fingerprint":"d82599f930b23b9a38b25a02653c718194172bfeebf242625679dc3d0d9b285d","approver":"SIMULATION-OWNER"},{"action":"cancel-expense","id":"YCI-EXP-CANCEL"},{"action":"pay-expense","id":"YCI-EXP-RENT"},{"action":"expense-order","order":{"id":"YCI-EXP-LABOR","reference":"LABOR-CYCLE-1-2","category":"labor","amount":100}},{"action":"approve-expense","id":"YCI-EXP-LABOR","fingerprint":"27cdd639e9eb09158388a4e835f6bac8d407146eb8ac10463325773c01bb5475","approver":"SIMULATION-OWNER"},{"action":"pay-expense","id":"YCI-EXP-LABOR"},{"action":"expense-order","order":{"id":"YCI-EXP-UTILITY","reference":"UTIL-CYCLE-1-2","category":"utilities","amount":50}},{"action":"approve-expense","id":"YCI-EXP-UTILITY","fingerprint":"cf85709f506fd7a8fb2f0122e5772c4a33c965d2451fde4c688e2779318a3e4a","approver":"SIMULATION-OWNER"},{"action":"pay-expense","id":"YCI-EXP-UTILITY"}]}}});})();

