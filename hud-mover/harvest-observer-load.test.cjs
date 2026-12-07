const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('harvest observers skip parsing high-frequency combat/ping traffic and still learn reward receipts',()=>{
  for(const [file,reward] of [['apple-observations.js','apple'],['ochre-observations.js','red_ochre']]){
    let listener,parses=0,writes=0;
    const native=()=>{},socket={onmessage:native,addEventListener(type,fn){if(type==='message')listener=fn;}};
    const window={BROWSERLANDS_RUNTIME:{realm:'na'},ak_wsState:{socket,currentZoneId:'room',authoritativeState:{}}};
    vm.runInNewContext(fs.readFileSync(__dirname+'/'+file,'utf8'),{window,localStorage:{getItem:()=>null,setItem(){writes++;}},setInterval(){},JSON:{parse:value=>{parses++;return JSON.parse(value);},stringify:JSON.stringify}});
    parses=0;
    for(let i=0;i<500;i++){listener({data:JSON.stringify({type:'combat_state',creatures:[{x:1,y:2,hp:10}]})});listener({data:JSON.stringify({type:'lag',roundtrip:50})});}
    assert.equal(parses,0,file+' must not deserialize unrelated traffic');assert.equal(writes,0);
    listener({data:JSON.stringify({type:'action_ack',kind:'harvest',ok:true,node:{id:'node',x:1,y:2},harvest:{bonus_items:{[reward]:1}}})});
    assert.equal(parses,1);assert.equal(writes,1);assert.equal(socket.onmessage,native);
  }
});
