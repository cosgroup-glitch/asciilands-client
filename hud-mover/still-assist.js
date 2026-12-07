(() => {
  'use strict';
  function phasePlan(run,progress){
    const ideal=run?.ideal;
    if(!Array.isArray(ideal)||ideal.length!==2||!ideal.every(Number.isFinite)||ideal[1]<=ideal[0])return {phase:'unknown',until:null};
    return progress<ideal[0]?{phase:'heads',until:ideal[0]-progress}:progress<ideal[1]?{phase:'gold',until:ideal[1]-progress}:{phase:'brown',until:0};
  }
  function measureStep(before,after){
    if(!before||!after||before.id!==after.id||![before.heat,before.cool,before.now_tick,after.heat,after.now_tick].every(Number.isFinite)||before.cool!==after.cool||after.now_tick<before.now_tick||after.heat<=0||after.heat>=100)return null;
    const delta=after.heat-before.heat-before.cool*(after.now_tick-before.now_tick)/4;
    return Number.isFinite(delta)&&Math.abs(delta)>=.25&&Math.abs(delta)<=100?delta:null;
  }
  function heatCommand(heat,band,available,model={}){
    if(!Number.isFinite(heat)||!Array.isArray(band)||band.length!==2||!band.every(Number.isFinite)||band[0]>=band[1])return null;
    const [low,high]=band,steps=model.steps||{},rate=model.cool;
    if(heat>high){
      const natural=Number.isFinite(rate)&&rate<0?(heat-high)/-rate:Infinity;
      const amount=steps.c,landing=heat+amount;
      // Prefer a short natural recovery, and never cool below the band.
      return natural>1.5&&available.includes('c')&&Number.isFinite(amount)&&amount<0&&landing>=low+.25&&landing<=high-.25?'c':null;
    }
    if(heat>low+.25)return null;
    const fitting=available.filter(x=>x!=='c'&&Number.isFinite(steps[x])&&steps[x]>0&&heat+steps[x]<=high-.5);
    if(fitting.length)return fitting.sort((a,b)=>steps[b]-steps[a])[0];
    // First sample uses the smallest available native stoke only once. Never replace an
    // unsafe measured stroke with an unmeasured larger one.
    if(heat<low&&!Object.keys(steps).some(k=>k!=='c'&&steps[k]>0))return ['h3','h2','h'].find(x=>available.includes(x)&&!Number.isFinite(steps[x]))||null;
    return null;
  }
  if(typeof module==='object'&&module.exports){module.exports={phasePlan,heatCommand,measureStep};return;}
  const names={h:'Stoke',h2:'Half stoke',h3:'Small stoke',c:'Cool'},states=new Map();
  let observed=null,cachedSnapshot=null,lastSnapshot=0;
  const stale=()=>document.documentElement.getAttribute('data-al-extension-stale')==='true';
  const style=document.createElement('style');style.textContent=`
    [data-al-still-simple] .smith-work{justify-content:flex-start!important;align-content:start!important}
    [data-al-still-simple] .smith-work>.alchemy-stage{position:relative;min-height:310px!important;height:auto!important;flex:none!important;align-self:start!important;margin-top:0!important}
    [data-al-still-simple] .smith-work>.alchemy-stage>canvas{visibility:hidden!important}
    [data-al-still-dashboard]{position:relative;z-index:2;box-sizing:border-box;width:100%;padding:8px 12px;background:#102017;color:#e8edda;font:15px system-ui;text-align:left}
    [data-al-still-simple] [data-al-still-dashboard]{position:absolute;inset:0;overflow:auto}
    [data-al-still-dashboard] strong{display:block;font-size:26px;line-height:1.3;margin-bottom:8px}
    [data-al-still-dashboard][data-phase="gold"] strong{color:#ffe078}
    [data-al-still-dashboard][data-phase="brown"] strong{color:#ffb58b}
    [data-al-still-dashboard] p{margin:7px 0}
    [data-al-still-dashboard] button{font:inherit;padding:6px 9px;margin:4px 8px 4px 0}
    [data-al-still-measured]{font-size:12px}
    [data-al-still-dashboard] pre{font:11px monospace;white-space:pre-wrap;max-height:100px;overflow:auto}
  `;document.head.append(style);
  const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
  const text=(n,value)=>{if(n.textContent!==value)n.textContent=value;};
  function note(s,message){const line=((performance.now()-s.start)/1000).toFixed(2)+'s '+message;s.log.push(line);if(s.log.length>120)s.log.shift();text(s.notes,s.log.slice(-30).join('\n'));}
  function stop(s,message){s.auto=false;s.waiting=null;text(s.autoButton,'Enable auto heat');if(message)note(s,message);}
  function restore(s){for(const [canvas,record]of s.canvases){if(canvas.getContext===record.wrapped){if(record.own)Object.defineProperty(canvas,'getContext',record.own);else delete canvas.getContext;}}s.canvases.clear();}
  function drawing(root,s){
    if(!s.simple){restore(s);return;}
    for(const canvas of root.querySelectorAll('.smith-work>.alchemy-stage>canvas')){
      if(s.canvases.has(canvas))continue;
      const original=canvas.getContext,own=Object.getOwnPropertyDescriptor(canvas,'getContext'),proxies=new WeakMap();
      const wrapped=function(...args){const ctx=Reflect.apply(original,this,args);if(args[0]!=='2d'||!ctx)return ctx;if(!proxies.has(ctx))proxies.set(ctx,new Proxy(ctx,{get(t,k){if(['clearRect','fillRect','drawImage'].includes(k))return ()=>{};const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;},set(t,k,v){return Reflect.set(t,k,v,t);}}));return proxies.get(ctx);};
      canvas.getContext=wrapped;s.canvases.set(canvas,{wrapped,own});
    }
  }
  function create(root){
    const stage=root.querySelector('.smith-work>.alchemy-stage');if(!stage)return null;
    const panel=node('section');panel.setAttribute('data-al-still-dashboard','');
    const title=node('strong','Waiting for still data'),heat=node('p'),measured=node('p'),count=node('p'),cue=node('p'),status=node('p'),autoButton=node('button','Disable auto heat'),cutButton=node('button','Enable auto catch/stop'),viewButton=node('button','Show still artwork'),details=node('details'),summary=node('summary','Timing notes'),notes=node('pre');
    measured.setAttribute('data-al-still-measured','');
    autoButton.type=cutButton.type=viewButton.type='button';details.append(summary,notes);panel.append(title,heat,measured,count,cue,status,autoButton,cutButton,viewButton,details);stage.append(panel);
    const s={panel,title,heat,measured,count,cue,status,autoButton,cutButton,viewButton,notes,log:[],start:performance.now(),simple:true,auto:true,autoCut:false,waiting:null,canvases:new Map(),lastAction:0,run:null,lastPhase:'',lastCount:null,steps:{},currentRun:null};
    autoButton.onclick=()=>{if(s.auto)stop(s,'Auto heat disabled');else if(!stale()&&s.run){s.auto=true;s.waiting=null;text(autoButton,'Disable auto heat');note(s,'Auto heat enabled for this run');}};
    cutButton.onclick=()=>{s.autoCut=!s.autoCut;text(cutButton,s.autoCut?'Disable auto catch/stop':'Enable auto catch/stop');note(s,'Auto catch/stop '+(s.autoCut?'enabled':'disabled'));};
    viewButton.onclick=()=>{s.simple=!s.simple;root.toggleAttribute('data-al-still-simple',s.simple);text(viewButton,s.simple?'Show still artwork':'Use simple view');drawing(root,s);};
    root.setAttribute('data-al-still-simple','');drawing(root,s);return s;
  }
  function refresh(){
    const candidates=[...document.querySelectorAll('#game-menu-pages .alchemy-screen[aria-label="Still"]')].filter(r=>r.querySelector('.alch-still-catch')&&r.getClientRects().length);
    for(const [root,s]of states)if(stale()||!candidates.includes(root)){stop(s);restore(s);root.removeAttribute('data-al-still-simple');s.panel.remove();states.delete(root);}
    if(document.hidden){for(const s of states.values())if(s.auto)stop(s,'Auto heat paused: game hidden');return;}
    if(stale())return;
    if(!candidates.length)return;
    if(performance.now()-lastSnapshot>=250||!cachedSnapshot){cachedSnapshot=window.Browserlands?.state?.snapshot?.(['connected','frontier']);lastSnapshot=performance.now();}
    const snapshot=cachedSnapshot,alchemy=snapshot?.frontier?.alchemy,base=alchemy?.run;
    for(const root of candidates){
      let s=states.get(root);if(!s){s=create(root);if(!s)continue;states.set(root,s);}
      drawing(root,s);
      const run=observed?.id===base?.id&&(observed.tick>base.tick||observed.tick===base.tick&&observed.now_tick>base.now_tick)?observed:base;
      if(!run||!snapshot.connected){stop(s);text(s.status,'Waiting for connected still data');continue;}
      if(s.run!==run.id){s.waiting=null;s.auto=true;text(s.autoButton,'Disable auto heat');s.run=run.id;s.start=performance.now();s.log=[];s.lastPhase='';s.lastCount=null;s.steps={};s.currentRun=null;s.lastAction=-Infinity;note(s,'Run observed; auto heat enabled');}
      s.currentRun={id:run.id,heat:run.heat,cool:run.cool,now_tick:run.now_tick,tick:run.tick};
      if(s.waiting?.kind==='heat'&&s.waiting.acked&&!s.waiting.measured&&run.now_tick>=s.waiting.before.now_tick){
        const delta=s.waiting.contaminated?null:measureStep(s.waiting.before,s.currentRun),command=s.waiting.command;
        if(delta!==null&&((command==='c'&&delta<0)||(command!=='c'&&delta>0))){s.steps[command]=delta;note(s,'Measured '+names[command]+' '+(delta>0?'+':'')+delta.toFixed(2));}
        if(delta!==null||run.tick>s.waiting.before.tick)s.waiting.measured=true;
      }
      const meter=root.querySelector('.alch-heat .smith-heat[role="meter"]'),needle=meter?.querySelector('i');
      const heat=needle?Number.parseFloat(needle.style.left):NaN;
      const progress=Number(root.querySelector('.alch-drip[role="meter"]')?.getAttribute('aria-valuenow'));
      const cuts=Array.isArray(run.cuts)?run.cuts:[],over=!!root.querySelector('.alch-drip[data-over]')||cuts.length>=2;
      const plan=phasePlan(run,progress),catching=cuts.length===1;
      const phaseLabel={heads:'Grey/white drops — wait',gold:catching?'GOLD — collecting':'GOLD — press Space to catch',brown:catching?'BROWN — press Space to stop':'Brown drops',unknown:'Drop phase unavailable'}[plan.phase];
      text(s.title,over?'Run ended — use Collect':phaseLabel);s.panel.dataset.phase=plan.phase;
      text(s.heat,'Heat '+(Number.isFinite(heat)?heat.toFixed(1)+'%':'unavailable')+(Array.isArray(run.band)?' | target '+run.band.join('–')+'%':' | band hidden'));
      text(s.measured,Object.keys(s.steps).length?'Measured: '+Object.entries(s.steps).map(([k,v])=>names[k]+' '+(v>0?'+':'')+v.toFixed(1)).join(' | '):'Learning heat steps from confirmed actions');
      text(s.count,'Drip count: '+(Number.isFinite(progress)?progress:'?')+' | '+(catching?'Collecting':cuts.length>=2?'Stopped':'Not collecting'));
      const distance=plan.until,flow=run.dripping&&!over;
      text(s.cue,over?'Collection controls remain manual':distance===null?'No reliable advance warning supplied':plan.phase==='brown'?'Brown has started':(plan.phase==='heads'?'Gold':'Brown')+' in '+distance+' drip ticks'+(flow?' (~'+(distance/4).toFixed(2)+'s at current flow)':' — countdown paused'));
      if(plan.phase!==s.lastPhase){note(s,'Phase '+plan.phase+'; heat '+heat+'; drip '+progress);s.lastPhase=plan.phase;}
      if(cuts.length!==s.lastCount){note(s,'Observed cuts '+cuts.length+'; drip '+progress);s.lastCount=cuts.length;}
      if(over){stop(s);s.autoButton.disabled=true;}else s.autoButton.disabled=!Array.isArray(run.band)||!Number.isFinite(heat);
      if(s.waiting?.acked&&(s.waiting.kind==='cut'?cuts.length>s.waiting.cuts:s.waiting.measured&&Number.isFinite(heat)&&Math.abs(heat-s.waiting.heat)>.01)&&performance.now()-s.lastAction>=350)s.waiting=null;
      // Keep the chosen mode on through delayed replies; never repeat an unconfirmed operation.
      const delayed=s.waiting&&performance.now()-s.waiting.at>2000;
      text(s.status,(s.waiting?(delayed?'Waiting for delayed still confirmation':'Awaiting still confirmation'):'Auto heat '+(s.auto?'on':'off'))+' | '+(s.autoCut?'Auto catch/stop on':'Collection manual'));
      s.cutButton.disabled=over||plan.phase==='unknown';
      if(s.waiting||over||performance.now()-s.lastAction<250||!root.getClientRects().length)continue;
      const catchButton=root.querySelector('.alch-still-catch');
      if(s.autoCut&&catchButton&&!catchButton.disabled&&((plan.phase==='gold'&&cuts.length===0)||(plan.phase==='brown'&&cuts.length===1))){s.waiting={at:performance.now(),kind:'cut',cuts:cuts.length,acked:false};s.lastAction=performance.now();note(s,'Auto '+(cuts.length?'stop at brown':'catch at gold')+'; drip '+progress);catchButton.click();continue;}
      if(!s.auto)continue;
      const command=heatCommand(heat,run.band,alchemy.stokes||[],{steps:s.steps,cool:run.cool}),buttons=[...root.querySelectorAll('[aria-label="Fire"] button')];
      const button=buttons.find(b=>b.textContent.replace(/[RF]\s*$/,'').trim()===names[command]);
      if(command&&button&&!button.disabled){s.waiting={at:performance.now(),kind:'heat',heat,acked:false,command,before:{...s.currentRun},measured:false};s.lastAction=performance.now();note(s,'Auto '+names[command]+'; heat '+heat);button.click();}
      drawing(root,s);
    }
  }
  window.addEventListener('browserlands-alchemy',event=>{
    const ack=event.detail;
    if(ack?.ok&&ack.look?.run){observed=ack.look.run;}

  });
  // Observe manual cuts without preventing input or issuing collection actions.
  document.addEventListener('keydown',e=>{if(e.isTrusted&&e.code==='Space'&&!e.repeat)for(const [root,s]of states)if(root.getClientRects().length)note(s,'Manual Space; '+s.count.textContent);},true);
  document.addEventListener('click',e=>{if(e.isTrusted&&e.target.closest?.('.alch-still-catch'))for(const [root,s]of states)if(root.contains(e.target))note(s,'Manual catch/stop; '+s.count.textContent);},true);
  document.addEventListener('click',e=>{
    if(!e.isTrusted)return;
    const button=e.target.closest?.('[aria-label="Fire"] button');if(!button)return;
    for(const [root,s]of states)if(root.contains(button)){
      const command=Object.keys(names).find(k=>button.textContent.replace(/[RF]\s*$/,'').trim()===names[k]);
      if(s.waiting){s.waiting.contaminated=true;continue;}
      if(command&&s.currentRun){s.waiting={at:performance.now(),kind:'heat',heat:Number.parseFloat(root.querySelector('.smith-heat i')?.style.left),acked:false,command,before:{...s.currentRun},measured:false};s.lastAction=performance.now();note(s,'Manual '+names[command]);}
    }
  },true);
  let subscribed=null;
  function subscribe(){const api=window.Browserlands?.state;if(!api?.subscribe||api===subscribed)return;subscribed=api;api.subscribe('change',event=>{const ack=event?.action;if(ack?.kind!=='still_step')return;cachedSnapshot=null;for(const s of states.values())if(s.waiting){if(ack.ok){s.waiting.acked=true;s.lastAction=performance.now();note(s,'Step confirmed; waiting for updated display');}else{stop(s,'Auto heat stopped: step rejected');s.autoCut=false;text(s.cutButton,'Enable auto catch/stop');}}});}
  setInterval(()=>{subscribe();refresh();},100);subscribe();refresh();
})();
