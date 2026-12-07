(() => {
  'use strict';
  const key = 'asciilandsHudPositionsV1';
  const bars = new Map();
  let positions = {}, loaded = false, editing = false, drag = null;
  const style = document.createElement('style');
  style.textContent = `
    html:not([data-al-extension-stale="true"]) #game-menu-toggle { display:none !important; }
    /* Remove only the old status panel's chrome; preserve live child updates. */
    html:not([data-al-extension-stale="true"]) #hud-root .hud-panel.status {
      background: transparent !important; border-color: transparent !important;
      box-shadow: none !important; backdrop-filter: none !important;
    }
    #magic-status-effects[data-al-edit="true"] { min-width:100px; min-height:28px; }
    #magic-status-effects[data-al-edit="true"]:empty::before { content:'Buffs / debuffs'; color:#ffd179; font:12px system-ui; }
    html:not([data-al-extension-stale="true"]) :is(#zone-panel,#field-guide-dock)[data-al-edit="true"][hidden] { display:block !important; }
    html[data-al-creatures-active="true"] #minimap-svg [data-wildlife]{visibility:hidden}
    /* Keep the live bars in their original DOM so game updates still find them,
       but let them paint and receive pointer input outside the status panel. */
    #hud-root[data-al-unclip], #hud-root [data-al-unclip] {
      overflow: visible !important;
    }
    [data-al-move] {
      translate: var(--al-x, 0px) var(--al-y, 0px) !important;
    }
    html:not([data-al-extension-stale="true"]) [data-al-move][data-al-edit="true"] {
      pointer-events: auto !important; cursor: grab !important;
      touch-action: none !important; user-select: none !important;
      outline: 2px dashed #ffd179 !important; z-index: 100;
    }
  `;
  document.documentElement.append(style);
  const host = document.createElement('div');
  host.setAttribute('data-al-addon-host','');
  host.setAttribute('role','dialog');host.setAttribute('aria-label','Asciilands addon controls');
  host.style.cssText = 'position:fixed;right:24px;bottom:17px;z-index:2147483647;pointer-events:auto';
  const shadow = host.attachShadow({mode:'closed'});
  shadow.innerHTML = `<style>
    :host{font:13px system-ui;color:#f1e7c8}*{box-sizing:border-box}
    section{background:#141c12;border:1px solid #799b52;border-radius:8px;padding:4px;box-shadow:0 2px 12px #0008;max-height:calc(100vh - 32px);overflow-y:auto}
    button{font:inherit;color:inherit;background:#293d20;border:1px solid #799b52;border-radius:5px;padding:5px 9px;cursor:pointer}
    section:has(#edit[aria-pressed="false"]){background:transparent;border:0;padding:0;box-shadow:none;overflow:visible}
    #edit{display:grid;place-items:center;width:36px;height:36px;padding:5px;background:#252d20;border:1px solid #9a9c68;border-radius:5px;box-shadow:0 2px 10px #0008}
    #edit:focus-visible{outline:2px solid #ffda75;outline-offset:2px}
    #edit[aria-pressed="true"]{background:#405037;border-color:#ffda75}
    #data-view{max-width:min(420px,85vw);margin-top:8px}
    #data-view textarea{display:block;width:min(400px,80vw);height:min(310px,45vh);box-sizing:border-box;margin:6px 0;font:12px monospace;color:#eef5d8;background:#10170e;resize:vertical}
    p{max-width:240px;margin:8px 0 0;line-height:1.4} [hidden]{display:none}
  </style><section><button id="edit" aria-pressed="false" aria-label="Move HUD" title="Move HUD"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="3" y="4" width="15" height="13" rx="1.5" fill="none" stroke="#c8d0b0" stroke-width="1.5"/><path d="M11 9l1 12 3-4 4 3 1.5-2-4-3 4-2z" fill="#eee1b4" stroke="#66593c" stroke-width="1.2" stroke-linejoin="round"/></svg></button> <button id="reset" hidden>Reset</button><p hidden>Drag each visible bar. Arrow keys move the focused bar; Shift moves 10px. Click Move HUD again to lock. Positions save automatically.</p><p id="ore-options" hidden><label><input type="checkbox" id="ore"> Copper / ore markers</label><br><span id="ore-status">Off</span></p></section>`;
  document.body.append(host);
  host.hidden=document.documentElement.hasAttribute('data-al-desktop-hud-controls');
  const edit = shadow.querySelector('#edit'), reset = shadow.querySelector('#reset');
  const instruction = shadow.querySelector('p');
  instruction.textContent='Drag bars, buffs / debuffs, hotbars, the compass, quest guide, nearby-object list or interaction prompt. Stand near a door to show its prompt. Arrow keys adjust the focused element; Shift moves 10px. Click Move HUD again to lock. Positions save automatically.';
  const oreOptions=shadow.querySelector('#ore-options'),ore=shadow.querySelector('#ore'),oreStatus=shadow.querySelector('#ore-status');
  const plantsLabel=document.createElement('label'),plants=document.createElement('input');
  plants.type='checkbox';plantsLabel.append(plants,document.createTextNode(' Plants: Tildereed / Crosswort (green X)'));
  oreOptions.append(document.createElement('br'),plantsLabel);
  function setPlants(enabled){plants.checked=enabled;document.documentElement.setAttribute('data-al-plants-enabled',String(enabled));}
  plants.addEventListener('change',()=>{
    if(AsciilandsStorage.stale)return;
    setPlants(plants.checked);AsciilandsStorage.set({asciilandsPlantsEnabled:plants.checked});
  });
  AsciilandsStorage.get('asciilandsPlantsEnabled').then(saved=>setPlants(!AsciilandsStorage.stale&&saved.asciilandsPlantsEnabled!==false));
  const creatureLabel=document.createElement('label'),creatures=document.createElement('input');
  const hiddenLabel=document.createElement('label'),hiddenCreatures=document.createElement('input');
  const wispLabel=document.createElement('label'),wispRecords=document.createElement('input');
  creatures.type=hiddenCreatures.type=wispRecords.type='checkbox';
  creatures.id='creature-master';plants.id='plant-master';
  creatureLabel.append(creatures,document.createTextNode(' Loaded animals / monsters radar'));
  hiddenLabel.append(hiddenCreatures,document.createTextNode(' Include hidden entries with positions'));
  wispLabel.append(wispRecords,document.createTextNode(' Inspect hidden wisp records (not visible creatures)'));
  oreOptions.append(document.createElement('br'),creatureLabel,document.createElement('br'),hiddenLabel,document.createElement('br'),wispLabel);
  function setCreatureOptions(saved){
    creatures.checked=!AsciilandsStorage.stale&&saved.asciilandsCreaturesEnabled===true;
    hiddenCreatures.checked=!AsciilandsStorage.stale&&saved.asciilandsHiddenCreatures===true;
    wispRecords.checked=!AsciilandsStorage.stale&&saved.asciilandsWispRecords===true;
    document.documentElement.setAttribute('data-al-creatures-enabled',String(creatures.checked));
    document.documentElement.setAttribute('data-al-hidden-creatures',String(hiddenCreatures.checked));
    document.documentElement.setAttribute('data-al-wisp-records',String(wispRecords.checked));
  }
  function saveCreatureOptions(){
    if(AsciilandsStorage.stale)return;
    const saved={asciilandsCreaturesEnabled:creatures.checked,asciilandsHiddenCreatures:hiddenCreatures.checked,asciilandsWispRecords:wispRecords.checked};
    setCreatureOptions(saved);AsciilandsStorage.set(saved);
  }
  creatures.addEventListener('change',saveCreatureOptions);hiddenCreatures.addEventListener('change',saveCreatureOptions);
  wispRecords.addEventListener('change',saveCreatureOptions);
  AsciilandsStorage.get(['asciilandsCreaturesEnabled','asciilandsHiddenCreatures','asciilandsWispRecords']).then(setCreatureOptions);
  const buildPerformanceLabel=document.createElement('label'),buildPerformance=document.createElement('input');
  buildPerformance.type='checkbox';buildPerformance.id='build-performance';
  buildPerformanceLabel.append(buildPerformance,document.createTextNode(' Pause radar overlays while building'));
  oreOptions.append(document.createElement('br'),buildPerformanceLabel);
  function setBuildPerformance(enabled){buildPerformance.checked=enabled;document.documentElement.setAttribute('data-al-build-performance',String(enabled));}
  AsciilandsStorage.get('asciilandsBuildPerformance').then(saved=>setBuildPerformance(!AsciilandsStorage.stale&&saved.asciilandsBuildPerformance!==false));
  buildPerformance.addEventListener('change',()=>{if(AsciilandsStorage.stale)return;setBuildPerformance(buildPerformance.checked);AsciilandsStorage.set({asciilandsBuildPerformance:buildPerformance.checked});});
  host.addEventListener('al-settings-preset',event=>{
    if(!['performance','balanced','quality'].includes(event.detail)||AsciilandsStorage.stale)return;
    setBuildPerformance(event.detail!=='quality');
    AsciilandsStorage.set({asciilandsBuildPerformance:buildPerformance.checked});
  });
  if(globalThis.AsciilandsRadarPanel){
    const general=AsciilandsRadarPanel.general,resourceLabel=ore.closest('label');
    resourceLabel.lastChild.textContent=' Resource radar (rocks / ores / other)';plantsLabel.lastChild.textContent=' Plant radar';creatureLabel.lastChild.textContent=' Animal radar';
    general.append(resourceLabel,oreStatus,plantsLabel,creatureLabel,hiddenLabel,wispLabel,buildPerformanceLabel);
  }
  const dataLabel=document.createElement('label'),dataToggle=document.createElement('input');
  dataToggle.type='checkbox';dataLabel.append(dataToggle,document.createTextNode(' Show game data list'));
  oreOptions.append(document.createElement('br'),dataLabel);
  const dataPanel=document.createElement('div');dataPanel.id='data-view';dataPanel.hidden=true;
  const refreshData=document.createElement('button'),copyData=document.createElement('button'),dataText=document.createElement('textarea'),dataStatus=document.createElement('span');
  refreshData.type=copyData.type='button';refreshData.textContent='Refresh list';copyData.textContent='Copy list';
  dataText.readOnly=true;dataText.setAttribute('aria-label','Current game data catalog');
  dataPanel.append(refreshData,copyData,dataStatus,dataText);shadow.querySelector('section').append(dataPanel);
  let dataRequest=0;
  function requestData(){if(!AsciilandsStorage.stale)document.documentElement.setAttribute('data-al-game-data-request',String(++dataRequest));}
  dataToggle.addEventListener('change',()=>{dataPanel.hidden=!dataToggle.checked;if(dataToggle.checked)requestData();});
  refreshData.addEventListener('click',requestData);
  copyData.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(dataText.value);dataStatus.textContent=' Copied!';}
    catch{dataText.focus();dataText.select();let copied=false;try{copied=document.execCommand('copy');}catch{}dataStatus.textContent=copied?' Copied!':' Press Ctrl+C.';}
  });
  function formatList(report){
    if(report.error)return report.error;
    const lines=[`Current area: ${report.area||'not loaded'}`,`Captured: ${report.captured}`,report.scope,'','RESOURCE TYPES'];
    for(const row of report.resourceTypes||[])lines.push(`${row.type}: ${row.total} loaded, ${row.active} active`);
    lines.push('','ANIMALS / MONSTERS',`Positions belong to current area: ${report.creatureAreaMatches?'yes':'no / unavailable'}`);
    for(const row of report.creatureTypes||[])lines.push(`${row.type}: ${row.total} records, ${row.active} with health > 0, ${row.hidden} not rendered (hidden), ${row.withPosition} with coordinates`);
    lines.push('','HIDDEN CREATURE IDENTITIES');
    for(const row of report.hiddenCreatureDetails||[])lines.push(`${row.id}: ${row.label}; species=${row.species||'not provided'}; name=${row.name||'not provided'}; visual kind=${row.visualKind??'not provided'}; location=${row.position?`${row.position.x}, ${row.position.y}`:'not provided'}; ${row.visibility||'hidden record'}${row.hiddenWispRecord?'; suppressed on radar unless wisp-record inspection enabled':''}`);
    lines.push('','AVAILABLE GAME DATA');
    for(const [key,value] of Object.entries(report.categories||{}))lines.push(`${key}: ${value.type}${value.count===undefined?'':` (${value.count} entries)`}${value.recordFields?.length?`; fields: ${value.recordFields.join(', ')}`:''}`);
    lines.push('','COMBAT DATA');
    for(const [key,value] of Object.entries(report.combatCategories||{}))lines.push(`${key}: ${value.type}${value.count===undefined?'':` (${value.count} entries)`}`);
    lines.push('','ITEM DEFINITIONS — possible items, not nearby objects');
    for(const row of report.itemDefinitions?.items||[])lines.push(`${row.id}: ${row.name}`);
    if(report.itemDefinitions?.truncated)lines.push('List capped at 2,000 definitions.');
    lines.push('','INVENTORY');for(const row of report.inventory||[])lines.push(`${row.item}: ${row.quantity}`);
    lines.push('','RECIPES',...(report.recipeDefinitions||[]),'','CONSTRUCTION TYPES',...(report.constructionTypes||[]),'','LOADED STRUCTURES');
    for(const row of report.structureTypes||[])lines.push(`${row.type}: ${row.total}`);
    lines.push('','DROPPED ITEM TYPES',...(report.floorItemTypes||[]),'','FRONTIER DATA');
    for(const [key,value] of Object.entries(report.frontierCategories||{}))lines.push(`${key}: ${value.type}${value.count===undefined?'':` (${value.count} entries)`}`);
    return lines.join('\n');
  }
  new MutationObserver(()=>{
    try{dataText.value=formatList(JSON.parse(document.documentElement.getAttribute('data-al-game-data')));dataStatus.textContent=' Snapshot updated.';}
    catch{dataText.value='Game data is not available yet.';}
  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-al-game-data']});
  const connectionCopy=document.createElement('button'),connectionStatus=document.createElement('span');
  connectionCopy.type='button';connectionCopy.textContent='Copy connection report';
  connectionStatus.setAttribute('role','status');
  oreOptions.append(document.createElement('br'),connectionCopy,connectionStatus);
  connectionCopy.addEventListener('click',async()=>{
    const report=document.documentElement.getAttribute('data-al-connection-report');
    if(!report){connectionStatus.textContent=' Report is not ready yet.';return;}
    try{await navigator.clipboard.writeText(report);connectionStatus.textContent=' Copied!';}
    catch{
      const text=document.createElement('textarea');text.value=report;oreOptions.append(text);text.focus();text.select();
      let copied=false;try{copied=document.execCommand('copy');}catch{}
      if(copied)text.remove();connectionStatus.textContent=copied?' Copied!':' Press Ctrl+C to copy.';
    }
  });
  function setOre(enabled){
    ore.checked=enabled;
    document.documentElement.setAttribute('data-al-ore-enabled',String(enabled));
  }
  ore.addEventListener('change',()=>{
    if(AsciilandsStorage.stale)return;
    setOre(ore.checked);AsciilandsStorage.set({asciilandsOreEnabled:ore.checked});
  });
  AsciilandsStorage.get('asciilandsOreEnabled').then(saved=>setOre(!AsciilandsStorage.stale&&saved.asciilandsOreEnabled===true));
  new MutationObserver(()=>{
    oreStatus.textContent=document.documentElement.getAttribute('data-al-ore-status')||'Off';
  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-al-ore-status']});

  function classify(el) {
    if(el.id==='zone-panel')return 'zonePanel';
    if(el.id==='field-guide-dock')return 'questGuide';
    if(el.id==='al-interaction-list')return 'interactionList';
    if(el.id==='magic-status-effects')return 'statusEffects';
    if(el.id==='al-camera-zoom')return 'cameraZoom';
    if(el.id==='al-spell-hotbar')return 'spells';
    if(el.id==='inventory-hotbar')return 'equipmentHotbar';
    if(el.id==='ui-action-bar')return 'actionHotbar';
    if(!el.classList.contains('hud-bar'))return 'interaction';
    if (el.classList.contains('hp')) return 'health';
    if (el.classList.contains('mana')) return 'mana';
    if (el.classList.contains('hud-food')) return 'food';
    return 'stamina';
  }
  function apply(el, id) {
    const p = positions[id] || {x:0,y:0};
    let x=p.x,y=p.y;
    // Fit the displayed element without replacing the user's saved position.
    // Hidden/menu-time bounds are not a valid basis for changing a layout.
    if(positions[id]&&el.getClientRects().length){
      const r=el.getBoundingClientRect(),s=scale(el,r);
      if(r.width&&r.height){
        const currentX=parseFloat(el.style.getPropertyValue('--al-x'))||0,currentY=parseFloat(el.style.getPropertyValue('--al-y'))||0;
        const left=r.left+(p.x-currentX)*s.x,top=r.top+(p.y-currentY)*s.y;
        x+=(Math.max(0,Math.min(left,Math.max(0,innerWidth-r.width)))-left)/s.x;
        y+=(Math.max(0,Math.min(top,Math.max(0,innerHeight-r.height)))-top)/s.y;
      }
    }
    if(el.style.getPropertyValue('--al-x')!==x+'px')el.style.setProperty('--al-x',x+'px');
    if(el.style.getPropertyValue('--al-y')!==y+'px')el.style.setProperty('--al-y',y+'px');
  }
  function persist() { if(loaded)AsciilandsStorage.set({[key]:positions}); }
  function scale(el,r=el.getBoundingClientRect()) {
    return {x:r.width / (el.offsetWidth || r.width) || 1,y:r.height / (el.offsetHeight || r.height) || 1};
  }
  function move(el, id, x, y) {
    positions[id] = {x,y}; apply(el,id);
    // Only a deliberate move commits the fitted location.
    positions[id]={x:parseFloat(el.style.getPropertyValue('--al-x')),y:parseFloat(el.style.getPropertyValue('--al-y'))};
  }
  function setEditing(value) {
    if(AsciilandsStorage.stale||!loaded)return;
    editing=value;
    host.hidden=document.documentElement.hasAttribute('data-al-desktop-hud-controls')&&!value;
    document.documentElement.setAttribute('data-al-ui-editing',String(value));
    edit.title=value?'Lock HUD positions':'Move HUD';
    edit.setAttribute('aria-label',edit.title);
    edit.setAttribute('aria-pressed',String(value)); reset.hidden=!value; instruction.hidden=!value;
    oreOptions.hidden=!value;
    if(!value){
      dataToggle.checked=false;dataPanel.hidden=true;

      shadow.activeElement?.blur();
      document.getElementById('browserlands_canvas')?.focus({preventScroll:true});
    }
    for (const [el, meta] of bars) {
      el.dataset.alEdit=String(value);
      if(value) el.tabIndex=0;
      else if(meta.tabIndex===null) el.removeAttribute('tabindex');
      else el.setAttribute('tabindex',meta.tabIndex);
    }
  }
  let scanCount=0,scanLastMs=0,scanMaxMs=0,fitLastMs=0,fitMaxMs=0,nextTiming=0;
  function scan(){
    const started=performance.now();
    try{scanElements();}finally{scanCount++;scanLastMs=performance.now()-started;scanMaxMs=Math.max(scanMaxMs,scanLastMs);}
  }
  function scanElements() {
    if(AsciilandsStorage.stale||!loaded)return;
    const candidates=new Set(document.querySelectorAll('#hud-root .hud-status-bars .hud-bar,#magic-status-effects,#al-spell-hotbar,#al-camera-zoom,#inventory-hotbar,#ui-action-bar,#interaction-prompt,#interact-prompt,#interaction-hint,#interact-hint,#interaction-cue,#interact-cue,#action-prompt,#action-hint,#use-hint,[data-interaction-prompt]'));
    const interactionList=document.getElementById('al-interaction-picker')?.shadowRoot?.getElementById('al-interaction-list');
    if(interactionList)candidates.add(interactionList);
    for(const el of document.querySelectorAll('#zone-panel,#field-guide-dock'))candidates.add(el);
    // Game versions use different prompt containers. Recognize a short visible
    // key/action box as well, without selecting menu text or either hotbar.
    if(performance.now()>=(scan.nextPromptScan||0)){
      scan.nextPromptScan=performance.now()+500;
      for(const key of document.querySelectorAll('kbd,[id*="prompt"],[id*="interact"],[id*="hint"],[class*="prompt"],[class*="interaction"],[class*="interact"]')){
        if(key.closest('#game-menu,.ui-modal,#inventory-hotbar,#ui-action-bar,#al-spell-hotbar,#action-toast,.world-notice'))continue;
        for(let el=key,depth=0;el&&el!==document.body&&depth<5;el=el.parentElement,depth++){
          const text=(el.textContent||'').trim();if(text.length>180)break;
          if(!/\b(open|close|use|interact|pick up|enter|read|talk|offer|board)\b/i.test(text)||!/(?:\b[XFE]\b|\[[A-Z]\])/i.test(text))continue;
          if(el.getClientRects().length&&['fixed','absolute'].includes(getComputedStyle(el).position)){candidates.add(el);break;}
        }
      }
    }
    for(const el of [...candidates])if(classify(el)==='interaction'&&[...candidates].some(parent=>parent!==el&&classify(parent)==='interaction'&&parent.contains(el)))candidates.delete(el);
    for (const el of candidates) {
      if(bars.has(el))continue;
      const id=classify(el);
      for(let parent=el.closest('#hud-root')?el.parentElement:null;parent;parent=parent.parentElement){
        parent.setAttribute('data-al-unclip','');
        if(parent.id==='hud-root')break;
      }
      bars.set(el,{id,tabIndex:el.getAttribute('tabindex')});
      el.dataset.alMove=id; el.dataset.alEdit=String(editing);
      if(editing) el.tabIndex=0;
      apply(el,id);
      if(id==='zonePanel'||id==='questGuide')el.addEventListener('click',e=>{
        if(editing&&!AsciilandsStorage.stale){e.preventDefault();e.stopImmediatePropagation();}
      },true);
      el.addEventListener('pointerdown',e=>{
        if(!editing || AsciilandsStorage.stale || e.button!==0) return;
        e.preventDefault(); e.stopImmediatePropagation();
        const p={x:parseFloat(el.style.getPropertyValue('--al-x'))||0,y:parseFloat(el.style.getPropertyValue('--al-y'))||0};
        drag={el,id,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:p.x,y:p.y,scale:scale(el)};
        el.setPointerCapture(e.pointerId); el.focus({preventScroll:true});
      },true);
      el.addEventListener('keydown',e=>{
        if(!editing || AsciilandsStorage.stale) return;
        const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(!direction) return;
        e.preventDefault();e.stopImmediatePropagation();
        const p={x:parseFloat(el.style.getPropertyValue('--al-x'))||0,y:parseFloat(el.style.getPropertyValue('--al-y'))||0},step=e.shiftKey?10:1;
        move(el,id,p.x+direction[0]*step,p.y+direction[1]*step);persist();
      },true);
    }
    for(const [el] of bars) if(!el.isConnected) bars.delete(el);
  }
  document.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.pointer) return;
    e.preventDefault();e.stopImmediatePropagation();
    move(drag.el,drag.id,drag.x+(e.clientX-drag.startX)/drag.scale.x,drag.y+(e.clientY-drag.startY)/drag.scale.y);
  },true);
  function finish(e) {
    if(!drag || (e.pointerId!==undefined && e.pointerId!==drag.pointer))return;
    const previous=drag;drag=null;
    if(previous.el.hasPointerCapture(previous.pointer))previous.el.releasePointerCapture(previous.pointer);
    persist();
  }
  document.addEventListener('pointerup',finish,true);
  document.addEventListener('pointercancel',finish,true);
  window.addEventListener('blur',finish);
  edit.addEventListener('click',()=>{finish({});setEditing(!editing);});
  host.addEventListener('al-hud-toggle',()=>{finish({});setEditing(!editing);});
  new MutationObserver(()=>{
    host.hidden=document.documentElement.hasAttribute('data-al-desktop-hud-controls')&&!editing;
  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-al-desktop-hud-controls']});
  reset.addEventListener('click',()=>{finish({});positions={};for(const [el,m] of bars)apply(el,m.id);persist();});
  let pending=false;
  new MutationObserver(()=>{
    if(pending)return;pending=true;
    // Clock text, minimap redraws and world effects can mutate every frame.
    // Discover new HUD nodes at most four times a second; fitting registered
    // elements already has its own bounded timer below.
    setTimeout(()=>{pending=false;scan();},250);
  }).observe(document.body,{childList:true,subtree:true});
  window.addEventListener('resize',()=>{
    if(!loaded||drag)return;
    for(const [el,m] of bars)apply(el,m.id);
  });
  // Native HUD nodes can become visible or move without being replaced in the DOM.
  // Reapply offsets and temporary viewport fitting, without writing preferences.
  setInterval(()=>{
    if(!loaded||AsciilandsStorage.stale||document.hidden||drag)return;
    const started=performance.now();
    for(const [el,m] of bars)if(el.isConnected&&positions[m.id])apply(el,m.id);
    fitLastMs=performance.now()-started;fitMaxMs=Math.max(fitMaxMs,fitLastMs);
    if(started>=nextTiming){
      nextTiming=started+1000;
      document.documentElement.setAttribute('data-al-hud-timing',JSON.stringify({scanCount,scanLastMs,scanMaxMs,fitLastMs,fitMaxMs}));
    }
  },250);
  AsciilandsStorage.get(key).then(saved=>{
    const raw=saved[key];
    if(raw && typeof raw==='object')for(const id of ['health','stamina','food','mana','interaction','interactionList','zonePanel','questGuide','spells','equipmentHotbar','actionHotbar','cameraZoom','statusEffects']){
      const p=raw[id];if(p && Number.isFinite(p.x) && Number.isFinite(p.y))positions[id]={x:p.x,y:p.y};
    }
    loaded=true;scan();
    for(const [el,m] of bars)apply(el,m.id);
  });
})();
