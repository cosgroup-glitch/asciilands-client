'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const output=path.resolve(__dirname,'../test-output/spell-hotbar');fs.mkdirSync(output,{recursive:true});
app.setPath('userData',path.join(output,'profile'));
const source=fs.readFileSync(path.resolve(__dirname,'../../hud-mover/spell-hotbar.js'),'utf8');
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1100,height:750,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
  const run=script=>win.webContents.executeJavaScript(script),pause=()=>new Promise(resolve=>setTimeout(resolve,450));
  const fixture=path.join(output,'fixture.html');
  fs.writeFileSync(fixture,`<!doctype html><html><head><style>body{background:#101923;color:#e6f0ff;font:15px system-ui}#magic-spells{display:flex;gap:20px}.magic-spell{border:1px solid #71849a;padding:18px;width:220px}#inventory-hotbar{position:fixed;bottom:12px;left:350px;padding:15px;background:#203044}</style></head><body class="game-menu-open"><h1>Magic</h1><div id="magic-spells"><article class="magic-spell" data-spell="spark"><h4>Spark</h4><p>Learned spell</p></article><article class="magic-spell" data-spell="mend"><h4>Mend</h4><p>Learned spell</p></article></div><input id="chat" aria-label="Chat"><div id="inventory-hotbar"><button class="hotbar-slot" data-item-id="glyph_wand">Wand</button></div></body></html>`);
  async function boot(){
    await win.loadFile(fixture);
    await run(`
      window.actions=[];window.cameraKeys=0;window.Web_IsInGameReady=()=>1;
      window.ak_wsState={connected:true,currentZoneId:'a',publicId:'self',authoritativeState:{equippedTool:'sword',frontier:{magic:{known:['spark','mend'],selected:'mend'}}}};
      window.actor={pid:'self'};window.BrowserlandsCombat={state:()=>({zone_id:'a',players:[actor],magic_catalog:{spark:{windup_ms:200}}})};
      const listeners=new Set();
      window.Browserlands={state:{snapshot:()=>({equipment:{equippedTool:ak_wsState.authoritativeState.equippedTool}}),subscribe:(_,fn)=>{listeners.add(fn);return ()=>listeners.delete(fn);}},protocol:{sendAction(kind,payload){actions.push([kind,payload]);setTimeout(()=>ak_wsState.authoritativeState.frontier.magic.selected=payload.spell,120);return true;}},magic:{cast(){
        actions.push(['cast','spark']);actor.magic_cast={spell:'spark'};
        setTimeout(()=>{for(const fn of [...listeners])fn({action:{kind:'magic_cast',ok:true}});},100);
        setTimeout(()=>{delete actor.magic_cast;},500);
      }}};
      document.querySelector('[data-item-id="glyph_wand"]').onclick=()=>{actions.push(['equip']);setTimeout(()=>ak_wsState.authoritativeState.equippedTool='glyph_wand',150);};
      const sword=document.createElement('button');sword.className='hotbar-slot';sword.dataset.itemId='sword';sword.textContent='Sword';sword.onclick=()=>{if(actor.magic_cast)throw Error('Restored during cast');actions.push(['restore','sword']);ak_wsState.authoritativeState.equippedTool='sword';};document.querySelector('#inventory-hotbar').append(sword);
      ${source};window.addEventListener('keydown',e=>{if(e.code==='F1')cameraKeys++;},true);
    `);
    await pause();
  }
  try{
    await boot();
    await run(`localStorage.removeItem('asciilands.spellBindings.v1');const select=document.querySelector('[data-spell="spark"] select');select.value='F1';select.dispatchEvent(new Event('change',{bubbles:true}));`);await pause();
    fs.writeFileSync(path.join(output,'magic-bindings.png'),(await win.webContents.capturePage()).toPNG());
    await run(`document.body.classList.remove('game-menu-open');window.dispatchEvent(new KeyboardEvent('keydown',{code:'F1',key:'F1',bubbles:true,cancelable:true}));window.dispatchEvent(new KeyboardEvent('keydown',{code:'F1',key:'F1',repeat:true,bubbles:true,cancelable:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'F1',key:'F1',bubbles:true,cancelable:true}));`);
    await pause();await pause();await pause();
    let result=await run(`({actions,cameraKeys,selected:ak_wsState.authoritativeState.frontier.magic.selected,buttons:document.querySelector('#al-spell-slots').textContent,active:document.querySelector('#al-spell-slots button').getAttribute('aria-pressed')})`);
    assert.deepEqual(result.actions,[['equip'],['magic_select',{spell:'spark'}],['cast','spark'],['restore','sword']]);assert.equal(result.cameraKeys,0);assert.equal(result.selected,'spark');assert.equal(result.active,'false');assert.match(result.buttons,/F1Spark/);
    assert.doesNotMatch(await run(`document.querySelector('#al-spell-hotbar').textContent`),/assign keys|SPELLS/);
    fs.writeFileSync(path.join(output,'spell-bar.png'),(await win.webContents.capturePage()).toPNG());
    await boot();assert.equal(await run(`document.querySelector('[data-spell="spark"] select').value`),'F1');
    await run(`document.body.classList.remove('game-menu-open');document.querySelector('#chat').dispatchEvent(new KeyboardEvent('keydown',{code:'F1',key:'F1',bubbles:true,cancelable:true}));`);await pause();
    assert.equal(await run('actions.length'),0);
    await run(`ak_wsState.connected=false;window.dispatchEvent(new KeyboardEvent('keydown',{code:'F1',key:'F1',bubbles:true,cancelable:true}));`);await pause();assert.equal(await run('actions.length'),0);
    fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({...result,persistence:true,typingGuard:true,disconnectGuard:true},null,2));
    console.log('Spell hotbar renderer checks passed: persistence, delayed equip/select, one cast, restore after windup, no heading/camera turn, typing/disconnect guards.');app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(!win.isDestroyed())win.destroy();}
});
setTimeout(()=>app.exit(2),25000);
