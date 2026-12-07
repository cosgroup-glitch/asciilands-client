'use strict';
const {app,BrowserWindow,session}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {prepareAddon,storagePage}=require('../addon-profile.cjs');
app.disableHardwareAcceleration();
app.on('window-all-closed',()=>{});
const output=path.resolve(__dirname,'../test-output/addon-upgrade',String(Date.now()));fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile'));
app.whenReady().then(async()=>{
  try{
    const partition='persist:upgrade-check',gameSession=session.fromPartition(partition),data=path.join(output,'data');
    const options={BrowserWindow,session:gameSession,partition,data,log:()=>{}};
    const saved={asciilandsHudPositionsV1:{health:{x:441.5,y:849},mana:{x:438,y:776},statusEffects:{x:477.6,y:728.8}},asciilandsMinimapSizeV1:{width:400,height:350},asciilandsOreEnabled:false};
    for(const version of ['1.0.0','1.0.1']){
      const source=path.join(output,'dist',version,'hud-mover');fs.mkdirSync(source,{recursive:true});
      fs.writeFileSync(path.join(source,'manifest.json'),JSON.stringify({manifest_version:3,name:'Upgrade fixture',version,permissions:['storage']}));
      fs.writeFileSync(path.join(source,'storage-transfer.html'),'<!doctype html><title>Settings transfer fixture</title>');
    }
    const before=await prepareAddon({...options,source:path.join(output,'dist/1.0.0/hud-mover')});
    await storagePage(BrowserWindow,partition,before.extension,'set',saved);gameSession.extensions.removeExtension(before.extension.id);
    const after=await prepareAddon({...options,source:path.join(output,'dist/1.0.1/hud-mover')});
    assert.equal(after.extension.id,before.extension.id,'versioned release directories must retain the stable extension identity');
    assert.deepEqual(after.preferences,saved,'all saved HUD positions and addon preferences survive update');
    assert.equal(JSON.parse(fs.readFileSync(path.join(data,'addons/hud-mover/manifest.json'))).version,'1.0.1');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(data,'addon-settings-backup.json'))),saved);
    console.log('Addon upgrade passes: stable extension identity, exact HUD coordinates, minimap size and explicit off preference retained across two release folders.');app.exit(0);
  }catch(error){console.error(error);app.exit(1);}
});setTimeout(()=>app.exit(2),30000);
