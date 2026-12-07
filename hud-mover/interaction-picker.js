(() => {
  'use strict';
  // Use the game's target selection and action path; never synthesize F or send actions ourselves.
  const host=document.createElement('div');host.id='al-interaction-picker';host.hidden=true;
  // Native isUIEvent recognizes this marker even for retargeted shadow-DOM events.
  host.className='inst-panel';
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>
    /* Keep the native input marker without inheriting the instrument panel's paint or layout. */
    :host{all:initial!important;position:fixed!important;inset:0!important;display:block!important;z-index:1250!important;pointer-events:none!important;font:13px system-ui!important;color:#edf7ef!important}
    :host([hidden]){display:none!important}
    button{font:inherit;color:inherit;cursor:pointer}
    .box{position:fixed;pointer-events:auto;border:2px solid #8cbdad;background:#92d8b00d;border-radius:4px;padding:0}
    .box span{position:absolute;left:0;bottom:100%;background:#14271fee;padding:2px 5px;white-space:nowrap;border-radius:3px}
    .box.active{border-color:#ffe38a;background:#ffe38a30;box-shadow:0 0 10px #ffe38a88}
    .list{position:fixed;right:18px;top:22%;width:min(260px,35vw);max-height:55vh;overflow:auto;pointer-events:auto;background:#14201ff5;border:1px solid #8cbdad;border-radius:8px;padding:10px;box-shadow:0 5px 24px #0008}
    .list[data-al-move]{translate:var(--al-x,0px) var(--al-y,0px)!important}
    .list[data-al-edit="true"]{cursor:grab!important;touch-action:none;user-select:none;outline:2px dashed #ffd179}
    h3{font-size:14px;margin:0 0 4px}p{font-size:12px;color:#c4d7cc;margin:0 0 8px}
    .row{display:block;width:100%;text-align:left;padding:7px;margin:3px 0;background:#263d34;border:1px solid transparent;border-radius:4px}
    .row.active,.row:focus-visible{border-color:#ffe38a;background:#45523a;color:#ffe9a8}
  </style><div class="boxes"></div><section class="list" aria-label="Nearby usable objects"><h3>Nearby objects</h3><p>Hold Alt · Hover to highlight · Click to use</p><div class="rows"></div></section>`;
  document.body.append(host);
  const boxes=shadow.querySelector('.boxes'),rows=shadow.querySelector('.rows'),entries=new Map();
  shadow.querySelector('.list').id='al-interaction-list';
  let held=false,timer=null,selected='',zone='';
  const typing=node=>!!node?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]');
  function ready(){
    return !document.hidden&&!document.pointerLockElement&&!typing(document.activeElement)&&
      document.documentElement.getAttribute('data-al-extension-stale')!=='true'&&
      document.documentElement.getAttribute('data-al-ui-editing')!=='true'&&
      !window.akZoneTransferActive&&typeof window.frontierStationInteractionReady==='function'&&
      typeof window.reachableFrontierStations==='function'&&typeof window.openTargetedFrontierStation==='function'&&
      !!window.frontierStationInteractionReady();
  }
  function editing(){return document.documentElement.getAttribute('data-al-ui-editing')==='true'&&document.documentElement.getAttribute('data-al-extension-stale')!=='true';}
  function stop(){held=false;clearInterval(timer);timer=null;host.hidden=!editing();entries.clear();boxes.replaceChildren();rows.replaceChildren();selected='';if(editing())shadow.querySelector('p').textContent='Drag to position the nearby-object list. Hold Alt during play to use it.';}
  new MutationObserver(stop).observe(document.documentElement,{attributes:true,attributeFilter:['data-al-ui-editing','data-al-extension-stale']});
  stop();
  function highlight(id){selected=id;for(const [key,e] of entries){e.box.classList.toggle('active',key===id);e.row.classList.toggle('active',key===id);}}
  function projected(row,rect){
    const native=window.STATION_CLICK_BOUNDS?.[row.structure_type],footprint=window.STATION_REACH_BOUNDS?.[row.structure_type];
    // Some native interactables (alchemy bench/rack) expose a reach footprint but
    // no click-height box. Highlight that footprint without inventing world height.
    const fallback=!native&&Array.isArray(footprint);
    const dim=native||(fallback?[footprint[0],footprint[1],0]:null);
    if(!dim||typeof window.projectWorldLabelSafe!=='function')return null;
    const yaw=Number(row.yaw||row.yaw_deg||0)*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw),points=[];
    for(const ix of [-1,1])for(const iy of [-1,1])for(const h of [0,dim[2]]){
      let x=ix*dim[0],y=iy*dim[1];
      if(row.open&&/^(wood|stone)_door$/.test(row.structure_type)){
        const angle=92*Math.PI/180,closed=x;x=(closed+1.4)*Math.cos(angle)-y*Math.sin(angle)-1.4;y=(closed+1.4)*Math.sin(angle)+y*Math.cos(angle);
      }
      const p=window.projectWorldLabelSafe(Number(row.x)+x*c-y*s,Number(row.y)+x*s+y*c,Number(row.z)+h+2);
      if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))points.push({x:rect.left+p.x*rect.width,y:rect.top+p.y*rect.height});
    }
    // A partially clipped box is ambiguous; keep its exact target in the list.
    if(points.length!==8)return null;
    const left=Math.max(rect.left,Math.min(...points.map(p=>p.x))-5),right=Math.min(rect.right,Math.max(...points.map(p=>p.x))+5);
    let top=Math.max(rect.top,Math.min(...points.map(p=>p.y))-5),bottom=Math.min(rect.bottom,Math.max(...points.map(p=>p.y))+5);
    if(fallback)top=Math.max(rect.top,Math.min(top,bottom-36));
    return right>left&&bottom>top?{left,top,width:right-left,height:bottom-top}:null;
  }
  function use(id,event){
    event.preventDefault();event.stopImmediatePropagation();
    if(!held||!event.altKey||event.button!==0)return;
    try{
      if(!ready()||String(window.ak_wsState?.currentZoneId||'')!==zone){stop();return;}
      // Re-read immediately before use: never act on a saved row from a previous zone/tick.
      const row=window.reachableFrontierStations().find(r=>String(r.id)===id);
      if(row){stop();window.openTargetedFrontierStation(row,'alt-picker');document.getElementById('browserlands_canvas')?.focus({preventScroll:true});}
    }catch{stop();}
  }
  function tick(){
    try{
      if(!held||!ready()){stop();return;}
      const canvas=document.getElementById('browserlands_canvas'),rect=canvas?.getBoundingClientRect();
      if(!rect?.width||!rect.height){stop();return;}
      const currentZone=String(window.ak_wsState?.currentZoneId||'');
      if(zone!==currentZone){stop();return;}
      const seen=new Set(),pose=window.ak_wsState?.lastPose||{};
      const stations=window.reachableFrontierStations().slice(0,80);
      for(const [i,station] of stations.entries()){
        const id=String(station.id);seen.add(id);
        let entry=entries.get(id);
        if(!entry){
          const box=document.createElement('button'),row=document.createElement('button'),label=document.createElement('span');
          box.type=row.type='button';box.className='box';row.className='row';box.append(label);box.dataset.id=row.dataset.id=id;
          for(const button of [box,row]){
            button.addEventListener('pointerenter',()=>highlight(id));button.addEventListener('pointerleave',()=>highlight(''));
            button.addEventListener('focus',()=>highlight(id));button.addEventListener('blur',()=>highlight(''));
            button.addEventListener('click',event=>use(id,event));
          }
          boxes.append(box);rows.append(row);entry={box,row,label};entries.set(id,entry);
        }
        const name=String(station.structure_type||'Object').split('_').map(v=>v.charAt(0).toUpperCase()+v.slice(1)).join(' ');
        const distance=Math.hypot(Number(station.x)-Number(pose.posX??pose.x),Number(station.y)-Number(pose.posY??pose.y));
        const text=(i+1)+'. '+name;
        entry.label.textContent=text;entry.box.setAttribute('aria-label',text);
        entry.row.textContent=text+(Number.isFinite(distance)?' · '+distance.toFixed(1)+' m':'');
        entry.row.title=`${name} · ${Number(station.x).toFixed(1)}, ${Number(station.y).toFixed(1)}`;
        // CSS order updates without detaching hovered/focused controls.
        entry.row.style.order=String(i);
        const bounds=projected(station,rect);entry.box.hidden=!bounds;
        if(bounds)for(const [key,value] of Object.entries(bounds))entry.box.style[key]=value+'px';
      }
      for(const [id,entry] of entries)if(!seen.has(id)){entry.box.remove();entry.row.remove();entries.delete(id);if(selected===id)highlight('');}
      rows.style.cssText='display:flex;flex-direction:column';
      shadow.querySelector('p').textContent=stations.length?'Hold Alt · Hover to highlight · Click to use':'No reachable objects nearby';
      host.hidden=false;
    }catch{stop();}
  }
  window.addEventListener('keydown',event=>{
    if(event.key!=='Alt'||event.ctrlKey||event.metaKey||event.getModifierState('AltGraph')||typing(event.composedPath()[0]))return;
    if(held||event.repeat)return;
    try{if(!ready())return;}catch{return;}
    event.preventDefault();event.stopImmediatePropagation();held=true;zone=String(window.ak_wsState?.currentZoneId||'');tick();
    if(held)timer=setInterval(tick,100);
  },true);
  window.addEventListener('keyup',event=>{if(event.key==='Alt'&&held){event.preventDefault();event.stopImmediatePropagation();stop();}},true);
  window.addEventListener('blur',stop);document.addEventListener('visibilitychange',stop);
  // Retargeted shadow events must not also reach the native canvas/use/attack handlers.
  for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','contextmenu','wheel'])host.addEventListener(type,event=>event.stopPropagation());
})();
