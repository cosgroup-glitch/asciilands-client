(() => {
  'use strict';
  let stale=false;
  function invalidate(){
    if(stale)return;stale=true;
    const root=document.documentElement;
    root.setAttribute('data-al-extension-stale','true');
    root.setAttribute('data-al-ui-editing','false');
    root.setAttribute('data-al-ore-enabled','false');
    root.setAttribute('data-al-plants-enabled','false');
    root.setAttribute('data-al-creatures-enabled','false');
    root.setAttribute('data-al-boss-map-enabled','false');
    root.setAttribute('data-al-build-performance','false');
    root.setAttribute('data-al-build-paused','false');
    const note=document.createElement('div');
    note.textContent='HUD mod was reloaded or disabled. Reload Asciilands once to restore it.';
    note.setAttribute('role','status');
    note.style.cssText='position:fixed;bottom:12px;left:12px;max-width:360px;padding:10px;background:#302416;color:#ffe1a0;border:1px solid #ac8245;border-radius:6px;z-index:2147483647;pointer-events:none;font:13px system-ui';
    document.body.append(note);
  }
  async function call(method,value,fallback){
    if(stale)return fallback;
    try{
      if(!chrome.runtime?.id){invalidate();return fallback;}
      return await chrome.storage.local[method](value);
    }catch(error){
      if(/context invalidated|extension.*(?:unloaded|disabled)/i.test(String(error?.message||error)))invalidate();
      else document.documentElement.setAttribute('data-al-storage-error','Settings could not be saved.');
      return fallback;
    }
  }
  globalThis.AsciilandsStorage={get:key=>call('get',key,{}),set:value=>call('set',value,false),get stale(){return stale;}};
})();
