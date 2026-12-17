'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yci-replenishment-'));
const cli=path.join(__dirname,'employee-receiving.js'),base=path.join(__dirname,'evidence/YCI-SALE-001-state.json'),file=path.join(dir,'company.json');
const original=fs.readFileSync(base),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
let checks=0,processes=0;
function eq(a,b){assert.deepEqual(a,b);checks++}
function run(f,command,...args){const r=spawnSync(process.execPath,[cli,command,f,...args],{encoding:'utf8'});assert.ifError(r.error);processes++;return r}
function ok(f,command,...args){const r=run(f,command,...args);eq(r.status,0);eq(r.stderr,'');return JSON.parse(r.stdout)}
function reject(f,command,pattern,...args){
 const before=fs.readFileSync(f),r=run(f,command,...args);eq(r.status,1);eq(r.stdout,'');assert.match(r.stderr,pattern);checks++;eq(fs.readFileSync(f),before);
 return {action:command,rejection:r.stderr.trim()};
}
const po=(id,qty=4,unitCost=150)=>JSON.stringify({id,qty,unitCost});
const so=(id,qty=3,unitPrice=250)=>JSON.stringify({id,qty,unitPrice});
const getPO=(r,id)=>r.replenishment.orders.find(o=>o.id===id);
const getSO=(r,id)=>r.sales.orders.find(o=>o.id===id);
const policy=JSON.stringify({reorderPoint:1,targetStock:5,unitCost:150});
try{
 eq(hash(original),'9bf8fe824a81575a58097203eb7243ee43b02842cab46ff773d1c8ec9a046022');
 fs.copyFileSync(base,file);
 const initial=ok(file,'status'),evidence=[];
 eq(initial.stored,{qty:1,cost:125});eq(initial.statements.cash,10025);eq(initial.statements.net,150);
 const plan=ok(file,'manager-plan',policy);
 eq(plan,{simulationOnly:true,decision:'REQUEST_PURCHASE',available:1,inbound:0,held:0,cash:10025,committedCash:0,uncommittedCash:10025,reorderPoint:1,targetStock:5,unitCost:150,proposedQty:4,proposedCost:600,requiresApproval:true});
 eq(fs.readFileSync(file),original);
 evidence.push(reject(file,'manager-plan',/Target stock/,JSON.stringify({reorderPoint:5,targetStock:5,unitCost:150})));
 const id='YCI-REPLENISH-001',terms={id,companyOrder:'YCI-RECEIVE-001',sku:'stock.rice',qty:4,unitCost:150},fp=hash(JSON.stringify(terms));
 evidence.push(reject(file,'purchase-order',/Duplicate purchase order ID/,po('YCI-RECEIVE-001')));
 const draft=ok(file,'purchase-order',po(id));eq(getPO(draft,id).fingerprint,fp);eq(draft.journal,initial.journal);
 evidence.push(reject(file,'purchase-order',/Duplicate purchase order ID/,po(id)));
 evidence.push(reject(file,'receive-purchase',/unused approved/,id));
 evidence.push(reject(file,'approve-purchase',/missing or mismatched/,id,'bad'));
 const approved=ok(file,'approve-purchase',id,fp);eq(approved.replenishment.committedCash,600);eq(approved.replenishment.inbound,4);
 eq(approved.journal,initial.journal);
 const pendingPlan=ok(file,'manager-plan',policy);eq(pendingPlan.decision,'AWAIT_INBOUND');eq(pendingPlan.proposedQty,0);eq(pendingPlan.uncommittedCash,9425);
 // Check simultaneous purchasing commitments, cancellation and no postings.
 const large='YCI-REPLENISH-OVER',largeDraft=ok(file,'purchase-order',po(large,100,100));
 evidence.push(reject(file,'approve-purchase',/Insufficient uncommitted/,large,getPO(largeDraft,large).fingerprint));
 ok(file,'cancel-purchase',large);
 const cancel='YCI-REPLENISH-CANCEL',cancelDraft=ok(file,'purchase-order',po(cancel,1,100));
 eq(ok(file,'approve-purchase',cancel,getPO(cancelDraft,cancel).fingerprint).replenishment.committedCash,700);
 const cancelled=ok(file,'cancel-purchase',cancel);eq(cancelled.replenishment.committedCash,600);eq(cancelled.journal,initial.journal);
 evidence.push(reject(file,'receive-purchase',/unused approved/,cancel));
 const receipt=ok(file,'receive-purchase',id);
 eq(receipt.statements.cash,9425);eq(receipt.statements.inventory,725);eq(receipt.stored,{qty:1,cost:125});
 eq(getPO(receipt,id).receiving,{qty:4,cost:600});eq(receipt.replenishment.committedCash,0);
 evidence.push(reject(file,'receive-purchase',/unused approved/,id));
 evidence.push(reject(file,'cancel-purchase',/Only unreceived/,id));
 evidence.push(reject(file,'store-purchase',/passed inspection/,id));
 // Four additional units aren't saleable before they clear QC and storage.
 const beforeQC=path.join(dir,'qc.json');fs.copyFileSync(file,beforeQC);
 const premature=ok(beforeQC,'sales-order',so('YCI-PREMATURE-SALE',2));
 evidence.push(reject(beforeQC,'approve-sale',/Insufficient unreserved inventory/,'YCI-PREMATURE-SALE',getSO(premature,'YCI-PREMATURE-SALE').fingerprint));
 const failedQC=ok(beforeQC,'inspect-purchase',id,'3');eq(getPO(failedQC,id).status,'QC_HOLD');
 evidence.push(reject(beforeQC,'store-purchase',/passed inspection/,id));
 const hold=ok(beforeQC,'manager-plan',policy);eq(hold.decision,'REVIEW_QC');eq(hold.proposedQty,0);eq(hold.held,4);
 evidence.push(reject(file,'inspect-purchase',/Invalid accepted quantity/,id,'5'));
 const qc=ok(file,'inspect-purchase',id,'4');eq(getPO(qc,id).status,'QC_PASSED');
 const stocked=ok(file,'store-purchase',id);eq(stocked.stored,{qty:5,cost:725});eq(getPO(stocked,id).receiving,{qty:0,cost:0});
 eq(stocked.replenishment.inbound,0);eq(stocked.statements.cash,9425);
 evidence.push(reject(file,'store-purchase',/passed inspection/,id));
 const saleId='YCI-SALE-006',sale=ok(file,'sales-order',so(saleId));ok(file,'approve-sale',saleId,getSO(sale,saleId).fingerprint);
 const closing=ok(file,'fulfill-sale',saleId);
 eq(ok(file,'status'),closing);
 // Independent arithmetic: weighted average across two different cost lots.
 eq(closing.stored,{qty:2,cost:290});eq(getSO(closing,saleId).cogs,435);
 eq(closing.statements,{cash:10175,inventory:290,equipment:0,revenue:1150,cogs:685,waste:0,expenses:0,interest:0,operating:465,net:465,assets:10465,liabilities:0,equity:10465,balanced:true});
 eq(closing.journal.slice(0,initial.journal.length),initial.journal);
 eq(closing.journal.filter(j=>j.event.type==='fund').length,1);
 eq(closing.journal.filter(j=>j.event.type==='buy').length,2);
 eq(closing.journal.filter(j=>j.event.type==='sell').length,2);
 const balances={};for(const r of closing.journal){
   eq(r.lines.reduce((a,l)=>a+l.debit-l.credit,0),0);
   for(const l of r.lines)balances[l.account]=(balances[l.account]||0)+l.debit-l.credit;
 }
 eq(balances,{cash:10175,capital:-10000,inventory:290,revenue:-1150,cogs:685});
 const closingPlan=ok(file,'manager-plan',policy);eq(closingPlan.decision,'HOLD_STOCK');eq(closingPlan.proposedQty,0);
 const saved=fs.readFileSync(file);
 // A third cycle proves the workflow is reusable, not a one-off second receipt.
 const third=path.join(dir,'third.json');fs.copyFileSync(file,third);
 const thirdPlan=ok(third,'manager-plan',JSON.stringify({reorderPoint:2,targetStock:3,unitCost:100}));
 eq(thirdPlan.decision,'REQUEST_PURCHASE');eq(thirdPlan.proposedQty,1);
 const thirdId='YCI-REPLENISH-002',thirdDraft=ok(third,'purchase-order',po(thirdId,1,100));
 ok(third,'approve-purchase',thirdId,getPO(thirdDraft,thirdId).fingerprint);ok(third,'receive-purchase',thirdId);ok(third,'inspect-purchase',thirdId,'1');
 eq(ok(third,'store-purchase',thirdId).stored,{qty:3,cost:390});
 const thirdSale='YCI-SALE-007',thirdSaleDraft=ok(third,'sales-order',so(thirdSale,3,250));
 ok(third,'approve-sale',thirdSale,getSO(thirdSaleDraft,thirdSale).fingerprint);
 const thirdClose=ok(third,'fulfill-sale',thirdSale);
 eq(thirdClose.stored,{qty:0,cost:0});eq(thirdClose.statements,{cash:10825,inventory:0,equipment:0,revenue:1900,cogs:1075,waste:0,expenses:0,interest:0,operating:825,net:825,assets:10825,liabilities:0,equity:10825,balanced:true});
 eq(thirdClose.journal.filter(j=>j.event.type==='fund').length,1);
 eq(thirdClose.journal.filter(j=>j.event.type==='buy').length,3);
 eq(ok(third,'status'),thirdClose);
 eq(fs.readFileSync(file),saved);eq(fs.readFileSync(base),original);
 const result={result:'PASS',checks,processes,baselineStateSha256:hash(original),closingStateSha256:hash(saved),managerPlans:{opening:plan,approved:pendingPlan,closing:closingPlan,qcHold:hold},receipt:closing,thirdCycle:{managerPlan:thirdPlan,statements:thirdClose.statements,stored:thirdClose.stored},rejectedActions:evidence};
 console.log(JSON.stringify(result,null,2));
 if(process.argv[2])fs.writeFileSync(process.argv[2],saved,{flag:'wx'});
}finally{fs.rmSync(dir,{recursive:true,force:true})}
