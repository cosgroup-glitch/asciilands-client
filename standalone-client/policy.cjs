'use strict';
function chromeUserAgent(chromiumVersion){
  const major=String(chromiumVersion).split('.')[0];
  if(!/^\d+$/.test(major))throw new TypeError('Invalid Chromium version');
  return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}
function parsed(value){try{return new URL(value);}catch{return null;}}
function gameURL(value){const url=parsed(value);return !!url&&url.protocol==='https:'&&url.hostname==='asciilands.io'&&!url.username&&!url.password;}
function appNavigation(value){
  const url=parsed(value);
  if(!url||url.protocol!=='https:'||url.username||url.password)return false;
  if(['asciilands.io','discord.com','discordapp.com'].includes(url.hostname))return true;
  return ['api.asciilands.io','api-na.asciilands.io','api-ap.asciilands.io'].includes(url.hostname)&&url.pathname==='/v1/auth/discord/callback';
}
function externalURL(value){const url=parsed(value);return !!url&&['https:','http:'].includes(url.protocol)&&!url.username&&!url.password;}
function frameRedirectAllowed(value,isMainFrame){
  if(appNavigation(value))return true;
  const url=parsed(value);return isMainFrame===false&&!!url&&url.protocol==='https:'&&url.hostname==='wiki.asciilands.io'&&!url.port&&!url.username&&!url.password;
}
function diagnosticURL(value){const url=parsed(value);return url&&['ws:','wss:'].includes(url.protocol)?url.origin:url&&['http:','https:'].includes(url.protocol)?url.origin+url.pathname:'[non-web URL]';}
function permissionAllowed(permission,pageURL,requestingURL,addonId){
  if(!gameURL(pageURL))return false;
  const caller=parsed(requestingURL||pageURL);
  const trusted=gameURL(requestingURL||pageURL)||(caller?.protocol==='chrome-extension:'&&!!addonId&&caller.hostname===addonId);
  return trusted&&['fullscreen','pointerLock','clipboard-sanitized-write','clipboard-read'].includes(permission);
}
function connectionState(value){
  if(!value||typeof value!=='object')return null;
  return {connected:!!value.connected,connecting:!!value.connecting,requestedDisconnect:!!value.requestedDisconnect,
    reconnectAttempts:Number(value.reconnectAttempts)||0,closeCode:Number.isFinite(value.closeCode)?value.closeCode:null,buildMode:!!value.buildMode,radarBuildPaused:!!value.radarBuildPaused,
    sampledAt:typeof value.sampledAt==='string'&&Number.isFinite(Date.parse(value.sampledAt))?value.sampledAt:null,
    loading:!!value.loading,loadingMs:Math.max(0,Number(value.loadingMs)||0),pendingActions:Math.max(0,Number(value.pendingActions)||0),socketBufferedBytes:Math.max(0,Number(value.socketBufferedBytes)||0),
    online:!!value.online,hidden:!!value.hidden,largestStallMs:Number(value.largestStallMs)||0,wasmHeapBytes:Number(value.wasmHeapBytes)||0,jsHeapBytes:Number(value.jsHeapBytes)||0};
}
function runtimeErrorDetail(item){
  const traps=new Set(['memory access out of bounds','unreachable','table index is out of bounds','table index out of bounds','indirect call type mismatch','null function or function signature mismatch','call stack exhausted','out of memory','integer divide by zero','integer overflow']);
  const detail={name:String(item.name||'Error').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60),trap:traps.has(item.trap)?item.trap:'unclassified'};
  detail.wasmFrames=(Array.isArray(item.wasmFrames)?item.wasmFrames:[]).filter(value=>typeof value==='string'&&/^wasm-function\[\d+\]:(?:0x)?[\da-f]+$/i.test(value)).slice(0,20);
  if(item.source)detail.source=diagnosticURL(item.source);
  for(const key of ['line','column','creatures','projectiles'])if(Number.isFinite(item[key]))detail[key]=item[key];
  detail.zoneTransfer=!!item.zoneTransfer;return detail;
}
module.exports={gameURL,appNavigation,externalURL,diagnosticURL,connectionState,chromeUserAgent,runtimeErrorDetail,permissionAllowed,frameRedirectAllowed};
