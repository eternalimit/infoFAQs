'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yci-receiving-'));
const cli=path.join(__dirname,'employee-receiving.js');
const state=path.join(dir,'state.json');
const order={id:'YCI-RECEIVE-001',sku:'rice',qty:3,unitCost:125,openingCash:10000};
let checks=0,processes=0;
function eq(a,b){assert.deepEqual(a,b);checks++}
function run(file,command,...args){
  const r=spawnSync(process.execPath,[cli,command,file,...args],{encoding:'utf8'});
  assert.ifError(r.error);processes++;return r;
}
function ok(file,command,...args){const r=run(file,command,...args);eq(r.status,0);eq(r.stderr,'');return JSON.parse(r.stdout)}
function no(file,command,pattern,...args){
  const before=fs.readFileSync(file),r=run(file,command,...args);
  eq(r.status,1);eq(r.stdout,'');assert.match(r.stderr,pattern);checks++;
  eq(fs.readFileSync(file),before);return r.stderr.trim();
}
try{
  const evidence=[];
  const init=ok(state,'init',JSON.stringify(order));eq(init.status,'AWAITING_APPROVAL');eq(init.statements.cash,10000);
  evidence.push({action:'initialize',status:init.status,cash:init.statements.cash});
  evidence.push({action:'unapproved receiving',rejection:no(state,'receive',/approved work order/)});
  evidence.push({action:'mismatched approval',rejection:no(state,'approve',/missing or mismatched/,'f'.repeat(64))});
  // Independently calculate the digest from the exact authorized fields.
  const approval=crypto.createHash('sha256').update(JSON.stringify(order)).digest('hex');
  eq(init.approvalFingerprint,approval);
  eq(ok(state,'approve',approval).status,'APPROVED');
  evidence.push({action:'duplicate approval',rejection:no(state,'approve',/missing or mismatched/,approval)});
  const received=ok(state,'receive');
  eq(received.status,'RECEIVED');eq(received.receiving,{qty:3,cost:375});
  eq(received.statements.cash,9625);eq(received.statements.inventory,375);
  evidence.push({action:'receive',status:received.status,quantity:received.receiving.qty,cost:received.receiving.cost,cash:received.statements.cash});
  evidence.push({action:'duplicate receiving',rejection:no(state,'receive',/unused approved/)});
  evidence.push({action:'premature storage',rejection:no(state,'store',/passed inspection/)});
  evidence.push({action:'invalid QC count',rejection:no(state,'inspect',/Invalid accepted quantity/,'4')});
  const held=ok(state,'status');
  eq(held,received); // Separate node process reloads actual saved file.
  const qc=ok(state,'inspect','3');
  eq(qc.inspection,{inspected:3,accepted:3,rejected:0});eq(qc.status,'QC_PASSED');
  evidence.push({action:'quality inspection',status:qc.status,...qc.inspection});
  fs.mkdirSync(state+'.lock');
  evidence.push({action:'concurrent-writer lock',rejection:no(state,'store',/locked/)});
  fs.rmdirSync(state+'.lock');
  const stored=ok(state,'store');eq(stored.status,'STORED');
  evidence.push({action:'duplicate storage',rejection:no(state,'store',/passed inspection/)});
  const restart=ok(state,'status');eq(stored,restart);
  // Independent accounting oracle: fixed quantities, approved price, and journal reconstruction.
  const expectedCost=order.qty*order.unitCost;
  eq(restart.receiving,{qty:0,cost:0});eq(restart.stored,{qty:3,cost:expectedCost});
  eq(restart.statements,{cash:9625,inventory:375,equipment:0,revenue:0,cogs:0,waste:0,expenses:0,interest:0,operating:0,net:0,assets:10000,liabilities:0,equity:10000,balanced:true});
  const postings={};
  for(const j of restart.journal){
    eq(j.lines.reduce((s,l)=>s+l.debit-l.credit,0),0);
    for(const l of j.lines)postings[l.account]=(postings[l.account]||0)+l.debit-l.credit;
  }
  eq(postings,{cash:9625,capital:-10000,inventory:375});
  eq(restart.journal.map(x=>x.event.id),['YCI-RECEIVE-001:fund','YCI-RECEIVE-001:receive','YCI-RECEIVE-001:store']);
  eq(restart.journal.filter(x=>x.event.type==='buy').length,1);
  eq(restart.journal.find(x=>x.event.type==='buy').event.amount,375);
  eq(restart.journal.find(x=>x.event.id.endsWith(':store')).lines,[]);
  evidence.push({action:'storage and fresh-process readback',status:restart.status,stored:restart.stored,cash:restart.statements.cash,purchasePostings:1});
  // A second order tests failed QC: stock stays in the receiving pool on HOLD.
  const failed=path.join(dir,'failed.json'),failedOrder={...order,id:'YCI-QC-FAIL-001'};
  const f=ok(failed,'init',JSON.stringify(failedOrder));ok(failed,'approve',f.approvalFingerprint);ok(failed,'receive');
  eq(ok(failed,'inspect','2').status,'QC_HOLD');
  evidence.push({action:'failed QC storage',rejection:no(failed,'store',/passed inspection/)});
  const failedRestart=ok(failed,'status');eq(failedRestart.receiving,{qty:3,cost:375});eq(failedRestart.stored,{qty:0,cost:0});
  // Inadequate virtual cash must not partially commit receiving.
  const low=path.join(dir,'low.json'),lowOrder={...order,id:'YCI-NO-FUNDS-001',openingCash:374};
  const l=ok(low,'init',JSON.stringify(lowOrder));ok(low,'approve',l.approvalFingerprint);
  evidence.push({action:'insufficient virtual cash',rejection:no(low,'receive',/Insufficient cash/)});
  eq(ok(low,'status').statements.cash,374);
  // Accidental state corruption is detected; the original successful state is preserved.
  const corrupt=path.join(dir,'corrupt.json');const saved=fs.readFileSync(state,'utf8');
  const envelope=JSON.parse(saved);envelope.state.order.qty=4;fs.writeFileSync(corrupt,JSON.stringify(envelope));
  evidence.push({action:'corrupted state checksum',rejection:no(corrupt,'status',/checksum mismatch/)});
  eq(fs.readFileSync(state,'utf8'),saved);
  const result={result:'PASS',checks,processes,receipt:restart,evidence,stateSha256:crypto.createHash('sha256').update(saved).digest('hex')};
  console.log(JSON.stringify(result,null,2));
  if(process.argv[2])fs.writeFileSync(process.argv[2],saved,{flag:'wx'});
}finally{fs.rmSync(dir,{recursive:true,force:true})}
