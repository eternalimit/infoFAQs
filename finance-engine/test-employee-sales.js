'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yci-sales-'));
const cli=path.join(__dirname,'employee-receiving.js'),base=path.join(__dirname,'evidence/YCI-RECEIVE-001-state.json'),file=path.join(dir,'company.json');
const original=fs.readFileSync(base),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
let checks=0,processes=0;
function eq(a,b){assert.deepEqual(a,b);checks++}
function run(f,command,...args){const r=spawnSync(process.execPath,[cli,command,f,...args],{encoding:'utf8'});assert.ifError(r.error);processes++;return r}
function ok(f,command,...args){const r=run(f,command,...args);eq(r.status,0);eq(r.stderr,'');return JSON.parse(r.stdout)}
function reject(f,command,pattern,...args){
 const before=fs.readFileSync(f),r=run(f,command,...args);eq(r.status,1);eq(r.stdout,'');assert.match(r.stderr,pattern);checks++;eq(fs.readFileSync(f),before);
 return {action:command,rejection:r.stderr.trim()};
}
const order=(id,qty=2,unitPrice=200)=>JSON.stringify({id,qty,unitPrice});
const find=(r,id)=>r.sales.orders.find(o=>o.id===id);
try{
 eq(hash(original),'1132674842318460322fcc81940174c6132a21063c50c491bf42990cb3a6dbb5');
 fs.copyFileSync(base,file);
 const evidence=[],initial=ok(file,'status');
 eq(initial.stored,{qty:3,cost:375});eq(initial.statements.cash,9625);eq(initial.journal.length,3);
 const saleId='YCI-SALE-001',terms={id:saleId,sourceWorkOrder:'YCI-RECEIVE-001',sku:'stock.rice',qty:2,unitPrice:200};
 const fp=hash(JSON.stringify(terms));
 evidence.push(reject(file,'sales-order',/Invalid sales amount/,order('INVALID',Number.MAX_SAFE_INTEGER,2)));
 const draft=ok(file,'sales-order',order(saleId));eq(find(draft,saleId).fingerprint,fp);eq(draft.sales.available,3);eq(draft.journal,initial.journal);
 evidence.push(reject(file,'sales-order',/Duplicate sales order ID/,order(saleId)));
 evidence.push(reject(file,'fulfill-sale',/unused approved/,saleId));
 evidence.push(reject(file,'approve-sale',/missing or mismatched/,saleId,'a'.repeat(64)));
 const approved=ok(file,'approve-sale',saleId,fp);
 eq(approved.sales.reserved,2);eq(approved.sales.available,1);eq(approved.journal,initial.journal);
 evidence.push(reject(file,'approve-sale',/missing or mismatched/,saleId,fp));
 // Reserve controls apply across independent customer orders on the same stock.
 const second='YCI-SALE-002',two=ok(file,'sales-order',order(second));
 evidence.push(reject(file,'approve-sale',/Insufficient unreserved inventory/,second,find(two,second).fingerprint));
 eq(find(ok(file,'cancel-sale',second),second).status,'CANCELLED');
 evidence.push(reject(file,'fulfill-sale',/unused approved/,second));
 const third='YCI-SALE-003',one=ok(file,'sales-order',order(third,1,200));
 const thirdApproved=ok(file,'approve-sale',third,find(one,third).fingerprint);
 eq(thirdApproved.sales.reserved,3);eq(thirdApproved.sales.available,0);
 const cancelled=ok(file,'cancel-sale',third);
 eq(cancelled.sales.reserved,2);eq(cancelled.sales.available,1);eq(cancelled.journal,initial.journal);
 const fulfilled=ok(file,'fulfill-sale',saleId);
 eq(find(fulfilled,saleId).status,'FULFILLED');eq(find(fulfilled,saleId).cogs,250);
 eq(fulfilled.sales.available,1);eq(fulfilled.sales.reserved,0);
 evidence.push(reject(file,'fulfill-sale',/unused approved/,saleId));
 evidence.push(reject(file,'cancel-sale',/Only unfulfilled/,saleId));
 const restart=ok(file,'status');
 eq(restart,fulfilled);
 eq(restart.stored,{qty:1,cost:125});eq(restart.receiving,{qty:0,cost:0});
 // Independent arithmetic and postings oracle, not calls into engine calculation.
 const cost=2*125,price=2*200,net=price-cost;
 eq(restart.statements,{cash:10000-375+price,inventory:375-cost,equipment:0,revenue:price,cogs:cost,waste:0,expenses:0,interest:0,operating:net,net,assets:10000+net,liabilities:0,equity:10000+net,balanced:true});
 eq(restart.journal.slice(0,3),initial.journal);
 eq(restart.journal.map(j=>j.event.id),['YCI-RECEIVE-001:fund','YCI-RECEIVE-001:receive','YCI-RECEIVE-001:store','sale:YCI-SALE-001:fulfill']);
 const last=restart.journal.at(-1);
 eq(last.event,{id:'sale:YCI-SALE-001:fulfill',type:'sell',sku:'stock.rice',qty:2,amount:400});
 eq(last.lines,[{account:'cash',debit:400,credit:0},{account:'revenue',debit:0,credit:400},{account:'inventory',debit:0,credit:250},{account:'cogs',debit:250,credit:0}]);
 const balances={};
 for(const receipt of restart.journal){
   eq(receipt.lines.reduce((s,l)=>s+l.debit-l.credit,0),0);
   for(const l of receipt.lines)balances[l.account]=(balances[l.account]||0)+l.debit-l.credit;
 }
 eq(balances,{cash:10025,capital:-10000,inventory:125,revenue:-400,cogs:250});
 eq(restart.journal.filter(j=>j.event.type==='buy').length,1);
 const saved=fs.readFileSync(file);
 // Reuse the exact same persisted state for full depletion with a new order.
 const depletion=path.join(dir,'depletion.json');fs.copyFileSync(file,depletion);
 const finalId='YCI-SALE-004',finalDraft=ok(depletion,'sales-order',order(finalId,1,250));
 ok(depletion,'approve-sale',finalId,find(finalDraft,finalId).fingerprint);
 const zero=ok(depletion,'fulfill-sale',finalId);eq(zero.stored,{qty:0,cost:0});eq(zero.statements.inventory,0);eq(zero.statements.cogs,375);
 eq(ok(depletion,'status'),zero);
 const tooMany='YCI-SALE-005',empty=ok(depletion,'sales-order',order(tooMany,1));
 evidence.push(reject(depletion,'approve-sale',/Insufficient unreserved inventory/,tooMany,find(empty,tooMany).fingerprint));
 // A pre-inspection order cannot enter sales.
 const receiving=path.join(dir,'receiving.json'),o=ok(receiving,'init',JSON.stringify({id:'YCI-UNINSPECTED',sku:'rice',qty:3,unitCost:125,openingCash:10000}));
 ok(receiving,'approve',o.approvalFingerprint);ok(receiving,'receive');
 evidence.push(reject(receiving,'sales-order',/cleared stock/,order('YCI-PREMATURE')));
 eq(fs.readFileSync(file),saved);eq(fs.readFileSync(base),original);
 const result={result:'PASS',checks,processes,baselineStateSha256:hash(original),closingStateSha256:hash(saved),receipt:restart,rejectedActions:evidence};
 console.log(JSON.stringify(result,null,2));
 if(process.argv[2])fs.writeFileSync(process.argv[2],saved,{flag:'wx'});
}finally{fs.rmSync(dir,{recursive:true,force:true})}
