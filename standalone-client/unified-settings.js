(() => {
  'use strict';
  if(window.AsciilandsSettings)return;
  document.documentElement.setAttribute('data-al-desktop-hud-controls','true');
  const KEY='asciilands.settings.v1';
  let pendingDensity=null;
  const renderReady=()=>window.ak_entry_ready===true&&!!window.ak_ctx?.canvas&&!!window.ak_fonts?.length;
  let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{}
  const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved));}catch{}};
  const control=id=>document.getElementById(id);
  function set(id,value){
    const el=control(id);if(!el||el.disabled)return false;
    if(el.type==='checkbox')el.checked=!!value;else el.value=String(value);
    el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;
  }
  function applyDensity(value){
    const density=control('graphics-detail'),number=Number(value);
    if(!renderReady()||!density||!Number.isFinite(number)||number<1||number>256)return false;
    const selected=String(Math.round(number*4)/4);
    if(![...density.options].some(option=>option.value===selected)){
      const option=document.createElement('option');option.value=selected;option.textContent=selected==='3'?'Super Fine (experimental)':`Custom density ${selected}`;density.append(option);
    }
    return set('graphics-detail',selected);
  }
  function updateDensity(){
    const slider=control('al-density'),output=control('al-density-value'),status=control('al-density-grid'),density=control('graphics-detail');
    if(!slider||!density)return;
    slider.disabled=!renderReady();if(control('al-density-reset'))control('al-density-reset').disabled=slider.disabled;
    const current=Number(density.value)||1;
    const height=Number(window.innerHeight)||1,ratio=Number(window.ak_ratio)||Number(window.devicePixelRatio)||1,magnification=Math.max(1,Number(window.akViewMagnification)||1);
    const ceiling=Math.ceil(height*ratio*magnification/124);
    slider.max=String(Math.min(256,Math.max(3,ceiling,current)));
    if(document.activeElement!==slider){slider.value=String(current);output.textContent=current+'x density';}
    const columns=Number(window.ak_max_width),rows=Number(window.ak_max_height),cell=Number(window.ak_cell_height);
    status.textContent=columns>0&&rows>0?`Configured grid: ${columns} x ${rows} (${(columns*rows).toLocaleString()} cells). Cell size: ${cell} x ${cell} pixels.`:'Grid dimensions will appear when the renderer is ready.';
    if(Number(window.ak_width)>0&&Number(window.ak_height)>0)status.textContent+=` Last rendered grid: ${window.ak_width} x ${window.ak_height}.`;
    if(cell===1)status.textContent+=' One-pixel cells reached: further density cannot add cells at this view size.';
  }
  function filter(off){
    const el=control('effects-strength');if(!el)return;
    if(off&&Number(el.value)>0)saved.previousStrength=el.value;
    saved.removeFilter=off;set('effects-strength',off?0:(saved.previousStrength||0.65));persist();
  }
  function inventory(){
    const modal=control('settings-modal');if(!modal)return null;
    const build=[...document.scripts].map(s=>s.src).find(s=>s.includes('/game-menu.js'))?.split('?v=')[1]||'unknown';
    const controls=[...modal.querySelectorAll('input[id],select[id],button[id]')].filter(e=>!e.id.startsWith('al-')).map(e=>({
      id:e.id,type:e.type||e.tagName.toLowerCase(),section:e.closest('.settings-view')?.id||'navigation',
      label:(modal.querySelector(`label[for="${e.id}"]`)?.textContent||e.closest('.setting-row,.settings-control-block,label')?.querySelector('.setting-title,.settings-control-title,span,label')?.textContent||e.getAttribute('aria-label')||e.textContent||e.id).trim().slice(0,200),
      ...(e.tagName==='SELECT'?{options:[...e.options].map(o=>({value:o.value,label:o.textContent}))}:{}),
      ...(e.type==='range'?{min:e.min,max:e.max,step:e.step}:{}),disabled:e.disabled
    }));
    return {build,controls};
  }
  function craftingTabs(home){
    if(!home||typeof home.append!=='function')return;
    if(!control('al-settings-tabs')){
      const tabs=document.createElement('div');tabs.id='al-settings-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Our Settings categories');
      const general=document.createElement('div');general.id='al-settings-general';general.setAttribute('role','tabpanel');
      general.append(...home.childNodes);
      const crafting=document.createElement('section');crafting.id='al-settings-crafting';crafting.setAttribute('role','tabpanel');crafting.hidden=true;
      crafting.innerHTML='<h4>Crafting</h4><p>Forge display preferences. If controls are unavailable, enable the HUD addon and restart the client.</p>';
      const map=document.createElement('section');map.id='al-settings-map';map.setAttribute('role','tabpanel');map.hidden=true;
      map.innerHTML='<h4>Map settings</h4><p>Choose resource and creature markers. Enable the HUD addon and restart if controls are unavailable.</p>';
      const notifications=document.createElement('section');notifications.id='al-settings-notifications';notifications.setAttribute('role','tabpanel');notifications.hidden=true;
      notifications.innerHTML='<h4>Notifications</h4><p>The star appears for unread meteor and Star Sap events. Review saved sightings below.</p>';
      const panels=[general,crafting,map,notifications];
      for(const [name,panel]of [['General',general],['Map settings',map],['Notifications',notifications],['Crafting',crafting]]){
        const button=document.createElement('button');button.type='button';button.textContent=name;button.id='al-settings-tab-'+name.toLowerCase().replace(/\s+/g,'-');button.setAttribute('role','tab');button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-selected',String(name==='General'));panel.setAttribute('aria-labelledby',button.id);
        button.onclick=()=>{for(const other of panels)other.hidden=other!==panel;for(const other of tabs.children)other.setAttribute('aria-selected',String(other===button));};tabs.append(button);
      }
      const style=document.createElement('style');style.textContent='#game-menu-toggle{display:none!important}#al-settings-tabs{display:flex;flex-wrap:wrap;gap:8px}#al-settings-tabs [aria-selected="true"]{border-color:#e0c27a;background:#34452a}#al-settings-general{display:grid;gap:16px}#al-settings-home>[role="tabpanel"][hidden]{display:none!important}';document.head.append(style);
      home.append(tabs,general,map,notifications,crafting);
    }
    const settings=document.querySelector('[data-al-crafting-settings]'),crafting=control('al-settings-crafting');
    if(settings&&crafting){if(settings.parentElement!==crafting)crafting.append(settings);settings.hidden=false;}
    const radar=control('al-radar-panel-host'),map=control('al-settings-map');
    if(radar&&map){if(radar.parentElement!==map)map.append(radar);radar.setAttribute('data-al-embedded','true');radar.hidden=document.documentElement.getAttribute('data-al-extension-stale')==='true';}
    const notifications=document.querySelector('[data-al-notification-settings]'),notificationPanel=control('al-settings-notifications');
    if(notifications&&notificationPanel){if(notifications.parentElement!==notificationPanel)notificationPanel.append(notifications);notifications.hidden=false;}
  }
  let previousFocus=null;
  function close(){
    const dialog=control('al-settings-window');if(!dialog?.open)return;
    dialog.close();
    const target=previousFocus!==document.body&&previousFocus?.isConnected&&previousFocus.getClientRects().length?previousFocus:control('browserlands_canvas');
    target?.focus?.({preventScroll:true});previousFocus=null;
  }
  function settingsWindow(home){
    if(!home||typeof home.append!=='function')return;
    let dialog=control('al-settings-window');
    if(!dialog){
      const style=document.createElement('style');style.textContent=`
        #al-settings-window{box-sizing:border-box;width:min(920px,calc(100vw - 32px));max-width:none;height:min(780px,calc(100dvh - 32px));max-height:calc(100dvh - 32px);padding:0;margin:auto;border:1px solid #718765;border-radius:14px;background:#101b17;color:#e5eddb;box-shadow:0 20px 80px #000b;font:14px system-ui;text-align:left;overflow:hidden}
        #al-settings-window:not([open]){display:none!important}#al-settings-window[open]{display:flex!important;flex-direction:column}
        #al-settings-window::backdrop{background:#0008}
        #al-settings-window>.al-settings-heading{display:flex;align-items:center;gap:12px;flex:none;padding:18px 22px;border-bottom:1px solid #405648;background:#1a2a22}
        #al-settings-window .al-settings-heading>div{flex:1}#al-settings-window h2{margin:0;font-size:22px}#al-settings-window .al-settings-heading p{margin:4px 0 0;color:#b6c8b5}
        #al-settings-window button{font:inherit;color:inherit;background:#293f31;border:1px solid #718765;border-radius:6px;cursor:pointer}
        #al-settings-window select{font:inherit;color:inherit;background:#21372a;border:1px solid #718765;border-radius:5px;padding:7px;max-width:100%}#al-settings-window input{accent-color:#bddb9d}
        #al-settings-window button:disabled{opacity:.5;cursor:default}#al-settings-window button:focus-visible,#al-settings-window input:focus-visible,#al-settings-window select:focus-visible{outline:2px solid #ffd179;outline-offset:2px}
        #al-settings-window .al-settings-heading button{padding:8px 12px}#al-settings-window #al-settings-home{min-height:0;overflow:auto;margin:0;padding:18px 22px;align-content:start;overscroll-behavior:contain}
        #al-settings-window #al-settings-tabs{position:sticky;top:-18px;z-index:2;background:#101b17;padding:8px 0}
        @media(max-width:600px){#al-settings-window>.al-settings-heading{padding:12px;flex-wrap:wrap}#al-settings-window #al-settings-home{padding:12px}#al-settings-window .al-settings-heading p{font-size:12px}#al-settings-window #al-settings-tabs{top:-12px}}
      `;document.head.append(style);
      dialog=document.createElement('dialog');dialog.id='al-settings-window';dialog.setAttribute('aria-labelledby','al-settings-window-title');
      dialog.innerHTML='<header class="al-settings-heading"><div><h2 id="al-settings-window-title">Our Settings</h2><p>Layout, map, notifications and crafting.</p></div><button type="button" id="al-open-game-options">Game options</button><button type="button" id="al-settings-window-close" aria-label="Close Our Settings">Close</button></header>';
      document.body.append(dialog);
      control('al-settings-window-close').onclick=close;
      control('al-open-game-options').onclick=()=>{close();window.BrowserlandsMenu?.open('Settings');};
      dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
      dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}},true);
      for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','keydown','keyup','wheel','contextmenu'])dialog.addEventListener(type,event=>event.stopPropagation());
    }
    if(home.parentElement!==dialog)dialog.append(home);
  }
  function mount(){
    const modal=control('settings-modal'),root=control('settings-root-view');if(!modal||!root||!window.BrowserlandsMenu)return;
    const density=control('graphics-detail');
    if(density&&!density.dataset.alDensityReady){
      density.dataset.alDensityReady='1';
      const option=document.createElement('option');option.value='3';option.textContent='Super Fine (experimental)';density.append(option);
      try{const stored=Number(localStorage.getItem('browserlands.graphicsDetail'));if(stored>2&&stored<=256)pendingDensity=stored;}catch{}
      density.addEventListener('change',()=>{pendingDensity=null;});
    }
    if(pendingDensity!==null&&renderReady()){const value=pendingDensity;pendingDensity=null;applyDensity(value);}
    if(!control('al-settings-home')){
      const style=document.createElement('style');style.textContent=`
        #al-settings-home{display:grid;gap:16px;margin:12px 0}#al-settings-home section{padding:16px;border:1px solid #526447;border-radius:10px;background:#151e17}
        #al-settings-home h4{margin:0 0 10px;color:#e5eddb}#al-settings-home p{color:#bbc8b6;line-height:1.5}
        #al-settings-home button{margin:4px;padding:8px 14px}#al-settings-home label{display:block;padding:8px 0}
      `;document.head.append(style);
      const home=document.createElement('div');home.id='al-settings-home';
      home.innerHTML='<section><h4>Play presets</h4><p>Choose a starting point, then fine-tune Video, Audio, Controls and Interface. Your current preferences stay in place until you choose a preset. Super Fine increases glyph density above Ultra and may reduce frame rate.</p><button data-preset="performance">Performance</button><button data-preset="balanced">Balanced</button><button data-preset="quality">Ultra quality</button><button data-preset="superfine">Ultra Super Fine</button><p id="al-preset-status" role="status"></p></section><section><h4>Visual comfort</h4><label><input id="al-remove-filter" type="checkbox"> Remove visual tint and screen effects</label><p>Removes biome tint, underwater tint, low-health and exhaustion screen effects. Lighting and weather remain adjustable under Video.</p></section><section id="al-desktop"><h4>Desktop client</h4><label><input id="al-hardware" type="checkbox"> Hardware graphics (restart required)</label><label><input id="al-mods" type="checkbox"> HUD and radar addon (restart required)</label><p id="al-client-status" role="status"></p></section><section id="al-addon-settings"><h4>HUD and radar</h4><p>Use Move HUD to arrange bars. The radar button stays at the bottom of the screen for quick changes.</p></section>';
      document.body.append(home);
      const densitySection=document.createElement('section');
      densitySection.innerHTML='<h4>Glyph density</h4><label for="al-density">Adjust detail <output id="al-density-value"></output></label><input id="al-density" type="range" min="1" max="16" step="0.25" style="width:min(100%,480px)"><p>Ultra: 2x; Super Fine: 3x. Drag to choose; release to apply. Higher values can sharply reduce frame rate. The upper end reaches one-pixel cells for this viewport.</p><p id="al-density-grid" role="status"></p><button id="al-density-reset">Reset to Ultra density</button>';
      home.firstElementChild.after(densitySection);
      control('al-density').oninput=()=>{control('al-density-value').textContent=control('al-density').value+'x density (release to apply)';};
      control('al-density').onchange=()=>{applyDensity(control('al-density').value);control('al-density-value').textContent=control('al-density').value+'x density';updateDensity();};
      control('al-density-reset').onclick=()=>{applyDensity(2);updateDensity();};
      const trace=document.createElement('section');
      trace.innerHTML='<h4>Cleaner world appearance</h4><p>The client records visual settings around loading. If the world briefly looks sharper with fewer glyphs, press Ctrl+Shift+V while playing to mark the recent history.</p><button id="al-mark-clean-look">Mark cleaner appearance</button><p id="al-visual-status" role="status"></p>';
      home.append(trace);
      control('al-mark-clean-look').onclick=()=>{
        const marked=window.AsciilandsVisualTrace?.mark();
        control('al-visual-status').textContent=marked?'Marked. The client will save the recent visual-state history.':'Visual capture is unavailable in this session.';
      };
      const filterBox=control('al-remove-filter');filterBox.checked=!!saved.removeFilter;filterBox.onchange=()=>filter(filterBox.checked);
      home.querySelectorAll('[data-preset]').forEach(button=>button.onclick=async()=>{
        if(!renderReady()){control('al-preset-status').textContent='Wait for the game to finish loading, then choose a preset.';return;}
        const preset=button.dataset.preset;
        const values={performance:['low','720',true],balanced:['medium','native',true],quality:['ultra','native',false],superfine:['ultra','native',false]}[preset];
        const applied=set('graphics-quality',values[0]);set('render-resolution',values[1]);set('effects-reduced-motion',values[2]);
        if(preset==='superfine')set('graphics-detail','3');
        const expectedDensity=preset==='superfine'?'3':preset==='quality'?'2':'1';
        const verified=applied&&control('graphics-quality')?.value===(preset==='superfine'?'custom':values[0])&&control('graphics-detail')?.value===expectedDensity&&control('render-resolution')?.value===values[1];
        if(saved.removeFilter)set('effects-strength',0);
        const addon=document.querySelector('[data-al-addon-host]');addon?.dispatchEvent(new CustomEvent('al-settings-preset',{detail:preset==='superfine'?'quality':preset}));
        let status=verified?`${button.textContent} applied: ${values[0]}, ${preset==='superfine'?'Super Fine':preset==='quality'?'Finest':'Standard'} glyph density, ${values[1]==='native'?'full window':'720p viewport'}. GPU renderer keeps its automatic safeguards.`:'Preset could not be fully verified. Open Video and check quality, glyph density and viewport; try again once the controls finish loading.';
        try{if(window.asciilandsClientSettings){await window.asciilandsClientSettings.save({softwareRendering:false});control('al-hardware').checked=true;status+=' Hardware graphics saved for next launch.';}}catch{status+=' Desktop setting could not be saved.';}
        control('al-preset-status').textContent=status;
      });
      const api=window.asciilandsClientSettings;
      if(api)api.read().then(value=>{
        control('al-hardware').checked=!value.softwareRendering;control('al-mods').checked=value.enableMods;
        for(const [id,key,invert] of [['al-hardware','softwareRendering',true],['al-mods','enableMods',false]])control(id).onchange=async()=>{
          try{await api.save({[key]:invert?!control(id).checked:control(id).checked});control('al-client-status').textContent='Saved. Fully close and reopen the client to apply.';}catch{control('al-client-status').textContent='Could not save. Reopen Settings and try again.';}
        };
      }).catch(()=>{control('al-client-status').textContent='Client settings unavailable.';});else control('al-desktop').hidden=true;
    }
    const home=control('al-settings-home');settingsWindow(home);
    craftingTabs(home);
    const addon=document.querySelector('[data-al-addon-host]');if(addon&&addon.parentElement!==document.body)document.body.append(addon);
    const addonHelp=control('al-addon-settings')?.querySelector('p');
    if(addonHelp)addonHelp.textContent='Arrange your layout using Settings → Move HUD in the desktop menu. Marker controls are in Map settings; meteor and Star Sap history is in Notifications.';
    updateDensity();
    if(saved.removeFilter&&Number(control('effects-strength')?.value)>0)set('effects-strength',0);
  }
  window.AsciilandsSettings={open(){mount();const dialog=control('al-settings-window');if(!dialog||dialog.open)return;previousFocus=document.activeElement;window.BrowserlandsMenu?.close();document.exitPointerLock?.();dialog.showModal();control('al-settings-window-close')?.focus({preventScroll:true});},close,inventory};
  new MutationObserver(()=>{
    if(document.documentElement.getAttribute('data-al-ui-editing')==='true'){close();window.BrowserlandsMenu?.close();}
  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-al-ui-editing']});
  setInterval(mount,1000);mount();
})();
