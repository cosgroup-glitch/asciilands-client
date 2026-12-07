'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {normalize,createSelector}=require('./spell-hotbar.js');
test('bindings accept F1-F9, reserve native F10, and clean duplicate or invalid stored values',()=>{
  assert.deepEqual(normalize({F1:'spark',F2:'spark',F3:'mend',F10:'nova',F11:'nova',KeyP:'nova',F4:'<script>'}),{F1:'spark',F3:'mend'});
  assert.deepEqual(normalize({F10:'spark',F9:'spark'}),{F9:'spark'});
});
test('spell shortcut waits for equip and selection acknowledgements, then casts exactly once',()=>{
  const s={ready:true,known:['spark','mend'],equipped:'sword',selected:'mend',zone:'a'},calls=[];let now=0;
  const ticket={status:'waiting',readyAt:1000};
  const selector=createSelector({state:()=>s,now:()=>now,equip:()=>{calls.push('equip');return true;},select:spell=>{calls.push('select:'+spell);return true;},cast:spell=>{calls.push('cast:'+spell);return ticket;},restore:tool=>{calls.push('restore:'+tool);return true;},notify:message=>calls.push(message)});
  assert.equal(selector.request('spark'),true);selector.tick();selector.tick();assert.deepEqual(calls,['equip']);
  s.equipped='glyph_wand';selector.tick();selector.tick();assert.deepEqual(calls,['equip','select:spark']);
  s.selected='spark';selector.tick();selector.tick();assert.deepEqual(calls,['equip','select:spark','cast:spark']);
  ticket.status='accepted';now=999;selector.tick();assert.equal(calls.length,3);
  now=1000;s.casting=true;selector.tick();assert.equal(calls.length,3);
  s.casting=false;selector.tick();selector.tick();assert.deepEqual(calls,['equip','select:spark','cast:spark','restore:sword']);
  s.ready=false;assert.equal(selector.request('mend'),false);
});
test('missing wand, timeout, duplicate requests and disconnect never produce action loops',()=>{
  const s={ready:true,known:['spark','mend'],equipped:'sword',selected:'mend'},calls=[];let now=0,hasWand=false;
  const selector=createSelector({state:()=>s,now:()=>now,equip:()=>hasWand,select:()=>{calls.push('select');return true;},cast:()=>calls.push('cast'),notify:message=>calls.push(message)});
  assert.equal(selector.request('spark'),false);assert.match(calls.pop(),/normal hotbar/);
  hasWand=true;selector.request('spark');assert.equal(selector.request('mend'),false);assert.match(calls.pop(),/pending/);
  now=5001;selector.tick();assert.match(calls.pop(),/timed out/);s.equipped='glyph_wand';selector.tick();assert.deepEqual(calls,[]);
  s.equipped='sword';selector.request('spark');s.ready=false;selector.tick();s.ready=true;s.equipped='glyph_wand';selector.tick();assert.deepEqual(calls,[]);
  assert.equal(selector.request('unknown'),false);
});
test('opening a menu or typing during selection cancels the delayed cast',()=>{
  const s={ready:true,known:['spark'],equipped:'glyph_wand',selected:'mend'},calls=[];
  const selector=createSelector({state:()=>s,now:()=>0,equip:()=>true,select:()=>true,cast:()=>calls.push('cast'),notify:()=>{}});
  selector.request('spark');s.blocked=true;selector.tick();s.selected='spark';s.blocked=false;selector.tick();assert.deepEqual(calls,[]);
});
test('failed casts restore once; manual gear changes or zone changes cancel restoration',()=>{
  for(const change of ['failure','weapon','zone']){
    const s={ready:true,known:['spark'],equipped:'sword',selected:'spark',zone:'a'},restores=[];
    const ticket={status:'waiting',readyAt:0};
    const selector=createSelector({state:()=>s,now:()=>0,equip:()=>true,select:()=>true,cast:()=>ticket,restore:tool=>{restores.push(tool);return true;},notify:()=>{}});
    selector.request('spark');s.equipped='glyph_wand';selector.tick();
    if(change==='failure')ticket.status='failed';if(change==='weapon')s.equipped='bow';if(change==='zone')s.zone='b';
    selector.tick();selector.tick();assert.deepEqual(restores,change==='failure'?['sword']:[]);
  }
});
test('a spell already selected on the wand casts once without changing equipment',()=>{
  const calls=[],ticket={status:'accepted',readyAt:0},s={ready:true,known:['spark'],selected:'spark',equipped:'glyph_wand'};
  const selector=createSelector({state:()=>s,now:()=>0,equip:()=>assert.fail('already equipped'),select:()=>assert.fail('already selected'),cast:()=>{calls.push('cast');return ticket;},restore:()=>assert.fail('original wand stays equipped'),notify:()=>{}});
  selector.request('spark');selector.tick();selector.tick();assert.deepEqual(calls,['cast']);
});
