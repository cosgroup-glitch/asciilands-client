'use strict';
const {app,BrowserWindow,Menu,session,shell,clipboard,dialog,ipcMain,screen}=require('electron');
const {restoreWindowState,captureWindowState}=require('./window-state.cjs');
const {saveInventory}=require('./settings-history.cjs');
const visualHistory=require('./visual-history.cjs').createVisualHistory();
const fs=require('node:fs'),path=require('node:path');
const policy=require('./policy.cjs');
const {isolateWiki,observeWiki}=require('./wiki-runtime.cjs');
const {recoverRenderer}=require('./recovery.cjs');
const {prepareAddon,legacyPaths,storagePage}=require('./addon-profile.cjs');
const {checkUpdates}=require('./game-updates.cjs');
const gameReview=require('./game-review.json');
const {createDiagnosticStore}=require('./diagnostic-store.cjs');
const {sanitizeTransport}=require('./transport-state.cjs');
const {runNetworkCheck}=require('./network-check.cjs');
const {createHistory}=require('./game-debug.js');
const gameDebugHistory=createHistory();
async function refreshDiagnostics(){await Promise.race([poll(true),new Promise(resolve=>setTimeout(resolve,1200))]);}
function gameDebugText(){
  const state=gameDebugHistory.state,entry=state.latest?.status==='available'?state.latest:state.lastAvailable;
  return entry?`Asciilands in-game Debug report\nCaptured: ${entry.capturedAt}\nLatest collection: ${state.latest?.status||'unavailable'}; latest saved available sample shown\n\n${entry.text}`:'In-game Debug report is not available yet. Copy the combined diagnostic report for cached incident details.';
}
let checkingNetwork=false,lastNetworkCheck=null;
async function checkNetwork(){
  if(checkingNetwork)return;checkingNetwork=true;
  try{
    lastNetworkCheck=await runNetworkCheck({realm:lastTransport?.realm,chromiumFetch:gameSession?.fetch?.bind(gameSession)});
    log('network-check-finished');saveAutomatic('network-check');
    await dialog.showMessageBox(mainWindow,{type:'info',title:'Connection comparison',message:'Connection comparison saved',detail:lastNetworkCheck.scope+'\n\n'+lastNetworkCheck.samples.map(s=>`${s.target} / ${s.engine} / round ${s.round}: ${s.error||'HTTP '+s.status} (${s.durationMs??0} ms)`).join('\n'),buttons:['Close']});
  }finally{checkingNetwork=false;}
}
let checkingUpdates=false;
async function showGameUpdates(){
  if(checkingUpdates)return;
  checkingUpdates=true;
  try{
    const result=await checkUpdates(gameReview);
    const summary=result.changes.slice(0,5).map(p=>`${p.change==='edited'?'Edited':'New'}: ${p.title}\n${p.body.slice(0,2200)}`).join('\n\n');
    const response=await dialog.showMessageBox(mainWindow,{type:'info',title:'Asciilands game updates',
      message:result.savedCopy?'Website snapshot retrieved (live servers unavailable)':result.changes.length?`${result.changes.length} new or edited patch note(s) since review`:'No patch-note changes since this build was reviewed',
      detail:`Latest listed game release: ${result.latest.version||result.latest.title}\nClient: ${app.getVersion()} | Reviewed: ${gameReview.reviewedOn} through ${gameReview.version}\n${result.savedCopy?'This saved copy may be behind the live game.\n':''}The game loads live updates. New notes can still require addon compatibility review.\n\n${summary||'The retrieved notes match this build’s reviewed notes.'}`,
      buttons:['Close','Open full patch notes'],defaultId:0,cancelId:0});
    if(response.response===1)await shell.openExternal('https://asciilands.io/changelog');
  }catch{await dialog.showMessageBox(mainWindow,{type:'warning',title:'Game update check',message:'Could not check game updates',detail:'The public patch-note feeds are unavailable. Try again later or use Client → Open patch notes.',buttons:['Close']});}
  finally{checkingUpdates=false;}
}

