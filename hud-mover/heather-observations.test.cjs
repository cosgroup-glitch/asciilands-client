const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {createNotebook:rawNotebook}=require('./ochre-observations.js');const createNotebook=initial=>rawNotebook(initial,'moor_heather');
const node={id:'rock',x:12,y:34},receipt={type:'action_ack',kind:'harvest',ok:true,node,harvest:{item_id:'stone',yield:2,bonus_items:{moor_heather:1}}};
test('Heather harvest observations require positive verified rewards and persist exact scoped plant identities',()=>{
  const book=createNotebook();assert.equal(book.observe('na/zone',receipt),true);assert.equal(book.observe('na/zone',receipt),false);
  assert.equal(book.match('na/zone',node),true);assert.equal(book.match('eu/zone',node),false);assert.equal(book.match('na/other',node),false);assert.equal(book.match('na/zone',{...node,x:13}),false);
  assert.equal(createNotebook(book.rows()).match('na/zone',node),true);
  assert.equal(createNotebook().observe('na/zone',{...receipt,ok:false}),false);
  assert.equal(createNotebook().observe('na/zone',{...receipt,harvest:{bonus_items:{moor_heather:0,ink_ochre:2}}}),false);
  assert.equal(createNotebook().observe('na/zone',{...receipt,harvest:{bonus_items:{pigment:1}}},{pigment:{label:'Moor Heather'}}),true);
  assert.equal(createNotebook().observe('na/zone',{...receipt,harvest:{item_id:'moor_heather',yield:1}}),true);
  assert.equal(createNotebook().observe('na/zone',{...receipt,kind:undefined}),true);
  assert.equal(createNotebook().observe('na/zone',{...receipt,node:{id:'rock'}}),false);
  assert.equal(createNotebook().observe('na/zone',{...receipt,harvest:undefined,bonus_items:{moor_heather:1}}),true);
  assert.equal(createNotebook().observe('na/zone',{...receipt,kind:'craft',harvest:undefined,bonus_items:{moor_heather:1}}),false);
  const bounded=createNotebook();for(let i=0;i<2005;i++)bounded.observe('na/zone',{...receipt,node:{...node,id:'rock'+i}});assert.equal(bounded.rows().length,2000);assert.equal(bounded.match('na/zone',{...node,id:'rock0'}),false);
});
test('passive Heather listener handles reward batches, realm/zone isolation and reconnects without replacing callbacks',()=>{
  let tick,writes=0;const store={},native=()=>{};
  const socket=()=>({onmessage:native,listeners:[],addEventListener(type,fn){if(type==='message')this.listeners.push(fn);},emit(msg){for(const fn of this.listeners)fn({data:JSON.stringify(msg)});}});
  const first=socket(),window={BROWSERLANDS_RUNTIME:{realm:'na'},ak_wsState:{socket:first,currentZoneId:'room',authoritativeState:{}}};
  const context={window,document:{documentElement:{getAttribute:()=>''}},localStorage:{getItem:key=>store[key]||null,setItem(key,value){store[key]=value;writes++;}},setInterval:fn=>tick=fn};
  vm.runInNewContext(fs.readFileSync(__dirname+'/ochre-observations.js','utf8'),context);
  first.emit({type:'feedback',items:[receipt]});assert.equal(writes,1);assert.equal(first.onmessage,native);assert.equal(window.AsciilandsHeatherObservations.match(node),true);
  vm.runInNewContext(fs.readFileSync(__dirname+'/radar-catalog.js','utf8'),context);
  assert.equal(window.AsciilandsRadarCatalog.moorHeather({...node,kind:'stone',remaining:2}).observed,true);
  assert.equal(window.AsciilandsRadarCatalog.moorHeather({...node,remaining:0}),null);
  window.ak_wsState.currentZoneId='other';assert.equal(window.AsciilandsHeatherObservations.match(node),false);first.emit({...receipt,zone_id:'room'});assert.equal(writes,1);
  window.ak_wsState.currentZoneId='room';const second=socket();window.ak_wsState.socket=second;tick();tick();assert.equal(second.listeners.length,1);
  first.emit({...receipt,node:{...node,id:'old'}});assert.equal(writes,1);
  second.emit({...receipt,node:{...node,id:'new'}});assert.equal(writes,2);
  window.akZoneTransferActive=true;second.emit({...receipt,node:{...node,id:'travel'}});assert.equal(writes,2);
  assert.equal(JSON.stringify(Object.values(store)).includes('bonus_items'),false,'only scoped plant identities are stored');
});

test('Heather metadata distinguishes primary drops, possible bonuses, names and depletion',()=>{const {moorHeather,resource}=require('./radar-catalog.js');assert.deepEqual(moorHeather({remaining:1,harvest_item:'moor_heather'}),{bonus:false});assert.deepEqual(moorHeather({remaining:1,rare_item:'bonus'},{bonus:{label:'Moor Heather'}}),{bonus:true});assert.equal(moorHeather({remaining:1,kind:'plant',name:'Moor Heather'}),null);assert.equal(moorHeather({remaining:0,rare_item:'moor_heather'}),null);assert.equal(resource({remaining:1,rare_item:'moor_heather'}).key,'Plants:moor_heather');});
