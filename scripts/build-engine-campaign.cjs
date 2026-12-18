const fs=require('fs'),crypto=require('crypto'),{candidate,certify,LEVEL_COUNT,isTarget}=require('../games/your-engine-lab/engine.js');
const seen=new Set(),variants=[],stats=Array.from({length:10},()=>({levels:0,targets:0,obstacles:0,bank:0,shots:0,maxVariant:0})),hash=crypto.createHash('sha256');
for(let n=1;n<=LEVEL_COUNT;n++){
 let found=false;for(let v=0;v<1296;v++){
 const l=candidate(n,v);if(!l)continue;
 const key=l.objects.map(o=>[o.type,o.x,o.y].join(':')).sort().join('|');if(seen.has(key))continue;
 const sol=certify(l);if(!sol)continue;
 seen.add(key);variants.push(v.toString(36).padStart(2,'0'));hash.update(JSON.stringify([n,key,sol]));let s=stats[l.band];s.levels++;s.targets+=l.objects.filter(o=>isTarget(o.type)).length;s.obstacles+=l.objects.filter(o=>['wall','crate'].includes(o.type)).length;s.bank+=l.goals.some(g=>g.bank!==null);s.shots+=l.shots;s.maxVariant=Math.max(s.maxVariant,v);found=true;break;
 }if(!found)throw Error('No solution '+n);if(n%1000===0)console.log(n,stats[(n-1)/1000|0]);
}
const p=require('path').resolve(__dirname,'../games/your-engine-lab/engine.js');let src=fs.readFileSync(p,'utf8');src=src.replace(/const VARIANTS = "[^"]*";/, 'const VARIANTS = "'+variants.join('')+'";');fs.writeFileSync(p,src);console.log('Verified unique:',seen.size,'digest:',hash.digest('hex'));
