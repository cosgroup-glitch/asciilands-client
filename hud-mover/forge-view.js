(() => {
  'use strict';
  const KEY='asciilandsForgeViewV1';
  let size='large',ready=false,queued=false;
  const roots=new Set();
  const stale=()=>AsciilandsStorage.stale||document.documentElement.getAttribute('data-al-extension-stale')==='true';
  const style=document.createElement('style');
  style.textContent=`
    [data-al-crafting-settings][hidden]{display:none!important}
    [data-al-crafting-settings] select{font:inherit;color:#e7dfbc;background:#1b2a20;border:1px solid #9a9c68;padding:5px 8px}
    [data-al-forge-size]{position:relative!important}
    [data-al-forge-size]>header .smith-header-actions{padding-left:160px!important;min-height:40px!important;box-sizing:border-box!important}
    /* The inspected native Retry request is the forge root's unclassed direct button.
       Reserve its header space before it exists, without moving React-owned nodes. */
    [data-al-forge-size]>button:not([class]){position:absolute!important;left:var(--al-forge-retry-left,0px)!important;top:var(--al-forge-retry-top,0px)!important;width:148px!important;height:36px!important;min-height:36px!important;margin:0!important;padding:4px 8px!important;font-size:14px!important;line-height:1.2!important;white-space:nowrap!important;box-sizing:border-box!important;z-index:5}
    [data-al-forge-size] .smith-controls>.smith-feedback{height:4.5em!important;min-height:4.5em!important;max-height:4.5em!important;width:100%!important;flex-basis:100%!important;flex-shrink:0!important;margin:0 0 8px!important;overflow:auto!important;box-sizing:border-box!important}
    [data-al-forge-size]:not([data-al-forge-size="normal"]){height:auto!important;min-height:0!important}
    [data-al-forge-size="large"]{--al-forge-height:460px}
    [data-al-forge-size="extra"]{--al-forge-height:690px}
    [data-al-forge-size]:not([data-al-forge-size="normal"])>.smith-layout{grid-template-columns:minmax(0,1fr) minmax(220px,.36fr)!important;grid-template-rows:auto!important;flex:none!important;min-height:0!important}
    [data-al-forge-size]:not([data-al-forge-size="normal"]) .smith-work>.smith-anvil{height:min(var(--al-forge-height),var(--al-forge-room,clamp(220px,calc(100dvh - 310px),690px)))!important;min-height:0!important;max-height:none!important;flex:none!important;grid-template-columns:minmax(0,1fr) minmax(70px,.25fr)!important;grid-template-rows:minmax(0,1fr)!important;box-sizing:border-box!important}
    [data-al-forge-size]:not([data-al-forge-size="normal"]) .smith-anvil .smith-surface{height:100%!important;min-height:0!important;min-width:0!important;position:relative!important}
    [data-al-forge-size]:not([data-al-forge-size="normal"]) .smith-anvil .smith-surface>svg{width:100%!important;height:100%!important;min-height:0!important;max-height:none!important;display:block!important}
    [data-al-forge-size]:not([data-al-forge-size="normal"]) .smith-anvil .smith-surface>svg.smith-motion{position:absolute!important;inset:0!important;pointer-events:none!important}
    [data-al-forge-size]:not([data-al-forge-size="normal"]) .smith-showcase{min-height:0!important}
    @media(max-width:800px){[data-al-forge-size]:not([data-al-forge-size="normal"])>.smith-layout{grid-template-columns:minmax(0,1fr)!important}}
  `;
  document.documentElement.append(style);
  const settings=document.createElement('div');settings.setAttribute('data-al-crafting-settings','');settings.hidden=true;
  const label=document.createElement('label'),select=document.createElement('select'),hint=document.createElement('p');
  label.textContent='Forge view ';select.setAttribute('aria-label','Forge view size');select.disabled=true;
  for(const [value,text] of [['normal','Normal'],['large','Large'],['extra','Extra large']]){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);}
  hint.textContent='Enlarges the shaping surface, dotted targets and hit preview. Fits available window height. Choose your size before starting a timed attempt.';
  label.append(select);settings.append(label,hint);document.body.append(settings);
  select.addEventListener('change',()=>{
    if(stale()||!ready||!['normal','large','extra'].includes(select.value))return;
    size=select.value;for(const root of roots)apply(root);AsciilandsStorage.set({[KEY]:size});
  });
  for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','keydown','keyup'])settings.addEventListener(type,event=>event.stopPropagation());
  function retryRoom(root){
    if(stale())return;
    const actions=root.querySelector(':scope>header .smith-header-actions');if(!actions?.getClientRects().length)return;
    const r=root.getBoundingClientRect(),a=actions.getBoundingClientRect();if(!r.width||!r.height)return;
    const sx=r.width/(root.offsetWidth||r.width),sy=r.height/(root.offsetHeight||r.height);
    const values={'--al-forge-retry-left':Math.max(0,(a.left-r.left)/sx-root.clientLeft+4)+'px','--al-forge-retry-top':Math.max(0,(a.top-r.top)/sy-root.clientTop+2)+'px'};
    for(const [key,value]of Object.entries(values))if(root.style.getPropertyValue(key)!==value)root.style.setProperty(key,value);
  }
  function fitRoom(root){
    retryRoom(root);
    if(stale()||size==='normal')return;
    const board=root.querySelector('.smith-work>.smith-anvil'),pages=root.closest('#game-menu-pages');
    if(!board||!board.getClientRects().length)return;
    const rect=board.getBoundingClientRect();if(!rect.width)return;
    const bottom=Math.min(innerHeight,pages?.getBoundingClientRect().bottom||innerHeight);
    const scale=rect.height/(board.offsetHeight||rect.height)||1;
    const room=Math.max(220,Math.floor((bottom-rect.top)/scale-12))+'px';
    if(root.style.getPropertyValue('--al-forge-room')!==room)root.style.setProperty('--al-forge-room',room);
  }
  const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
  function apply(root){
    const enabled=!stale();
    if(enabled)root.setAttribute('data-al-forge-size',size);else root.removeAttribute('data-al-forge-size');
    select.value=size;select.disabled=!ready||!enabled;
    if(enabled)fitRoom(root);
  }
  function scan(){
    if(!ready)return;
    // Native Settings may rebuild its view; keep our existing preference control alive.
    if(!settings.isConnected){settings.hidden=true;document.body.append(settings);}
    for(const root of document.getElementById('game-menu-pages')?.querySelectorAll('.smith-practice[data-smith-kind]')||[]){
      // Excludes design-only screens, repair/grinding, alchemy and general game scaling.
      const shaping=!document.documentElement.classList.contains('touch-mode')&&!!root.querySelector('.smith-layout .smith-anvil .smith-surface>svg');
      if(!shaping){resizeObserver?.unobserve(root);roots.delete(root);root.removeAttribute('data-al-forge-size');root.style.removeProperty('--al-forge-room');continue;}
      if(!roots.has(root)){
        roots.add(root);
        resizeObserver?.observe(root);
      }
      // Avoid attribute writes on unchanged native render mutations.
      if(root.getAttribute('data-al-forge-size')!==size||stale())apply(root);
      else fitRoom(root);
    }
    for(const root of roots)if(!root.isConnected){resizeObserver?.unobserve(root);roots.delete(root);}
    select.value=size;select.disabled=!ready||stale();
  }
  function schedule(){if(queued)return;queued=true;setTimeout(()=>{queued=false;scan();},250);}
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
  window.addEventListener('resize',schedule);
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-al-extension-stale']});
  AsciilandsStorage.get(KEY).then(saved=>{if(['normal','large','extra'].includes(saved[KEY]))size=saved[KEY];ready=true;scan();});
})();
