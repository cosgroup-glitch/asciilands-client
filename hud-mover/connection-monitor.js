(() => {
  'use strict';
  const root=document.documentElement,events=[];
  const attached=new WeakSet();
  let previousState='',expected=performance.now()+1000;
  let largestStall=0;
  function record(type,detail={}){
    events.push({time:new Date().toISOString(),type,...detail});
    if(events.length>60)events.shift();
  }
  function reasonCategory(reason){
    const text=String(reason||'');
    if(/another|replace|elsewhere|duplicate/i.test(text))return 'session replaced';
    if(/update|deploy|restart|maintenance/i.test(text))return 'server update/restart';
    if(/timeout|heartbeat|idle/i.test(text))return 'timeout/heartbeat';
    if(/auth|token|unauthor/i.test(text))return 'authentication';
    return text?'other reason (raw text omitted)':'no reason provided';
  }
  function attach(){
    const socket=window.ak_wsState?.socket;
    if(!socket||attached.has(socket)||typeof socket.addEventListener!=='function')return;
    attached.add(socket);record('socket observed',{readyState:socket.readyState});
    socket.addEventListener('close',e=>record('socket closed',{code:e.code,clean:e.wasClean,reason:reasonCategory(e.reason),hidden:document.hidden,online:navigator.onLine}));
    socket.addEventListener('error',()=>record('socket error'));
    // Existing socket callbacks remain untouched. No sockets or requests are created.
  }
  window.addEventListener('online',()=>record('browser online'));
  window.addEventListener('offline',()=>record('browser offline'));
  document.addEventListener('visibilitychange',()=>record('visibility',{hidden:document.hidden}));
  window.addEventListener('error',e=>{if(e.error)record('script error',{name:String(e.error.name||'Error').slice(0,60)});});
  record('monitor started');
  setInterval(()=>{
    const now=performance.now(),stall=Math.max(0,Math.round(now-expected));expected=now+1000;
    if(!document.hidden&&stall>=1000){largestStall=Math.max(largestStall,stall);record('main thread delayed',{ms:stall});}
    attach();
    const ws=window.ak_wsState;
    const state={connected:!!ws?.connected,connecting:!!ws?.connecting,autoReconnect:!!ws?.autoReconnect,requestedDisconnect:!!ws?.disconnectRequested,attempts:Number(ws?.reconnectAttempts)||0,closeCode:window.ak_renderTrace?.closeCode??null};
    const signature=JSON.stringify(state);
    if(signature!==previousState){record('connection state',state);previousState=signature;}
    let oreTiming=null;
    try{const t=JSON.parse(root.getAttribute('data-al-ore-timing'));if(t&&typeof t==='object')oreTiming={lastTickMs:t.lastTickMs,maxTickMs:t.maxTickMs,loadedOreNodes:t.loadedOreNodes,loadedPlantNodes:t.loadedPlantNodes,worldLabels:t.worldLabels};}catch{}
    root.setAttribute('data-al-connection-report',JSON.stringify({extension:'0.9.1',captured:new Date().toISOString(),online:navigator.onLine,hidden:document.hidden,oreMarkers:root.getAttribute('data-al-ore-enabled')==='true',plantMarkers:root.getAttribute('data-al-plants-enabled')==='true',creatureRadar:root.getAttribute('data-al-creatures-enabled')==='true',includeHiddenCreatures:root.getAttribute('data-al-hidden-creatures')==='true',inspectWispRecords:root.getAttribute('data-al-wisp-records')==='true',largestVisibleStallMs:largestStall,oreTiming,state,events},null,2));
  },1000);
})();
