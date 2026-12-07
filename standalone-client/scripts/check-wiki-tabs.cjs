'use strict';
const {app,BrowserWindow,session}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('../wiki-runtime.cjs').isolateWiki(app);
const output=path.resolve(__dirname,'../test-output/wiki-tabs');fs.mkdirSync(output,{recursive:true});app.setPath('userData',path.join(output,'profile'));
const restoring=process.argv.includes('--restore-check'),base='https://wiki.asciilands.io',region=base+'/region/p13-m5';
app.whenReady().then(async()=>{
  let win;
  try{
    await session.defaultSession.protocol.handle('https',request=>{
      const url=new URL(request.url);
      const html=url.hostname==='wiki.asciilands.io'?`<!doctype html><title>Wiki ${url.pathname}</title><style>body{background:#f2e5c6;font:18px system-ui;padding:20px}a{display:block;padding:10px}</style><h1>Wiki ${url.pathname}</h1><a id="second" href="/second">Second page</a><a id="third" href="/third">Third page</a><a id="new" href="/new" target="_blank">Open new tab</a>`:
        `<!doctype html><title>Wiki tabs test</title><style>body{background:#15251b;color:#e9ebd0;font:18px system-ui}</style><h2>Game HUD</h2><script>window.ak_wsState={currentZoneId:'explore-p13-m5',connected:false};window.isUIEvent=()=>false;</script>`;
      return new Response(html,{headers:{'content-type':'text/html'}});
    });
    await session.defaultSession.extensions.loadExtension(path.resolve(__dirname,'../../hud-mover'));
    win=new BrowserWindow({show:false,width:1200,height:900,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
    const run=script=>win.webContents.executeJavaScript(script),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    async function until(script){for(let i=0;i<40;i++){if(await run(script))return;await pause(100);}throw Error('Timed out: '+script);}
    async function open(){await until(`!!document.querySelector('#al-wiki-panel-host')`);await run(`window.wiki=document.querySelector('#al-wiki-panel-host').shadowRoot;wiki.querySelector('#wiki-toggle').click();`);}
    const state=()=>run(`JSON.parse(localStorage.getItem('asciilands.wikiTabs.v1'))`);
    async function clickLink(id){const frame=win.webContents.mainFrame.frames.find(frame=>frame.url.startsWith(base));assert.ok(frame);await frame.executeJavaScript(`setTimeout(()=>document.getElementById('${id}').click(),20);true`);}
    async function at(target){
      await until(`wiki.querySelector('#wiki-page-label').textContent===${JSON.stringify(target)}&&wiki.querySelector('.wiki-tab[aria-selected="true"] .wiki-tab-name').textContent===${JSON.stringify('Wiki '+target)}`);
      for(let i=0;i<40;i++){if(win.webContents.mainFrame.frames.some(frame=>frame.url===base+target))return;await pause(100);}throw Error('Wiki frame did not finish navigation: '+target);
    }
    await win.loadURL('https://asciilands.io/play/');
    if(!restoring){
      await until(`!!document.querySelector('#al-wiki-panel-host')`);await run(`localStorage.removeItem('asciilands.wikiTabs.v1')`);await win.loadURL('https://asciilands.io/play/');
      await open();await at('/region/p13-m5');
      await clickLink('second');await at('/second');assert.equal((await state()).tabs[0].history.length,2);
      await run(`wiki.querySelector('#wiki-back').click()`);await at('/region/p13-m5');
      assert.equal(await run(`wiki.querySelector('#wiki-forward').disabled`),false);
      await run(`wiki.querySelector('#wiki-forward').click()`);await at('/second');assert.equal((await state()).tabs[0].history.length,2);
      await run(`wiki.querySelector('#wiki-add').click()`);await at('/region/p13-m5');await clickLink('third');await at('/third');
      assert.equal((await state()).tabs.length,2);
      await run(`wiki.querySelectorAll('.wiki-tab-name')[0].click()`);await at('/second');
      assert.equal(win.webContents.mainFrame.frames.filter(frame=>frame.url.startsWith(base)).length,1);
      await run(`wiki.querySelector('#wiki-close').click();wiki.querySelector('#wiki-toggle').click()`);await at('/second');
      const expected=await state();fs.writeFileSync(path.join(output,'expected.json'),JSON.stringify(expected,null,2));
      await pause(300);fs.writeFileSync(path.join(output,'tabs.png'),(await win.webContents.capturePage()).toPNG());
      console.log('Wiki tabs stage 1 passes: link tracking, independent histories, back/forward, new tab, switching and panel reopen.');
    }else{
      const expected=JSON.parse(fs.readFileSync(path.join(output,'expected.json'),'utf8'));await open();await at('/second');
      assert.deepEqual(await state(),expected);
      await run(`wiki.querySelector('.wiki-tab[aria-selected="true"] .wiki-tab-close').click()`);await at('/third');assert.equal((await state()).tabs.length,1);
      await clickLink('new');await at('/new');assert.equal((await state()).tabs.length,2);
      await run(`wiki.querySelector('.wiki-tab[aria-selected="true"] .wiki-tab-close').click()`);await at('/third');
      await run(`wiki.querySelector('.wiki-tab-close').click()`);assert.equal((await state()).tabs.length,0);assert.equal(await run(`wiki.querySelectorAll('iframe').length`),0);
      await run(`wiki.querySelector('#wiki-add').click()`);await at('/region/p13-m5');assert.equal((await state()).tabs.length,1);
      console.log('Wiki tabs stage 2 passes: full-process restart persistence, individual close, target-blank new tab, empty state and add after closing all.');
    }
    session.defaultSession.flushStorageData();app.exit(0);
  }catch(error){console.error(error);app.exit(1);}finally{if(win&&!win.isDestroyed())win.destroy();}
});setTimeout(()=>app.exit(2),25000);
