'use strict';
const fs=require('node:fs'),path=require('node:path');
function mergePreferences(sources){
  const merged={};
  for(const source of sources)if(source&&typeof source==='object')for(const [key,value] of Object.entries(source)){
    if(key.startsWith('asciilands')&&!Object.hasOwn(merged,key))merged[key]=value;
  }
  return merged;
}
function legacyPaths(base,source){
  const dist=path.resolve(base,'..','..'),found=[];
  try{
    const dirs=fs.readdirSync(dist,{withFileTypes:true}).filter(entry=>entry.isDirectory()&&/^\d+\.\d+\.\d+$/.test(entry.name));
    dirs.sort((a,b)=>{const x=a.name.split('.').map(Number),y=b.name.split('.').map(Number);return y[0]-x[0]||y[1]-x[1]||y[2]-x[2];});
    for(const entry of dirs)found.push(path.join(dist,entry.name,'AsciilandsDesktop-win32-x64','resources','hud-mover'));
    found.push(path.join(dist,'AsciilandsDesktop-win32-x64','resources','hud-mover'));
  }catch{}
  return [...new Set(found)].filter(candidate=>candidate!==source&&fs.existsSync(path.join(candidate,'manifest.json')));
}
async function storagePage(BrowserWindow,partition,extension,operation,values){
  const win=new BrowserWindow({show:false,webPreferences:{partition,nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  try{
    // Older bundles have no transfer page. Their manifest is an existing resource
    // on the same extension origin, where the storage API is also available.
    const resource=fs.existsSync(path.join(extension.path,'storage-transfer.html'))?'storage-transfer.html':'manifest.json';
    await win.loadURL(`chrome-extension://${extension.id}/${resource}`);
    if(operation==='set')await win.webContents.executeJavaScript(`chrome.storage.local.set(${JSON.stringify(values)})`);
    return await win.webContents.executeJavaScript('chrome.storage.local.get(null)');
  }finally{win.destroy();}
}
async function prepareAddon({BrowserWindow,session,partition,data,source,candidates=[],log}){
  const stable=path.join(data,'addons','hud-mover'),marker=path.join(data,'addon-profile.json');
  fs.mkdirSync(path.dirname(stable),{recursive:true});fs.cpSync(source,stable,{recursive:true});
  const sources=[];
  if(!fs.existsSync(marker))for(const candidate of candidates){
    let old;
    try{
      old=await session.extensions.loadExtension(candidate);
      const saved=await storagePage(BrowserWindow,partition,old,'get');sources.push(saved);
      log('addon-legacy-settings-read',{keys:Object.keys(saved||{}).filter(key=>key.startsWith('asciilands')).length});
    }catch(error){log('addon-legacy-settings-unavailable',{name:error.name});}
    finally{if(old)session.extensions.removeExtension(old.id);}
  }
  const extension=await session.extensions.loadExtension(stable);
  const current=await storagePage(BrowserWindow,partition,extension,'get');
  const merged=mergePreferences([current,...sources]);
  if(Object.keys(merged).length)await storagePage(BrowserWindow,partition,extension,'set',merged);
  fs.writeFileSync(path.join(data,'addon-settings-backup.json'),JSON.stringify(merged,null,2));
  fs.writeFileSync(marker,JSON.stringify({version:1,stablePath:stable,extensionId:extension.id,keys:Object.keys(merged).length},null,2));
  log('addon-profile-ready',{keys:Object.keys(merged).length,migrationSources:sources.length});
  return {extension,preferences:merged};
}
module.exports={mergePreferences,legacyPaths,storagePage,prepareAddon};
