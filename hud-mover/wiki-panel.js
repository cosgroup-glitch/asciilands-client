(() => {
  'use strict';
  function regionURL(zone){
    const match=/^(?:explore-)?([pm]\d+-[pm]\d+)$/.exec(String(zone||''));
    return 'https://wiki.asciilands.io/'+(match?'region/'+match[1]:'');
  }
  function wikiURL(value){try{const url=new URL(value);return url.protocol==='https:'&&url.hostname==='wiki.asciilands.io'&&!url.port&&!url.username&&!url.password?url.href:null;}catch{return null;}}
  let tabCounter=0;
  function newTab(url){return {id:'wiki-'+Date.now().toString(36)+'-'+(++tabCounter),history:[wikiURL(url)||'https://wiki.asciilands.io/'],index:0,title:'Wiki'};}
  function restoreTabs(raw,fallback){
    if(!raw||!Array.isArray(raw.tabs)){const tab=newTab(fallback);return {tabs:[tab],active:tab.id};}
    const tabs=[],ids=new Set();
    for(const item of raw.tabs.slice(0,32)){
      if(!item||typeof item.id!=='string'||!/^[a-z0-9_-]{1,100}$/i.test(item.id)||ids.has(item.id))continue;
      const original=Array.isArray(item.history)?item.history:[],index=Number.isInteger(item.index)?Math.max(0,Math.min(item.index,original.length-1)):0;
      if(!wikiURL(original[index]))continue;
      const before=original.slice(0,index).map(wikiURL).filter(Boolean).slice(-99),current=wikiURL(original[index]),after=original.slice(index+1).map(wikiURL).filter(Boolean).slice(0,99-before.length);
      tabs.push({id:item.id,history:[...before,current,...after],index:before.length,title:String(item.title||'Wiki').slice(0,80)});ids.add(item.id);
    }
    return {tabs,active:ids.has(raw.active)?raw.active:tabs[0]?.id||null};
  }
  function visit(tab,value,title){
    const url=wikiURL(value);if(!url)return false;
    if(tab.history[tab.index]!==url){tab.history=tab.history.slice(0,tab.index+1);tab.history.push(url);if(tab.history.length>100)tab.history.shift();tab.index=tab.history.length-1;}
    if(title)tab.title=String(title).slice(0,80);return true;
  }
  function step(tab,direction){const index=tab.index+direction;if(index<0||index>=tab.history.length)return null;tab.index=index;return tab.history[index];}
  if(typeof module==='object'&&module.exports){module.exports={regionURL,wikiURL,newTab,restoreTabs,visit,step};return;}
  if(document.getElementById('al-wiki-panel-host'))return;
  const host=document.createElement('div');host.id='al-wiki-panel-host';
  host.style.cssText='position:fixed;right:68px;bottom:17px;z-index:2147483646;pointer-events:auto';
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>
    :host{font:13px system-ui;color:#f1e7c8}*{box-sizing:border-box}[hidden]{display:none!important}
    button{font:inherit;color:inherit;background:#252d20;border:1px solid #9a9c68;border-radius:5px;cursor:pointer}
    button:focus-visible{outline:2px solid #ffda75;outline-offset:2px}
    #wiki-toggle{display:grid;place-items:center;width:36px;height:36px;padding:5px;box-shadow:0 2px 10px #0008}
    #wiki-toggle[aria-expanded="true"]{background:#405037;border-color:#ffda75}
    #wiki-window{position:fixed;right:12px;bottom:64px;width:min(560px,calc(100vw - 24px));height:min(680px,calc(100vh - 96px));max-width:calc(100vw - 24px);max-height:calc(100vh - 96px);min-width:260px;min-height:200px;display:flex;flex-direction:column;background:#111a15;border:1px solid #9a9c68;border-radius:8px;overflow:hidden;resize:both;box-shadow:0 8px 28px #0009}
    header{display:flex;align-items:center;gap:8px;padding:7px 9px;background:#252d20;cursor:grab;user-select:none;touch-action:none}header strong{margin-right:auto}header button{padding:4px 7px;cursor:pointer}
    #wiki-window[data-dragging="true"] header{cursor:grabbing}#wiki-window[data-dragging="true"] iframe{pointer-events:none}
    #wiki-window[data-fullscreen="true"]{left:0!important;top:0!important;right:auto!important;bottom:auto!important;width:100vw!important;height:100vh!important;max-width:100vw;max-height:100vh;min-width:0;min-height:0;border-radius:0;resize:none}
    #wiki-window[data-fullscreen="true"] header{cursor:default}
    #wiki-tabs{display:flex;align-items:center;gap:4px;padding:5px 7px;background:#1a231b;flex-shrink:0}#wiki-tab-list{display:flex;gap:4px;overflow:auto;flex:1;min-width:0}.wiki-tab{display:flex;align-items:center;background:#252d20;border:1px solid #69764d;border-radius:4px;flex-shrink:0}.wiki-tab[aria-selected="true"]{border-color:#ffda75;background:#405037}.wiki-tab button{border:0;background:transparent;padding:5px 7px}.wiki-tab .wiki-tab-name{max-width:180px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.wiki-tab .wiki-tab-close{padding:5px 6px}#wiki-add{padding:3px 9px;font-size:20px}#wiki-history{display:flex;align-items:center;gap:5px;padding:4px 8px;border-bottom:1px solid #465038;flex-shrink:0}#wiki-history button{padding:3px 10px}button:disabled{opacity:.4;cursor:default}#wiki-page-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#c8d0b0}#wiki-save-status{font-size:11px;color:#ffda75}
    #wiki-content{flex:1;min-height:0}#wiki-content p{padding:12px;color:#c8d0b0}iframe{display:block;width:100%;height:100%;border:0;background:#fff}
  </style>
  <button id="wiki-toggle" type="button" aria-label="Open wiki" title="Open wiki for your current region" aria-expanded="false" aria-controls="wiki-window">
    <svg viewBox="0 0 24 26" width="23" height="25" aria-hidden="true"><path d="M4 3h16v21H4z" fill="#eee1b4" stroke="#66593c"/><path d="M7 1v5M12 1v5M17 1v5" fill="none" stroke="#b8aa7d" stroke-width="2"/><path d="M7 10h10M7 14h10M7 18h7" fill="none" stroke="#756b51" stroke-width="1.5"/></svg>
  </button>
  <section id="wiki-window" role="dialog" aria-label="Asciilands Wiki" hidden><header><strong>Wiki</strong><button id="wiki-current" type="button">Current region</button><button id="wiki-fullscreen" type="button" aria-label="Full screen wiki" title="Full screen" aria-pressed="false">⛶</button><button id="wiki-close" type="button" aria-label="Close wiki">✕</button></header><div id="wiki-tabs"><div id="wiki-tab-list" role="tablist" aria-label="Wiki tabs"></div><button id="wiki-add" type="button" aria-label="New wiki tab" title="New tab">+</button></div><div id="wiki-history"><button id="wiki-back" type="button" aria-label="Back" title="Back">&lt;</button><button id="wiki-forward" type="button" aria-label="Forward" title="Forward">&gt;</button><span id="wiki-page-label"></span><span id="wiki-save-status" role="status"></span></div><div id="wiki-content"></div></section>`;
  document.body.append(host);
  // Native capture-phase handlers run before host bubbling listeners. Extend
  // their UI filter only for this widget, including retargeted shadow events.
  const gameUIEvent=window.isUIEvent;
  if(typeof gameUIEvent==='function')window.isUIEvent=function(event){
    if(event?.composedPath?.().includes(host)||host.contains(event?.target))return true;
    return gameUIEvent.apply(this,arguments);
  };
  const toggle=shadow.getElementById('wiki-toggle'),panel=shadow.getElementById('wiki-window'),content=shadow.getElementById('wiki-content');
  const fullscreen=shadow.getElementById('wiki-fullscreen');let drag=null,normalBounds=null;
  const bounds=()=>{const r=panel.getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height};};
  function place(rect){
    const width=Math.min(rect.width,innerWidth),height=Math.min(rect.height,innerHeight);
    Object.assign(panel.style,{left:Math.max(0,Math.min(rect.x,innerWidth-width))+'px',top:Math.max(0,Math.min(rect.y,innerHeight-height))+'px',right:'auto',bottom:'auto',width:width+'px',height:height+'px'});
  }
  function stopDrag(){
    if(drag&&panel.hasPointerCapture(drag.id))panel.releasePointerCapture(drag.id);
    drag=null;delete panel.dataset.dragging;
  }
  panel.querySelector('header').addEventListener('pointerdown',event=>{
    if(event.button!==0||event.target.closest('button')||panel.dataset.fullscreen==='true')return;
    event.preventDefault();const rect=bounds();place(rect);drag={id:event.pointerId,x:event.clientX,y:event.clientY,rect};
    panel.dataset.dragging='true';panel.setPointerCapture(event.pointerId);
  });
  panel.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    event.preventDefault();place({...drag.rect,x:drag.rect.x+event.clientX-drag.x,y:drag.rect.y+event.clientY-drag.y});
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(type,stopDrag);
  fullscreen.addEventListener('click',()=>{
    stopDrag();const active=panel.dataset.fullscreen==='true';
    if(active){delete panel.dataset.fullscreen;if(normalBounds)place(normalBounds);}
    else{normalBounds=bounds();panel.dataset.fullscreen='true';}
    fullscreen.setAttribute('aria-pressed',String(!active));fullscreen.setAttribute('aria-label',active?'Full screen wiki':'Restore wiki window');fullscreen.title=active?'Full screen':'Restore window';fullscreen.textContent=active?'⛶':'❐';
  });
  window.addEventListener('resize',()=>{if(!panel.hidden&&panel.dataset.fullscreen!=='true')place(bounds());});
  const url=()=>regionURL(window.ak_wsState?.currentZoneId);
  const storageKey='asciilands.wikiTabs.v1';let saved;
  try{saved=JSON.parse(localStorage.getItem(storageKey)||'null');}catch{}
  const state=restoreTabs(saved,url());let frame=null,frameTab=null,pendingURL=null,previousFrameURL=null,firstOpen=!(saved&&Array.isArray(saved.tabs));
  const active=()=>state.tabs.find(tab=>tab.id===state.active);
  function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));shadow.getElementById('wiki-save-status').textContent='';}catch{shadow.getElementById('wiki-save-status').textContent='Tabs could not be saved.';}}
  function renderTabs(){
    const list=shadow.getElementById('wiki-tab-list');list.replaceChildren();
    for(const tab of state.tabs){
      const item=document.createElement('div');item.className='wiki-tab';item.dataset.tabId=tab.id;item.setAttribute('role','tab');item.setAttribute('aria-selected',String(tab.id===state.active));
      const name=document.createElement('button');name.type='button';name.className='wiki-tab-name';name.textContent=tab.title||'Wiki';name.title=tab.history[tab.index];name.onclick=()=>{if(state.active===tab.id)return;state.active=tab.id;save();renderTabs();load();};
      const remove=document.createElement('button');remove.type='button';remove.className='wiki-tab-close';remove.textContent='×';remove.setAttribute('aria-label','Close '+(tab.title||'Wiki'));remove.onclick=()=>{
        const index=state.tabs.indexOf(tab);state.tabs.splice(index,1);if(state.active===tab.id){state.active=state.tabs[Math.min(index,state.tabs.length-1)]?.id||null;frameTab=null;}
        save();renderTabs();load();
      };item.append(name,remove);list.append(item);
    }
    const tab=active();shadow.getElementById('wiki-back').disabled=!tab||tab.index===0;shadow.getElementById('wiki-forward').disabled=!tab||tab.index>=tab.history.length-1;
    shadow.getElementById('wiki-add').disabled=state.tabs.length>=32;
    shadow.getElementById('wiki-page-label').textContent=tab?new URL(tab.history[tab.index]).pathname:'No tabs open';
  }
  function load(){
    const tab=active();
    if(!tab){content.replaceChildren();frame=null;frameTab=null;const note=document.createElement('p');note.textContent='Press + to open a wiki tab.';content.append(note);return;}
    if(frameTab!==tab.id||!frame?.isConnected){
      content.replaceChildren();frame=document.createElement('iframe');frame.title='Asciilands Wiki';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups');frame.referrerPolicy='no-referrer';content.append(frame);frameTab=tab.id;
      previousFrameURL=null;pendingURL=tab.history[tab.index];frame.src=pendingURL;
    }else if(frame.dataset.location!==tab.history[tab.index]){previousFrameURL=frame.dataset.location;pendingURL=tab.history[tab.index];frame.src=pendingURL;}
    frame.dataset.location=tab.history[tab.index];
  }
  function addTab(target=url(),title='Wiki'){
    if(state.tabs.length>=32)return;const tab=newTab(target);tab.title=String(title).slice(0,80);state.tabs.push(tab);state.active=tab.id;save();renderTabs();load();
  }
  function close(){stopDrag();save();panel.hidden=true;toggle.setAttribute('aria-expanded','false');content.replaceChildren();frame=null;frameTab=null;}
  toggle.addEventListener('click',event=>{
    event.preventDefault();event.stopPropagation();
    if(!panel.hidden){close();return;}
    if(document.documentElement.getAttribute('data-al-extension-stale')==='true')return;
    document.exitPointerLock?.();panel.hidden=false;toggle.setAttribute('aria-expanded','true');
    if(firstOpen){firstOpen=false;const tab=active();if(tab)tab.history[0]=url();save();}
    renderTabs();load();
  });
  shadow.getElementById('wiki-close').addEventListener('click',()=>{close();toggle.focus();});
  shadow.getElementById('wiki-current').addEventListener('click',()=>{const tab=active();if(!tab){addTab();return;}visit(tab,url(),'Current region');save();renderTabs();load();});
  shadow.getElementById('wiki-add').addEventListener('click',()=>addTab());
  for(const [id,direction] of [['wiki-back',-1],['wiki-forward',1]])shadow.getElementById(id).addEventListener('click',()=>{const tab=active();if(tab&&step(tab,direction)){save();renderTabs();load();}});
  window.addEventListener('message',event=>{
    if(event.origin!=='https://wiki.asciilands.io'||!frame||event.source!==frame.contentWindow||panel.hidden)return;
    const message=event.data;if(!message||!wikiURL(message.url))return;
    if(message.type==='asciilands-wiki-open-tab'){addTab(message.url,message.title||'Wiki');return;}
    if(message.type!=='asciilands-wiki-navigation')return;const tab=active();if(!tab||frameTab!==tab.id)return;
    if(pendingURL&&message.url!==pendingURL&&message.url===previousFrameURL)return;
    pendingURL=null;previousFrameURL=null;
    visit(tab,message.url,message.title);frame.dataset.location=tab.history[tab.index];save();renderTabs();
  });
  for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','keydown','keyup','wheel','contextmenu'])host.addEventListener(type,event=>event.stopPropagation());
  new MutationObserver(()=>{if(document.documentElement.getAttribute('data-al-extension-stale')==='true'){close();host.hidden=true;}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-al-extension-stale']});
})();