// Chromium's Windows cache also limits individual files relative to its budget.
// Allow the versioned ~111 MB game data pack to fit; HTTP validators still apply.
const diskCacheBytes=1024*1024*1024;
app.commandLine.appendSwitch('disk-cache-size',String(diskCacheBytes));
isolateWiki(app);
app.userAgentFallback=policy.chromeUserAgent(process.versions.chrome);
const smokeMods=process.argv.includes('--smoke-test-mods');
const smokeCache=process.argv.includes('--smoke-test-cache');
const smoke=smokeMods||smokeCache||process.argv.includes('--smoke-test');
const base=app.isPackaged?path.dirname(process.execPath):__dirname;
const data=smoke?path.join(base,'test-output'):path.join(app.getPath('appData'),'AsciilandsDesktop');
fs.mkdirSync(data,{recursive:true});
app.setPath('userData',data);app.setPath('crashDumps',path.join(data,'crash-dumps'));
app.setName('Asciilands Desktop');
const windowTitle=`Asciilands Desktop ${app.getVersion()}`;
const settingsPath=path.join(data,'client-settings.json');
let settings={softwareRendering:false,enableMods:true};
try{settings={...settings,...JSON.parse(fs.readFileSync(settingsPath,'utf8'))};}catch{}
if(settings.softwareRendering&&!smoke)app.disableHardwareAcceleration();
const logs=path.join(data,'logs');fs.mkdirSync(logs,{recursive:true});
const logPath=path.join(logs,'client.jsonl'),history=[];
let diagnosticStore;
const snapshotEvents=new Set(['socket-closed','socket-error','offline','loading-start','loading-finished','loading-slow','main-thread-stall','page-leaving','connection-transition','navigation-started','renderer-gone','renderer-unresponsive','script-error','unhandled-rejection','manual-reload','manual-renderer-recovery','problem-marked','client-closed','child-process-gone']);
function log(type,detail={}){
  const event={time:new Date().toISOString(),type,...detail};history.push(event);if(history.length>400)history.shift();
  try{if(fs.existsSync(logPath)&&fs.statSync(logPath).size>2*1024*1024){fs.copyFileSync(logPath,path.join(logs,'previous.jsonl'));fs.writeFileSync(logPath,'');}fs.appendFileSync(logPath,JSON.stringify(event)+'\n');}catch{}
  if(diagnosticStore&&snapshotEvents.has(type))saveAutomatic(type);
}
function saveAutomatic(reason,options){try{diagnosticStore?.save(reason,options);}catch{try{fs.appendFileSync(logPath,JSON.stringify({time:new Date().toISOString(),type:'automatic-report-failed',reason})+'\n');}catch{}}}
function saveSettings(){fs.writeFileSync(settingsPath,JSON.stringify(settings,null,2));}
function trustedSettings(event){return event.sender===mainWindow?.webContents&&event.senderFrame===event.sender.mainFrame&&policy.gameURL(event.sender.getURL());}
ipcMain.handle('client-settings-read',event=>{if(!trustedSettings(event))throw Error('Unavailable');return {softwareRendering:settings.softwareRendering,enableMods:settings.enableMods};});
ipcMain.handle('client-settings-save',(event,value)=>{
  if(!trustedSettings(event)||!value||typeof value!=='object')throw Error('Unavailable');
  for(const key of ['softwareRendering','enableMods'])if(typeof value[key]==='boolean')settings[key]=value[key];
  saveSettings();log('client-settings-changed',{software:settings.softwareRendering,mods:settings.enableMods});
  return {softwareRendering:settings.softwareRendering,enableMods:settings.enableMods};
});
let mainWindow,gameSession,lastState=null,lastTransport=null,polling=false,shuttingDown=false;
const runConfiguration={mods:settings.enableMods&&!smoke,software:settings.softwareRendering&&!smoke};
let runtimeHealth=null;
function sampleRuntime(){
  try{
    const gpu=app.getGPUFeatureStatus?.()||{},graphics={};
    for(const key of ['gpu_compositing','webgl','webgl2','rasterization'])if(typeof gpu[key]==='string')graphics[key]=gpu[key].slice(0,60);
    runtimeHealth={sampledAt:new Date().toISOString(),graphics,processes:(app.getAppMetrics?.()||[]).slice(0,20).map(row=>({
      type:['Browser','Tab','GPU','Utility','Zygote','Sandbox helper','Pepper Plugin','Pepper Plugin Broker'].includes(row.type)?row.type:'Other',
      cpuPercent:Number.isFinite(row.cpu?.percentCPUUsage)?row.cpu.percentCPUUsage:null,
      workingSetKiB:Number.isFinite(row.memory?.workingSetSize)?row.memory.workingSetSize:null
    }))};
  }catch{}
}

