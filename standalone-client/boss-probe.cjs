'use strict';
function sanitizeBossProbe(value){
  if(!value||!['not-in-region','waiting-for-region','boss-data-reported','no-boss-data'].includes(value.status))return null;
  const zone=typeof value.zone==='string'&&/^[a-zA-Z0-9_-]{0,200}$/.test(value.zone)?value.zone:'';
  const bosses=(Array.isArray(value.bosses)?value.bosses:[]).slice(0,20).map(row=>{
    if(!row||typeof row!=='object')row={};
    const health=Number.isFinite(row.health)?row.health:null,respawnMs=Number.isFinite(row.respawnMs)?row.respawnMs:null;
    let candidateRespawnAt=null;
    if(respawnMs>0&&respawnMs<=8640000000000000)candidateRespawnAt=new Date(respawnMs).toISOString();
    return {health,respawnFieldPresent:row.respawnFieldPresent===true,
      respawnValueType:['number','string','undefined','object','boolean'].includes(row.respawnValueType)?row.respawnValueType:'other',
      respawnMs,candidateRespawnAt,interpretation:health>0?'currently-alive':candidateRespawnAt?'respawn-timestamp-candidate':'no-valid-timer-reported'};
  });
  return {zone,status:value.status,bosses};
}
module.exports={sanitizeBossProbe};
