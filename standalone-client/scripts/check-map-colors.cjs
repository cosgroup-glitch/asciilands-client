'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
app.setPath('userData',path.resolve(__dirname,'../test-output/map-colors'));
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
  try{
    await win.loadURL('data:text/html,'+encodeURIComponent(`<style>.worldmap-node text{fill:#f6efd6;font-size:10px;stroke-width:5px}.worldmap-node.selected text{fill:white!important}</style><div id="travel-modal"><div id="travel-worldmap"><svg width="400" height="400"><g class="worldmap-node selected" data-zone-id="test"><polygon points="0,0 100,0 100,100 0,100"/></g></svg></div></div>`));
    const source=fs.readFileSync(path.resolve(__dirname,'../../hud-mover/world-boss-map.js'),'utf8');
    await win.webContents.executeJavaScript(`document.documentElement.setAttribute('data-al-boss-map-enabled','true');window.ak_worldGraphState={data:{nodes:[]}};${source}`);
    for(const [hours,expected] of [[5.99,'rgb(255, 80, 80)'],[6,'rgb(255, 211, 77)'],[7.99,'rgb(255, 211, 77)'],[8,'rgb(85, 232, 121)']]){
      await win.webContents.executeJavaScript(`document.documentElement.setAttribute('data-al-boss-log',JSON.stringify([{eventId:'test',boss:'Cinder Colossus',area:'test',receivedAt:new Date(Date.now()-${hours}*3600000).toISOString()}]));`);
      await new Promise(resolve=>setTimeout(resolve,550));
      const actual=await win.webContents.executeJavaScript(`window.AsciilandsWorldBossMap.tick();getComputedStyle(document.querySelector('[data-al-boss-map-timer]')).fill`);
      assert.equal(actual,expected);console.log(`${hours}h: ${actual}`);
    }
    console.log('Rendered timer colors pass with conflicting selected-node CSS.');app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(!win.isDestroyed())win.destroy();}
});
setTimeout(()=>app.exit(2),20000);
