(() => {
  'use strict';
  // Reviewed native rules-2 steel calculation. No gameplay requests or inputs.
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const round=x=>Math.sign(x)*Math.floor(Math.abs(x)+.5);
  function heatAt(heat,from,to,forge){return clamp(heat-3*[1,.75,.5][forge]*(to-from)/4,0,100);}
  function lean(heat,strength,band,anvil,rounded){
    if(heat<band.low||heat>band.high)return 0;
    const value=4*[1,.8,.6][anvil]*[.5,1,.25][strength]*(heat-(band.low+band.high)/2)/((band.high-band.low)/2);
    return rounded?round(value):value;
  }
  function windowAt({width,goal,strength,narrow,band,anvil,offset,anchorHeat,anchorTick,tick,forge}){
    const heat=t=>heatAt(anchorHeat,anchorTick,t,forge),inside=h=>h>=band.low&&h<=band.high;
    const currentLean=lean(heat(tick),strength,band,anvil,true);
    const effectiveOffset=clamp(currentLean+offset,-8,8)-currentLean;
    const roundedError=h=>{
      const drift=clamp(lean(h,strength,band,anvil,true)+effectiveOffset,-8,8);
      const step=Math.max(0,([8,16,band.tap_blow??2][strength])+drift)/16;
      return Math.round(Math.abs(clamp(width+(narrow?-step:step),0,5)-goal)*16);
    };
    const fineError=h=>Math.abs(width+(narrow?-1:1)*([8,16,band.tap_blow??2][strength]+lean(h,strength,band,anvil,false)+effectiveOffset)/16-goal)*16;
    const samples=[];
    for(let t=anchorTick;t<=Math.max(tick,anchorTick+1)+13;t++)samples.push(heat(t));
    let candidates=samples.filter((h,i)=>i>0&&i<samples.length-1&&inside(samples[i-1])&&inside(h)&&inside(samples[i+1]));
    if(!candidates.length)candidates=samples.slice(1,-1);
    const hot=candidates.filter(inside);if(hot.length)candidates=hot;
    const minimum=Math.min(...candidates.map(roundedError));
    const best=Math.min(...candidates.filter(h=>roundedError(h)===minimum).map(fineError));
    const qualifies=t=>inside(heat(t))&&roundedError(heat(t))<=minimum&&fineError(heat(t))<=best+.15;
    const active=qualifies(tick),future=[];
    for(let t=tick+1;t<=tick+48;t++){if(heat(t)<band.low)break;if(qualifies(t))future.push(t);}
    return {active,next:future[0]??null,heat:heat(tick),landing:clamp(width+(narrow?-1:1)*Math.max(0,[8,16,band.tap_blow??2][strength]+clamp(lean(heat(tick),strength,band,anvil,true)+offset,-8,8))/16,0,5)};
  }
  function anchor(blank,band){
    let heat=25,tick=0,blows=0;
    for(let i=0;i<blank.actions.length;i++){
      const action=blank.actions[i],at=blank.timings[i];
      if(!Number.isInteger(at)||at<tick||!Array.isArray(action))return null;
      heat=heatAt(heat,tick,at,blank.workshop.forge);tick=at;
      if(action[0]==='h')heat=Math.min(100,heat+25);
      else if(action[0]==='c')heat=Math.max(0,heat-10);
      else if(action[0]==='s'){if(![0,1,2].includes(action[3]))return null;heat=Math.max(0,heat-[band.light_loss,band.heavy_loss,Math.max(1,Math.floor(band.light_loss/2))][action[3]]);blows++;}
      else return null; // Finishing, unknown commands: no shaping prediction.
    }
    return {heat,tick,blows};
  }
  if(typeof module==='object'&&module.exports){module.exports={windowAt,anchor,heatAt,lean};return;}
  let cache=null,cachedAt=-Infinity;
  const set=(root,value,active=false)=>{
    if(root.getAttribute('data-al-true-hit')!==value)root.setAttribute('data-al-true-hit',value);
    if(root.hasAttribute('data-al-true-hit-now')!==active)root.toggleAttribute('data-al-true-hit-now',active);
  };
  function update(root,snapshot){
    const unavailable=reason=>set(root,'Perfect-hit timing: '+reason);
    if(!snapshot?.connected||window.akZoneTransferActive)return unavailable('waiting for connection');
    const smith=snapshot.frontier?.smithing,b=smith?.blank;
    if(!window.ak_wsState?.pendingActions||Object.keys(window.ak_wsState.pendingActions).length)return unavailable('waiting for request confirmation');
    if(!b||b.unusable)return unavailable('no active blank');
    if(b.rules!==2||b.material!=='steel')return unavailable('not used by these native rules');
    const recipe=snapshot.recipes?.find(r=>r.recipe_id===b.recipe_id),band=recipe?.smithing?.heat||{low:60,high:84,light_loss:5,heavy_loss:10,tap_blow:5};
    const w=b.workshop;
    if(!band||![band.low,band.high,band.light_loss,band.heavy_loss,b.lean].every(Number.isFinite)||band.low>=band.high||![0,1,2].includes(w?.forge)||![0,1,2].includes(w?.anvil)||!Array.isArray(b.actions)||b.actions.length>400||!Array.isArray(b.timings)||b.timings.length!==b.actions.length)return unavailable('missing native data');
    const meter=root.querySelector('.smith-heat[role="meter"]');
    if(!meter||meter.hasAttribute('data-temper')||meter.querySelector('.smith-quench-mark'))return set(root,'');
    const label=n=>{const text=n.textContent.trim(),key=n.querySelector('kbd')?.textContent.trim();return key&&text.endsWith(key)?text.slice(0,-key.length).trim():text;};
    const strength=[...root.querySelectorAll('button[aria-pressed="true"]')].map(label).find(t=>/^(Tap|Light|Heavy)\b/.test(t));
    const index=strength?.startsWith('Tap')?2:strength?.startsWith('Light')?0:strength?.startsWith('Heavy')?1:null;
    const direction=[...root.querySelectorAll('button[aria-pressed="true"]')].map(label).find(t=>/^(Narrow|Widen)\b/.test(t));
    if(index===null||!direction)return unavailable('select a hammer stroke');
    const rank=smith.mastery?.steel?.rank,hammer={ '':1,standard:.8,fine:.6,masterwork:.4,peerless:.3 }[w.hammer];
    if(!Number.isInteger(rank)||rank<0||hammer===undefined)return unavailable('missing hammer data');
    const random=Math.floor(2*[.5,1,.25][index]*[1,.5,0][clamp(rank,0,2)]*hammer+.5);
    if(random)return unavailable('hammer has random drift');
    if(root.querySelector(':scope>button:not([class])')||root.querySelector('.smith-options button:disabled'))return unavailable('waiting for native controls');
    const a=anchor(b,band);if(!a)return unavailable('waiting for shaping data');
    if(!a.blows)return unavailable('first blow is not timing-scored');
    const svg=root.querySelector('.smith-surface>svg:not(.smith-motion)');
    let selection;
    for(const group of svg?.querySelectorAll(':scope>g')||[]){
      const selected=[...group.querySelectorAll(':scope>g[role="button"]')].findIndex(g=>g.querySelector('rect')?.getAttribute('stroke')==='#d0e2ad');
      if(selected<0)continue;
      const rect=group.querySelector(':scope>rect'),guide=[...group.querySelectorAll('[data-smith-guide]')][selected]?.querySelector('path');
      const preview=[...group.children].find(n=>n.matches('path[stroke-width="3"]'));
      const d=guide?.getAttribute('d')?.match(/^M([-\d.]+) ([-\d.]+) ([vh])/),p=preview?.getAttribute('d')?.match(/^M([-\d.]+) ([-\d.]+) ([vh])/);
      if(!rect||!d||!p||d[3]!==p[3])return unavailable('unsupported surface');
      const vertical=d[3]==='v',axis=vertical?1:2,centre=vertical?120:112;
      const first=(centre-Number(rect.getAttribute(vertical?'x':'y')))/14;
      const width=selected?(Number(rect.getAttribute(vertical?'width':'height'))/14-first):first;
      selection={width,goal:Math.abs(Number(d[axis])-centre)/14,preview:Math.abs(Number(p[axis])-centre)/14};break;
    }
    if(!selection)return unavailable('hover an edge');
    const tick=Math.max(a.tick,Math.floor((smith.server_ms-b.started_ms+Math.max(0,performance.now()-smith.received_at_ms))/250));
    if(!Number.isInteger(tick)||tick-a.tick>4000||performance.now()-smith.received_at_ms>30000)return unavailable('waiting for fresh clock');
    const result=windowAt({...selection,strength:index,narrow:direction.startsWith('Narrow'),band,anvil:w.anvil,offset:round(b.lean*[.5,1,.25][index]),anchorHeat:a.heat,anchorTick:a.tick,tick,forge:w.forge});
    if(Math.abs(result.heat-Number(meter.getAttribute('aria-valuenow')))>.01||Math.abs(result.landing-selection.preview)>.001)return unavailable('waiting for preview sync');
    if(result.active)return set(root,'True-hit window — selected edge',true);
    if(result.next!==null)return set(root,'True-hit window in ~'+((result.next-tick)/4).toFixed(2)+'s');
    unavailable('past best window for this stroke');
  }
  setInterval(()=>{
    const roots=[...document.querySelectorAll('#game-menu-pages .smith-practice[data-smith-kind]')];
    if(document.documentElement.getAttribute('data-al-extension-stale')==='true'){for(const root of roots){root.removeAttribute('data-al-true-hit');root.removeAttribute('data-al-true-hit-now');}return;}
    const visible=roots.filter(r=>r.getClientRects().length);if(!visible.length)return;
    if(performance.now()-cachedAt>=250){try{cache=window.Browserlands?.state?.snapshot?.(['connected','frontier','recipes']);}catch{cache=null;}cachedAt=performance.now();}
    for(const root of visible)update(root,cache);
  },100);
})();
