'use strict';
const fs=require('node:fs'),path=require('node:path'),child=require('node:child_process'),os=require('node:os');
const out=path.resolve(process.argv[2]||path.join(__dirname,'dist'));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'yci-customer-'));
try{
 child.execFileSync(process.execPath,[path.join(__dirname,'../console/build.js'),temp],{stdio:'inherit'});
 let h=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 h=h.replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+fs.readFileSync(path.join(__dirname,'style.css'),'utf8')+'\n</style>');
 for(const f of ['kernel.js','core.js','ui.js']) h=h.replace('<script src="'+f+'"></script>',()=>'<script>\n'+fs.readFileSync(path.join(f==='kernel.js'?temp:__dirname,f),'utf8')+'\n</script>');
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,h);console.log('Built YOUR.CUSTOMER '+out);
}finally{fs.rmSync(temp,{recursive:true,force:true})}
