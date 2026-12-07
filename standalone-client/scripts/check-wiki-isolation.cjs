'use strict';
const {app,BrowserWindow,session}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {isolateWiki,observeWiki}=require('../wiki-runtime.cjs'),baseline=process.argv.includes('--baseline');
if(!baseline)isolateWiki(app);
const output=path.resolve(__dirname,'../test-output/wiki-isolation');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile-'+Date.now()));
app.whenReady().then(async()=>{
  let win;
  try{
    await session.defaultSession.protocol.handle('https',request=>new Response(new URL(request.url).hostname==='wiki.asciilands.io'?`<!doctype html><title>Isolated Wiki</title><body><h1>Wiki fixture</h1><a href="/next">Next page</a>`:`<!doctype html><title>Game fixture</title><body><h1>Game heartbeat</h1><script>window.ak_wsState={currentZoneId:'explore-p1-m1',connected:false};window.isUIEvent=()=>false;window.beats=0;window.maxGap=0;window.lastBeat=performance.now();setInterval(()=>{const now=performance.now();maxGap=Math.max(maxGap,now-lastBeat);lastBeat=now;beats++},25)</script>`,{headers:{'content-type':'text/html'}}));
    await session.defaultSession.extensions.loadExtension(path.resolve(__dirname,'../../hud-mover'));
    win=new BrowserWindow({show:false,width:1100,height:850,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
    const events=[];observeWiki(win.webContents,(type,detail)=>events.push({type,...detail}));
    const run=s=>win.webContents.executeJavaScript(s),pause=ms=>new Promise(r=>setTimeout(r,ms));
    await win.loadURL('https://asciilands.io/play/');await pause(500);
    await run(`window.wiki=document.getElementById('al-wiki-panel-host').shadowRoot;wiki.querySelector('#wiki-toggle').click()`);
    let child;for(let i=0;i<40;i++){child=win.webContents.mainFrame.frames.find(f=>f.url.startsWith('https://wiki.asciilands.io/'));if(child&&await child.executeJavaScript('document.readyState===\'complete\''))break;await pause(100);}
    assert(child,'Wiki iframe loaded');await pause(500);
    const separate=child.osProcessId!==win.webContents.mainFrame.osProcessId;
    await run(`maxGap=0;beats=0;lastBeat=performance.now()`);
    await child.executeJavaScript(`setTimeout(()=>{const end=performance.now()+1500;while(performance.now()<end){}},50);true`);
    await pause(1900);const heartbeat=await run(`({maxGap,beats})`);
    if(!baseline){assert(separate,'Wiki must run outside the game renderer process');assert(heartbeat.maxGap<600,'Game heartbeat must continue while wiki is synchronously busy');assert(heartbeat.beats>35);}
    assert(events.some(e=>e.type==='wiki-navigation-started'));assert(events.some(e=>e.type==='wiki-frame-loaded'&&e.isolated===separate));
    assert.equal(await run(`wiki.querySelector('.wiki-tab-name').textContent`),'Isolated Wiki','Cross-process navigation reporting still updates tabs');
    await run(`wiki.querySelector('#wiki-close').click()`);await pause(100);assert.equal(await run(`wiki.querySelectorAll('iframe').length`),0);
    const result={mode:baseline?'baseline':'isolated',separate,heartbeat,events};fs.writeFileSync(path.join(output,(baseline?'baseline':'isolated')+'.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(win&&!win.isDestroyed())win.destroy();}
});setTimeout(()=>app.exit(2),18000);
