/* Shared factory skill qualification. Mechanics extracted without changing earned XP. */
(function(root,build){
'use strict';
if(typeof module==='object'&&module.exports)module.exports=build(require('../../games/your-factory/engine.js'));
else root.FactorySkills=build(root.FACTORY);
})(globalThis,function(G){
'use strict';
const RANK_XP=[0,20,50,90,140],RANK_NAME=['Trainee','Associate','Specialist','Supervisor','Expert'];
const fulfillment=r=>r.orders>0?r.sold/r.orders:0;
const productive=r=>r.orders>0&&r.sold>0&&r.filled>0;
const profit=r=>r.operating>0&&r.closingCash>=0;
const ratio=(n,d)=>d>0?n/d:0;
const skillDefinitions=[
 {id:'purchasing',name:'Purchasing',icon:'🚚',focus:'Buy paired materials. Avoid spoiled stock.',earn:(r,q)=>r.filled>0&&(r.procurement>0||r.openingBook>0)?5+(r.spoiled<=r.filled*q.rawRatio*.05?5:0)+(r.spoiled===0?5:0):0,jobs:[
 ['Lean inventory','Produce profitably with spoilage at most 2% of raw material used.',(r,q)=>productive(r)&&profit(r)&&r.spoiled<=r.filled*q.rawRatio*.02],
 ['Waste controller','Ship at least 85% of orders profitably with zero raw spoilage.',r=>productive(r)&&profit(r)&&fulfillment(r)>=.85&&r.spoiled===0]]},
 {id:'production',name:'Production',icon:'⚙️',focus:'Fill more actual customer orders.',earn:r=>r.filled>0?5+(ratio(r.filled,r.orders)>=.75?5:0)+(ratio(r.filled,r.orders)>=.95?5:0):0,jobs:[
 ['Production lead','Fill at least 85% of the week’s orders.',r=>r.orders>0&&ratio(r.filled,r.orders)>=.85],
 ['Throughput specialist','Fill 95% and ship 85% of orders in a profitable week.',r=>productive(r)&&profit(r)&&ratio(r.filled,r.orders)>=.95&&fulfillment(r)>=.85]]},
 {id:'quality',name:'Quality control',icon:'🔍',focus:'Inspect finished batches and keep the line clear.',earn:r=>r.inspected>0?5+(r.filled>0&&ratio(r.inspected,r.filled)>=.85?5:0)+(r.filled>0&&ratio(r.inspected,r.filled)>=.98?5:0):0,jobs:[
 ['Quality lead','Inspect at least 90% as many units as you filled this week.',r=>r.filled>0&&ratio(r.inspected,r.filled)>=.90],
 ['Inspection specialist','Inspect 98% of filled volume and ship 90% of orders.',r=>productive(r)&&ratio(r.inspected,r.filled)>=.98&&fulfillment(r)>=.90]]},
 {id:'sales',name:'Sales',icon:'📦',focus:'Ship orders customers actually placed.',earn:r=>r.sold>0?5+(fulfillment(r)>=.75?5:0)+(fulfillment(r)>=.95?5:0):0,jobs:[
 ['Order champion','Ship at least 90% of customer orders.',r=>r.sold>0&&fulfillment(r)>=.90],
 ['Account director','Ship 98% of orders in a profitable week.',r=>r.sold>0&&profit(r)&&fulfillment(r)>=.98]]},
 {id:'management',name:'Management',icon:'👷',focus:'Balance fulfilled orders and operating results.',earn:r=>r.sold>0&&profit(r)?5+(fulfillment(r)>=.75?5:0)+(fulfillment(r)>=.95?5:0):0,jobs:[
 ['Operations supervisor','Fulfill 85% of orders and earn an operating profit.',r=>r.sold>0&&profit(r)&&fulfillment(r)>=.85],
 ['Factory director','Fulfill 95% of orders and out-earn Dana.',r=>r.sold>0&&profit(r)&&fulfillment(r)>=.95&&r.operating>r.rival.operating]]},
 {id:'finance',name:'Finance',icon:'💰',focus:'Make a profit, protect cash, beat the rival.',earn:r=>r.sold>0&&profit(r)?10+(r.operating>r.rival.operating?5:0):0,jobs:[
 ['Cash controller','Earn a profit and close with at least opening cash.',r=>r.sold>0&&profit(r)&&r.closingCash>=r.openingCash],
 ['Market leader','Beat Dana with an operating margin of at least 20%.',r=>r.sold>0&&profit(r)&&r.revenue>0&&ratio(r.operating,r.revenue)>=.20&&r.operating>r.rival.operating]]}
];
const skillRank=xp=>RANK_XP.reduce((rank,v,i)=>xp>=v?i+1:rank,1);
const skillCache=new WeakMap();
function skillsProfile(s){
 const cached=skillCache.get(s);if(cached)return cached;
 const values=skillDefinitions.map(d=>({id:d.id,xp:0,rank:1,completed:[false,false],lastXP:0,lastRank:1,lastJobs:[]}));
 const weeks=(s.career?.completed||[]).flatMap(x=>x.history.map(r=>({r,q:G.LEVELS[x.level]}))).concat(s.history.map(r=>({r,q:G.rules(s)})));
 for(const {r,q} of weeks)for(let i=0;i<values.length;i++){
  const d=skillDefinitions[i],v=values[i];v.lastRank=v.rank;v.lastJobs=[];
  // Only an assignment already unlocked before the week starts can be claimed.
  for(let j=0;j<d.jobs.length;j++)if(!v.completed[j]&&v.rank>=[2,4][j]&&d.jobs[j][2](r,q)){v.completed[j]=true;v.lastJobs.push(d.jobs[j][0])}
  v.lastXP=d.earn(r,q);v.xp+=v.lastXP;v.rank=skillRank(v.xp);
 }
 const result={values,total:values.reduce((n,v)=>n+v.xp,0),credentials:values.reduce((n,v)=>n+v.completed.filter(Boolean).length,0),weeks:weeks.length};
 skillCache.set(s,result);return result;
}
function nextAssignment(s){
 const p=skillsProfile(s),pending=[];
 p.values.forEach((v,i)=>skillDefinitions[i].jobs.forEach(([title,target],j)=>{
  if(!v.completed[j])pending.push({id:v.id,title,target,unlocked:v.rank>=[2,4][j],xpNeeded:Math.max(0,RANK_XP[[2,4][j]-1]-v.xp),tier:j});
 }));
 return pending.sort((a,b)=>Number(b.unlocked)-Number(a.unlocked)||a.tier-b.tier||a.xpNeeded-b.xpNeeded)[0]||null;
}
return Object.freeze({RANK_XP,RANK_NAME,skillDefinitions,skillRank,skillsProfile,nextAssignment});
});
