'use strict';
const {app,BrowserWindow,session}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
app.disableHardwareAcceleration();app.on('window-all-closed',()=>{});
const output=path.resolve(__dirname,'../test-output/hud-load');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile-'+Date.now()));
app.whenReady().then(async()=>{
  let win;
  try{
    await session.defaultSession.protocol.handle('https',()=>new Response(`<!doctype html><html><body style="background:#17251b"><div id="hud-root"><div class="hud-status-bars"><div class="hud-bar hp" style="position:fixed;left:50px;top:50px;width:150px;height:20px">Health</div></div></div><div id="clock"></div><canvas id="browserlands_canvas"></canvas><script>
    window.metrics={scans:0,bounds:0,measuredMs:0,writes:0};window.AsciilandsStorage={stale:false,get:async()=>({asciilandsHudPositionsV1:{health:{x:10,y:10}}}),set:async()=>{metrics.writes++}};
    const query=Document.prototype.querySelectorAll;Document.prototype.querySelectorAll=function(s){const t=performance.now();try{if(s.startsWith('#hud-root .hud-status-bars'))metrics.scans++;return query.call(this,s);}finally{metrics.measuredMs+=performance.now()-t}};
    const bounds=Element.prototype.getBoundingClientRect;Element.prototype.getBoundingClientRect=function(){if(this.hasAttribute('data-al-move')){metrics.bounds++;const t=performance.now(),r=bounds.call(this);metrics.measuredMs+=performance.now()-t;return r;}return bounds.call(this)};
    </script></body></html>`,{headers:{'content-type':'text/html'}}));
    const measure=async source=>{
      win=new BrowserWindow({show:false,width:1200,height:850,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true}});
      await win.loadURL('https://asciilands.io/play/');await win.webContents.executeJavaScript(source);await new Promise(r=>setTimeout(r,350));
      await win.webContents.executeJavaScript(`metrics={scans:0,bounds:0,measuredMs:0,writes:0};window.churn=setInterval(()=>{document.getElementById('clock').textContent=String(performance.now())},16);void 0`);
      await new Promise(r=>setTimeout(r,2400));
      const result=await win.webContents.executeJavaScript(`clearInterval(churn);metrics`);win.destroy();win=null;return result;
    };
    const baseline=await measure(fs.readFileSync(path.resolve(__dirname,'../dist/0.1.63/AsciilandsDesktop-win32-x64/resources/hud-mover/hud-mover.js'),'utf8'));
    const current=await measure(fs.readFileSync(path.resolve(__dirname,'../../hud-mover/hud-mover.js'),'utf8'));
    const result={fixture:'2.4 seconds of DOM text updates at ~60Hz; isolated, no game or authenticated socket',baseline,current};
    fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
    assert.ok(current.scans<baseline.scans/3,'DOM churn must not cause per-frame HUD discovery');
    assert.ok(current.bounds<baseline.bounds/3,'registered HUD geometry must not be remeasured per mutation');
    assert.equal(current.writes,0,'automatic fitting must never save layout');app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(win&&!win.isDestroyed())win.destroy();}
});setTimeout(()=>app.exit(2),20000);
