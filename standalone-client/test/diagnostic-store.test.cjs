'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createDiagnosticStore}=require('../diagnostic-store.cjs');
test('incident reports retain the latest bounded history; checkpoint overwrites without removing incidents',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'asciilands-diagnostics-'));
  const store=createDiagnosticStore({directory,limit:3,now:()=>new Date('2026-11-17T20:00:00Z'),report:()=>JSON.stringify({client:'test',latestState:{connected:false},events:[{type:'socket-closed',code:1006}]})});
  for(let i=0;i<5;i++)store.save('socket-closed');
  store.save('periodic',{checkpoint:true});store.save('shutdown',{checkpoint:true});
  const files=fs.readdirSync(directory);assert.equal(files.length,4);assert.equal(files.some(f=>f.endsWith('.tmp')),false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(directory,'checkpoint.json'))).automatic.reason,'shutdown');
  const incident=JSON.parse(fs.readFileSync(path.join(directory,files.find(f=>f!=='checkpoint.json'))));
  assert.equal(incident.events[0].code,1006);assert.equal(incident.latestState.connected,false);
  createDiagnosticStore({directory,report:()=> '{}'}).save('new-run',{checkpoint:true});
  assert.equal(JSON.parse(fs.readFileSync(path.join(directory,'previous-checkpoint.json'))).automatic.reason,'shutdown');
});
