'use strict';
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {recoverRenderer}=require('../recovery.cjs');
const output=path.resolve(__dirname,'../test-output/recovery');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile'));
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}}),events=[];
  const fixture=path.join(output,'ready.html');fs.writeFileSync(fixture,'<!doctype html><title>Recovery test</title><body>Renderer is ready</body>');
  const log=(type,detail={})=>events.push({type,...detail});
  async function recover(){
    const loaded=new Promise(resolve=>win.webContents.once('did-finish-load',resolve));
    assert.equal(recoverRenderer(win.webContents,log),true);await loaded;
    assert.equal(await win.webContents.executeJavaScript('document.body.textContent'),'Renderer is ready');
  }
  try{
    await win.loadFile(fixture);
    await win.webContents.executeJavaScript('setTimeout(()=>{while(true){}},20);true');
    await new Promise(resolve=>setTimeout(resolve,150));
    await recover();
    console.log('Frozen renderer recovered with a fresh page.');
    const gone=new Promise(resolve=>win.webContents.once('render-process-gone',resolve));win.webContents.forcefullyCrashRenderer();await gone;
    await recover();console.log('Already-crashed renderer recovered with a fresh page.');
    fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({passed:true,events},null,2));app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(!win.isDestroyed())win.destroy();}
});setTimeout(()=>app.exit(2),20000);
