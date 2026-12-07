(() => {
  'use strict';
  const root=document.documentElement,key='asciilandsRadarTypesV1',categories=['Rocks','Plants','Ores','Animals','Other'];
  let config={enabled:{},seen:[]},category='',ready=false,timer;
  function sanitize(raw){
    const seen=[],keys=new Set(),enabled={};
    for(const row of Array.isArray(raw?.seen)?raw.seen:[]){if(!row||!categories.includes(row.category)||typeof row.key!=='string'||row.key.length>180||typeof row.label!=='string'||keys.has(row.key))continue;keys.add(row.key);seen.push({key:row.key,category:row.category,label:row.label.slice(0,80),defaultEnabled:row.defaultEnabled===true});if(seen.length>=2000)break;}
    for(const [id,value] of Object.entries(raw?.enabled||{}).slice(0,2500))if(id.length<=180&&typeof value==='boolean')enabled[id]=value;
    return {enabled,seen};
  }
  const host=document.createElement('div');host.id='al-radar-panel-host';host.style.cssText='position:fixed;right:112px;bottom:17px;z-index:2147483647;pointer-events:auto';
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>:host{font:13px system-ui;color:#e4f4d2}*{box-sizing:border-box}[hidden]{display:none!important}button{font:inherit;color:inherit;background:#263d2b;border:1px solid #80ad82;border-radius:5px;padding:6px 10px;cursor:pointer}button:focus-visible,input:focus-visible{outline:2px solid #ffe084}#radar-toggle{display:grid;place-items:center;width:36px;height:36px;padding:4px;box-shadow:0 2px 10px #0008}#radar-window{position:fixed;right:12px;bottom:64px;width:min(400px,calc(100vw - 24px));max-height:calc(100vh - 90px);overflow:auto;background:#14251a;border:1px solid #80ad82;border-radius:8px;box-shadow:0 8px 28px #0009;padding:10px}header{display:flex;align-items:center;gap:7px;margin-bottom:10px}header strong{flex:1}nav{display:grid;grid-template-columns:1fr 1fr;gap:7px}#radar-general{border-top:1px solid #46644b;margin-top:12px;padding-top:7px}label{display:flex;align-items:center;gap:7px;padding:5px 0;line-height:1.4}input{flex:none}#radar-list{max-height:45vh;overflow:auto}p{color:#b0c7b0;font-size:12px;line-height:1.4}#radar-status{font-size:12px;color:#b0c7b0;display:block}</style><button id="radar-toggle" type="button" aria-label="Map settings" title="Map settings" aria-expanded="false"><svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M16 2L28 9V23L16 30L4 23V9Z" fill="#263d2b" stroke="#a8dfb0" stroke-width="2"/><path d="M16 7V16L23 20" fill="none" stroke="#d9f8bc" stroke-width="1.5"/><circle cx="16" cy="16" r="5" fill="none" stroke="#80ad82"/></svg></button><section id="radar-window" role="dialog" aria-label="Map settings" hidden><header><button id="radar-back" type="button" hidden>← Back</button><strong id="radar-title">Map settings</strong><button id="radar-close" type="button" aria-label="Close radar settings">✕</button></header><nav id="radar-categories"></nav><div id="radar-list" hidden></div><p id="radar-help">Types appear here as the client encounters them. New resource types start off. Your choices are saved.</p><div id="radar-general"></div><span id="radar-status" role="status"></span></section>`;
  document.body.append(host);
  const panel=shadow.getElementById('radar-window'),toggle=shadow.getElementById('radar-toggle'),list=shadow.getElementById('radar-list'),nav=shadow.getElementById('radar-categories'),general=shadow.getElementById('radar-general');
  const embeddedStyle=document.createElement('style');embeddedStyle.textContent=':host([data-al-embedded]){position:static!important;display:block!important}:host([hidden]){display:none!important}:host([data-al-embedded]) #radar-toggle,:host([data-al-embedded]) #radar-close{display:none!important}:host([data-al-embedded]) #radar-window{display:block!important;position:static;width:100%;max-height:none;box-shadow:none}';shadow.append(embeddedStyle);
  function embed(){if(root.hasAttribute('data-al-desktop-hud-controls')){toggle.hidden=true;host.setAttribute('data-al-embedded','true');host.hidden=!host.closest('#al-settings-map')||root.getAttribute('data-al-extension-stale')==='true';panel.hidden=false;panel.setAttribute('role','region');}}
  new MutationObserver(embed).observe(root,{attributes:true,attributeFilter:['data-al-desktop-hud-controls']});embed();
  globalThis.AsciilandsRadarPanel={general};
  function publish(){root.setAttribute('data-al-radar-config',JSON.stringify({enabled:config.enabled}));}
  function save(){clearTimeout(timer);timer=setTimeout(async()=>{if(!ready||AsciilandsStorage.stale)return;const ok=await AsciilandsStorage.set({[key]:config});if(ok===false)shadow.getElementById('radar-status').textContent='Could not save radar choices.';},500);}
  function masterOn(row){return row.key==='Other:players'||root.getAttribute(row.category==='Animals'?'data-al-creatures-enabled':row.category==='Plants'?'data-al-plants-enabled':'data-al-ore-enabled')==='true';}
  function enableMaster(cat,selectedKey){
    const setting=cat==='Animals'?['asciilandsCreaturesEnabled','data-al-creatures-enabled']:cat==='Plants'?['asciilandsPlantsEnabled','data-al-plants-enabled']:['asciilandsOreEnabled','data-al-ore-enabled'];
    if(root.getAttribute(setting[1])!=='true')for(const row of config.seen){
      const sameGroup=cat==='Animals'?row.category==='Animals':cat==='Plants'?row.category==='Plants':!['Animals','Plants'].includes(row.category);
      if(sameGroup&&row.key!==selectedKey&&row.key!=='Other:players')config.enabled[row.key]=false;
    }
    root.setAttribute(setting[1],'true');AsciilandsStorage.set({[setting[0]]:true});
    const id=cat==='Animals'?'creature-master':cat==='Plants'?'plant-master':'ore';const input=general.querySelector('#'+id);if(input)input.checked=true;
  }
  function render(){
    shadow.getElementById('radar-title').textContent=category||'Map settings';shadow.getElementById('radar-back').hidden=!category;nav.hidden=!!category;list.hidden=!category;general.hidden=!!category;
    nav.replaceChildren();for(const name of categories){const button=document.createElement('button');button.type='button';button.dataset.category=name;button.textContent=name+' ('+config.seen.filter(row=>row.category===name).length+')';button.onclick=()=>{category=name;render();};nav.append(button);}
    list.replaceChildren();if(category){const rows=config.seen.filter(row=>row.category===category).sort((a,b)=>a.label.localeCompare(b.label));if(!rows.length){const p=document.createElement('p');p.textContent='No types encountered yet in this category.';list.append(p);}
      for(const row of rows){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.dataset.radarKey=row.key;check.checked=masterOn(row)&&(typeof config.enabled[row.key]==='boolean'?config.enabled[row.key]:row.defaultEnabled);check.disabled=!ready;check.onchange=()=>{config.enabled[row.key]=check.checked;if(check.checked&&row.key!=='Other:players')enableMaster(row.category,row.key);publish();save();};label.append(check,document.createTextNode(row.label));list.append(label);}}
  }
  function collect(){
    if(!ready)return;let incoming;try{incoming=JSON.parse(root.getAttribute('data-al-radar-seen')||'[]');}catch{return;}
    const merged=new Map(config.seen.map(row=>[row.key,row]));let changed=false;
    for(const row of sanitize({seen:incoming}).seen){const old=merged.get(row.key);if(!old||old.label!==row.label||old.defaultEnabled!==row.defaultEnabled){merged.set(row.key,row);changed=true;}}
    if(changed){config.seen=[...merged.values()].slice(0,2000);if(!panel.hidden)render();save();}
  }
  AsciilandsStorage.get(key).then(saved=>{config=sanitize(saved[key]);ready=true;publish();collect();render();});
  toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden){document.exitPointerLock?.();render();}};
  shadow.getElementById('radar-close').onclick=()=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false');};shadow.getElementById('radar-back').onclick=()=>{category='';render();};
  new MutationObserver(collect).observe(root,{attributes:true,attributeFilter:['data-al-radar-seen']});
  new MutationObserver(()=>{if(root.getAttribute('data-al-extension-stale')==='true'){host.hidden=true;clearTimeout(timer);}}).observe(root,{attributes:true,attributeFilter:['data-al-extension-stale']});
  for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','keydown','keyup','wheel','contextmenu'])host.addEventListener(type,event=>event.stopPropagation());
})();
