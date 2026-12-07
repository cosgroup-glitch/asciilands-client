const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {saveInventory}=require('../settings-history.cjs');
test('settings inventories record build changes without repeating identical observations',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'al-settings-'));
  const first={build:'first',controls:[{id:'quality',options:['low']},{id:'old'}]};saveInventory(dir,first);saveInventory(dir,first);
  saveInventory(dir,{build:'second',controls:[{id:'quality',options:['low','high']},{id:'new'}]});
  const history=fs.readFileSync(path.join(dir,'changes.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(history.length,2);assert.deepEqual(history[1].added,['new']);assert.deepEqual(history[1].removed,['old']);assert.deepEqual(history[1].changed,['quality']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'first.json'))).build,'first');
  saveInventory(dir,{build:'../escape',controls:[]});assert.equal(fs.existsSync(path.join(dir,'../escape.json')),false);
});
