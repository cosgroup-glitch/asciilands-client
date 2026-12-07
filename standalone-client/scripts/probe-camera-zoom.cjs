'use strict';
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
const output=path.resolve(__dirname,'../test-output/camera-zoom');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'probe-profile'));
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
  try{
    await win.loadURL('https://asciilands.io/play/');let ready=false;
    for(let i=0;i<120;i++){ready=await win.webContents.executeJavaScript(`typeof GetGameplayCameraZoom==='function'&&typeof SetGameplayCameraZoom==='function'`);if(ready)break;await new Promise(resolve=>setTimeout(resolve,300));}
    if(!ready)throw Error('Camera bindings unavailable');
    const result=await win.webContents.executeJavaScript(`(()=>{const original=GetGameplayCameraZoom();const values=[];for(const target of [0.1,0.25,0.5,0.75,1,1.5,2,3,4]){SetGameplayCameraZoom(target);values.push({requested:target,actual:GetGameplayCameraZoom()});}SetGameplayCameraZoom(original);return {original,values};})()`);
    fs.writeFileSync(path.join(output,'native-range.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(!win.isDestroyed())win.destroy();}
});setTimeout(()=>app.exit(2),60000);
