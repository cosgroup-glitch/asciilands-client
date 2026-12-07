(() => {
  'use strict';
  const root=document.documentElement,key='asciilandsBossDeathsV1';
  function clean(rows){
    if(!Array.isArray(rows))return [];
    return rows.filter(row=>row&&row.boss==='Cinder Colossus'&&typeof row.eventId==='string'&&row.eventId.length<=240&&Number.isFinite(Date.parse(row.receivedAt))).slice(-500).map(row=>({
      eventId:row.eventId,boss:'Cinder Colossus',bossId:typeof row.bossId==='string'?row.bossId.slice(0,200):null,
      area:typeof row.area==='string'?row.area.slice(0,200):null,areaName:typeof row.areaName==='string'?row.areaName.slice(0,160):null,
      receivedAt:row.receivedAt,diedAt:typeof row.diedAt==='string'&&Number.isFinite(Date.parse(row.diedAt))?row.diedAt:null,
      position:row.position&&Number.isFinite(row.position.x)&&Number.isFinite(row.position.y)?{x:row.position.x,y:row.position.y}:null,
      locationSource:typeof row.locationSource==='string'?row.locationSource.slice(0,100):null,source:'apex_defeat announcement',
      availableFields:Array.isArray(row.availableFields)?row.availableFields.filter(k=>typeof k==='string').slice(0,60):[],
      ...(row.source==='discord paste'&&Number.isFinite(Date.parse(row.estimatedKilledAt))?{source:'discord paste',estimatedKilledAt:row.estimatedKilledAt,
        referenceAt:Number.isFinite(Date.parse(row.referenceAt))?row.referenceAt:null,sourceTiming:String(row.sourceTiming||'').slice(0,160)}:{})
    }));
  }
  let log=[];
  let chain=AsciilandsStorage.get(key).then(saved=>{log=clean(saved[key]);publish();});
  function publish(){root.setAttribute('data-al-boss-log',JSON.stringify(log));}
  function merge(){
    let incoming;try{incoming=clean(JSON.parse(root.getAttribute('data-al-boss-events')));}catch{return;}
    chain=chain.then(async()=>{
      const ids=new Set(log.map(row=>row.eventId)),fresh=incoming.filter(row=>!ids.has(row.eventId));
      if(!fresh.length)return;
      log=[...log,...fresh].sort((a,b)=>Date.parse(a.receivedAt)-Date.parse(b.receivedAt)).slice(-500);
      const result=await AsciilandsStorage.set({[key]:log});
      root.setAttribute('data-al-boss-log-status',result===false?'Could not save boss log; copy it before closing the app.':'Saved locally');publish();
    }).catch(()=>root.setAttribute('data-al-boss-log-status','Boss log storage unavailable.'));
  }
  new MutationObserver(merge).observe(root,{attributes:true,attributeFilter:['data-al-boss-events']});
  if(root.getAttribute('data-al-boss-events'))merge();
  globalThis.AsciilandsBossLog={importRows(rows){
    const incoming=clean(rows).filter(row=>row.source==='discord paste');
    chain=chain.then(async()=>{
      if(!incoming.length)throw new Error('No valid imported timers.');
      const next=AsciilandsBossImport.mergeImports(log,incoming);
      const result=await AsciilandsStorage.set({[key]:next});if(result===false)throw new Error('Could not save timers.');
      log=next;root.setAttribute('data-al-boss-log-status',`${incoming.length} Discord timer estimates saved`);publish();return incoming.length;
    });
    const pending=chain;chain=chain.catch(()=>{});return pending;
  }};
})();
