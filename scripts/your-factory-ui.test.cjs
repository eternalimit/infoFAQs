const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),G=require('../games/your-factory/engine.js');
const source=fs.readFileSync(require.resolve('../games/your-factory/game.js'),'utf8'),html=fs.readFileSync(require.resolve('../games/your-factory/index.html'),'utf8');
const SAVE='your-factory-cannery-v1',SHOP='your-shop-farm-to-fortune-v1',OUTLET='your-factory-outlet-v1';
function client(store=new Map()){
 let now=Date.UTC(2026,11,16),loop,handlers={},nodes={};const noop=()=>{},roots=Object.fromEntries(['app','bottom','modal','toast'].map(id=>[id,{innerHTML:'',style:{}}]));
 const all=()=>html+Object.values(roots).map(r=>r.innerHTML).join('');
 const attr=(tag,key)=>new RegExp('(?:^|\\s)'+key+'="([^"]*)"').exec(tag)?.[1];
 const query=sel=>{if(roots[sel.slice(1)])return roots[sel.slice(1)];if(sel.startsWith('#')&&all().includes('id="'+sel.slice(1)+'"'))return nodes[sel]??=( {style:{}} );return null};
 const box={window:{FACTORY:G,matchMedia:()=>({matches:true})},document:{querySelector:query,hidden:false,addEventListener:(n,f)=>handlers[n]=f},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},Date:class extends Date{static now(){return now}},setTimeout:()=>1,clearTimeout:noop,setInterval:f=>loop=f,URL:{createObjectURL:()=>'',revokeObjectURL:noop},Blob,console};
 vm.createContext(box);vm.runInContext(source,box);
 const click=(act,attrs={})=>{const b=[...all().matchAll(/<button\b[^>]*>/g)].map(x=>x[0]).find(t=>attr(t,'data-act')===act&&Object.entries(attrs).every(([k,v])=>attr(t,'data-'+k)===String(v)));assert.ok(b,'missing '+act+JSON.stringify(attrs));assert.doesNotMatch(b,/\sdisabled(?:\s|>)/,'disabled '+act);const dataset=Object.fromEntries([...b.matchAll(/data-([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));handlers.click({target:{closest:()=>({dataset,disabled:false})}})};
 return {all,click,state:()=>JSON.parse(store.get(SAVE)||'null'),tick:()=>{now+=1600;loop()},view:x=>vm.runInContext(x,box),reload:()=>client(store),store};
}
const store=new Map([[SHOP,'{"shop":"original"}'],[OUTLET,'{"outlet":"original"}']]);let c=client(store);
assert.match(c.all(),/Start my factory/);c.click('start-game');assert.equal(c.state().crew[0],'dock');assert.equal((c.all().match(/data-act="station"/g)||[]).length,7);
c.click('plan');assert.ok(c.state().inventory.tuna.qty>0);c.click('station',{id:'fill'});assert.equal(c.state().crew[0],'fill');
c.click('start-shift');c.tick();c.tick();assert.ok(c.state().inventory.sealed.qty>0);
const before=G.book(c.state());c.click('station',{id:'inspect'});assert.equal(c.state().crew[0],'inspect');assert.ok(c.state().inventory.finished.qty>0);assert.equal(G.book(c.state()),before);
const cash=c.state().cash;c.click('station',{id:'dispatch'});assert.equal(c.state().crew[0],'dispatch');assert.ok(c.state().cash>cash);
c.click('pause');const snapshot=c.state();c.tick();assert.deepEqual(c.state(),snapshot);c=c.reload();assert.deepEqual(c.state(),snapshot);c.click('pause');while(c.state().shift.tick<G.TICKS)c.tick();c.click('close-week');assert.equal(c.state().week,2);assert.match(c.all(),/Week 1 complete/);c.click('dismiss');c.click('tab',{id:'team'});c.click('hire');assert.equal(c.state().crew.length,2);c.click('worker',{i:1});c.click('tab',{id:'factory'});c.click('station',{id:'inspect'});assert.equal(c.state().crew[1],'inspect');
c.click('tab',{id:'money'});assert.match(c.all(),/Weekly financial records/);const latest=c.state();c.click('new');c.click('new-confirm');assert.equal(c.state(),null);c.click('restore',{i:0});assert.deepEqual(c.state(),latest);assert.equal(store.get(SHOP),'{"shop":"original"}');assert.equal(store.get(OUTLET),'{"outlet":"original"}');
console.log('PASS actual board controls: seven stations, stock, worker travel, fill/seal, manual QC, truck dispatch, pause/reload, week close, hire, move worker, records, archive/restore and independent saves.');
