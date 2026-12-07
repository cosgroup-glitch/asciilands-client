'use strict';
const {app,BrowserWindow,session}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
app.disableHardwareAcceleration();
const output=path.resolve(__dirname,'../test-output/red-ochre');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile-'+Date.now()));
app.whenReady().then(async()=>{
  let win;
  try{
    await session.defaultSession.protocol.handle('https',()=>new Response(`<!doctype html><html data-al-ore-enabled="true"><body style="background:#142017;color:white"><h2>Red Ochre radar fixture</h2><svg id="minimap-svg" width="240" height="240" style="position:fixed;right:20px;top:20px;background:#314337"></svg><canvas id="browserlands_canvas" style="width:700px;height:500px"></canvas><script>
    window.ak_wsState={connected:true,currentZoneId:'room',loadedMapRel:'test',lastPose:{posX:0,posY:0},authoritativeState:{itemDefs:{drop:{label:'Red Ochre'}},resourceNodes:{a:{id:'a',kind:'stone',harvest_item:'stone',rare_item:'red_ochre',remaining:2,x:10,y:20,z:0},b:{id:'b',kind:'stone',harvest_item:'stone',rare_item:'drop',remaining:2,x:20,y:30,z:0},c:{id:'c',kind:'stone',harvest_item:'stone',name:'Red Ochre',remaining:2,x:30,y:40,z:0}}}};
    window.BROWSERLANDS_RUNTIME={realm:'na'};ak_wsState.socket=new EventTarget();
    window.Browserlands={state:{snapshot:()=>({connected:true})}};window.minimapLocalPoint=(x,y)=>({x:x*4,y:y*4});window.ProjectWorldVisible=()=>true;window.ProjectWorldNormX=x=>x/50;window.ProjectWorldNormY=y=>y/70;
    </script></body></html>`,{headers:{'content-type':'text/html'}}));
    win=new BrowserWindow({show:false,width:1000,height:700,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
    const run=s=>win.webContents.executeJavaScript(s),pause=()=>new Promise(r=>setTimeout(r,650));
    await win.loadURL('https://asciilands.io/play/');
    const loadScripts=async()=>{for(const file of ['ochre-observations.js','radar-catalog.js','ore-markers.js'])await run(fs.readFileSync(path.resolve(__dirname,'../../hud-mover',file),'utf8'));};
    await loadScripts();
    await pause();
    const count=()=>run(`document.querySelectorAll('[data-al-ore-dots] circle').length`);
    assert.equal(await count(),2,'only explicit ochre metadata/definition matches');
    assert.equal(await run(`document.querySelector('[data-al-ore-dots] circle').getAttribute('fill')`),'#df704e');
    assert.match(await run(`document.querySelector('[data-al-ore-dots] title').textContent`),/Red Ochre \(possible\)/);
    assert.equal(await run(`[...document.querySelectorAll('body > div button')].filter(b=>b.textContent.includes('Red Ochre (possible)')).length`),2);
    fs.writeFileSync(path.join(output,'radar.png'),(await win.webContents.capturePage()).toPNG());
    await run(`document.documentElement.setAttribute('data-al-radar-config',JSON.stringify({enabled:{'Rocks:red_ochre':false}}))`);await pause();assert.equal(await count(),0);
    await run(`document.documentElement.setAttribute('data-al-radar-config',JSON.stringify({enabled:{'Rocks:red_ochre':true}}))`);await pause();assert.equal(await count(),2);
    await run(`document.documentElement.setAttribute('data-al-ore-enabled','false')`);await pause();assert.equal(await count(),0);
    await run(`document.documentElement.setAttribute('data-al-ore-enabled','true');ak_wsState.authoritativeState.resourceNodes.a.remaining=0;document.getElementById('minimap-svg').replaceChildren()`);await pause();assert.equal(await count(),1);
    await run(`ak_wsState.socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'action_ack',kind:'harvest',ok:true,node:ak_wsState.authoritativeState.resourceNodes.c,harvest:{item_id:'stone',yield:1,bonus_items:{red_ochre:1}}})}))`);await pause();assert.equal(await count(),2,'unadvertised reward learns exact rock');
    assert.equal(await run(`[...document.querySelectorAll('body > div button')].filter(b=>b.textContent.includes('Red Ochre (previously yielded)')).length`),1);
    fs.writeFileSync(path.join(output,'learned-rock.png'),(await win.webContents.capturePage()).toPNG());
    await win.loadURL('https://asciilands.io/play/');await loadScripts();await pause();assert.equal(await count(),3,'observation persists on restart');
    await run(`BROWSERLANDS_RUNTIME.realm='eu'`);await pause();assert.equal(await count(),2,'observation isolated by realm');
    await run(`BROWSERLANDS_RUNTIME.realm='na';ak_wsState.authoritativeState.resourceNodes.c.remaining=0`);await pause();assert.equal(await count(),2,'learned depleted rock hidden');
    console.log('Red Ochre renderer passes: metadata and learned reward markers, previous-yield labels, persistence, realm isolation, toggles, depletion and redraw.');app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(win&&!win.isDestroyed())win.destroy();}
});setTimeout(()=>app.exit(2),30000);