let addonSettingsPreserved=null;
let addonExtensionId=null;
const recordedErrors=new Set();
function captureRuntimeError(item){
  const detail=policy.runtimeErrorDetail(item),observedAt=typeof item.time==='string'&&Number.isFinite(Date.parse(item.time))?item.time:null;
  const key=JSON.stringify([observedAt,item.type,detail]);if(recordedErrors.has(key))return;
  recordedErrors.add(key);if(recordedErrors.size>200)recordedErrors.delete(recordedErrors.values().next().value);
  log(item.type,{...detail,observedAt});
}
const monitorSource=fs.readFileSync(path.join(__dirname,'game-debug.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'renderer-monitor.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'visual-trace.js'),'utf8');
const partition=smoke?(smokeMods?'persist:smoke-test-mods':smokeCache?'persist:smoke-test-cache':'smoke-test'):'persist:asciilands-game';
function preferences(){return {partition,preload:path.join(__dirname,'settings-preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,backgroundThrottling:false,webviewTag:false,spellcheck:false};}
function report(){return JSON.stringify({client:app.getVersion(),captured:new Date().toISOString(),electron:process.versions.electron,chromium:process.versions.chrome,platform:process.platform,
  settings,runConfiguration,latestState:lastState,transport:lastTransport,runtime:runtimeHealth,gameDebug:gameDebugHistory.state,visualTrace:visualHistory.samples,networkCheck:lastNetworkCheck,events:history},null,2);}
diagnosticStore=createDiagnosticStore({directory:path.join(logs,'automatic'),report});
const seenMonitorEvents=new Set();
function consumeMonitorEvents(items){
  const allowed=new Set(['socket-observed','socket-closed','socket-error','online','offline','script-error','unhandled-rejection','visibility','main-thread-stall','monitor-started','asset-load','loading-start','loading-finished','loading-slow','page-leaving','connection-transition']);
  for(const item of (Array.isArray(items)?items:[]).slice(0,100)){
    if(!item||!allowed.has(item.type))continue;
    const signature=JSON.stringify(item);if(seenMonitorEvents.has(signature))continue;
    seenMonitorEvents.add(signature);if(seenMonitorEvents.size>1000)seenMonitorEvents.delete(seenMonitorEvents.values().next().value);
    if(item.gameDebug)gameDebugHistory.update(item.gameDebug,snapshotEvents.has(item.type),item.type);
    if(['script-error','unhandled-rejection'].includes(item.type)){captureRuntimeError(item);continue;}
    const detail={};
    if(item.transport){detail.transport=sanitizeTransport(item.transport);lastTransport=detail.transport;}
    for(const key of ['code','readyState','ms','startMs','durationMs','waitMs','receiveMs','transferBytes','encodedBytes','decodedBytes','requests'])if(Number.isFinite(item[key]))detail[key]=item[key];
    for(const key of ['clean','hidden','reasonProvided','connected','connecting','requestedDisconnect','entryLoading','zoneTransfer','mapReload'])if(typeof item[key]==='boolean')detail[key]=item[key];
    if(item.type==='asset-load'){
      if(!policy.gameURL(item.source))continue;
      detail.source=policy.diagnosticURL(item.source);detail.cache=['local-cache','revalidated','network'].includes(item.cache)?item.cache:'unknown';
    }
    if(typeof item.time==='string'&&Number.isFinite(Date.parse(item.time)))detail.observedAt=item.time;
    log(item.type,detail);
  }
}
function configureContents(contents,label){
  if(label==='game')observeWiki(contents,log);
  contents.on('console-message',(event,_level,legacyMessage)=>{
    const message=typeof event.message==='string'?event.message:legacyMessage;
    const prefix='__ASCIILANDS_RUNTIME_DIAGNOSTIC__';
    if(typeof message!=='string'||!message.startsWith(prefix)||message.length>64000)return;
    try{consumeMonitorEvents([JSON.parse(message.slice(prefix.length))]);}catch{}
  });
  contents.setWindowOpenHandler(({url})=>{
    if(policy.appNavigation(url))return {action:'allow',overrideBrowserWindowOptions:{width:1000,height:800,autoHideMenuBar:true,webPreferences:preferences()}};
    if(policy.externalURL(url)&&!smoke)shell.openExternal(url).catch(()=>log('external-link-failed'));
    return {action:'deny'};
  });
  contents.on('did-create-window',win=>configureContents(win.webContents,'sign-in window'));
  contents.on('will-navigate',(event,url)=>{const destination=url||event.url;if(!policy.appNavigation(destination)){event.preventDefault();log('navigation-blocked',{window:label,url:policy.diagnosticURL(destination)});}});
  contents.on('will-redirect',(event,url,_inPlace,isMainFrame)=>{const destination=url||event.url;if(!policy.frameRedirectAllowed(destination,isMainFrame??event.isMainFrame)){event.preventDefault();log('redirect-blocked',{window:label,url:policy.diagnosticURL(destination)});}});
  contents.on('did-start-navigation',(event,url,_inPlace,isMainFrame)=>{if(isMainFrame??event.isMainFrame)log('navigation-started',{window:label,url:policy.diagnosticURL(url||event.url)});});
  contents.on('did-navigate',(_event,url)=>log('navigation-finished',{window:label,url:policy.diagnosticURL(url)}));
  contents.on('did-fail-load',(_event,code,_description,url,isMainFrame)=>{if(isMainFrame)log('page-load-failed',{window:label,code,url:policy.diagnosticURL(url)});});
  contents.on('render-process-gone',(_event,details)=>log('renderer-gone',{window:label,reason:details.reason,exitCode:details.exitCode}));
  contents.on('unresponsive',()=>log('renderer-unresponsive',{window:label}));
  contents.on('responsive',()=>log('renderer-responsive',{window:label}));
}
function menus(){
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:'Settings',submenu:[
      {label:'Our Settings',accelerator:'CmdOrCtrl+,',click:()=>mainWindow?.webContents.executeJavaScript('window.AsciilandsSettings?.open()').catch(()=>{})},
      {label:'Move HUD',enabled:!!addonExtensionId,click:()=>{
        if(mainWindow&&!mainWindow.isDestroyed()&&policy.gameURL(mainWindow.webContents.getURL()))mainWindow.webContents.executeJavaScript(`document.querySelector('[data-al-addon-host]')?.dispatchEvent(new CustomEvent('al-hud-toggle'))`).catch(()=>log('hud-controls-unavailable'));
      }},
      {label:'Open settings inventory and update history',click:()=>shell.openPath(path.join(data,'settings-history'))}
    ]},
    {label:'Client',submenu:[
      {label:'Check game updates…',click:showGameUpdates},
      {label:'Open patch notes',click:()=>shell.openExternal('https://asciilands.io/changelog').catch(()=>log('patch-notes-open-failed'))},
      {label:'Compare game/server connection',click:checkNetwork},
      {type:'separator'},
      {label:'Reload game',accelerator:'CmdOrCtrl+R',click:()=>{log('manual-reload');mainWindow?.webContents.reload();}},
      {label:'Recover frozen game (restart renderer)',accelerator:'CmdOrCtrl+Shift+R',click:()=>{if(mainWindow&&!mainWindow.isDestroyed())recoverRenderer(mainWindow.webContents,log);}},
      {label:'Fullscreen',role:'togglefullscreen'},
      {type:'separator'},
      {label:'Mark cleaner world appearance',accelerator:'CmdOrCtrl+Shift+V',click:async()=>{
        await mainWindow?.webContents.executeJavaScript('window.AsciilandsVisualTrace?.mark()');await refreshDiagnostics();
      }},
      {label:'Copy diagnostic report',click:async()=>{await refreshDiagnostics();clipboard.writeText(report());}},
      {label:'Copy in-game Debug report',click:async()=>{await refreshDiagnostics();clipboard.writeText(gameDebugText());}},
      {label:'Copy last incident Debug report',click:()=>{const entry=gameDebugHistory.state.lastFailure||gameDebugHistory.state.lastIncident;clipboard.writeText(entry?JSON.stringify(entry,null,2):'No in-game Debug incident captured this launch.');}},
      {label:'Mark this problem and save diagnostics',accelerator:'CmdOrCtrl+Shift+D',click:async()=>{await refreshDiagnostics();gameDebugHistory.update(gameDebugHistory.state.latest,true,'problem-marked');log('problem-marked');}},
      {label:'Open automatic diagnostic reports',click:()=>shell.openPath(path.join(logs,'automatic'))},
      {label:'Open diagnostic folder',click:()=>shell.openPath(logs)},
      {label:'Save diagnostic report…',click:async()=>{await refreshDiagnostics();const result=await dialog.showSaveDialog(mainWindow,{defaultPath:path.join(logs,'diagnostic-report.json'),filters:[{name:'JSON',extensions:['json']}]});if(!result.canceled&&result.filePath)fs.writeFileSync(result.filePath,report());}},
      {type:'separator'},
      {label:'Developer tools',accelerator:'CmdOrCtrl+Shift+I',click:()=>mainWindow?.webContents.toggleDevTools()},
      {type:'separator'},{role:'quit'}
    ]},
    {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]}
  ]));
}
async function poll(forceGameDebug=false){
  if(polling||shuttingDown||!mainWindow||mainWindow.isDestroyed()||!policy.gameURL(mainWindow.webContents.getURL()))return;
  polling=true;
  sampleRuntime();
  try{
    const marks=visualHistory.append(await mainWindow.webContents.executeJavaScript('window.AsciilandsVisualTrace?.read()'));
    for(const mark of marks){log('visual-'+mark);saveAutomatic('visual-'+mark);}
  }catch{}
  try{saveInventory(path.join(data,'settings-history'),await mainWindow.webContents.executeJavaScript('window.AsciilandsSettings?.inventory()'));}catch{}
  try{
    const snapshot=await mainWindow.webContents.executeJavaScript(`window.__asciilandsDesktopMonitor?.read(${forceGameDebug===true})`);
    if(snapshot){
      const state=policy.connectionState(snapshot.state);
      lastTransport=sanitizeTransport(snapshot.transport);
      gameDebugHistory.update(snapshot.gameDebug);
      const summary=value=>value&&JSON.stringify([value.connected,value.connecting,value.requestedDisconnect,value.reconnectAttempts,value.closeCode,value.buildMode,value.radarBuildPaused,value.online,value.hidden,value.loading]);
      const changed=summary(state)!==summary(lastState);lastState=state;
      if(changed)log('connection-state',state||{});
      consumeMonitorEvents(snapshot.events);
    }
  }catch(error){log('diagnostic-poll-unavailable',{name:error.name});}
  finally{polling=false;}
}
if(!app.requestSingleInstanceLock())app.quit();
else{
  app.on('second-instance',()=>{if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.show();mainWindow.focus();}});
  app.whenReady().then(async()=>{
    log('client-started',{version:app.getVersion(),electron:process.versions.electron,chromium:process.versions.chrome,mods:settings.enableMods&&!smoke,software:settings.softwareRendering&&!smoke,diskCacheBytes});
    gameSession=session.fromPartition(partition);
    gameSession.setUserAgent(app.userAgentFallback);
    gameSession.setPermissionRequestHandler((contents,permission,callback,details)=>callback(!!contents&&policy.permissionAllowed(permission,contents.getURL(),details?.requestingUrl,addonExtensionId)));
    gameSession.setPermissionCheckHandler((contents,permission,origin,details)=>!!contents&&policy.permissionAllowed(permission,contents.getURL(),details?.requestingUrl||origin,addonExtensionId));
    gameSession.webRequest.onErrorOccurred(details=>{if(details.error!=='net::ERR_ABORTED')log('request-failed',{resourceType:details.resourceType,error:details.error,url:policy.diagnosticURL(details.url)});});
    gameSession.webRequest.onCompleted?.(details=>{if(details.resourceType==='webSocket')log('websocket-handshake',{statusCode:details.statusCode,url:policy.diagnosticURL(details.url)});});
    if((settings.enableMods&&!smoke)||smokeMods){
      const modPath=app.isPackaged?path.join(process.resourcesPath,'hud-mover'):path.resolve(__dirname,'..','hud-mover');
      try{
        let candidates=smoke?[]:legacyPaths(base,modPath);
        if(smokeMods){
          const fixture=path.join(data,'legacy-mod-fixture');fs.cpSync(modPath,fixture,{recursive:true,filter:source=>path.basename(source)!=='storage-transfer.html'});
          const legacy=await gameSession.extensions.loadExtension(fixture);
          await storagePage(BrowserWindow,partition,legacy,'set',{asciilandsHudPositionsV1:{health:{x:20,y:-30}},asciilandsOreEnabled:true,asciilandsCreaturesEnabled:true});
          gameSession.extensions.removeExtension(legacy.id);candidates=[fixture];
        }
        const ready=await prepareAddon({BrowserWindow,session:gameSession,partition,data,source:modPath,candidates,log});
        addonExtensionId=ready.extension.id;
        if(smokeMods)addonSettingsPreserved=ready.preferences.asciilandsHudPositionsV1?.health?.x===20&&ready.preferences.asciilandsOreEnabled===true&&ready.preferences.asciilandsCreaturesEnabled===true;
        log('mod-loaded');
      }
      catch(error){log('mod-load-failed',{name:error.name});if(smokeMods){app.exit(6);return;}dialog.showErrorBox('HUD mod could not load','The game will open without the mod. See the diagnostic log for details.');}
    }
    let savedWindow={};
    if(!smoke)try{savedWindow=JSON.parse(fs.readFileSync(path.join(data,'window-state.json'),'utf8'));}catch{}
    const windowState=restoreWindowState(savedWindow,screen.getAllDisplays().map(display=>display.workArea));
    mainWindow=new BrowserWindow({...windowState.bounds,minWidth:900,minHeight:600,title:windowTitle,backgroundColor:'#101510',show:false,webPreferences:preferences()});
    if(windowState.maximized)mainWindow.maximize();
    if(windowState.fullscreen)mainWindow.setFullScreen(true);
    if(!smoke)mainWindow.show();
    let saveWindowTimer;
    const saveWindow=()=>{
      if(smoke||!mainWindow||mainWindow.isDestroyed()||mainWindow.isMinimized())return;
      try{fs.writeFileSync(path.join(data,'window-state.json'),JSON.stringify(captureWindowState(mainWindow)));}catch{log('window-state-save-failed');}
    };
    for(const event of ['resize','move','maximize','unmaximize','enter-full-screen','leave-full-screen'])mainWindow.on(event,()=>{clearTimeout(saveWindowTimer);saveWindowTimer=setTimeout(saveWindow,300);});
    configureContents(mainWindow.webContents,'game');menus();
    mainWindow.on('close',event=>{
      if(smoke)return;
      clearTimeout(saveWindowTimer);saveWindow();
      if(shutdownComplete)return;
      event.preventDefault();finishShutdown();
    });
    mainWindow.webContents.on('did-finish-load',async()=>{
      if(!policy.gameURL(mainWindow.webContents.getURL()))return;
      try{
        await mainWindow.webContents.executeJavaScript(monitorSource+'\n'+fs.readFileSync(path.join(__dirname,'unified-settings.js'),'utf8'));
        log('diagnostics-installed');
        if(smoke){
          let result;const deadline=Date.now()+60000;
          do{
            result=await mainWindow.webContents.executeJavaScript('({title:document.title,canvas:!!document.getElementById("browserlands_canvas"),entryReady:window.ak_entry_ready===true,loaderReady:window.ak_loader_ready===true,modsReady:document.documentElement.hasAttribute("data-al-plants-enabled")&&document.documentElement.hasAttribute("data-al-ore-catalog")&&!!window.AsciilandsGameData,userAgent:navigator.userAgent,url:location.origin+location.pathname})');
            if(result.entryReady&&(!smokeMods||result.modsReady))break;
            await new Promise(resolve=>setTimeout(resolve,1000));
          }while(Date.now()<deadline);
          await poll();
          const startupDataLoads=history.filter(item=>item.type==='asset-load'&&item.source==='https://asciilands.io/play/index.data');
          fs.writeFileSync(path.join(data,'smoke-result.json'),JSON.stringify({...result,startupDataLoads,addonSettingsPreserved,sandbox:mainWindow.webContents.getLastWebPreferences().sandbox,contextIsolation:mainWindow.webContents.getLastWebPreferences().contextIsolation,nodeIntegration:mainWindow.webContents.getLastWebPreferences().nodeIntegration},null,2));
          setTimeout(()=>app.exit(result.canvas&&result.entryReady&&(!smokeMods||(result.modsReady&&addonSettingsPreserved))?0:2),1500);
        }
      }catch(error){log('diagnostic-install-failed',{name:error.name});if(smoke)app.exit(3);}
    });
    mainWindow.on('page-title-updated',event=>{event.preventDefault();mainWindow.setTitle(windowTitle);});
    await mainWindow.loadURL('https://asciilands.io/play/').catch(error=>{log('initial-load-failed',{name:error.name});if(smoke)app.exit(4);});
    setInterval(poll,2000);
    setInterval(()=>saveAutomatic('periodic-checkpoint',{checkpoint:true}),60000);
    saveAutomatic('startup-checkpoint',{checkpoint:true});
    if(smoke)setTimeout(()=>app.exit(5),90000);
  }).catch(error=>{log('startup-failed',{name:error.name});app.exit(1);});
}
app.on('child-process-gone',(_event,details)=>log('child-process-gone',{processType:details.type,reason:details.reason,exitCode:details.exitCode}));
app.on('window-all-closed',()=>{if(mainWindow)app.quit();});
let shutdownComplete=false,shutdownStarted=false;
async function finishShutdown(){
  if(shutdownStarted)return;shutdownStarted=true;
  // A wedged renderer must not prevent closing the desktop client.
  await Promise.race([poll(),new Promise(resolve=>setTimeout(resolve,1500))]);
  shuttingDown=true;log('client-closed');saveAutomatic('shutdown-checkpoint',{checkpoint:true});
  shutdownComplete=true;app.quit();
}
app.on('before-quit',event=>{
  if(smoke||!mainWindow){shuttingDown=true;log('client-closed');return;}
  if(!shutdownComplete){event.preventDefault();finishShutdown();}
});
