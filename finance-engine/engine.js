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
