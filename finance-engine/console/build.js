'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.argv[2]||path.join(__dirname,'dist'));
const files={'node:crypto':'console/browser-sha256.js','./engine':'engine.js','./employee-sales':'employee-sales.js','./employee-replenishment':'employee-replenishment.js','./employee-expenses':'employee-expenses.js','./employee-workflow':'employee-workflow.js'};
const source=Object.entries(files).map(([name,file])=>JSON.stringify(name)+':function(require,module,exports){\n'+fs.readFileSync(path.join(root,file),'utf8')+'\n}').join(',\n');
const baseline=fs.readFileSync(path.join(root,'evidence/YCI-EXPENSE-001-state.json'),'utf8');
const state=JSON.parse(baseline);
if(crypto.createHash('sha256').update(JSON.stringify(state.state)).digest('hex')!==state.checksum)throw Error('Seed checksum mismatch');
const js="(function(){'use strict';const factories={"+source+"},cache={};function require(name){if(!Object.hasOwn(factories,name))throw Error('Unknown module '+name);if(!cache[name]){const m={exports:{}};cache[name]=m;factories[name](require,m,m.exports)}return cache[name].exports}const workflow=require('./employee-workflow');window.YCI=Object.freeze({workflow,expenses:require('./employee-expenses'),replenishment:require('./employee-replenishment'),sha256:require('node:crypto').sha256,baseline:"+JSON.stringify(state)+"});})();\n";
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'kernel.js'),js);
for(const file of ['index.html','ui.js','style.css'])fs.copyFileSync(path.join(__dirname,file),path.join(out,file));
console.log('Built management console: '+out);
if(process.argv[3]){
 const html=fs.readFileSync(path.join(out,'index.html'),'utf8')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+fs.readFileSync(path.join(out,'style.css'),'utf8')+'\n</style>')
 .replace('<script src="kernel.js"></script>',()=>'<script>\n'+fs.readFileSync(path.join(out,'kernel.js'),'utf8')+'\n</script>')
 .replace('<script src="ui.js"></script>',()=>'<script>\n'+fs.readFileSync(path.join(out,'ui.js'),'utf8')+'\n</script>');
 fs.writeFileSync(path.resolve(process.argv[3]),html);
}
