(() => {
  'use strict';
  const tracked=new Map();
  const stale=()=>document.documentElement.getAttribute('data-al-extension-stale')==='true';
  const style=document.createElement('style');
  style.textContent=`
    .smith-heat{position:relative}
    .smith-heat>[data-al-heat-flow]{position:absolute!important;top:auto!important;bottom:-6px!important;width:6px!important;height:6px!important;background:#9cdef4!important;border:1px solid #102017!important;border-radius:50%!important;transform:translateX(-50%)!important;transition:left 250ms linear!important;pointer-events:none!important;z-index:3}
    .smith-surface{position:relative}
    [data-al-strike-match]{filter:drop-shadow(0 0 3px #ffe187)}
    [data-al-forge-feedback]{position:absolute;bottom:3px;left:3px;right:3px;text-align:center;pointer-events:none;font:12px system-ui;color:#e4eadb;background:#102017e6;padding:3px;border:1px solid #738568;z-index:4}
    [data-al-forge-feedback][data-match]{color:#ffe187;border-color:#ffe187}
    @media(prefers-reduced-motion:reduce){.smith-heat>[data-al-heat-flow]{transition:none!important}}
  `;
  document.head.append(style);
  function clear(root,s){s.flow?.remove();s.note?.remove();for(const n of root.querySelectorAll('[data-al-strike-match]'))n.removeAttribute('data-al-strike-match');}
  function update(root,s){
    const surface=root.querySelector('.smith-surface'),svg=surface?.querySelector(':scope>svg:not(.smith-motion)'),meter=root.querySelector('.smith-heat[role="meter"]');
    if(stale()||!svg){clear(root,s);return;}
    const timing=meter?.hasAttribute('data-temper')?'Temper':meter?.querySelector('.smith-quench-mark')?'Quench':null;
    if(meter&&!timing){
      if(s.flow?.parentElement!==meter){s.flow?.remove();s.flow=document.createElement('i');s.flow.setAttribute('data-al-heat-flow','');s.flow.setAttribute('aria-hidden','true');meter.append(s.flow);}
      const heat=Number(meter.getAttribute('aria-valuenow'));
      if(Number.isFinite(heat)){const left=Math.max(0,Math.min(100,heat))+'%';if(s.flow.style.left!==left)s.flow.style.left=left;}
    }else{s.flow?.remove();s.flow=null;}
    let match=null,preview=null;
    for(const group of timing?[]:svg.querySelectorAll(':scope>g')){
      const line=[...group.children].find(n=>n.tagName.toLowerCase()==='path'&&/^M[-\d.]+ [-\d.]+ (v39|h37)$/.test(n.getAttribute('d')||''));
      if(!line)continue;preview=line;
      const p=line.getAttribute('d').match(/^M([-\d.]+) ([-\d.]+) ([vh])/),axis=p[3]==='v'?1:2;
      for(const guide of group.querySelectorAll('[data-smith-guide] path')){
        const g=(guide.getAttribute('d')||'').match(/^M([-\d.]+) ([-\d.]+) ([vh])/);
        if(g&&g[3]===p[3]&&Math.abs(Number(g[axis])-Number(p[axis]))<14/32){match=line;break;}
      }
    }
    if(root.hasAttribute('data-al-true-hit')&&!root.hasAttribute('data-al-true-hit-now'))match=null;
    for(const n of root.querySelectorAll('[data-al-strike-match]'))if(n!==match)n.removeAttribute('data-al-strike-match');
    if(match&&!match.hasAttribute('data-al-strike-match'))match.setAttribute('data-al-strike-match','');
    if(s.note?.parentElement!==surface){s.note?.remove();s.note=document.createElement('div');s.note.setAttribute('data-al-forge-feedback','');surface.append(s.note);}
    const centre=!!timing&&meter.hasAttribute('data-centre');
    const trueHit=root.getAttribute('data-al-true-hit');
    const text=timing?`${timing}: ${centre?'native centre tick':'outside centre tick'}`:preview&&trueHit?trueHit:match?'Lines aligned — true-hit timing still matters':preview?'Align strike preview with dotted target':'';
    if(s.note.textContent!==text)s.note.textContent=text;
    s.note.hidden=!text;
    const highlighted=timing?centre:trueHit?root.hasAttribute('data-al-true-hit-now'):!!match;
    if(s.note.hasAttribute('data-match')!==highlighted)s.note.toggleAttribute('data-match',highlighted);
    s.note.title=timing?'Mirrors the native centre-tick flag without smoothing or prediction. Visual overlap alone is insufficient. Delayed or queued requests can still affect the result.':trueHit?'Local estimate for the selected steel stroke under the reviewed native rules. Requires synchronized preview and confirmed actions. Input and server timing can still change the result.':'Blue dot: smoothed heat display. Original heat and strike line remain authoritative. Alignment does not identify the narrower true-hit window.';
  }
  function discover(){
    for(const [root,s]of tracked)if(!root.isConnected||stale()){s.observer.disconnect();cancelAnimationFrame(s.frame);clear(root,s);tracked.delete(root);}
    if(stale())return;
    for(const root of document.querySelectorAll('#game-menu-pages .smith-practice[data-smith-kind]')){
      if(tracked.has(root))continue;
      const s={frame:0},queue=()=>{if(!s.frame)s.frame=requestAnimationFrame(()=>{s.frame=0;update(root,s);});};
      s.observer=new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.('[data-al-forge-feedback],[data-al-heat-flow]')&&(r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches?.('[data-al-forge-feedback],[data-al-heat-flow]')))))queue();});
      s.observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-valuenow','d','stroke','data-centre','data-temper','data-al-true-hit','data-al-true-hit-now']});tracked.set(root,s);update(root,s);
    }
  }
  discover();setInterval(discover,1000);
})();
