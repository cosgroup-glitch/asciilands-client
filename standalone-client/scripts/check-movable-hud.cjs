'use strict';
const {app,BrowserWindow,session}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
app.disableHardwareAcceleration();
const output=path.resolve(__dirname,'../test-output/movable-hud');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile-'+Date.now()));
app.whenReady().then(async()=>{
  let win;
  try{
    await session.defaultSession.protocol.handle('https',()=>new Response(`<!doctype html><title>Move HUD test</title><style>body{background:#17251b;color:#eee;font:16px system-ui}#nearby-use{position:fixed;left:350px;top:240px;padding:10px;background:#3c4b26}#inventory-hotbar{position:fixed;left:350px;bottom:20px;width:260px;height:50px;background:#35462c}#ui-action-bar{position:fixed;right:20px;top:140px;width:150px;height:75px;background:#3a4930}</style><body><h2>Move HUD</h2><div id="zone-panel" hidden style="position:fixed;top:40px;right:20px;width:240px;height:70px;background:#35462c">Region / compass</div><aside id="field-guide-dock" hidden style="position:fixed;top:150px;left:350px;width:220px;height:100px;background:#35462c"><button onclick="actions++">Quest checklist</button></aside><div id="hud-root"><div class="hud-panel status" style="background:black;border:2px solid black;box-shadow:0 0 10px black"><div class="hud-status-bars"><div class="hud-bar hp">Health</div></div><div id="magic-status-effects" style="position:fixed;left:600px;top:350px;width:180px;height:32px"><button>Poison</button></div></div></div><div id="nearby-use"><kbd>X</kbd> Open door</div><div id="inventory-hotbar">Equipment hotbar</div><div id="ui-action-bar">Game actions</div><svg id="minimap-svg"></svg><canvas id="browserlands_canvas"></canvas><script>
    window.actions=0;window.ak_wsState={connected:true,currentZoneId:'test',loadedMapRel:'test',authoritativeState:{equippedTool:'sword',frontier:{magic:{known:['spark'],selected:'spark'}},resourceNodes:{}}};
    window.Browserlands={state:{snapshot:()=>({connected:true,equipment:{equippedTool:'sword'}}),subscribe:()=>()=>{}},protocol:{sendAction:()=>{actions++;return true;}},magic:{cast:()=>actions++}};
    window.Web_IsInGameReady=()=>1;window.BrowserlandsCombat={state:()=>({zone_id:'test',creatures:[],players:[]})};window.minimapLocalPoint=(x,y)=>({x,y});window.isUIEvent=()=>false;
    </script></body>`,{headers:{'content-type':'text/html'}}));
    await session.defaultSession.extensions.loadExtension(path.resolve(__dirname,'../../hud-mover'));
    win=new BrowserWindow({show:false,width:1200,height:850,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true}});
    const run=script=>win.webContents.executeJavaScript(script),pause=()=>new Promise(resolve=>setTimeout(resolve,250));
    async function until(script){for(let i=0;i<40;i++){if(await run(script))return;await pause();}throw Error('Timeout: '+script);}
    await win.loadURL('https://asciilands.io/play/');await run(`localStorage.setItem('asciilands.spellBindings.v1',JSON.stringify({F1:'spark'}))`);await win.loadURL('https://asciilands.io/play/');
    await until(`['nearby-use','inventory-hotbar','ui-action-bar','magic-status-effects','zone-panel','field-guide-dock'].every(id=>document.getElementById(id)?.hasAttribute('data-al-move'))`);
    // The book shadow is intentionally closed. Its native button can still be
    // clicked through renderer input at the known observed host bounds.
    const book=await run(`(()=>{const host=[...document.body.children].find(el=>el.getAttribute('aria-label')==='Asciilands addon controls');const r=host.getBoundingClientRect();return {x:Math.round(r.right-24),y:Math.round(r.bottom-22)};})()`);
    win.webContents.sendInputEvent({type:'mouseMove',...book});await pause();
    win.webContents.sendInputEvent({type:'mouseDown',...book,button:'left',clickCount:1});win.webContents.sendInputEvent({type:'mouseUp',...book,button:'left',clickCount:1});await until(`document.documentElement.getAttribute('data-al-ui-editing')==='true'`);
    assert.equal(await run(`getComputedStyle(document.querySelector('#hud-root .status')).backgroundColor`),'rgba(0, 0, 0, 0)');
    await until(`document.getElementById('al-interaction-picker')?.shadowRoot?.getElementById('al-interaction-list')?.hasAttribute('data-al-move')`);
    assert.equal(await run(`document.getElementById('al-interaction-picker').hidden`),false,'list preview appears without holding Alt');
    const listExpr=`document.getElementById('al-interaction-picker').shadowRoot.getElementById('al-interaction-list')`;
    const listPoint=await run(`(()=>{const r=${listExpr}.getBoundingClientRect();return {x:Math.round(r.left+15),y:Math.round(r.top+15),left:r.left,top:r.top}})()`);
    win.webContents.sendInputEvent({type:'mouseMove',x:listPoint.x,y:listPoint.y});
    win.webContents.sendInputEvent({type:'mouseDown',x:listPoint.x,y:listPoint.y,button:'left',clickCount:1});
    win.webContents.sendInputEvent({type:'mouseMove',x:listPoint.x-80,y:listPoint.y+45});
    win.webContents.sendInputEvent({type:'mouseUp',x:listPoint.x-80,y:listPoint.y+45,button:'left',clickCount:1});await pause();
    assert.equal(await run(`${listExpr}.style.getPropertyValue('--al-x')`),'-80px','shadow list drags through shared HUD controller');
    assert.equal(await run(`${listExpr}.style.getPropertyValue('--al-y')`),'45px');
    assert.ok(Math.abs(await run(`${listExpr}.getBoundingClientRect().left`)-listPoint.left+80)<2,'list actually moves');
    assert.equal(await run(`document.getElementById('zone-panel').hidden&&document.getElementById('field-guide-dock').hidden`),true,'editing preserves native hidden flags');
    const offsets={};
    for(const id of ['nearby-use','inventory-hotbar','ui-action-bar','magic-status-effects','zone-panel','field-guide-dock']){
      const point=await run(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:Math.round(r.left+10),y:Math.round(r.top+10),left:r.left,top:r.top};})()`);
      win.webContents.sendInputEvent({type:'mouseMove',x:point.x,y:point.y});win.webContents.sendInputEvent({type:'mouseDown',x:point.x,y:point.y,button:'left',clickCount:1});win.webContents.sendInputEvent({type:'mouseMove',x:point.x-55,y:point.y-25});win.webContents.sendInputEvent({type:'mouseUp',x:point.x-55,y:point.y-25,button:'left',clickCount:1});await pause();
      const moved=await run(`(()=>{const el=document.getElementById(${JSON.stringify(id)}),r=el.getBoundingClientRect();return {x:parseFloat(el.style.getPropertyValue('--al-x')),y:parseFloat(el.style.getPropertyValue('--al-y')),left:r.left,top:r.top};})()`);
      offsets[id]=moved;assert.ok(Math.abs(moved.x+55)<1,id+' x offset');assert.ok(Math.abs(moved.y+25)<1,id+' y offset');assert.ok(Math.abs(moved.left-point.left+55)<2,id+' moves horizontally');
    }
    assert.equal(await run(`document.querySelector('#al-spell-hotbar,.al-spell-binding')`),null,'Legacy spell UI must not load');
    assert.equal(await run('actions'),0,'Moving bars must not select equipment or cast');
    await run(`document.getElementById('nearby-use').focus()`);win.webContents.sendInputEvent({type:'keyDown',keyCode:'RIGHT'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'RIGHT'});await pause();
    const adjusted=await run(`parseFloat(document.getElementById('nearby-use').style.getPropertyValue('--al-x'))`);assert.ok(Math.abs(adjusted-offsets['nearby-use'].x-1)<.01);
    await win.loadURL('https://asciilands.io/play/');await until(`document.getElementById('inventory-hotbar')?.hasAttribute('data-al-move')`);
    await until(`${listExpr}.hasAttribute('data-al-move')`);
    assert.equal(await run(`${listExpr}.style.getPropertyValue('--al-x')`),'-80px','list position survives reload');
    assert.equal(await run(`getComputedStyle(document.getElementById('field-guide-dock')).display`),'none','locked quest respects native hidden state');
    assert.equal(await run(`document.getElementById('al-interaction-picker').hidden`),true,'preview hidden after reload while locked');
    for(const id of ['inventory-hotbar','ui-action-bar','magic-status-effects','zone-panel','field-guide-dock'])assert.ok(Math.abs(await run(`parseFloat(document.getElementById(${JSON.stringify(id)}).style.getPropertyValue('--al-x'))`)-offsets[id].x)<.01,id+' saved offset');
    assert.ok(Math.abs(await run(`parseFloat(document.getElementById('nearby-use').style.getPropertyValue('--al-x'))`)-adjusted)<.01);
    // A smaller startup/restore window may fit a bar temporarily, but must never save that fit.
    win.setSize(620,400);await pause();await pause();
    assert.equal(await run(`(()=>{const r=document.getElementById('magic-status-effects').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1})()`),true);
    await win.loadURL('https://asciilands.io/play/');await until(`document.getElementById('magic-status-effects')?.hasAttribute('data-al-move')`);
    win.setSize(1200,850);await pause();await pause();
    for(const id of ['inventory-hotbar','ui-action-bar','magic-status-effects','zone-panel','field-guide-dock'])assert.ok(Math.abs(await run(`parseFloat(document.getElementById(${JSON.stringify(id)}).style.getPropertyValue('--al-x'))`)-offsets[id].x)<.01,id+' survives small-window restart without overwriting layout');
    // Native UI can hide/reappear or change its base position without replacing the node.
    await run(`window.effects=document.getElementById('magic-status-effects');effects.style.display='none';effects.style.left='2500px';effects.style.top='1800px'`);await pause();
    await run(`effects.style.display=''`);await pause();await pause();
    assert.equal(await run(`(()=>{const r=effects.getBoundingClientRect();return r.right<=innerWidth+1&&r.bottom<=innerHeight+1})()`),true,'late visible HUD is brought on-screen');
    await run(`effects.style.left='600px';effects.style.top='350px'`);await pause();await pause();
    assert.ok(Math.abs(await run(`parseFloat(effects.style.getPropertyValue('--al-x'))`)-offsets['magic-status-effects'].x)<.01,'base-layout correction does not overwrite saved offset');
    // Desktop menu uses a DOM command into the isolated addon, while the locked toolbar stays hidden.
    await run(`window.BrowserlandsMenu={close:()=>{window.menuClosed=true}};const modal=document.createElement('div');modal.id='settings-modal';modal.innerHTML='<div id="settings-root-view"></div><div id="settings-video-view"><div id="al-settings-home"><section id="al-addon-settings"><p></p></section></div></div>';document.body.append(modal);document.getElementById('al-addon-settings').append(document.querySelector('[data-al-addon-host]'))`);
    await run(fs.readFileSync(path.resolve(__dirname,'../unified-settings.js'),'utf8'));await pause();
    assert.equal(await run(`!!document.querySelector('body > [data-al-addon-host]')`),true,'HUD toolbar is removed from in-game settings');
    assert.equal(await run(`document.querySelector('[data-al-addon-host]').hidden`),true);
    await run(`document.querySelector('[data-al-addon-host]').dispatchEvent(new CustomEvent('al-hud-toggle'))`);await pause();
    assert.equal(await run(`document.documentElement.getAttribute('data-al-ui-editing')`),'true');
    assert.equal(await run(`document.querySelector('[data-al-addon-host]').hidden`),false);
    assert.equal(await run('menuClosed'),true,'unlocking closes the in-game settings');
    await run(`document.querySelector('[data-al-addon-host]').dispatchEvent(new CustomEvent('al-hud-toggle'))`);await pause();
    assert.equal(await run(`document.documentElement.getAttribute('data-al-ui-editing')`),'false');
    assert.equal(await run(`document.getElementById('al-interaction-picker').hidden`),true,'locking HUD hides list preview');
    assert.equal(await run(`document.querySelector('[data-al-addon-host]').hidden`),true);
    fs.writeFileSync(path.join(output,'hud.png'),(await win.webContents.capturePage()).toPNG());
    console.log('Movable HUD checks pass: drag/keyboard persistence, smaller-window restart without layout loss, late-visible/offscreen recovery, native layout changes, desktop menu toggle, locked toolbar hiding, transparent status panel and no gameplay actions.');app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(win&&!win.isDestroyed())win.destroy();}
});setTimeout(()=>app.exit(2),45000);
