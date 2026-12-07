const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
app.setPath('userData',path.resolve(__dirname,'../test-output/settings-profile'));
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1440,height:960,webPreferences:{contextIsolation:true,sandbox:true,offscreen:true}});
  try{
    await session.defaultSession.extensions.loadExtension(path.resolve(__dirname,'../../hud-mover'));
    await win.loadURL('https://asciilands.io/play/');
    await win.webContents.executeJavaScript(fs.readFileSync(path.resolve(__dirname,'../visual-trace.js'),'utf8')+'\n'+fs.readFileSync(path.resolve(__dirname,'../unified-settings.js'),'utf8'));
    for(let i=0;i<150;i++){
      if(await win.webContents.executeJavaScript('window.ak_entry_ready===true&&!!document.getElementById("al-settings-home")&&!!document.getElementById("graphics-quality")'))break;
      await new Promise(r=>setTimeout(r,1000));
    }
    assert.equal(await win.webContents.executeJavaScript('window.ak_entry_ready'),true,'Game must finish startup before testing settings');
    const result=await win.webContents.executeJavaScript(`(async()=>{
      document.getElementById("character-cancel")?.click();await new Promise(r=>setTimeout(r,1000));AsciilandsSettings.open();await new Promise(r=>setTimeout(r,1200));document.getElementById('settings-resume')?.focus();
      const toggle=document.getElementById('al-remove-filter');toggle.checked=true;toggle.dispatchEvent(new Event('change'));
      const removed=document.getElementById('effects-strength').value;
      toggle.checked=false;toggle.dispatchEvent(new Event('change'));
      const restored=document.getElementById('effects-strength').value;
      const readQuality=()=>Object.fromEntries(['graphics-quality','graphics-detail','quality-lights','quality-paint','effects-smooth-terrain','quality-shadows','water-reflections'].map(id=>{const el=document.getElementById(id);return [id,el?.type==='checkbox'?el.checked:el?.value];}));
      const native=document.getElementById('graphics-quality');native.value='ultra';native.dispatchEvent(new Event('change',{bubbles:true}));
      const nativeUltra=readQuality();native.value='low';native.dispatchEvent(new Event('change',{bubbles:true}));
      await document.querySelector('[data-preset=quality]').onclick();await new Promise(r=>setTimeout(r,1200));
      const ourUltra=readQuality(),ultraSaved={quality:localStorage.getItem('browserlands.quality'),density:localStorage.getItem('browserlands.graphicsDetail')};
      const ultraGrid={columns:window.ak_max_width,rows:window.ak_max_height,cell:window.ak_cell_height};
      await document.querySelector('[data-preset=superfine]').onclick();await new Promise(r=>setTimeout(r,1000));
      const superFine={quality:document.getElementById('graphics-quality').value,density:document.getElementById('graphics-detail').value,base:localStorage.getItem('browserlands.qualityBase'),savedDensity:localStorage.getItem('browserlands.graphicsDetail'),columns:window.ak_max_width,rows:window.ak_max_height,cell:window.ak_cell_height,status:document.getElementById('al-preset-status').textContent};
      const slider=document.getElementById('al-density');slider.value='4.25';slider.dispatchEvent(new Event('change',{bubbles:true}));
      const sliderResult={density:document.getElementById('graphics-detail').value,active:window.akGraphicsDetail,columns:window.ak_max_width,rows:window.ak_max_height,readout:document.getElementById('al-density-grid').textContent,max:slider.max};
      document.getElementById('al-density-reset').click();const resetDensity=window.akGraphicsDetail;
      await document.querySelector('[data-preset=quality]').onclick();
      const restoredGrid={columns:window.ak_max_width,rows:window.ak_max_height,cell:window.ak_cell_height};
      document.querySelector('[data-preset=performance]').click();
      await new Promise(r=>setTimeout(r,100));
      AsciilandsVisualTrace.mark();const visual=AsciilandsVisualTrace.read();return {sliderResult,resetDensity,ultraGrid,superFine,restoredGrid,nativeUltra,ourUltra,ultraSaved,visual,display:getComputedStyle(document.getElementById("game-menu")).display,z:getComputedStyle(document.getElementById("game-menu")).zIndex,rect:document.getElementById("game-menu").getBoundingClientRect().toJSON(),top:document.elementsFromPoint(700,400).slice(0,6).map(e=>e.id+":"+e.className),classes:document.body.className,menuHidden:document.getElementById("game-menu").hidden,modalHidden:document.getElementById("settings-modal").hidden,removed,restored,quality:document.getElementById('graphics-quality').value,resolution:document.getElementById('render-resolution').value,addon:!!document.querySelector('body > [data-al-addon-host]')&&document.querySelector('[data-al-addon-host]').hidden,radar:!!document.querySelector('body > #al-radar-panel-host'),inventory:AsciilandsSettings.inventory()};
    })()`);
    assert.equal(result.sliderResult.density,'4.25');assert.equal(result.sliderResult.active,4.25);assert.ok(result.sliderResult.columns>result.superFine.columns);assert.ok(result.sliderResult.readout.includes('Configured grid:'));assert.equal(result.resetDensity,2);assert.equal(result.superFine.density,'3');assert.equal(result.superFine.quality,'custom');assert.equal(result.superFine.base,'ultra');assert.equal(result.superFine.savedDensity,'3');assert.ok(result.superFine.columns>result.ultraGrid.columns);assert.ok(result.superFine.rows>result.ultraGrid.rows);assert.deepEqual(result.restoredGrid,result.ultraGrid);assert.deepEqual(result.ourUltra,result.nativeUltra);assert.equal(result.ourUltra['graphics-quality'],'ultra');assert.equal(result.ourUltra['graphics-detail'],'2');assert.deepEqual(result.ultraSaved,{quality:'ultra',density:'2'});assert.ok(result.visual.samples.length>0);assert.ok(result.visual.marks.includes('clean-look-marked'));assert.equal(result.removed,'0');assert.ok(Number(result.restored)>0);assert.equal(result.quality,'low');assert.equal(result.resolution,'720');assert.ok(result.addon);assert.ok(result.radar);assert.ok(result.inventory.controls.length>40);
    await win.webContents.executeJavaScript('document.getElementById("al-density").value="4.25";document.getElementById("al-density").dispatchEvent(new Event("change",{bubbles:true}))');
    await new Promise((resolve,reject)=>{win.webContents.once('did-finish-load',resolve);win.webContents.once('did-fail-load',(_e,code,description)=>reject(Error(description)));win.webContents.reload();});
    await win.webContents.executeJavaScript(fs.readFileSync(path.resolve(__dirname,'../unified-settings.js'),'utf8'));
    for(let i=0;i<150;i++){if(await win.webContents.executeJavaScript('window.ak_entry_ready===true&&document.getElementById("graphics-detail")?.value==="4.25"'))break;await new Promise(r=>setTimeout(r,1000));}
    result.reloadDensity=await win.webContents.executeJavaScript('({value:document.getElementById("graphics-detail").value,active:window.akGraphicsDetail})');
    assert.deepEqual(result.reloadDensity,{value:'4.25',active:4.25});
    const dir=path.resolve(__dirname,'../test-output/settings');fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2));
    await win.webContents.executeJavaScript('AsciilandsSettings.open();document.getElementById("settings-video-view").scrollTop=0;document.getElementById("game-menu-pages").scrollTop=0');await new Promise(r=>setTimeout(r,1500));
    fs.writeFileSync(path.join(dir,'menu.png'),(await win.webContents.capturePage()).toPNG());
    console.log(JSON.stringify({...result,visual:{samples:result.visual.samples.length,marked:result.visual.marks.includes('clean-look-marked')},inventory:{build:result.inventory.build,count:result.inventory.controls.length}}));app.exit(0);
  }catch(error){console.error(error);app.exit(1);}
});
