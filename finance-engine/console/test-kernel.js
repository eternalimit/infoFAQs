'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dist=path.resolve(process.argv[2]||path.join(__dirname,'dist'));
const nodeWorkflow=require('../employee-workflow'),nodeExpenses=require('../employee-expenses'),nodePurchase=require('../employee-replenishment');
const sandbox={window:{},TextEncoder};vm.runInNewContext(fs.readFileSync(path.join(dist,'kernel.js'),'utf8'),sandbox);
const Y=sandbox.window.YCI,plain=x=>JSON.parse(JSON.stringify(x)),base=plain(Y.baseline),initial=JSON.parse(fs.readFileSync(path.join(root,'evidence/YCI-EXPENSE-001-run.json'),'utf8')).receipt;
let checks=0;function same(a,b){assert.deepEqual(plain(a),plain(b));checks++}
for(const s of ['', 'abc','rice 🌾','a'.repeat(55),'a'.repeat(56),'a'.repeat(63),'a'.repeat(64),'a'.repeat(65),'a'.repeat(1000000),JSON.stringify(base.state)])same(Y.sha256(s),crypto.createHash('sha256').update(s).digest('hex'));
same(Y.workflow.replay(base.state),initial);same(nodeWorkflow.replay(base.state),initial);
let browser=base.state,node=plain(base.state);
function step(x){const a=Y.workflow.transition(browser,x),b=nodeWorkflow.transition(node,x);same(a,b);browser=plain(a.next);node=b.next;return plain(a.receipt)}
let r=step({action:'sales-order',order:{id:'BROWSER-SALE',qty:1,unitPrice:250}});
let o=r.sales.orders.at(-1);r=step({action:'approve-sale',id:o.id,fingerprint:o.fingerprint,approver:'SIMULATION-OWNER'});
r=step({action:'fulfill-sale',id:o.id});
r=step({action:'purchase-order',order:{id:'BROWSER-PURCHASE',qty:3,unitCost:120}});
o=r.replenishment.orders.at(-1);step({action:'approve-purchase',id:o.id,fingerprint:o.fingerprint,approver:'SIMULATION-OWNER'});step({action:'receive-purchase',id:o.id});step({action:'inspect-purchase',id:o.id,accepted:3});r=step({action:'store-purchase',id:o.id});
r=step({action:'expense-order',order:{id:'BROWSER-EXPENSE',reference:'BROWSER-UTIL',category:'utilities',amount:50}});
o=r.expenses.orders.at(-1);step({action:'approve-expense',id:o.id,fingerprint:o.fingerprint,approver:'SIMULATION-OWNER'});r=step({action:'pay-expense',id:o.id});
same(Y.expenses.financials(r),nodeExpenses.financials(r));same(Y.replenishment.plan(r,{reorderPoint:2,targetStock:5,unitCost:150}),nodePurchase.plan(r,{reorderPoint:2,targetStock:5,unitCost:150}));
same(r.statements,{cash:9715,inventory:505,equipment:0,revenue:1400,cogs:830,waste:0,expenses:350,interest:0,operating:220,net:220,assets:10220,liabilities:0,equity:10220,balanced:true});
console.log(JSON.stringify({result:'PASS',checks,closing:r.statements,stored:r.stored},null,2));
