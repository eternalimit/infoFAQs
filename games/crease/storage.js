/* YOUR.ZONE local Eventhouse > validated lakehouse > inventory pipeline.
   All stages and surviving simulation checkpoint commit in one IndexedDB transaction. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./world.js'));else root.CreaseStorage=factory(root.CreaseWorld);})(globalThis,function(W){
'use strict';
const DB='your-zone-crease-eventhouse-v3',STORES=['checkpoint','eventhouse','lakehouse','packages','movements','balances'],BINS=['RECEIVING','STOCK'];
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('Database request failed'));});
const completed=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(t.error||Error('Transaction aborted'));});
const valid=(ok,msg)=>{if(!ok)throw Error(msg);};
function normalize(e){
 valid(e&&e.kind==='destroyed'&&typeof e.runId==='string'&&e.runId.length>0&&Number.isSafeInteger(e.wave)&&e.wave>0&&typeof e.entity==='string'&&new RegExp('^'+e.wave+':\\d+$').test(e.entity)&&e.id===e.runId+'/'+e.entity&&Object.hasOwn(W.MATERIAL,e.objectType)&&Number.isFinite(e.impact)&&e.impact>=0&&Number.isSafeInteger(e.chain)&&e.chain>0&&Number.isSafeInteger(e.tick)&&e.tick>=0,'Invalid destruction event');
 return {id:e.id,runId:e.runId,wave:e.wave,sourceEntity:e.entity,objectType:e.objectType,material:W.MATERIAL[e.objectType],quantity:1,unit:'object-equivalent',tick:e.tick};
}
function receipt(row){return {id:row.id,sourceEvent:row.id,sourceEntity:row.sourceEntity,runId:row.runId,wave:row.wave,material:row.material,received:row.quantity,quantity:row.quantity,bin:'RECEIVING',unit:row.unit};}
function transfer(p,bin){valid(p&&p.quantity>0&&BINS.includes(bin)&&bin!==p.bin,'Invalid warehouse transfer');return {...p,bin};}
function issue(p,quantity){valid(p&&p.bin==='STOCK'&&Number.isSafeInteger(quantity)&&quantity>0&&quantity<=p.quantity,'Invalid goods issue');return {...p,quantity:p.quantity-quantity};}
function movement(id,p,kind,from,to,quantity){return {id,packageId:p.id,sourceEvent:p.sourceEvent,material:p.material,kind,from,to,quantity,unit:p.unit,sequence:1};}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
class ZoneStore{
 constructor(db){this.db=db;}
 static async open(factory=globalThis.indexedDB,name=DB){
  valid(factory,'IndexedDB unavailable');const r=factory.open(name,2);r.onupgradeneeded=()=>{for(const s of STORES){const table=r.result.objectStoreNames.contains(s)?r.transaction.objectStore(s):r.result.createObjectStore(s,{keyPath:'id'});if(s==='eventhouse'&&!table.indexNames.contains('tick'))table.createIndex('tick','tick');if(s==='movements'&&!table.indexNames.contains('package'))table.createIndex('package','packageId');}};return new ZoneStore(await req(r));
 }
 async read(store,id){return req(this.db.transaction(store).objectStore(store).get(id));}
 async checkpoint(){return (await this.read('checkpoint','current'))?.state||null;}
 async totals(){const rows=await req(this.db.transaction('balances').objectStore('balances').getAll());return Object.fromEntries(rows.map(b=>[b.id,b.quantity]));}
 async count(store){return req(this.db.transaction(store).objectStore(store).count());}
 async trace(id){const tx=this.db.transaction(['eventhouse','lakehouse','packages','movements']),e=await req(tx.objectStore('eventhouse').get(id)),row=await req(tx.objectStore('lakehouse').get(id)),p=await req(tx.objectStore('packages').get(id)),moves=await req(tx.objectStore('movements').index('package').getAll(id));moves.sort((a,b)=>(a.sequence||1)-(b.sequence||1));return {event:e,row,package:p,receipt:moves.find(m=>m.kind==='goods receipt'),movements:moves};}
 async commit(checkpoint,events){
  const tx=this.db.transaction(STORES,'readwrite'),done=completed(tx),store=s=>tx.objectStore(s);
  try{
   const current=await req(store('checkpoint').get('current'));
   // Reject stale multi-tab writers and never overwrite a more recent checkpoint.
   valid(!current||current.state.runId===checkpoint.runId&&current.state.seed===checkpoint.seed&&checkpoint.tick>=current.state.tick&&checkpoint.revision===current.state.revision+1,'Stale save; reload before continuing');
   const totals=Object.fromEntries((await req(store('balances').getAll())).map(b=>[b.id,b.quantity]));
   valid(checkpoint.version===3&&typeof checkpoint.seed==='string'&&Number.isSafeInteger(checkpoint.wave)&&checkpoint.wave>=1&&Number.isSafeInteger(checkpoint.tick)&&checkpoint.tick>=0&&Array.isArray(checkpoint.bodies)&&checkpoint.bodies.length<=41&&checkpoint.bodies.every(b=>!b.dead),'Invalid active checkpoint');
   let accepted=0;const recipes=new Map();
   for(const e of events){
    const row=normalize(e);if(!recipes.has(e.wave))recipes.set(e.wave,W.recipe(checkpoint.seed,e.wave));valid(recipes.get(e.wave).items.some(i=>i.key===e.entity&&i.type===e.objectType),'Destruction source does not belong to seeded wave');valid(e.runId===checkpoint.runId&&e.wave<=checkpoint.wave&&e.tick<=checkpoint.tick,'Event outside checkpoint');
    const exists=await req(store('eventhouse').get(e.id));if(exists){valid(same(exists,e),'Conflicting duplicate event');continue;}
    const p=receipt(row);store('eventhouse').add(e);store('lakehouse').add(row);store('packages').add(p);store('movements').add(movement(p.id+'/receipt',p,'goods receipt','WORLD',p.bin,p.quantity));totals[p.material]=(totals[p.material]||0)+p.quantity;accepted++;
   }
   for(const [id,quantity] of Object.entries(totals))store('balances').put({id,quantity});
   for(const b of checkpoint.bodies){if(b.key)valid(!await req(store('eventhouse').get(checkpoint.runId+'/'+b.key)),'Destroyed entity cannot reappear');}
   store('checkpoint').put({id:'current',state:checkpoint});await done;return {totals,accepted};
  }catch(e){try{tx.abort();}catch{}try{await done;}catch{}throw e;}
 }
 async movePackage(id,bin,taskId){
  valid(typeof taskId==='string'&&taskId.length>0,'Warehouse task ID required');
  const tx=this.db.transaction(['packages','movements'],'readwrite'),done=completed(tx),pks=tx.objectStore('packages'),moves=tx.objectStore('movements');
  try{const task=id+'/move/'+taskId,prior=await req(moves.get(task));if(prior){valid(prior.to===bin,'Conflicting warehouse task');await done;return prior;}const p=await req(pks.get(id)),next=transfer(p,bin),m=movement(task,p,'warehouse task',p.bin,bin,p.quantity);m.sequence=1+await req(moves.index('package').count(id));pks.put(next);moves.add(m);await done;return m;}
  catch(e){try{tx.abort();}catch{}try{await done;}catch{}throw e;}
 }
 async issuePackage(id,quantity,taskId){
  valid(typeof taskId==='string'&&taskId.length>0,'Warehouse task ID required');
  const tx=this.db.transaction(['packages','movements','balances'],'readwrite'),done=completed(tx),pks=tx.objectStore('packages'),moves=tx.objectStore('movements'),balances=tx.objectStore('balances');
  try{const task=id+'/issue/'+taskId,prior=await req(moves.get(task));if(prior){valid(prior.quantity===quantity,'Conflicting goods issue');await done;return prior;}const p=await req(pks.get(id)),next=issue(p,quantity),balance=await req(balances.get(p.material));valid(balance&&balance.quantity>=quantity,'Insufficient inventory');const m=movement(task,p,'goods issue',p.bin,'CONSUMED',quantity);m.sequence=1+await req(moves.index('package').count(id));pks.put(next);moves.add(m);balances.put({id:p.material,quantity:balance.quantity-quantity});await done;return m;}
  catch(e){try{tx.abort();}catch{}try{await done;}catch{}throw e;}
 }
 async latest(limit=12){const tx=this.db.transaction('eventhouse'),r=tx.objectStore('eventhouse').index('tick').openCursor(null,'prev'),rows=[];return new Promise((resolve,reject)=>{r.onerror=()=>reject(r.error);r.onsuccess=()=>{const c=r.result;if(!c||rows.length>=limit)return resolve(rows);rows.push(c.value);c.continue();};});}
 close(){this.db.close();}
}
return {ZoneStore,DB,STORES,normalize,receipt,transfer,issue,movement};
});
