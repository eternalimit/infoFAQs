/* YCI simulated workforce skill: inventory receiving and quality inspection. */
'use strict';
const Replenishment=require('./employee-replenishment'), Expenses=require('./employee-expenses');
const {initial,replay,transition}=require('./employee-workflow');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function load(file){
  const envelope=JSON.parse(fs.readFileSync(file,'utf8'));
  if(envelope.checksum!==digest(envelope.state))throw Error('State checksum mismatch');
  replay(envelope.state);
  return envelope.state;
}
function persist(file,state){
  // Same-directory atomic replacement; data and containing directory flushed on Linux.
  const temp=file+'.tmp-'+process.pid+'-'+crypto.randomBytes(8).toString('hex');
  let fd;
  try{
    fd=fs.openSync(temp,'wx',0o600);
    fs.writeFileSync(fd,JSON.stringify({checksum:digest(state),state},null,2)+'\n');
    fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
    fs.renameSync(temp,file);
    const dir=fs.openSync(path.dirname(file),'r');
    try{fs.fsyncSync(dir)}finally{fs.closeSync(dir)}
  }finally{
    if(fd!==undefined)fs.closeSync(fd);
    if(fs.existsSync(temp))fs.unlinkSync(temp);
  }
}
function exclusive(file,fn){
  const lock=file+'.lock';
  try{fs.mkdirSync(lock)}catch(err){if(err.code==='EEXIST')throw Error('State is locked; check active writer');throw err}
  try{return fn()}finally{fs.rmdirSync(lock)}
}
function cli([command,file,...args]){
  if(!command||!file)throw Error('Usage: node employee-receiving.js <init|approve|receive|inspect|store|sales-order|approve-sale|fulfill-sale|cancel-sale|purchase-order|approve-purchase|receive-purchase|inspect-purchase|store-purchase|cancel-purchase|expense-order|approve-expense|pay-expense|cancel-expense|manager-plan|manager-financials|status> <state-file> [value]');
  file=path.resolve(file);
  if(command==='status'){if(args.length)throw Error('Unexpected arguments');return replay(load(file))}
  if(command==='manager-financials'){if(args.length)throw Error('Unexpected arguments');return Expenses.financials(replay(load(file)))}
  if(command==='manager-plan'){if(args.length!==1)throw Error('Manager plan requires a policy');return Replenishment.plan(replay(load(file)),JSON.parse(args[0]))}
  return exclusive(file,()=>{
    if(command==='init'){
      if(args.length!==1||fs.existsSync(file))throw Error('Init requires one order and a new state file');
      const state=initial(JSON.parse(args[0])),receipt=replay(state);persist(file,state);return receipt;
    }
    const state=load(file);
    let step;
    if(command==='approve'&&args.length===1)step={action:'approve',fingerprint:args[0],approver:'SIMULATION-OWNER'};
    else if(command==='inspect'&&args.length===1&&/^\d+$/.test(args[0]))step={action:'inspect',accepted:Number(args[0])};
    else if(['receive','store'].includes(command)&&!args.length)step={action:command};
    else if(command==='sales-order'&&args.length===1)step={action:command,order:JSON.parse(args[0])};
    else if(command==='approve-sale'&&args.length===2)step={action:command,id:args[0],fingerprint:args[1],approver:'SIMULATION-OWNER'};
    else if(['fulfill-sale','cancel-sale'].includes(command)&&args.length===1)step={action:command,id:args[0]};
    else if(command==='purchase-order'&&args.length===1)step={action:command,order:JSON.parse(args[0])};
    else if(command==='approve-purchase'&&args.length===2)step={action:command,id:args[0],fingerprint:args[1],approver:'SIMULATION-OWNER'};
    else if(command==='inspect-purchase'&&args.length===2&&/^\d+$/.test(args[1]))step={action:command,id:args[0],accepted:Number(args[1])};
    else if(['receive-purchase','store-purchase','cancel-purchase'].includes(command)&&args.length===1)step={action:command,id:args[0]};
    else if(command==='expense-order'&&args.length===1)step={action:command,order:JSON.parse(args[0])};
    else if(command==='approve-expense'&&args.length===2)step={action:command,id:args[0],fingerprint:args[1],approver:'SIMULATION-OWNER'};
    else if(['pay-expense','cancel-expense'].includes(command)&&args.length===1)step={action:command,id:args[0]};
    else throw Error('Invalid command or arguments');
    const {next,receipt}=transition(state,step);persist(file,next);return receipt;
  });
}
if(require.main===module){
  try{console.log(JSON.stringify(cli(process.argv.slice(2)),null,2))}
  catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={initial,replay,transition};
