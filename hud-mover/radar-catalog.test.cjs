'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {resource,animal}=require('./radar-catalog.js');
test('Red Ochre stones require explicit primary/drop metadata and retain bonus provenance',()=>{
  const {redOchre}=require('./radar-catalog.js'),stone={kind:'stone',harvest_item:'stone',remaining:4};
  assert.equal(redOchre({...stone,name:'Red Ochre stone',material:'red'}),null);
  assert.deepEqual(redOchre({...stone,rare_item:'red_ochre'}),{bonus:true});
  assert.deepEqual(redOchre({...stone,harvest_item:'red_ochre'}),{bonus:false});
  assert.deepEqual(redOchre({...stone,rare_item:'drop'},{drop:{label:'Red Ochre'}}),{bonus:true});
  assert.equal(redOchre({...stone,rare_item:'ink_ochre_cloudy'}),null);
  assert.equal(redOchre({...stone,rare_item:'red_ochre',remaining:0}),null);
  assert.equal(resource({...stone,rare_item:'red_ochre'}).key,'Rocks:red_ochre');
  assert.equal(resource({...stone,rare_item:'red_ochre'}).defaultEnabled,true);
});

test('mangrove roots require exact resource/drop metadata and exclude names, products and depleted nodes',()=>{
  const {mangroveRoot}=require('./radar-catalog.js');
  const tree={kind:'wood',harvest_item:'wood_log',remaining:3};
  assert.equal(mangroveRoot({...tree,name:'Giant mangrove',size_tier:9}),null);
  assert.deepEqual(mangroveRoot({...tree,rare_item:'mangrove_root'}),{bonus:true});
  assert.deepEqual(mangroveRoot({...tree,harvest_item:'mangrove_root'}),{bonus:false});
  assert.deepEqual(mangroveRoot({...tree,rare_item:'special_drop'},{special_drop:{label:'Mangrove Root'}}),{bonus:true});
  assert.equal(mangroveRoot({...tree,rare_item:'mangrove_handle'}),null);
  assert.equal(mangroveRoot({...tree,rare_item:'mangrove_root',remaining:0}),null);
  const info=resource({...tree,rare_item:'mangrove_root'});assert.equal(info.key,'Plants:mangrove_root');assert.equal(info.category,'Plants');assert.equal(info.defaultEnabled,true);
});
test('apple target uses exact primary or bonus metadata, excluding products and depleted nodes',()=>{
  const {apple}=require('./radar-catalog.js');
  const tree={kind:'wood',harvest_item:'wood_log',remaining:3};
  assert.equal(apple({...tree,name:'Apple tree'}),null);
  assert.deepEqual(apple({...tree,rare_item:'apple'}),{bonus:true});
  assert.deepEqual(apple({...tree,harvest_item:'apple'}),{bonus:false});
  assert.deepEqual(apple({...tree,rare_item:'fruit_drop'},{fruit_drop:{label:'Apple'}}),{bonus:true});
  assert.equal(apple({...tree,rare_item:'apple_pie'}),null);
  assert.equal(apple({...tree,rare_item:'apple',remaining:0}),null);
  assert.equal(resource({...tree,rare_item:'apple'}).key,'Plants:apple');
});
test('burl-bearing trees are distinct from ordinary wood and depleted nodes',()=>{
  const {redwoodBurl}=require('./radar-catalog.js');
  const tree={kind:'wood',harvest_item:'wood_log',remaining:3};
  assert.equal(redwoodBurl(tree),null);
  assert.equal(redwoodBurl({...tree,name:'Giant redwood',size_tier:9}),null);
  assert.equal(redwoodBurl({...tree,rare_item:'silver_ore'}),null);
  const bonus={...tree,rare_item:'redwood_burl'};
  assert.deepEqual(redwoodBurl(bonus),{bonus:true});
  assert.equal(resource(bonus).key,'Plants:redwood_burl');
  assert.equal(resource(bonus).defaultEnabled,true);
  assert.equal(redwoodBurl({...bonus,remaining:0}),null);
  assert.deepEqual(redwoodBurl({...tree,harvest_item:'redwood_burl'}),{bonus:false});
  assert.deepEqual(redwoodBurl({...tree,rare_item:'special_drop'},{special_drop:{label:'Redwood Burl'}}),{bonus:true});
  assert.equal(redwoodBurl({...tree,rare_item:'redwood_handle'}),null);
});
test('resource categories use primary metadata, not a possible rare drop',()=>{
  assert.equal(resource({kind:'stone',harvest_item:'stone',remaining:1}).category,'Rocks');
  assert.equal(resource({kind:'fiber',harvest_item:'hashfern',remaining:1}).category,'Plants');
  assert.equal(resource({kind:'ore',harvest_item:'copper_ore',remaining:1},'Copper',true).key,'Ores:copper');
  assert.equal(resource({kind:'wood',harvest_item:'logs',rare_item:'silver_ore',remaining:1}).category,'Plants');
  assert.equal(resource({kind:'strange',remaining:1}).category,'Other');
  assert.equal(resource({kind:'stone',remaining:0}),null);
  assert.equal(animal({species:'wolf',name:'PRIVATE PET NAME'}).label,'Wolf');
});
test('catalog discovers disabled types and honors saved false choices',()=>{
  const attrs={},window={ak_wsState:{authoritativeState:{itemDefs:{}}}},root={getAttribute:k=>attrs[k]||null,setAttribute:(k,v)=>attrs[k]=v};
  vm.runInNewContext(fs.readFileSync(__dirname+'/radar-catalog.js','utf8'),{window,document:{documentElement:root}});
  const api=window.AsciilandsRadarCatalog,stone=api.resource({kind:'stone',remaining:2},'Unknown',false);
  assert.equal(api.allowed(stone),false);api.flush();assert.equal(JSON.parse(attrs['data-al-radar-seen']).length,6);
  attrs['data-al-radar-config']=JSON.stringify({enabled:{[stone.key]:true}});assert.equal(api.allowed(stone),true);
  attrs['data-al-radar-config']=JSON.stringify({enabled:{[stone.key]:false}});assert.equal(api.allowed(stone),false);
  for(const kind of ['plant','ore']){
    const discovered=api.resource({kind,harvest_item:'new_'+kind,remaining:2},'Unknown',false);
    attrs['data-al-radar-config']='{}';assert.equal(api.allowed(discovered),true);
    attrs['data-al-radar-config']=JSON.stringify({enabled:{[discovered.key]:false}});assert.equal(api.allowed(discovered),false);
  }
  const roots=api.resource({kind:'wood',harvest_item:'wood_log',rare_item:'mangrove_root',remaining:2});
  attrs['data-al-radar-config']=JSON.stringify({enabled:{'Plants:mangrove_root':false}});assert.equal(api.allowed(roots),false);
  attrs['data-al-radar-config']=JSON.stringify({enabled:{'Plants:mangrove_root':true}});assert.equal(api.allowed(roots),true);
  window.AsciilandsAppleObservations={match:node=>node.id==='confirmed'};
  const both=api.resource({id:'confirmed',kind:'wood',harvest_item:'wood_log',rare_item:'redwood_burl',remaining:2});
  assert.equal(both.key,'Plants:apple');assert.equal(api.apple({id:'confirmed',remaining:2}).observed,true);
  attrs['data-al-radar-config']=JSON.stringify({enabled:{'Plants:apple':false,'Plants:redwood_burl':true}});assert.equal(api.allowed(both),true);
  attrs['data-al-radar-config']=JSON.stringify({enabled:{'Plants:apple':false,'Plants:redwood_burl':false}});assert.equal(api.allowed(both),false);
});
