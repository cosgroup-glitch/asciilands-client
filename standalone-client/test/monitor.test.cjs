'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
test('monitor observes closes without modifying connection handlers or sending messages',()=>{
  const handlers={},windowHandlers={},immediate=[],timers=[];let now=0;
  const original=()=>{};
  const socket={readyState:1,onclose:original,addEventListener:(name,fn)=>handlers[name]=fn};
  const window={ak_wsState:{socket,connected:true,sessionToken:'SECRET'},addEventListener:(name,fn)=>windowHandlers[name]=fn};
  const context={window,document:{hidden:false,addEventListener:()=>{}},navigator:{onLine:true},performance:{now:()=>now},setInterval:fn=>timers.push(fn),URL,console:{info:value=>immediate.push(value)}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','renderer-monitor.js'),'utf8'),context);
  assert.equal(socket.onclose,original);
  handlers.close({code:1006,wasClean:false,reason:'SECRET'});
  now=4000;timers[0]();
  const result=window.__asciilandsDesktopMonitor.read();
  assert.equal(result.events.some(event=>event.type==='socket-closed'&&event.code===1006),true);
  assert.equal(result.state.largestStallMs,3000);
  assert.equal(JSON.stringify(result).includes('SECRET'),false);
  assert.equal(window.__asciilandsDesktopMonitor.read().events.length,0);
  windowHandlers.error({error:{name:'RuntimeError',message:'memory access out of bounds SECRET',stack:'RuntimeError SECRET\n at wasm-function[123]:0xdead\n at https://asciilands.io/play/index.js?token=SECRET'},filename:'https://asciilands.io/play/index.js?token=SECRET',lineno:12,colno:34});
  const failure=window.__asciilandsDesktopMonitor.read().events[0];
  assert.equal(failure.trap,'memory access out of bounds');assert.equal(failure.wasmFrames[0],'wasm-function[123]:0xdead');
  assert.equal(failure.source,'https://asciilands.io/play/index.js');
  assert.equal(JSON.stringify(failure).includes('SECRET'),false);assert.ok(immediate.length>=2);assert.equal(immediate.some(value=>value.includes('SECRET')),false);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','renderer-monitor.js'),'utf8'),context);
  assert.equal(timers.length,1);
});
test('asset timing distinguishes disk cache and network, strips queries and observes loading without patching fetch',()=>{
  let callback,now=1000;const timers=[];
  const fetch=()=>{};
  const window={fetch,ak_entry_ready:true,akZoneTransferActive:true,addEventListener:()=>{}};
  const context={window,document:{hidden:false,addEventListener:()=>{}},navigator:{onLine:true},performance:{now:()=>now},URL,
    setInterval:fn=>timers.push(fn),PerformanceObserver:class{constructor(fn){callback=fn;}observe(options){assert.equal(options.buffered,true);}},console:{info:()=>{}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','renderer-monitor.js'),'utf8'),context);
  const entry={name:'https://asciilands.io/play/map.a3d?token=SECRET',startTime:1000,duration:300,requestStart:1000,responseStart:1100,responseEnd:1300,decodedBodySize:2000,encodedBodySize:1000,transferSize:1300};
  callback({getEntries:()=>[entry,{...entry,transferSize:0},{...entry,transferSize:300},{...entry,decodedBodySize:0},
    {...entry,name:'https://api-na.asciilands.io/v1/account?SECRET'},{...entry,name:'https://asciilands.io/auth/session.json?SECRET'}]});
  now=3500;window.akZoneTransferActive=false;timers[0]();
  const result=window.__asciilandsDesktopMonitor.read(),assets=result.events.filter(e=>e.type==='asset-load');
  assert.deepEqual(Array.from(assets,e=>e.cache),['network','local-cache','revalidated','unknown']);
  assert.equal(assets[0].waitMs,100);assert.equal(assets[0].receiveMs,200);
  const load=result.events.find(e=>e.type==='loading-finished');assert.equal(load.durationMs,2500);assert.equal(load.requests,4);
  assert.equal(JSON.stringify(result).includes('SECRET'),false);assert.equal(window.fetch,fetch);
});

test('visible loading screens and disconnects emit immediate events; later loads use interval duration',()=>{
  let now=1000,mutation;const immediate=[],classes=new Set(),handlers={};
  const window={ak_entry_ready:true,ak_wsState:{connected:true,pendingActions:{1:'SECRET'},socket:{bufferedAmount:42,addEventListener:()=>{}}},addEventListener:(name,fn)=>handlers[name]=fn};
  const document={body:{classList:{contains:name=>classes.has(name)}},hidden:false,addEventListener:()=>{}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','renderer-monitor.js'),'utf8'),{window,document,navigator:{onLine:true},performance:{now:()=>now},setInterval:()=>{},URL,
    MutationObserver:class{constructor(fn){mutation=fn;}observe(){}},console:{info:value=>immediate.push(JSON.parse(value.slice('__ASCIILANDS_RUNTIME_DIAGNOSTIC__'.length)))}});
  classes.add('world-arriving');mutation();now=3000;classes.clear();mutation();
  assert.equal(immediate.find(e=>e.type==='loading-finished').durationMs,2000);
  now=20000;window.ak_entry_ready=false;mutation();now=21000;window.ak_entry_ready=true;mutation();
  assert.equal(immediate.filter(e=>e.type==='loading-finished').at(-1).durationMs,1000);
  window.ak_wsState.connected=false;window.__asciilandsDesktopMonitor.read();
  assert.equal(immediate.some(e=>e.type==='connection-transition'&&!e.connected),true);
  const state=window.__asciilandsDesktopMonitor.read().state;assert.equal(state.pendingActions,1);assert.equal(state.socketBufferedBytes,42);
  handlers.pagehide();assert.equal(immediate.at(-1).type,'page-leaving');assert.equal(JSON.stringify(state).includes('SECRET'),false);
});

test('socket-close event captures native silence and render progress without reading message payloads',()=>{
  const handlers={},immediate=[],stamp=Date.now();
  const socket={url:'wss://api-na.asciilands.io/gateway?ticket=SECRET',readyState:1,akOpenedAt:stamp-10000,akLastMessageAt:stamp-500,addEventListener:(type,fn)=>handlers[type]=fn};
  const window={ak_wsState:{socket,connected:true,reconnectBudget:1,previousSocketClose:{code:1006,quiet_ms:500,connected_ms:10000}},BROWSERLANDS_RUNTIME:{realm:'na'},ak_renderTrace:{started:50,completed:49,completedAt:stamp-20,received:{action_ack:stamp-200}},addEventListener:()=>{}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','renderer-monitor.js'),'utf8'),{window,document:{hidden:false,addEventListener:()=>{}},navigator:{onLine:true},performance:{now:()=>0},setInterval:()=>{},URL,console:{info:value=>immediate.push(value)}});
  handlers.close({code:1006,wasClean:false});const result=JSON.parse(immediate.at(-1).slice('__ASCIILANDS_RUNTIME_DIAGNOSTIC__'.length));
  assert.equal(result.transport.realm,'na');assert.equal(result.transport.gateway,'wss://api-na.asciilands.io');assert.equal(result.transport.framesCompleted,49);assert.equal(result.transport.lastCloseQuietMs,500);assert.equal(immediate.some(s=>s.includes('SECRET')),false);
  assert.equal(handlers.message,undefined,'No game-payload listener added');
});

test('native game Debug text is captured from the function without opening Settings and is attached to incidents',()=>{
  const handlers={},immediate=[];let reads=0;
  const window={ak_wsState:{connected:true,socket:{readyState:1,addEventListener:(type,fn)=>handlers[type]=fn}},addEventListener:()=>{},betaDiagnosticsText:()=>{reads++;return 'Character: PRIVATE NAME\nBuild: native-test\nConnection: offline\nLast status: joining failed';}};
  const context={window,document:{hidden:false,addEventListener:()=>{},scripts:[{src:''},{src:'https://asciilands.io/play/index.js?v=bcbfc6df8902'}]},navigator:{onLine:true},performance:{now:()=>0},setInterval:()=>{},URL,console:{info:value=>immediate.push(value)}};
  const source=fs.readFileSync(path.join(__dirname,'../game-debug.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../renderer-monitor.js'),'utf8');
  vm.runInNewContext(source,context);const snapshot=window.__asciilandsDesktopMonitor.read(true);
  assert.equal(snapshot.gameDebug.status,'available');assert.match(snapshot.gameDebug.text,/Last status: joining failed/);assert.equal(snapshot.transport.assetVersion,'bcbfc6df8902');
  handlers.close({code:1006,wasClean:false});const event=JSON.parse(immediate.at(-1).slice('__ASCIILANDS_RUNTIME_DIAGNOSTIC__'.length));
  assert.match(event.gameDebug.text,/Build: native-test/);assert.equal(immediate.some(value=>value.includes('PRIVATE NAME')),false);assert.ok(reads>=1);
});
