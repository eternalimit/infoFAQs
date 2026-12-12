import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const source=readFileSync(process.argv[2] ?? 'catbot100.html','utf8');
const lines=source.split('\n').filter(line=>line.includes('const blob=new Blob([JSON.stringify(lastManifest,null,2)'));
assert.equal(lines.length,1,'exactly one manifest export statement');
const line=lines[0].trim();
assert.ok(['const blob=new Blob([JSON.stringify(lastManifest,null,2)+"\\n"],{type:"application/json"});','const blob=new Blob([JSON.stringify(lastManifest,null,2)+"\\\\n"],{type:"application/json"});'].includes(line),'unexpected export statement; review required');
for (const lastManifest of [{artifacts:[]},{artifacts:[{id:'A1',name:'Stone Brick'}],manifestSha256:'fixture'}]) {
  const blob=runInNewContext(line+'\nblob;', {Blob,lastManifest});
  const raw=await blob.text();
  assert.equal(blob.type,'application/json');
  assert.deepEqual(JSON.parse(raw),lastManifest);
  assert.equal(raw.at(-1),'\n');
}
console.log('PASS: empty and populated exported Blob parse as JSON, preserve payload and end in LF');
