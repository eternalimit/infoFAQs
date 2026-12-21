/* Route physical deliveries into the existing five browser-local applications.
 * Arcades never create currency, invent stock, or change the campaign rules. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.YTown=factory();})(globalThis,function(){
'use strict';
const LOCS=['shop','factory','customer','manager'];
const names={shop:'Market',factory:'Works',customer:'Customers',manager:'Dispatch',company:'Town Hall'};
const icons={shop:'🏪',factory:'🏭',customer:'👥',manager:'🚚',company:'🏛️'};
const positions=[{x:490,y:175},{x:700,y:245},{x:490,y:350},{x:700,y:465}];
function getJobs(H,storage,deps,choices={}){
 const read=k=>storage.getItem(k),out=[];
 for(const [i,loc] of LOCS.entries()){
  try{const scene=H.worldScene(read,loc,deps),action=scene.actions.find(a=>a.id===choices[loc])||scene.actions[0];if(action)out.push({loc,id:action.id,label:action.label,choices:scene.actions,facts:scene.facts,title:scene.title,...positions[i],icon:icons[loc],name:names[loc],before:read(H.KEYS[loc]||H.KEYS.company)});}catch(e){out.push({loc,error:e.message,...positions[i],icon:icons[loc],name:names[loc]});}
 }return out;
}
async function perform(H,storage,deps,locks,job){
 if(!job||!LOCS.includes(job.loc)||!job.id||job.id.startsWith('capital:'))throw Error('Select an available town job');
 if(!locks)throw Error('Safe writes unavailable; open the town office');
 const key=H.KEYS[job.loc]||H.KEYS.company;
 const name=(job.loc==='shop'||job.loc==='factory')?key+'-writer':'yci-company-writer';
 return locks.request(name,{ifAvailable:true},lock=>{if(!lock)throw Error('Another app is editing this record; try again');
  if(storage.getItem(key)!==job.before)throw Error('Town changed; aim at the refreshed job');
  return H.worldPerform(storage,job.loc,job.id,deps);
 });
}
return {LOCS,names,icons,getJobs,perform};
});
