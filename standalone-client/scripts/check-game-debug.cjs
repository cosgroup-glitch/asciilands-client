'use strict';
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHistory}=require('../game-debug.js');
const output=path.resolve(__dirname,'../test-output/game-debug');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile'));
app.whenReady().then(async()=>{
  let win;
  try{
    const fixture=path.join(output,'fixture.html');
    fs.writeFileSync(fixture,`<!doctype html><title>Debug capture fixture</title><body>No Settings menu exists here.<script>
      window.testStatus='online';window.betaDiagnosticsText=()=> 'Character: PRIVATE NAME\\nBuild: native-fixture\\nConnection: '+testStatus+'\\nGateway: wss://api-na.asciilands.io/gateway?ticket=SECRET';
      window.ak_wsState={connected:true,socket:{readyState:1,addEventListener:(type,fn)=>{if(type==='close')window.testClose=fn;}}};
      document.documentElement.setAttribute('data-al-hud-timing',JSON.stringify({scanCount:8,scanMaxMs:.5,identity:'PRIVATE NAME'}));
      document.documentElement.setAttribute('data-al-ore-timing',JSON.stringify({lastTickMs:.2,maxTickMs:2,payload:'SECRET'}));
    </script></body>`);
    win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
    const history=createHistory();
    win.webContents.on('console-message',event=>{const prefix='__ASCIILANDS_RUNTIME_DIAGNOSTIC__';if(event.message?.startsWith(prefix)){const entry=JSON.parse(event.message.slice(prefix.length));history.update(entry.gameDebug,true,entry.type);}});
    await win.loadFile(fixture);
    await win.webContents.executeJavaScript(fs.readFileSync(path.resolve(__dirname,'../game-debug.js'),'utf8')+'\n'+fs.readFileSync(path.resolve(__dirname,'../renderer-monitor.js'),'utf8'));
    const before=await win.webContents.executeJavaScript('window.__asciilandsDesktopMonitor.read(true)');history.update(before.gameDebug);assert.match(before.gameDebug.text,/Connection: online/);
    assert.deepEqual(before.transport.addonWork,{hud_scanCount:8,hud_scanMaxMs:.5,radar_lastTickMs:.2,radar_maxTickMs:2});
    await win.webContents.executeJavaScript("testStatus='offline';ak_wsState.connected=false;testClose({code:1006,wasClean:false});true");
    assert.ok(history.state.lastFailure);
    assert.match(history.state.lastFailure.text,/Connection: offline/);
    await win.loadFile(fixture);assert.ok(history.state.lastFailure,'Full page reload must preserve main-process incident history');
    fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(history.state,null,2));
    assert.equal(JSON.stringify(history.state).includes('SECRET'),false);assert.equal(JSON.stringify(history.state).includes('PRIVATE NAME'),false);
    console.log('Native renderer Debug capture passed without opening Settings; incident history survives reload and strips identity/tickets.');app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{win?.destroy();}
});
setTimeout(()=>app.exit(2),20000);
