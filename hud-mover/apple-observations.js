(() => {
  'use strict';
  function createNotebook(initial=[]){
    const rows=new Map();
    const identity=(scope,node)=>scope&&node&&typeof node.id==='string'&&node.id.length<=200&&Number.isFinite(node.x)&&Number.isFinite(node.y)?JSON.stringify([scope,node.id,node.x,node.y]):null;
    for(const row of Array.isArray(initial)?initial.slice(-2000):[]){const key=identity(row?.scope,row);if(key)rows.set(key,{scope:row.scope,id:row.id,x:row.x,y:row.y});}
    return {match:(scope,node)=>rows.has(identity(scope,node)),rows:()=>[...rows.values()],observe(scope,msg,defs={}){
      if(!msg||msg.type!=='action_ack'||msg.ok!==true||!(msg.kind==='harvest'||msg.harvest)||!msg.harvest)return false;
      const isApple=id=>/^apples?$/i.test(String(id||''))||/^apples?$/i.test(String(defs[id]?.label||defs[id]?.name||''));
      const bonus=msg.harvest.bonus_items;
      const found=isApple(msg.harvest.item_id)&&Number(msg.harvest.yield)>0||bonus&&typeof bonus==='object'&&Object.entries(bonus).some(([id,quantity])=>isApple(id)&&Number(quantity)>0);
      const key=identity(scope,msg.node);if(!found||!key||rows.has(key))return false;
      rows.set(key,{scope,id:msg.node.id,x:msg.node.x,y:msg.node.y});if(rows.size>2000)rows.delete(rows.keys().next().value);return true;
    }};
  }
  if(typeof module==='object'&&module.exports){module.exports={createNotebook};return;}
  const KEY='asciilands.appleTrees.v1';let initial=[];try{initial=JSON.parse(localStorage.getItem(KEY)||'[]');}catch{}
  const notebook=createNotebook(initial),attached=new WeakSet();
  const scope=()=>JSON.stringify([window.BROWSERLANDS_RUNTIME?.realm||'unknown',window.ak_wsState?.currentZoneId||'']);
  function attach(){
    const socket=window.ak_wsState?.socket;if(!socket||attached.has(socket))return;attached.add(socket);
    socket.addEventListener('message',event=>{
      if(window.akZoneTransferActive||typeof event.data!=='string'||event.data.length>1000000||!event.data.includes('action_ack')||!event.data.includes('harvest'))return;
      try{const msg=JSON.parse(event.data);if(notebook.observe(scope(),msg,window.ak_wsState?.authoritativeState?.itemDefs||{}))localStorage.setItem(KEY,JSON.stringify(notebook.rows()));}catch{}
    });
  }
  window.AsciilandsAppleObservations={match:node=>notebook.match(scope(),node)};
  attach();setInterval(attach,1000);
})();
