const test=require('node:test'),assert=require('node:assert/strict');
const {createNotebook}=require('./apple-observations.js');
test('passive receipt listener learns only successful apple harvests without replacing game callbacks',()=>{
  const vm=require('node:vm'),fs=require('node:fs');let listener,writes=0;
  const nativeCallback=()=>{},socket={onmessage:nativeCallback,addEventListener(type,fn){if(type==='message')listener=fn;}};
  const window={BROWSERLANDS_RUNTIME:{realm:'na'},ak_wsState:{socket,currentZoneId:'forest',authoritativeState:{}}};
  vm.runInNewContext(fs.readFileSync(__dirname+'/apple-observations.js','utf8'),{window,localStorage:{getItem:()=>null,setItem(){writes++;}},setInterval(){}});
  listener({data:JSON.stringify({type:'talk',text:'apple'})});assert.equal(writes,0);
  const node={id:'tree',x:1,y:2};listener({data:JSON.stringify({type:'action_ack',kind:'harvest',ok:true,node,harvest:{bonus_items:{apple:1}}})});
  assert.equal(writes,1);assert.equal(window.AsciilandsAppleObservations.match(node),true);assert.equal(socket.onmessage,nativeCallback);
});
test('apple harvest receipts are remembered per realm, area, node and position',()=>{
  const book=createNotebook(),node={id:'redwood-1',x:12,y:34,remaining:0,rare_item:'redwood_burl'};
  const message={type:'action_ack',kind:'harvest',ok:true,node,harvest:{item_id:'wood_log',yield:2,bonus_items:{apple:1}}};
  assert.equal(book.observe('na/forest',message),true);
  assert.equal(book.match('na/forest',node),true);assert.equal(book.match('eu/forest',node),false);
  assert.equal(book.match('na/other',node),false);assert.equal(book.match('na/forest',{...node,x:13}),false);
  assert.equal(book.observe('na/forest',message),false);
  assert.equal(createNotebook(book.rows()).match('na/forest',node),true);
  assert.equal(createNotebook().observe('na/forest',{...message,ok:false}),false);
  assert.equal(createNotebook().observe('na/forest',{...message,harvest:{bonus_items:{apple:0,apple_pie:2}}}),false);
  assert.equal(createNotebook().observe('na/forest',{...message,harvest:{bonus_items:{fruit:1}}},{fruit:{label:'Apple'}}),true);
});
