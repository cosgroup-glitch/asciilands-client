'use strict';
const {app,BrowserWindow,session}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
app.disableHardwareAcceleration();
const output=path.resolve(__dirname,'../test-output/chest-tracker');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile-'+Date.now()));
app.whenReady().then(async()=>{
  let win;
  try{
    await session.defaultSession.protocol.handle('https',()=>new Response(`<!doctype html><html><head><style>.alch-still-tiles{display:flex;gap:8px}.alch-still-tile{background:#21392d;color:#eee;border:1px solid #607866;border-radius:5px;padding:10px;text-align:left}</style></head><body style="background:#142017;color:#eee"><div id="inventory-container-head"><h3>Metal Chest</h3></div><div><div class="alch-still-tiles"><button class="alch-still-tile"><b>Ember ink</b></button><button class="alch-still-tile"><b>Ember ink (wisp)</b></button><button class="alch-still-tile"><b>Soot ink</b></button></div></div><script>
    window.BROWSERLANDS_RUNTIME={realm:'na'};window.s={connected:true,currentZoneId:'zone-a',structures:[{id:'chest-a',structure_type:'metal_chest',x:10,y:20}],inventory:{ink_ember_cloudy:2,ink_ember_clear:3,ink_ember_pure:4,ink_ember_lucid:5},frontier:{storage:{'zone-a:chest-a':{ink_ember_cloudy:1,ink_ember_clear:4,ink_ember_pure:2,ink_ember_lucid:3}},alchemy:{still:{ink_ember:{item:'ink_ember'},ink_ember_wisp:{item:'ink_ember'},ink_soot:{item:'ink_soot'}}}}};window.Browserlands={ui:{container:{key:'chest-a'}},state:{snapshot:()=>s},protocol:{sendAction:()=>{throw Error('Unexpected game action')}}};
    </script></body></html>`,{headers:{'content-type':'text/html'}}));
    // Load only the feature under test, with the same MAIN execution world as the addon.
    win=new BrowserWindow({show:false,width:900,height:600,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
    const run=s=>win.webContents.executeJavaScript(s),pause=()=>new Promise(r=>setTimeout(r,900));
    const load=async()=>{await win.loadURL('https://asciilands.io/play/');await run(fs.readFileSync(path.resolve(__dirname,'../../hud-mover/chest-tracker.js'),'utf8'));await pause();};
    await load();await run(`document.querySelector('[data-al-chest-tracker="controls"] button').click()`);await pause();
    assert.match(await run(`document.querySelector('.alch-still-tile small').textContent`),/Cloudy: 3\nClear: 7\nPure: 6\nLucid: 8\nTotal: 24/);
    assert.match(await run(`document.querySelectorAll('.alch-still-tile small')[1].textContent`),/Clear: 7/);
    assert.match(await run(`document.querySelectorAll('.alch-still-tile small')[2].textContent`),/Total: 0/);
    await run(`s.frontier.storage['zone-a:chest-a']={ink_ember_clear:1}`);await pause();
    assert.match(await run(`document.querySelector('.alch-still-tile small').textContent`),/Clear: 4/);
    await run(`Browserlands.ui.container=null;s.frontier.storage['zone-a:chest-a']={ink_ember_clear:99}`);await pause();
    assert.match(await run(`document.querySelector('.alch-still-tile small').textContent`),/Clear: 4/);
    await load();assert.match(await run(`document.querySelector('.alch-still-tile small').textContent`),/Clear: 7/);
    assert.equal(await run("getComputedStyle(document.querySelector('.alch-still-tile small')).fontSize"),'10px');
    assert.equal(await run("document.querySelector('.alch-still-tile small').textContent.includes('Pack:')"),false);
    fs.writeFileSync(path.join(output,'still.png'),(await win.webContents.capturePage()).toPNG());
    await run(`BROWSERLANDS_RUNTIME.realm='eu'`);await pause();assert.equal(await run(`document.querySelector('.alch-still-tile small').textContent`),'Chest: —');
    await run(`BROWSERLANDS_RUNTIME.realm='na';s.structures[0].x=11`);await pause();assert.equal(await run(`document.querySelector('[data-al-chest-tracker="controls"] button').textContent`),'Track this chest');
    await run(`s.structures[0].x=10`);await pause();await run(`document.querySelector('[data-al-chest-tracker="controls"] button').click()`);await pause();
    assert.equal(await run(`document.querySelector('.alch-still-tile small').textContent`),'Chest: —');
    console.log('Chest tracker UI passes: combined chest/Pack totals and four compact grade rows, graded stock, recipe variants, refresh, closed snapshot, persistence, realm/coordinate isolation and untracking.');app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(win&&!win.isDestroyed())win.destroy();}
});setTimeout(()=>app.exit(2),30000);
