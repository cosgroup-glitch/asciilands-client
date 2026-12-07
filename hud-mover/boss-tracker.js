(() => {
  'use strict';
  function colossus(row){return /\bcinder[\s_-]+colossus\b/i.test(String(row?.species||''))||/\bcinder[\s_-]+colossus\b/i.test(String(row?.name||''));}
  function coordinates(value){
    if(!value||value.x===undefined||value.y===undefined||value.x===null||value.y===null)return null;
    const x=Number(value.x),y=Number(value.y);if(!Number.isFinite(x)||!Number.isFinite(y))return null;
    return {x,y};
  }
  function deathRecord(msg,ws,combat,now=Date.now()){
    if(msg?.type!=='apex_defeat'||!colossus(msg)||typeof msg.id!=='string'||!msg.id)return null;
    const area=typeof msg.zone_id==='string'?msg.zone_id:'';
    const areaName=typeof msg.zone_name==='string'?msg.zone_name.slice(0,160):'';
    let position=coordinates(msg.position)||coordinates(msg),locationSource=position?'death announcement':null;
    const bossId=String(msg.creature_id||msg.boss_id||'').slice(0,200);
    if(!position&&area&&area===ws?.currentZoneId&&combat?.zone_id===area){
      const bosses=(combat.creatures||[]).filter(row=>colossus(row)&&(!bossId||String(row.id)===bossId));
      if(bosses.length===1){position=coordinates(bosses[0]);if(position)locationSource='last known current-area boss position';}
    }
    const suppliedTime=Number(msg.died_at_ms);
    const diedAt=Number.isFinite(suppliedTime)&&suppliedTime>=946684800000&&suppliedTime<=now+60000?new Date(suppliedTime).toISOString():null;
    return {eventId:msg.id.slice(0,240),boss:'Cinder Colossus',bossId:bossId||null,area:area.slice(0,200)||null,areaName:areaName||null,receivedAt:new Date(now).toISOString(),diedAt,position,locationSource,source:'apex_defeat announcement',availableFields:Object.keys(msg).filter(k=>!/(token|session|slayer|owner|profile)/i.test(k)).slice(0,60)};
  }
  if(typeof module==='object'&&module.exports){module.exports={colossus,coordinates,deathRecord};return;}
  const root=document.documentElement,attached=new WeakSet(),events=[],seen=new Set();
  function receive(event){
    if(root.getAttribute('data-al-extension-stale')==='true')return;
    const data=event.data;
    if(typeof data!=='string'||!data.includes('apex_defeat'))return;
    try{
      const msg=JSON.parse(data),record=deathRecord(msg,window.ak_wsState,window.BrowserlandsCombat?.state?.());
      if(!record||seen.has(record.eventId))return;
      seen.add(record.eventId);events.push(record);
      if(events.length>100){seen.delete(events[0].eventId);events.shift();}
      root.setAttribute('data-al-boss-events',JSON.stringify(events));
    }catch{/* Ignore unrelated or malformed messages; leave game callbacks intact. */}
  }
  function tick(){
    if(root.getAttribute('data-al-extension-stale')==='true')return;
    const socket=window.ak_wsState?.socket;
    if(socket&&!attached.has(socket)&&typeof socket.addEventListener==='function'){
      attached.add(socket);socket.addEventListener('message',receive);
    }
  }
  window.AsciilandsBossTracker={tick};tick();
})();
