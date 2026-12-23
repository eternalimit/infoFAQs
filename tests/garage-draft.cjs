const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),ctx={TextEncoder};ctx.window=ctx
for(const file of ['financial.js','customer.js','company.js','bridge'])vm.runInNewContext(file==='bridge'?fs.readFileSync('your-zone/garage-to-the-bank/index.html','utf8').split('<script>')[1].split('async function send')[0]:fs.readFileSync('yci/core/'+file,'utf8'),ctx)
const data=new Map(),db={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},p={uid:'a'.repeat(32),model:'test',price:'15',q:'2',state:2}
const read=()=>ctx.Customer.verifyCompany(db.getItem(ctx.Customer.COMPANY_KEY),ctx.YCI)
let before=read().receipt.statements,id=ctx.draft(p,db),raw=JSON.stringify([...data])
assert.equal(ctx.draft(p,db),id);assert.equal(JSON.stringify([...data]),raw)
assert.deepEqual(read().receipt.statements,before)
assert.throws(()=>ctx.draft({...p,q:3},db))
assert.equal(read().receipt.replenishment.orders.find(x=>x.id===id).status,'AWAITING_APPROVAL')
data.set(ctx.CompanyHQ.PENDING,'1');assert.throws(()=>ctx.draft(p,db))
console.log('PASS')
