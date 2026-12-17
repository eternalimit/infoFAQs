'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yci-expenses-'));
const cli=path.join(__dirname,'employee-receiving.js'),base=path.join(__dirname,'evidence/YCI-REPLENISH-001-state.json'),file=path.join(dir,'company.json');
const original=fs.readFileSync(base),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
let checks=0,processes=0;
function eq(a,b){assert.deepEqual(a,b);checks++}
function run(f,command,...args){const r=spawnSync(process.execPath,[cli,command,f,...args],{encoding:'utf8'});assert.ifError(r.error);processes++;return r}
function ok(f,command,...args){const r=run(f,command,...args);eq(r.status,0);eq(r.stderr,'');return JSON.parse(r.stdout)}
function reject(f,command,pattern,...args){const before=fs.readFileSync(f),r=run(f,command,...args);eq(r.status,1);eq(r.stdout,'');assert.match(r.stderr,pattern);checks++;eq(fs.readFileSync(f),before);return {action:command,rejection:r.stderr.trim()}}
const E=(id,reference,category,amount)=>JSON.stringify({id,reference,category,amount});
const getE=(r,id)=>r.expenses.orders.find(o=>o.id===id),getPO=(r,id)=>r.replenishment.orders.find(o=>o.id===id);
function expense(f,id,reference,category,amount){
 const d=ok(f,'expense-order',E(id,reference,category,amount));
 ok(f,'approve-expense',id,getE(d,id).fingerprint);
 return ok(f,'pay-expense',id);
}
try{
 eq(hash(original),'36d1ea51fa0fc6045b8643952ee73774c5d329df483a84fbfe79686081b864f8');
 fs.copyFileSync(base,file);
 const initial=ok(file,'status'),beforeReport=ok(file,'manager-financials'),evidence=[];
 eq(initial.statements.cash,10175);eq(beforeReport.grossProfit,465);eq(beforeReport.operatingExpenses,0);eq(beforeReport.netIncome,465);
 eq(fs.readFileSync(file),original);
 evidence.push(reject(file,'expense-order',/Invalid expense category/,E('bad','BAD','investment',50)));
 evidence.push(reject(file,'expense-order',/Invalid expense amount/,E('bad','BAD','other',0)));
 const rent='YCI-EXP-RENT',reference='RENT-CYCLE-1-2';
 const d=ok(file,'expense-order',E(rent,reference,'rent',150));
 const fingerprint=hash(JSON.stringify({id:rent,companyOrder:'YCI-RECEIVE-001',reference,category:'rent',amount:150}));
 eq(getE(d,rent).fingerprint,fingerprint);eq(d.journal,initial.journal);
 evidence.push(reject(file,'expense-order',/Duplicate expense ID or reference/,E('OTHER-ID',reference,'rent',150)));
 evidence.push(reject(file,'expense-order',/Duplicate expense ID or reference/,E(rent,'OTHER-REF','rent',150)));
 evidence.push(reject(file,'pay-expense',/unused approved/,rent));
 evidence.push(reject(file,'approve-expense',/missing or mismatched/,rent,'bad'));
 const approved=ok(file,'approve-expense',rent,fingerprint);eq(approved.expenses.committedCash,150);eq(approved.journal,initial.journal);
 evidence.push(reject(file,'approve-expense',/missing or mismatched/,rent,fingerprint));
 // Cross-skill cash commitments: a purchase and expense may not reserve the same dollar.
 const commitments=path.join(dir,'commitments.json');fs.copyFileSync(file,commitments);
 const over=ok(commitments,'purchase-order',JSON.stringify({id:'YCI-PO-OVER',qty:101,unitCost:100}));
 evidence.push(reject(commitments,'approve-purchase',/Insufficient uncommitted/,'YCI-PO-OVER',getPO(over,'YCI-PO-OVER').fingerprint));
 const po=ok(commitments,'purchase-order',JSON.stringify({id:'YCI-PO-RESERVE',qty:100,unitCost:100}));
 const reserved=ok(commitments,'approve-purchase','YCI-PO-RESERVE',getPO(po,'YCI-PO-RESERVE').fingerprint);
 eq(reserved.replenishment.committedCash,10000);eq(reserved.expenses.committedCash,150);
 const blocked=ok(commitments,'expense-order',E('YCI-EXP-OVER','OVER','labor',100));
 evidence.push(reject(commitments,'approve-expense',/Insufficient uncommitted/,'YCI-EXP-OVER',getE(blocked,'YCI-EXP-OVER').fingerprint));
 const plan=ok(commitments,'manager-plan',JSON.stringify({reorderPoint:2,targetStock:5,unitCost:100}));
 // Approved 100 units are inbound, so manager must wait; only 25 cents are free.
 eq(plan.committedCash,10150);eq(plan.uncommittedCash,25);eq(plan.decision,'AWAIT_INBOUND');eq(plan.proposedQty,0);
 const commitReport=ok(commitments,'manager-financials');eq(commitReport.committedCash,10150);eq(commitReport.uncommittedCash,25);
 ok(commitments,'cancel-purchase','YCI-PO-RESERVE');
 const released=ok(commitments,'manager-financials');eq(released.committedCash,150);
 const cancel=ok(file,'expense-order',E('YCI-EXP-CANCEL','CANCELLED','marketing',500));
 eq(ok(file,'approve-expense','YCI-EXP-CANCEL',getE(cancel,'YCI-EXP-CANCEL').fingerprint).expenses.committedCash,650);
 const cancelled=ok(file,'cancel-expense','YCI-EXP-CANCEL');eq(cancelled.expenses.committedCash,150);eq(cancelled.journal,initial.journal);
 evidence.push(reject(file,'pay-expense',/unused approved/,'YCI-EXP-CANCEL'));
 const paid=ok(file,'pay-expense',rent);eq(paid.expenses.paidTotal,150);eq(paid.statements.cash,10025);
 evidence.push(reject(file,'pay-expense',/unused approved/,rent));
 evidence.push(reject(file,'cancel-expense',/Only unpaid/,rent));
 expense(file,'YCI-EXP-LABOR','LABOR-CYCLE-1-2','labor',100);
 const closing=expense(file,'YCI-EXP-UTILITY','UTIL-CYCLE-1-2','utilities',50);
 eq(ok(file,'status'),closing);
 eq(closing.statements,{cash:9875,inventory:290,equipment:0,revenue:1150,cogs:685,waste:0,expenses:300,interest:0,operating:165,net:165,assets:10165,liabilities:0,equity:10165,balanced:true});
 eq(closing.expenses.byCategory,{rent:150,labor:100,utilities:50,marketing:0,shipping:0,maintenance:0,other:0});
 eq(closing.expenses.committedCash,0);eq(closing.stored,{qty:2,cost:290});
 eq(closing.journal.slice(0,initial.journal.length),initial.journal);
 eq(closing.journal.filter(j=>j.event.type==='fund').length,1);
 eq(closing.journal.filter(j=>j.event.type==='expense').map(j=>j.event.id),['expense:YCI-EXP-RENT:pay','expense:YCI-EXP-LABOR:pay','expense:YCI-EXP-UTILITY:pay']);
 const balances={};for(const j of closing.journal){eq(j.lines.reduce((s,l)=>s+l.debit-l.credit,0),0);for(const l of j.lines)balances[l.account]=(balances[l.account]||0)+l.debit-l.credit}
 eq(balances,{cash:9875,capital:-10000,inventory:290,revenue:-1150,cogs:685,expense:300});
 const report=ok(file,'manager-financials');
 eq(report,{simulationOnly:true,revenue:1150,cogs:685,grossProfit:465,waste:0,operatingExpenses:300,operatingProfit:165,interest:0,netIncome:165,result:'PROFIT',cash:9875,committedCash:0,uncommittedCash:9875,inventory:290,assets:10165,liabilities:0,equity:10165,balanced:true});
 const saved=fs.readFileSync(file);
 // Stress scenarios: positive gross margin does not imply positive net profitability.
 const breakEven=path.join(dir,'break-even.json');fs.copyFileSync(file,breakEven);
 expense(breakEven,'YCI-EXP-EXTRA','EXTRA-BREAK','maintenance',165);
 const breport=ok(breakEven,'manager-financials');eq(breport.netIncome,0);eq(breport.result,'BREAK_EVEN');eq(breport.equity,10000);
 const loss=path.join(dir,'loss.json');fs.copyFileSync(file,loss);
 expense(loss,'YCI-EXP-EXTRA','EXTRA-LOSS','maintenance',200);
 const lreport=ok(loss,'manager-financials');eq(lreport.grossProfit,465);eq(lreport.netIncome,-35);eq(lreport.result,'LOSS');eq(lreport.equity,9965);
 eq(fs.readFileSync(file),saved);eq(fs.readFileSync(base),original);
 const result={result:'PASS',checks,processes,baselineStateSha256:hash(original),closingStateSha256:hash(saved),management:{opening:beforeReport,closing:report,breakEven:breport,loss:lreport,combinedCommitment:commitReport},receipt:closing,rejectedActions:evidence};
 console.log(JSON.stringify(result,null,2));
 if(process.argv[2])fs.writeFileSync(process.argv[2],saved,{flag:'wx'});
}finally{fs.rmSync(dir,{recursive:true,force:true})}
