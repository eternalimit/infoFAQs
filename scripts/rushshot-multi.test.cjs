// Rushshot-multi is a full copy of Rushshot with its own save data.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.resolve(__dirname,'../games/rushshot-multi'),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const Y=require(path.join(dir,'engine.js')),{Rush}=require(path.join(dir,'rush.js'));
test('scripts parse and the page loads its own files',()=>{for(const f of ['engine.js','rush.js','art.js','app.js'])new vm.Script(read(f),{filename:f});const html=read('index.html');for(const f of ['style.css','engine.js','rush.js','art.js','app.js'])assert.ok(html.includes('"'+f+'?v='),f);assert.ok(html.includes('https://infofaqs.com/games/rushshot-multi/'));});
test('save data is separate from the original game',()=>{const app=read('app.js');assert.ok(!/'your-rush-profile|'your-engine-lab-/.test(app));assert.equal((app.match(/'rushshot-multi-[a-z0-9-]+'/g)||[]).length,4);});
test('certified shots clear the first 200 boards and flow straight into the next',()=>{const r=new Rush({stats:{standard:true}});for(let n=1;n<=200;n++){assert.equal(r.level,n);for(const [a,p] of Y.certify(Y.levelFor(n))){if(r.level!==n)break;assert.ok(r.fire(a,p));let t=0;while(r.level===n&&(r.engine.shot||!r.ready)){r.step();assert.ok(!r.failed&&++t<1400,'level '+n);}}assert.equal(r.level,n+1);}});
