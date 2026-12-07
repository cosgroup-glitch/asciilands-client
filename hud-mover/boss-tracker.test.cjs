const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {deathRecord}=require('./boss-tracker.js');
const now=Date.parse('2026-10-27T22:50:00Z');
const msg={type:'apex_defeat',id:'death-1',name:'Cinder Colossus',zone_name:'Hollowmere Hearth Ashlands',slayer:'PRIVATE SLAYER'};
const ws={currentZoneId:'somewhere-else'},combat={zone_id:'somewhere-else',creatures:[{species:'cinder_colossus',x:100,y:200,health:0}]};
let record=deathRecord(msg,ws,combat,now);
assert.equal(record.area,null);assert.equal(record.position,null);
assert.equal(record.areaName,'Hollowmere Hearth Ashlands');
assert.equal(record.receivedAt,'2026-10-27T22:50:00.000Z');assert.equal(record.diedAt,null);
assert.equal(JSON.stringify(record).includes('PRIVATE SLAYER'),false);
record=deathRecord({...msg,zone_id:'somewhere-else'},ws,combat,now);
assert.deepEqual(record.position,{x:100,y:200});assert.match(record.locationSource,/last known/);
record=deathRecord({...msg,zone_id:'remote',x:12,y:13,died_at_ms:now-3000},ws,combat,now);
assert.deepEqual(record.position,{x:12,y:13});assert.equal(record.diedAt,'2026-10-27T22:49:57.000Z');
assert.equal(deathRecord({type:'combat_state',creatures:combat.creatures},ws,combat,now),null);
assert.equal(deathRecord({...msg,name:'Ember wisp'},ws,combat,now),null);
const attrs={},listeners={};
const original=()=>{};
const socket={onmessage:original,addEventListener:(name,fn)=>listeners[name]=fn};
const window={ak_wsState:{socket},BrowserlandsCombat:{state:()=>({})}};
const root={getAttribute:k=>attrs[k]??null,setAttribute:(k,v)=>attrs[k]=v};
vm.runInNewContext(fs.readFileSync(__dirname+'/boss-tracker.js','utf8'),{window,document:{documentElement:root}});
assert.equal(socket.onmessage,original);
listeners.message({data:JSON.stringify(msg)});listeners.message({data:JSON.stringify(msg)});
assert.equal(JSON.parse(attrs['data-al-boss-events']).length,1);
listeners.message({data:JSON.stringify({type:'chat_line',text:'apex_defeat'})});
assert.equal(JSON.parse(attrs['data-al-boss-events']).length,1);
// Isolated storage bridge persists once and deduplicates replayed events.
let observer,writes=0;
const saved={asciilandsBossDeathsV1:[]};
const storageContext={
  document:{documentElement:root},
  AsciilandsBossImport:require('./boss-import.js'),
  AsciilandsStorage:{get:async()=>saved,set:async value=>{writes++;Object.assign(saved,value);}},
  MutationObserver:class{constructor(fn){observer=fn;}observe(){}}
};
vm.runInNewContext(fs.readFileSync(__dirname+'/boss-log.js','utf8'),storageContext);
(async()=>{
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(saved.asciilandsBossDeathsV1.length,1);assert.equal(writes,1);
  observer();await new Promise(resolve=>setImmediate(resolve));assert.equal(writes,1);
  assert.equal(JSON.parse(attrs['data-al-boss-log']).length,1);
  const imported=require('./boss-import.js').parse('Hearth Amber Ashlands, certain in 50 minutes',now,now).rows;
  await storageContext.AsciilandsBossLog.importRows(imported);
  const estimate=saved.asciilandsBossDeathsV1.find(row=>row.source==='discord paste');
  assert.equal(estimate.estimatedKilledAt,imported[0].estimatedKilledAt);
  assert.equal(estimate.sourceTiming,'certain in 50 minutes');
  assert.equal(saved.asciilandsBossDeathsV1.length,2);
  await storageContext.AsciilandsBossLog.importRows(imported);assert.equal(saved.asciilandsBossDeathsV1.length,2);
  console.log('Boss log checks passed: confirmed announcements only, area provenance, timestamps, no slayer data, passive listener, persistence and duplicate suppression.');
})().catch(error=>{console.error(error);process.exitCode=1;});
