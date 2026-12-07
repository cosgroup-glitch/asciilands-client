(() => {
  'use strict';
  if(window.__asciilandsDesktopMonitor)return true;
  const captureGameDebug=window.__asciilandsGameDebug?.createCollector(()=>typeof window.betaDiagnosticsText==='function'?window.betaDiagnosticsText():null)||(()=>null);
  const events=[],sockets=new WeakSet();let largestStallMs=0,expected=performance.now()+1000;
  function record(type,detail={}){
    const entry={time:new Date().toISOString(),type,...detail};events.push(entry);if(events.length>100)events.shift();
    if(['script-error','unhandled-rejection','socket-closed','socket-error','offline','loading-start','loading-finished','loading-slow','connection-transition','main-thread-stall','page-leaving'].includes(type)){
      entry.gameDebug=captureGameDebug(['socket-closed','script-error','unhandled-rejection'].includes(type));console.info('__ASCIILANDS_RUNTIME_DIAGNOSTIC__'+JSON.stringify(entry));
    }
  }
  function errorDetail(error,event={}){
    const message=String(error?.message||event.message||''),stack=String(error?.stack||'');
    const traps=['memory access out of bounds','unreachable','table index is out of bounds','table index out of bounds','indirect call type mismatch','null function or function signature mismatch','call stack exhausted','out of memory','integer divide by zero','integer overflow'];
    const combat=window.BrowserlandsCombat?.state?.();
    let source='';try{const url=new URL(event.filename);if(['http:','https:'].includes(url.protocol))source=url.origin+url.pathname;}catch{}
    return {name:String(error?.name||'Error').slice(0,60),trap:traps.find(trap=>message.toLowerCase().includes(trap))||'unclassified',
      wasmFrames:(stack.match(/wasm-function\[\d+\]:(?:0x)?[\da-f]+/gi)||[]).slice(0,20),
      source,line:Number(event.lineno)||0,column:Number(event.colno)||0,
      creatures:Array.isArray(combat?.creatures)?combat.creatures.length:0,projectiles:Array.isArray(combat?.projectiles)?combat.projectiles.length:0,
      zoneTransfer:!!window.akZoneTransferActive};
  }
  function attach(){
    const socket=window.ak_wsState?.socket;
    if(!socket||sockets.has(socket)||typeof socket.addEventListener!=='function')return;
    sockets.add(socket);record('socket-observed',{readyState:socket.readyState});
    socket.addEventListener('close',event=>record('socket-closed',{code:event.code,clean:event.wasClean,reasonProvided:!!event.reason,transport:transportState(socket)}));
    socket.addEventListener('error',()=>record('socket-error'));
  }
  function transportState(socket=window.ak_wsState?.socket){
    const ws=window.ak_wsState||{},trace=window.ak_renderTrace||{},runtime=window.BROWSERLANDS_RUNTIME||{},now=Date.now();
    const age=stamp=>Number.isFinite(stamp)&&stamp>0?Math.max(0,now-stamp):null;
    let gateway='unknown';try{gateway=new URL(socket?.url||runtime.gatewayUrl).origin;}catch{}
    const messageAgeMs={};for(const key of ['heartbeat_ack','lag','pose','pose_batch','pose_correction','state_delta','action_ack'])messageAgeMs[key]=age(trace.received?.[key]);
    const addonWork={};
    for(const [attribute,fields] of [['data-al-hud-timing',['scanCount','scanLastMs','scanMaxMs','fitLastMs','fitMaxMs']],['data-al-ore-timing',['lastTickMs','maxTickMs']]]){
      try{const row=JSON.parse(document.documentElement.getAttribute(attribute)||'null');for(const field of fields)if(Number.isFinite(row?.[field]))addonWork[(attribute==='data-al-hud-timing'?'hud_':'radar_')+field]=row[field];}catch{}
    }
    let assetVersion='unknown';try{for(const script of document.scripts||[]){if(!script.src)continue;const url=new URL(script.src);if(url.pathname==='/play/index.js'&&/^[a-f0-9]{6,64}$/i.test(url.searchParams.get('v')||'')){assetVersion=url.searchParams.get('v');break;}}}catch{}
    return {realm:['eu','na','ap'].includes(runtime.realm)?runtime.realm:'unknown',gateway,assetVersion,
      socketState:Number.isFinite(socket?.readyState)?socket.readyState:null,socketAgeMs:age(socket?.akOpenedAt),receiveQuietMs:age(socket?.akLastMessageAt),
      reconnectBudget:ws.reconnectBudget,autoReconnect:ws.autoReconnect,gatewayProbePending:ws.gatewayProbePending,gatewayHealthOk:ws.gatewayHealthOk,closedForUpdate:ws.closedForUpdate,
      framesStarted:trace.started,framesCompleted:trace.completed,lastFrameAgeMs:age(trace.completedAt),lastPoseSentAgeMs:age(trace.poseSentAt),messageAgeMs,addonWork,
      lastCloseCode:ws.previousSocketClose?.code,lastCloseQuietMs:ws.previousSocketClose?.quiet_ms,lastCloseConnectedMs:ws.previousSocketClose?.connected_ms};
  }
  // Buffered resource timing includes startup requests completed before injection.
  // Observe only public game assets, never auth/API URLs or response contents.
  const assetTotals={requests:0,networkBytes:0,cached:0,unknown:0};
  function resource(entry){
    let url;try{url=new URL(entry.name);}catch{return;}
    if(url.origin!=='https://asciilands.io'||! /\.(?:wasm|data|a3d|akm|js|css|png|webp|ogg|mp3|json)$/i.test(url.pathname)||/auth|account|session/i.test(url.pathname))return;
    const known=entry.responseEnd>0&&entry.decodedBodySize>0;
    const cache=known?(entry.transferSize===0?'local-cache':entry.transferSize<entry.encodedBodySize?'revalidated':'network'):'unknown';
    assetTotals.requests++;assetTotals.networkBytes+=Number(entry.transferSize)||0;
    if(cache==='local-cache')assetTotals.cached++;if(cache==='unknown')assetTotals.unknown++;
    record('asset-load',{source:url.origin+url.pathname,cache,startMs:Math.round(entry.startTime),durationMs:Math.round(entry.duration),
      waitMs:Math.round(Math.max(0,entry.responseStart-entry.requestStart)),receiveMs:Math.round(Math.max(0,entry.responseEnd-entry.responseStart)),
      transferBytes:Number(entry.transferSize)||0,encodedBytes:Number(entry.encodedBodySize)||0,decodedBytes:Number(entry.decodedBodySize)||0});
  }
  if(typeof PerformanceObserver==='function')try{
    const observer=new PerformanceObserver(list=>list.getEntries().forEach(resource));
    observer.observe({type:'resource',buffered:true});
  }catch{}
  let loading=null,hasLoaded=false,lastConnected=null;
  function observeLoading(){
    const ws=window.ak_wsState;
    const screen=!!document.body?.classList?.contains('entry-loading')||!!document.body?.classList?.contains('world-arriving');
    const busy=window.ak_entry_ready===false||screen||!!window.akZoneTransferActive||!!ws?.pendingMapReload||!!ws?.mapLoadRequestedRel;
    const causes={entryLoading:window.ak_entry_ready===false||screen,zoneTransfer:!!window.akZoneTransferActive,mapReload:!!(ws?.pendingMapReload||ws?.mapLoadRequestedRel)};
    const now=performance.now();
    // Only the first startup interval starts at navigation. Later loading screens
    // start when observed, even when the native entry-ready flag resets.
    if(busy&&!loading){loading={start:!hasLoaded&&window.ak_entry_ready===false?0:now,requests:assetTotals.requests,bytes:assetTotals.networkBytes};record('loading-start',causes);}
    if(busy&&loading){const stage=[60000,30000,10000].find(ms=>now-loading.start>=ms)||0;if(stage>(loading.stage||0)){loading.stage=stage;record('loading-slow',{durationMs:Math.round(now-loading.start),...causes});}}
    if(!busy&&loading){record('loading-finished',{durationMs:Math.round(now-loading.start),requests:assetTotals.requests-loading.requests,transferBytes:assetTotals.networkBytes-loading.bytes});loading=null;hasLoaded=true;}
    if(ws){const connected=!!ws.connected;if(lastConnected!==null&&connected!==lastConnected)record('connection-transition',{connected,connecting:!!ws.connecting,requestedDisconnect:!!ws.disconnectRequested,transport:transportState()});lastConnected=connected;}
  }
  // Observe the visible loading-screen class as well as sampled native flags.
  if(typeof MutationObserver==='function'&&document.body)new MutationObserver(observeLoading).observe(document.body,{attributes:true,attributeFilter:['class']});
  window.addEventListener('online',()=>record('online'));
  window.addEventListener('offline',()=>record('offline'));
  window.addEventListener('pagehide',()=>record('page-leaving'));
  window.addEventListener('error',event=>{if(event.error)record('script-error',errorDetail(event.error,event));});
  window.addEventListener('unhandledrejection',event=>record('unhandled-rejection',errorDetail(event.reason)));
  document.addEventListener('visibilitychange',()=>record('visibility',{hidden:document.hidden}));
  setInterval(()=>{
    const now=performance.now(),stall=Math.max(0,Math.round(now-expected));expected=now+1000;
    if(!document.hidden&&stall>=1000){largestStallMs=Math.max(largestStallMs,stall);record('main-thread-stall',{ms:stall});}
    attach();observeLoading();
  },1000);
  window.__asciilandsDesktopMonitor={read(forceGameDebug=false){
    attach();observeLoading();const ws=window.ak_wsState;
    return {gameDebug:captureGameDebug(forceGameDebug),transport:transportState(),state:{connected:!!ws?.connected,connecting:!!ws?.connecting,requestedDisconnect:!!ws?.disconnectRequested,
      reconnectAttempts:Number(ws?.reconnectAttempts)||0,closeCode:window.ak_renderTrace?.closeCode??null,
      buildMode:!!(window.akBuildPlacementActive||window.ak_uiState?.buildOpen),radarBuildPaused:document.documentElement?.getAttribute('data-al-build-paused')==='true',
      sampledAt:new Date().toISOString(),loading:!!loading,loadingMs:loading?Math.round(performance.now()-loading.start):0,
      pendingActions:ws?.pendingActions&&typeof ws.pendingActions==='object'?Object.keys(ws.pendingActions).length:0,
      socketBufferedBytes:Number(ws?.socket?.bufferedAmount)||0,
      online:navigator.onLine,hidden:document.hidden,largestStallMs,wasmHeapBytes:Number(window.Module?.HEAPU8?.length)||0,jsHeapBytes:Number(performance.memory?.usedJSHeapSize)||0},events:events.splice(0)};
  }};
  record('monitor-started');attach();observeLoading();return true;
})();
