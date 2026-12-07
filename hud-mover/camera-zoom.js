(() => {
  'use strict';
  const key = 'asciilandsCameraZoomV1';
  const extraKey = 'asciilandsExtraCameraZoomV1';
  const levels = [0.25, 0.35, 0.5, 0.65, 0.8, 1, 1.25, 1.5, 2];
  let zoom = 1, applied = false;
  let extraZoom=1;
  const wrappedNative=new WeakSet();
  const wrappedRenders = new WeakSet();
  try {
    const saved = Number(localStorage.getItem(key));
    if (levels.includes(saved)) zoom = saved;
  } catch {}
  try{const saved=Number(localStorage.getItem(extraKey));if(levels.includes(saved)&&saved<=1)extraZoom=saved;}catch{}
  const host = document.createElement('div');
  host.id = 'al-camera-zoom';
  host.style.cssText = 'position:fixed;right:16px;top:110px;z-index:2147483000;pointer-events:auto';
  const root = host.attachShadow({mode: 'open'});
  root.innerHTML = `<style>
    :host([hidden]){display:none}div{display:flex;align-items:center;gap:3px;padding:4px;background:#171e24e8;border:1px solid #637078;border-radius:6px;color:#eee;font:12px system-ui}
    button{background:#303d46;color:inherit;border:1px solid #637078;border-radius:3px;min-width:26px;height:26px;cursor:pointer}output{min-width:62px;text-align:center}
  </style><div aria-label="Game camera zoom"><button title="Zoom farther out" aria-label="Zoom farther out">−</button><output></output><button title="Zoom in" aria-label="Zoom in">+</button><button title="Reset camera zoom" aria-label="Reset camera zoom">↺</button></div>`;
  const buttons = root.querySelectorAll('button');
  const output = root.querySelector('output');
  function label() {
    const modern=nativeControls(),value=modern?extraZoom:zoom;
    output.textContent = `${modern?'Extra view':'View'} ${Math.round(value * 100)}%`;
    buttons[0].disabled = value === levels[0];
    buttons[1].disabled = value === (modern?1:levels.at(-1));
  }
  function ready() {
    // Modern game zoom includes its glyph-density/detail factor. The legacy
    // per-frame override must not replace that with an independent camera zoom.
    if (nativeControls()) return false;
    return window.Web_IsInGameReady?.() === 1 && !window.akZoneTransferActive && !window.akCameraInspect;
  }
  function nativeControls() {
    return typeof window.akApplyViewZoom === 'function' && Number.isFinite(window.akGraphicsDetail);
  }
  function modernReady(){return nativeControls()&&document.documentElement?.getAttribute('data-al-extension-stale')!=='true'&&window.Web_IsInGameReady?.()===1&&!window.akZoneTransferActive&&!window.akCameraInspect&&Number(window.akViewZoomLevel)>0&&typeof window.GetGameplayCameraZoom==='function'&&typeof window.SetGameplayCameraZoom==='function';}
  function installNativeZoom(){
    const native=window.akApplyViewZoom;
    if(!nativeControls()||wrappedNative.has(native))return;
    // Let native zoom calculate its complete camera/density result first.
    // The extra multiplier is applied only at that boundary, never per frame.
    function withExtraZoom(...args){
      const result=Reflect.apply(native,this,args);
      if(extraZoom!==1&&modernReady()){
        const base=Number(window.GetGameplayCameraZoom());
        if(Number.isFinite(base)&&base>0)window.SetGameplayCameraZoom(base*extraZoom);
      }
      return result;
    }
    wrappedNative.add(withExtraZoom);window.akApplyViewZoom=withExtraZoom;applied=false;
  }
  function apply() {
    if (!ready() || typeof window.SetGameplayCameraZoom !== 'function') return false;
    try {
      const actual = Number(window.GetGameplayCameraZoom?.());
      if (!Number.isFinite(actual) || Math.abs(actual - zoom) > 0.001) window.SetGameplayCameraZoom(zoom);
      return true;
    } catch { return false; }
  }
  function choose(value) {
    if (document.documentElement?.getAttribute('data-al-ui-editing') === 'true') return;
    if(nativeControls()){
      if(!modernReady())return;
      extraZoom=Math.min(1,value);try{localStorage.setItem(extraKey,String(extraZoom));}catch{}
      installNativeZoom();window.akApplyViewZoom();applied=true;label();return;
    }
    zoom = value;
    try { localStorage.setItem(key, String(zoom)); } catch {}
    label();
    applied = apply();
  }
  buttons[0].onclick = () => choose(levels[Math.max(0, levels.indexOf(nativeControls()?extraZoom:zoom) - 1)]);
  buttons[1].onclick = () => choose(levels[Math.min(levels.length - 1, levels.indexOf(nativeControls()?extraZoom:zoom) + 1)]);
  buttons[2].onclick = () => choose(1);
  // Keep UI clicks out of the game's attack/equipment listeners.
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'wheel']) host.addEventListener(type, e => e.stopPropagation());
  label();
  document.body.append(host);
  function installRenderZoom() {
    if (nativeControls()) return;
    const render = window.Render;
    if (typeof render !== 'function' || wrappedRenders.has(render)) return;
    // Network/simulation updates can restore the native camera between frames.
    // Apply at the render boundary, rather than visibly correcting it on a timer.
    function renderWithZoom(...args) {
      if (ready()) apply();
      return Reflect.apply(render, this, args);
    }
    wrappedRenders.add(renderWithZoom);
    window.Render = renderWithZoom;
  }
  installRenderZoom();
  setInterval(() => {
    installNativeZoom();
    installRenderZoom();
    const modern=nativeControls(),available = modern?modernReady():ready();
    host.hidden = document.documentElement?.getAttribute('data-al-extension-stale')==='true'||!available || document.body.classList.contains('game-menu-open');
    label();
    // Entry fallback also covers startup before the native renderer is bound.
    if (!available) applied = false;
    else if (!host.hidden && !applied) {if(modern){window.akApplyViewZoom();applied=true;}else applied = apply();}
  }, 750);
  host.hidden = true;
})();
