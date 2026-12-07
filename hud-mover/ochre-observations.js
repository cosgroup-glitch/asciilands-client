(() => {
  'use strict';
  function createNotebook(initial=[],resource="red_ochre"){
    const rows=new Map();
    const identity=(scope,node)=>typeof scope==='string'&&scope.length>0&&scope.length<500&&node&&typeof node.id==='string'&&node.id.length>0&&node.id.length<=200&&Number.isFinite(node.x)&&Number.isFinite(node.y)?JSON.stringify([scope,node.id,node.x,node.y]):null;
    for(const row of Array.isArray(initial)?initial.slice(-2000):[]){const key=identity(row?.scope,row);if(key)rows.set(key,{scope:row.scope,id:row.id,x:row.x,y:row.y});}
    return {match:(scope,node)=>rows.has(identity(scope,node)),rows:()=>[...rows.values()],observe(scope,msg,defs={}){
      if(msg?.type!=='action_ack'||msg.ok!==true||!(msg.kind==='harvest'||!msg.kind&&msg.harvest))return false;
      const matches=value=>(resource==="moor_heather"?/^moor[ _-]+heather$/i:/^red[ _-]+ochre$/i).test(String(value||'').trim());
      const item=id=>matches(id)||matches(defs[id]?.label)||matches(defs[id]?.name);
      const bonus=msg.harvest?.bonus_items||msg.bonus_items;
      const found=item(msg.harvest?.item_id)&&Number(msg.harvest?.yield)>0||bonus&&typeof bonus==='object'&&Object.entries(bonus).some(([id,n])=>item(id)&&Number(n)>0);
      const key=identity(scope,msg.node);if(!found||!key||rows.has(key))return false;
      rows.set(key,{scope,id:msg.node.id,x:msg.node.x,y:msg.node.y});if(rows.size>2000)rows.delete(rows.keys().next().value);return true;
    }};
  }
  if(typeof module==='object'&&module.exports){module.exports={createNotebook};return;}
  const KEY='asciilands.ochreStones.v1';let initial=[];try{initial=JSON.parse(localStorage.getItem(KEY)||'[]');}catch{}
  const notebook=createNotebook(initial);
  const HEATHER_KEY='asciilands.moorHeatherPlants.v1';let heatherInitial=[];try{heatherInitial=JSON.parse(localStorage.getItem(HEATHER_KEY)||'[]');}catch{}
  const heather=createNotebook(heatherInitial,'moor_heather'),attached=new WeakSet();
  const scope=()=>JSON.stringify([window.BROWSERLANDS_RUNTIME?.realm||'unknown',window.ak_wsState?.currentZoneId||'']);
  function attach(){
    const socket=window.ak_wsState?.socket;if(!socket||attached.has(socket))return;attached.add(socket);
    socket.addEventListener('message',event=>{
      if(socket!==window.ak_wsState?.socket||window.akZoneTransferActive||!window.ak_wsState?.currentZoneId||typeof event.data!=='string'||event.data.length>1000000||!event.data.includes('action_ack')||!event.data.includes('harvest'))return;
      try{
        let changed=false,heatherChanged=false;
        const visit=(msg,depth=0)=>{
          if(depth>3)return;
          if(msg?.type==='feedback'&&Array.isArray(msg.items)){for(const child of msg.items.slice(0,1000))visit(child,depth+1);return;}
          if(msg?.zone_id&&msg.zone_id!==window.ak_wsState.currentZoneId)return;
          if(notebook.observe(scope(),msg,window.ak_wsState.authoritativeState?.itemDefs||{}))changed=true;
          if(heather.observe(scope(),msg,window.ak_wsState.authoritativeState?.itemDefs||{}))heatherChanged=true;
        };
        visit(JSON.parse(event.data));
        if(changed)localStorage.setItem(KEY,JSON.stringify(notebook.rows()));
        if(heatherChanged)localStorage.setItem(HEATHER_KEY,JSON.stringify(heather.rows()));
      }catch{}
    });
  }
  window.AsciilandsHeatherObservations={match:node=>heather.match(scope(),node)};
  window.AsciilandsOchreObservations={match:node=>notebook.match(scope(),node)};
  attach();setInterval(attach,1000);
})();
