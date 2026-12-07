(() => {
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const rounded=v=>Math.sign(v)*Math.floor(Math.abs(v)+.5);
  const scale=[.5,1,.25],names=['Light','Heavy','Tap'];
  function equipment(blank,smith,labels){
    let w=blank.workshop;
    if(!w){
      const forge=['Forge','Bellows Forge','Crucible Forge'].findIndex(name=>labels.includes(name));
      if(forge<0)return {error:'workshop header is unavailable'};
      w={forge,anvil:labels.includes('Blacksteel Anvil')?2:labels.includes('Steel Anvil')?1:0,hammer:['standard','fine','masterwork','peerless'].find(q=>labels.some(label=>label.toLowerCase()===q+' hammer'))||''};
    }
    const forge=Number(w.forge??0),anvil=Number(w.anvil??0);
    if(![0,1,2].includes(forge))return {error:'forge tier is not recognized'};
    if(![0,1,2].includes(anvil))return {error:'anvil tier is not recognized'};
    const hammer={'':1,standard:.8,fine:.6,masterwork:.4,peerless:.3}[w.hammer??''];
    if(hammer===undefined)return {error:'hammer quality is not recognized'};
    // Match native Ze(undefined) => 0 and Be?.rank || 0. A missing lean is
    // a displayed-preview estimate, not knowledge of hidden server drift.
    const lean=blank.lean??0,rank=smith.mastery?.steel?.rank??0;
    if(!Number.isFinite(lean))return {error:'blank lean is invalid'};
    if(!Number.isInteger(rank)||rank<0)return {error:'smithing rank is invalid'};
    return {forge,anvil,hammer,lean,rank,estimated:blank.lean==null};
  }
  function step(heat,strength,model){
    const {band,anvil,lean}=model;
    if(heat<band.low||heat>band.high)return null;
    const effect=4*[1,.8,.6][anvil]*scale[strength]*(heat-(band.low+band.high)/2)/((band.high-band.low)/2);
    return Math.max(0,[8,16,band.tap_blow??2][strength]+clamp(rounded(effect)+rounded(lean*scale[strength]),-8,8));
  }
  function distances(goal,steps){
    const reverse=Array.from({length:81},()=>[]);
    for(let w=0;w<=80;w++)for(const amount of steps)for(const sign of [-1,1])reverse[clamp(w+sign*amount,0,80)].push(w);
    const dist=Array(81).fill(Infinity),queue=[goal];dist[goal]=0;
    for(let i=0;i<queue.length;i++)for(const before of reverse[queue[i]])if(dist[before]===Infinity){dist[before]=dist[queue[i]]+1;queue.push(before);}
    return dist;
  }
  function prepare(model){
    const amounts=new Set();
    for(let h=model.band.low;h<=model.band.high+.0001;h+=.125)for(let s=0;s<3;s++){
      const amount=step(h,s,model);if(amount>0)amounts.add(amount);
    }
    return {steps:[...amounts],dist:new Map()};
  }
  function markBudget(blank,edges,model){
    const raw=Array(6).fill(0),strain=Array(6).fill(0),first=[];
    let heat=25,tick=0;
    for(let i=0;i<blank.actions.length;i++){
      const a=blank.actions[i],at=blank.timings[i];
      if(!Array.isArray(a)||!Number.isInteger(at)||at<tick)return null;
      heat=clamp(heat-3*[1,.75,.5][model.forge]*(at-tick)/4,0,100);tick=at;
      if(a[0]==='h')heat=Math.min(100,heat+25);
      else if(a[0]==='c')heat=Math.max(0,heat-10);
      else if(a[0]==='q')heat=10;
      else if(a[0]==='t')continue;
      else if(a[0]==='s'){
        const zone=a[1],strength=a[3];if(!Number.isInteger(zone)||zone<0||zone>5||![0,1,2].includes(strength))return null;
        raw[zone]++;if(!blank.seen&&first.length<2)first.push(zone);
        const hot=heat>=model.band.low&&heat<=model.band.high;
        strain[zone]=Math.max(0,strain[zone]+(hot?[-1,0,0]:[1,2,1])[strength]);
        heat=Math.max(0,heat-[model.band.light_loss,model.band.heavy_loss,Math.max(1,Math.floor(model.band.light_loss/2))][strength]);
      }else return null;
      if(!Number.isFinite(heat))return null;
    }
    const used=[...raw];
    // Native Ye/Xe credit the first two blows only when the blank has no seen
    // record, retaining the native stress and total-mark floors.
    for(const zone of first)if(used[zone]-1>=Math.ceil(strain[zone]/2)&&used.reduce((a,b)=>a+b,0)>1)used[zone]--;
    const limits=Array.from({length:6},(_,zone)=>{
      const pair=edges.filter(e=>e.zone===zone);if(pair.length!==2||Math.abs(pair[0].goal-pair[1].goal)>.001)return NaN;
      return 2*Math.ceil(Math.abs(4-pair[0].goal))+1;
    });
    if(!limits.every(Number.isFinite))return null;
    return {used,limits,extra:used.reduce((sum,n,i)=>sum+Math.max(0,n-limits[i]),0)};
  }
  function plan(edges,heat,model,table=prepare(model),budget=null){
    if(!edges.every(e=>[e.width,e.goal].every(v=>Number.isFinite(v)&&v>=0&&v<=5&&Math.abs(v*16-Math.round(v*16))<.001)))return {kind:'unsupported'};
    for(const edge of edges){
      const goal=Math.round(edge.goal*16);
      if(!table.dist.has(goal))table.dist.set(goal,distances(goal,table.steps));
    }
    let protectedEdges=0;
    const remaining=edges.filter(edge=>{
      const gap=Math.abs(edge.width-edge.goal);if(gap<=1/64)return false;
      if(!budget||gap>.25+.0001)return true;
      const dist=table.dist.get(Math.round(edge.goal*16)),own=dist[Math.round(edge.width*16)];
      const other=edges.find(e=>e.zone===edge.zone&&e.side!==edge.side);
      const reserve=other?table.dist.get(Math.round(other.goal*16))[Math.round(other.width*16)]:0;
      const used=budget.used[edge.zone],limit=budget.limits[edge.zone];
      const correctionCost=Math.max(0,used+reserve+own-limit)-Math.max(0,used+reserve-limit);
      if(correctionCost>=gap*16*.4-.0001){protectedEdges++;return false;}
      return true;
    });
    if(!remaining.length)return {kind:'shaped',approximate:protectedEdges>0};
    let best=null;
    const cooling=3*[1,.75,.5][model.forge]/4;
    for(const edge of remaining){
      const width=Math.round(edge.width*16),goal=Math.round(edge.goal*16);
      if(Math.abs(width/16-edge.width)>.001||Math.abs(goal/16-edge.goal)>.001||width<0||width>80||goal<0||goal>80)return {kind:'unsupported'};
      if(!table.dist.has(goal))table.dist.set(goal,distances(goal,table.steps));
      const dist=table.dist.get(goal);
      for(let ticks=0;ticks<=96;ticks++){
        const h=heat-ticks*cooling;if(h<model.band.low)break;if(h>model.band.high)continue;
        for(let strength=0;strength<3;strength++)for(const narrow of [true,false]){
          const amount=step(h,strength,model);if(!amount)continue;
          const landing=clamp(width+(narrow?-amount:amount),0,80);
          const random=Math.floor(2*scale[strength]*[1,.5,0][clamp(model.rank,0,2)]*model.hammer+.5);
          let expected=0,error=0;
          for(let drift=-random;drift<=random;drift++){
            const outcome=clamp(width+(narrow?-1:1)*Math.max(0,amount+drift),0,80);
            expected+=dist[outcome]/(2*random+1);error+=Math.abs(outcome-goal)/(2*random+1);
          }
          if(expected>=dist[width]&&error>=Math.abs(width-goal))continue;
          // Reduce the shortest remaining blow path first; prefer predictable
          // strokes and a nearby window among equal-length plans.
          let extra=0;
          if(budget){
            const other=edges.find(e=>e.zone===edge.zone&&e.side!==edge.side);
            const reserve=other?table.dist.get(Math.round(other.goal*16))[Math.round(other.width*16)]:0;
            extra=Math.max(0,budget.used[edge.zone]+1+expected+reserve-budget.limits[edge.zone]);
          }
          const score=extra*10000+expected*1000+random*30+ticks+error/100;
          if(!best||score<best.score)best={kind:'strike',zone:edge.zone,side:edge.side,strength,narrow,ticks,landing:landing/16,score};
        }
      }
    }
    return best||{kind:'heat'};
  }
  function readEdges(svg){
    const edges=[];let zone=0;
    for(const group of svg?.querySelectorAll(':scope>g')||[]){
      const buttons=[...group.querySelectorAll(':scope>g[role="button"]')],rect=group.querySelector(':scope>rect'),guides=[...group.querySelectorAll(':scope>[data-smith-guide]')];
      if(buttons.length!==2||!rect||guides.length!==2)continue;
      for(let side=0;side<2;side++){
        const path=guides[side].querySelector('path'),d=path?.getAttribute('d')?.match(/^M([-\d.]+) ([-\d.]+) ([vh])/);
        if(!d)return null;
        const vertical=d[3]==='v',centre=vertical?120:112,axis=vertical?1:2;
        const first=(centre-Number(rect.getAttribute(vertical?'x':'y')))/14;
        const width=side?Number(rect.getAttribute(vertical?'width':'height'))/14-first:first;
        edges.push({zone,side,width,goal:Math.abs(Number(d[axis])-centre)/14,button:buttons[side],strain:[...group.querySelectorAll(':scope>text')].some(n=>n.textContent==='×')});
      }
      zone++;
    }
    return edges.length===12&&edges.every(e=>[e.width,e.goal].every(Number.isFinite))?edges:null;
  }
  if(typeof module==='object'&&module.exports){module.exports={step,prepare,plan,distances,equipment,markBudget};return;}
  const states=new Map();let cache=null,lastRead=-Infinity,subscribed=null;
  const stale=()=>document.documentElement.getAttribute('data-al-extension-stale')==='true';
  const text=(n,v)=>{if(n.tagName==='INPUT'){if(n.value!==v)n.value=v;}else if(n.textContent!==v)n.textContent=v;};
  const style=document.createElement('style');style.textContent=`
    [data-al-auto-forge]{flex:none!important;border:1px solid #667557;background:#152218;padding:7px;display:grid;gap:5px;font:12px system-ui;color:#e5e7d2}
    [data-al-auto-forge] :is(button,input[type="button"]){font:14px system-ui!important;min-height:30px!important;padding:4px!important}
    [data-al-auto-forge] select{font:12px system-ui;color:#e5e7d2;background:#1d3022;max-width:100%;min-width:0}
    [data-al-auto-forge] label{display:flex;justify-content:space-between;gap:4px}
    [data-al-auto-forge] p{height:3.6em;overflow:auto;margin:0!important;font:12px/1.2 system-ui!important}
    html body #game-menu#game-menu#game-menu#game-menu #game-menu-pages [data-al-auto-forge]{min-width:0!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important;grid-template-columns:minmax(0,1fr)!important}
    html body #game-menu#game-menu#game-menu#game-menu #game-menu-pages [data-al-auto-forge] label{display:grid!important;grid-template-columns:54px minmax(0,1fr)!important;min-width:0!important;width:100%!important;font:12px/1.2 system-ui!important}
    html body #game-menu#game-menu#game-menu#game-menu #game-menu-pages [data-al-auto-forge] select{min-width:0!important;width:100%!important;box-sizing:border-box!important;font:12px/1.2 system-ui!important;padding:2px!important;height:24px!important}
    html body #game-menu#game-menu#game-menu#game-menu #game-menu-pages [data-al-auto-forge] :is(button,input[type="button"]){min-width:0!important;width:100%!important;box-sizing:border-box!important;font:14px/1.2 system-ui!important;text-align:center!important;background:#243629!important;color:#e5e7d2!important;border:1px solid #8c9a67!important;cursor:pointer}
    html body #game-menu#game-menu#game-menu#game-menu #game-menu-pages [data-al-auto-forge] p{white-space:normal!important;overflow-wrap:anywhere;min-width:0!important}
  `;document.head.append(style);
  function stop(s,message){s.on=false;s.wait=null;text(s.toggle,'Start Auto Forge');s.oil.disabled=s.temper.disabled=false;if(message)text(s.status,message);}
  function create(root){
    const parent=root.querySelector('.smith-controls');if(!parent)return null;
    const panel=document.createElement('section');panel.setAttribute('data-al-auto-forge','');panel.setAttribute('aria-label','Auto Forge');
    panel.innerHTML='<input type="button" data-al-auto-forge-toggle value="Start Auto Forge"><label>Quench <select aria-label="Auto Forge quench"><option value="oil">Oil (safer)</option><option value="water">Water (keener)</option></select></label><label>Temper <select aria-label="Auto Forge temper"><option value="4">Blue: durability</option><option value="1">Straw: damage</option><option value="2">Brown: balanced</option><option value="3">Purple</option></select></label><p role="status">Manual start for this blank. Final Forge stays manual.</p>';
    parent.prepend(panel);
    const s={root,panel,toggle:panel.querySelector('[data-al-auto-forge-toggle]'),oil:panel.querySelectorAll('select')[0],temper:panel.querySelectorAll('select')[1],status:panel.querySelector('p'),on:false,wait:null,last:0,actions:0,configAt:0};
    s.toggle.addEventListener('click',()=>{
      if(s.on)return stop(s,'Stopped. Native controls remain available.');
      if(stale())return stop(s,'Reload the client before starting.');
      cache=null;s.id=null;s.on=true;s.actions=0;s.last=performance.now();s.oil.disabled=s.temper.disabled=true;text(s.toggle,'Stop Auto Forge');text(s.status,'Checking active blank and native controls…');
    });
    for(const type of ['keydown','keyup','pointerdown','pointerup','mousedown','mouseup','click'])panel.addEventListener(type,e=>e.stopPropagation());
    return s;
  }
  function label(b){const text=b.textContent.trim(),key=b.querySelector('kbd')?.textContent.trim();return key&&text.endsWith(key)?text.slice(0,-key.length).trim():text;}
  function button(root,name){return [...root.querySelectorAll('button')].find(b=>!b.closest('[data-al-auto-forge]')&&new RegExp('^'+name+'\\b').test(label(b)));}
  function issue(s,b,kind,blank){
    if(!b||b.disabled||!b.getClientRects().length)return stop(s,'Paused: required native control is unavailable.');
    if(s.actions>=120)return stop(s,'Paused: action limit reached. Review this blank.');
    s.wait={revision:blank.actions.length,kind,at:performance.now(),acked:false};s.last=performance.now();s.actions++;
    if(typeof b.click==='function')b.click();else b.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    cache=null;
  }
  function update(s,snapshot){
    if(!s.on)return;
    const root=s.root;
    if(stale()||!root.isConnected||!root.getClientRects().length||document.hidden)return stop(s,'Paused: forge is no longer visible.');
    if(document.documentElement.classList.contains('touch-mode'))return stop(s,'Auto Forge requires the desktop shaping view.');
    if(!snapshot?.connected||window.akZoneTransferActive)return stop(s,'Paused: connection changed.');
    const smith=snapshot.frontier?.smithing,b=smith?.blank;
    if(!b||b.unusable||b.material!=='steel'||![1,3,4,5].includes(b.rules))return stop(s,'This mode supports steel shape-and-finish scoring only.');
    if(s.id&&s.id!==b.id)return stop(s,'Stopped: active blank changed.');s.id=b.id;
    if(!Array.isArray(b.actions)||!Array.isArray(b.timings)||b.actions.length!==b.timings.length||b.actions.length>400)return stop(s,'Paused: blank history is unavailable.');
    if(root.querySelector(':scope>button:not([class])'))return stop(s,'Paused: native request needs review. Retry remains manual.');
    if(s.wait){
      if(b.actions.length>s.wait.revision){
        if(b.actions[s.wait.revision]?.[0]!==s.wait.kind)return stop(s,'Paused: unexpected action changed the blank.');
        s.wait=null;s.last=performance.now();text(s.status,'Action confirmed. Planning next step…');return;
      }else{if(performance.now()-s.wait.at>10000)return stop(s,'Paused: no confirmation. No retry was sent.');text(s.status,'Waiting for forge confirmation…');return;}
    }
    if(!window.ak_wsState?.pendingActions)return stop(s,'Paused: request status is unavailable.');
    if(Object.keys(window.ak_wsState.pendingActions).length){text(s.status,'Waiting for existing request…');return;}
    if(performance.now()-s.last<300)return;
    const recipe=snapshot.recipes?.find(r=>r.recipe_id===b.recipe_id),band=recipe?.smithing?.heat||{low:60,high:84,light_loss:5,heavy_loss:10,tap_blow:5};
    const gear=equipment(b,smith,[...root.querySelectorAll('.smith-workshop li')].map(n=>n.textContent.trim()));
    if(gear.error)return stop(s,'Paused: '+gear.error+'.');
    if(![band.low,band.high].every(Number.isFinite)||band.low>=band.high)return stop(s,'Paused: heat band is invalid.');
    s.status.title=gear.estimated?'Estimates from the native displayed preview; hidden drift can change the returned result.':'Uses supplied blank lean and the native displayed preview.';
    const meter=root.querySelector('.smith-heat[role="meter"]'),heat=Number(meter?.getAttribute('aria-valuenow'));
    if(!meter||!Number.isFinite(heat))return stop(s,'Paused: native heat display is missing.');
    const quench=b.actions.some(a=>a[0]==='q'),tempered=b.actions.some(a=>a[0]==='t');
    if(tempered)return stop(s,'Ready for review. Click Forge to finish this item.');
    if(quench){
      const color=Number(s.temper.value),target=root.querySelector('.smith-temper-scale button[data-color="'+color+'"]');
      if(target&&!target.disabled&&meter.hasAttribute('data-centre')){text(s.status,'Tempering on native centre tick');return issue(s,target,'t',b);}
      const bounds={1:[40,50],2:[32,40],3:[26,32],4:[20,26]}[color];
      if(heat<bounds[0]){text(s.status,'Reheating for selected temper');return issue(s,button(root,'Heat'),'h',b);}
      text(s.status,'Waiting for '+s.temper.selectedOptions[0].textContent+' centre tick');return;
    }
    const edges=readEdges(root.querySelector('.smith-surface>svg:not(.smith-motion)'));
    if(!edges)return stop(s,'Paused: shaping surface is not recognized.');
    const model={band,anvil:gear.anvil,forge:gear.forge,lean:gear.lean,hammer:gear.hammer,rank:gear.rank};
    const key=JSON.stringify(model);if(s.key!==key){s.key=key;s.table=prepare(model);}
    const budget=markBudget(b,edges,model);if(!budget)return stop(s,'Paused: strike allowance could not be verified.');
    let p=plan(edges,heat,model,s.table,budget);
    const stressed=edges.filter(e=>e.strain).sort((a,b)=>Math.abs(b.width-b.goal)-Math.abs(a.width-a.goal))[0];
    if(stressed){
      if(heat<band.low||heat>band.high)p={kind:'heat'};
      else{
        const narrow=stressed.width>stressed.goal||(stressed.width===stressed.goal&&stressed.width>2.5);
        p={kind:'strike',zone:stressed.zone,side:stressed.side,strength:0,narrow,ticks:0,landing:clamp(stressed.width+(narrow?-1:1)*step(heat,0,model)/16,0,5)};
      }
    }
    if(p.kind==='unsupported')return stop(s,'Paused: target is outside the supported width grid.');
    if(p.kind==='shaped'){
      if(edges.some(e=>e.strain))return stop(s,'Shape reached, but existing stress needs manual review.');
      const group=root.querySelector('[aria-label="Quench"]'),target=group?.querySelectorAll('button')[s.oil.value==='oil'?0:1];
      if(meter.hasAttribute('data-centre')&&target&&!target.disabled&&!target.hasAttribute('data-warn')){text(s.status,'Quenching on native centre tick');return issue(s,target,'q',b);}
      if(heat<band.low){text(s.status,'Reheating shaped blank for quench');return issue(s,button(root,'Heat'),'h',b);}
      text(s.status,p.approximate?'Keeping small shape error to avoid extra blows. Waiting for quench tick':'Shape complete. Waiting for native quench centre tick');return;
    }
    if(p.kind==='heat'){
      if(heat>band.high){text(s.status,'Cooling naturally into workable heat');return;}
      text(s.status,'Reheating for next stroke');return issue(s,button(root,'Heat'),'h',b);
    }
    const strength=button(root,names[p.strength]),direction=button(root,p.narrow?'Narrow':'Widen'),edge=edges.find(e=>e.zone===p.zone&&e.side===p.side);
    if(!strength||!direction||!edge)return stop(s,'Paused: stroke controls changed.');
    if(strength.getAttribute('aria-pressed')!=='true'){strength.click();s.configAt=performance.now();return;}
    if(direction.getAttribute('aria-pressed')!=='true'){direction.click();s.configAt=performance.now();return;}
    const preview=[...edge.button.parentElement.children].find(n=>n.matches('path[stroke-width="3"]'));
    if(edge.button.querySelector('rect')?.getAttribute('stroke')!=='#d0e2ad'){
      edge.button.focus();
      // Native React derives onMouseEnter from mouseover. Focus alone can change
      // activeElement without delivering selection while the window is inactive.
      edge.button.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,relatedTarget:null}));
      s.configAt=performance.now();return;
    }
    if(p.ticks>0){text(s.status,'Waiting ~'+(p.ticks/4).toFixed(2)+'s for '+names[p.strength]+' landing');return;}
    const d=preview?.getAttribute('d')?.match(/^M([-\d.]+) ([-\d.]+) ([vh])/),landing=d?Math.abs(Number(d[d[3]==='v'?1:2])-(d[3]==='v'?120:112))/14:NaN;
    if(performance.now()-s.configAt<100||!Number.isFinite(landing)||Math.abs(landing-p.landing)>.001){text(s.status,'Waiting for selected preview to update');return;}
    text(s.status,'Striking '+names[p.strength]+' on selected edge');issue(s,edge.button,'s',b);
  }
  function scan(){
    for(const [root,s]of states)if(!root.isConnected||!s.panel.isConnected||stale()){stop(s);s.panel.remove();states.delete(root);}
    if(stale())return;
    for(const root of document.querySelectorAll('#game-menu-pages .smith-practice[data-smith-kind]'))if(!states.has(root)){const s=create(root);if(s)states.set(root,s);}
    const api=window.Browserlands?.state;if(api?.subscribe&&api!==subscribed){subscribed=api;api.subscribe('change',e=>{if(e?.action?.kind==='smith_step'){cache=null;if(e.action.ok===false)for(const s of states.values())if(s.on)stop(s,'Paused: forge request was rejected. Review native message.');}});}
  }
  document.addEventListener('click',e=>{if(!e.isTrusted||e.target.closest?.('[data-al-auto-forge]'))return;for(const s of states.values())if(s.on&&s.root.contains(e.target))stop(s,'Paused for manual forge input.');},true);
  document.addEventListener('keydown',e=>{if(!e.isTrusted||e.target.closest?.('[data-al-auto-forge]'))return;for(const s of states.values())if(s.on&&s.root.getClientRects().length)stop(s,'Paused for manual input.');},true);
  setInterval(()=>{
    if(![...states.values()].some(s=>s.on))return;
    if(!cache||performance.now()-lastRead>=250){try{cache=window.Browserlands?.state?.snapshot?.(['connected','frontier','recipes']);}catch{cache=null;}lastRead=performance.now();}
    for(const s of states.values())update(s,cache);
  },50);
  scan();setInterval(scan,500);
})();
