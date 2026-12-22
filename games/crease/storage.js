/* IndexedDB chunk persistence. No full-world read is needed to restore a session. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CreaseStorage=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const DB='crease-indexed-world-v2', LEGACY='crease-world-v1', META='current';
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('IndexedDB request failed'));});}
function completion(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||Error('IndexedDB transaction aborted'));});}
class IndexedWorldStore{
 constructor(db){this.db=db;}
 static async open(factory=globalThis.indexedDB,name=DB){
  if(!factory)throw Error('IndexedDB is not available');
  const req=factory.open(name,1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta');if(!db.objectStoreNames.contains('chunks'))db.createObjectStore('chunks');};
  return new IndexedWorldStore(await request(req));
 }
 async meta(){return (await request(this.db.transaction('meta','readonly').objectStore('meta').get(META)))||null;}
 async chunk(seed,k){const value=await request(this.db.transaction('chunks','readonly').objectStore('chunks').get([seed,k]));return value===undefined?null:value;}
 async count(){return request(this.db.transaction('chunks','readonly').objectStore('chunks').count());}
 async commit(meta,changes){
  const tx=this.db.transaction(['meta','chunks'],'readwrite'),done=completion(tx),s=tx.objectStore('chunks');
  try{
   for(const [k,value] of changes){const id=[meta.seed,k];if(value===null)s.delete(id);else s.put(value,id);}
   tx.objectStore('meta').put(meta,META);
  }catch(e){try{tx.abort();}catch{}try{await done;}catch{}throw e;}
  await done;
 }
 async migrate(legacyStorage){
  const existing=await this.meta();
  if(existing){try{legacyStorage.removeItem(LEGACY);}catch{}return existing;}
  let raw;try{raw=legacyStorage.getItem(LEGACY);}catch{return null;}
  if(!raw)return null;
  let saved;try{saved=JSON.parse(raw);}catch{throw Error('Legacy save is not valid JSON; it was preserved.');}
  if(saved.version!==1||typeof saved.seed!=='string'||!Array.isArray(saved.chunks))throw Error('Legacy save format is not supported; it was preserved.');
  const {chunks,...meta}=saved;await this.commit(meta,new Map(chunks));
  try{legacyStorage.removeItem(LEGACY);}catch{}
  return meta;
 }
 close(){this.db.close();}
}
return {IndexedWorldStore,DB,LEGACY};
});
