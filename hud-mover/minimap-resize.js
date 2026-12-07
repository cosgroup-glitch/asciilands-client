(() => {
  'use strict';
  const storageKey='asciilandsMinimapSizeV1';
  let saved=null,active=null;
  const attached=new WeakSet();
  const style=document.createElement('style');
  style.textContent=`
    #minimap-panel[data-al-resizable]{box-sizing:border-box!important;max-width:calc(100vw - 20px)!important;max-height:calc(100vh - 132px)!important;min-width:160px!important;min-height:180px!important}
    #minimap-panel[data-al-resizable]:not([hidden]){display:flex!important;flex-direction:column}
    #minimap-panel[data-al-resizable] #minimap-svg{flex:1 1 auto!important;width:100%!important;height:0!important;min-height:60px!important;box-sizing:border-box}
    #minimap-panel[data-al-resizable] > :not(#minimap-svg){flex-shrink:0}
    #minimap-panel .al-map-resize{display:none;position:absolute;bottom:0;left:0;width:22px;height:22px;padding:0;border:0;border-radius:0 5px 0 0;background:#241432;color:#dcafff;font:17px system-ui;cursor:nesw-resize;touch-action:none;z-index:5}
    html[data-al-ui-editing="true"] #minimap-panel .al-map-resize{display:block}
    #minimap-panel .al-map-resize:focus-visible{outline:2px solid #dcafff}
  `;
  document.documentElement.append(style);
  function scale(panel){const r=panel?.getBoundingClientRect();return {x:r?.width/(panel?.offsetWidth||r?.width)||1,y:r?.height/(panel?.offsetHeight||r?.height)||1};}
  function fit(width,height,panel){
    const zoom=scale(panel);
    return {width:Math.max(160,Math.min(width,Math.max(160,(innerWidth-20)/zoom.x))),height:Math.max(180,Math.min(height,Math.max(180,(innerHeight-132)/zoom.y)))};
  }
  function apply(panel,size){
    const next=fit(size.width,size.height,panel);
    panel.style.setProperty('width',next.width+'px','important');
    panel.style.setProperty('height',next.height+'px','important');
    return next;
  }
  function persist(size){saved=size;AsciilandsStorage.set({[storageKey]:size});}
  function attach(){
    const panel=document.getElementById('minimap-panel');
    if(!panel||attached.has(panel))return;
    attached.add(panel);
    const before=panel.getBoundingClientRect();
    panel.setAttribute('data-al-resizable','');
    apply(panel,saved||{width:panel.offsetWidth||before.width||318,height:panel.offsetHeight||before.height||300});
    const handle=document.createElement('button');
    handle.className='al-map-resize';handle.type='button';handle.textContent='⤢';
    handle.title='Resize minimap: drag this corner; arrow keys resize; double-click to reset';
    handle.setAttribute('aria-label','Resize minimap');panel.append(handle);
    handle.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();});
    handle.addEventListener('dblclick',e=>{
      e.preventDefault();e.stopImmediatePropagation();persist(apply(panel,{width:318,height:300}));
    });
    handle.addEventListener('pointerdown',e=>{
      if(e.button!==0||document.documentElement.getAttribute('data-al-ui-editing')!=='true')return;e.preventDefault();e.stopImmediatePropagation();
      const rect=panel.getBoundingClientRect();
      active={panel,handle,pointer:e.pointerId,x:e.clientX,y:e.clientY,width:panel.offsetWidth||rect.width,height:panel.offsetHeight||rect.height,scale:scale(panel),bottom:parseFloat(getComputedStyle(panel).bottom)||0};
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('keydown',e=>{
      const direction={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!direction)return;e.preventDefault();e.stopImmediatePropagation();
      const r=panel.getBoundingClientRect(),step=e.shiftKey?20:5;
      persist(apply(panel,{width:(panel.offsetWidth||r.width)+direction[0]*step,height:(panel.offsetHeight||r.height)+direction[1]*step}));
    });
  }
  document.addEventListener('pointermove',e=>{
    if(!active||active.pointer!==e.pointerId)return;
    e.preventDefault();e.stopImmediatePropagation();
    const next=apply(active.panel,{width:active.width+(active.x-e.clientX)/active.scale.x,height:active.height+(e.clientY-active.y)/active.scale.y});
    // The lower-left grip follows the cursor while the top edge stays put.
    active.panel.style.setProperty('bottom',Math.max(10,active.bottom+active.height-next.height)+'px','important');
  },true);
  function finish(e){
    if(!active||(e.pointerId!==undefined&&e.pointerId!==active.pointer))return;
    const last=active;active=null;
    if(last.handle.hasPointerCapture(last.pointer))last.handle.releasePointerCapture(last.pointer);
    const r=last.panel.getBoundingClientRect();persist(fit(last.panel.offsetWidth||r.width,last.panel.offsetHeight||r.height,last.panel));
  }
  document.addEventListener('pointerup',finish,true);
  document.addEventListener('pointercancel',finish,true);
  window.addEventListener('blur',finish);
  new MutationObserver(()=>{if(document.documentElement.getAttribute('data-al-ui-editing')!=='true')finish({});})
    .observe(document.documentElement,{attributes:true,attributeFilter:['data-al-ui-editing']});
  let queued=false;
  new MutationObserver(()=>{
    if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;attach();});
  }).observe(document.body,{childList:true,subtree:true});
  window.addEventListener('resize',()=>{
    const panel=document.getElementById('minimap-panel');if(panel&&saved)apply(panel,saved);
  });
  AsciilandsStorage.get(storageKey).then(result=>{
    const value=result[storageKey];
    if(value&&Number.isFinite(value.width)&&Number.isFinite(value.height))saved=value;
    attach();
    const panel=document.getElementById('minimap-panel');if(panel&&saved)apply(panel,saved);
  });
})();
