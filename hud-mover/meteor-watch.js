(() => {
  'use strict';
  const KEY='asciilands.meteorWatch.v1',clean=(s,max=180)=>typeof s==='string'?s.slice(0,max):'';
  const position=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)?{x:p.x,y:p.y}:null;
  const directions=new Set(['north','northeast','east','southeast','south','southwest','west','northwest','here']);
  function fallRecord(notice,context,now){
    const sap=notice?.kind==='sky'&&notice.arrival==='star_sap';
    if(!(sap||['meteorite','meteorite_hint'].includes(notice?.kind))||!clean(notice.key)||!clean(context.realm)||!clean(context.zone)||!Number.isFinite(now)||now<946684800000||now>8640000000000000)return null;
    const local=notice.kind==='meteorite';
    return {key:clean(notice.key),type:sap?'star_sap':'meteorite',realm:clean(context.realm),observerZone:clean(context.zone),receivedAt:now,
      size:['shard','stone','great'].includes(notice.size)?notice.size:'unknown',local,
      direction:directions.has(notice.direction)?notice.direction:'unknown',observer:position(context.pose),
      position:local?position(notice):null,observerZoneName:clean(context.zoneName)};
  }
  function meteor(node,defs={}){
    const fields=['kind','resource_type','harvest_item','item_id','ore_type','material'];
    const values=fields.map(k=>clean(node?.[k]));values.push(clean(defs[node?.harvest_item]?.label));
    return ['shard','stone','great'].includes(node?.meteor_size)||values.some(s=>/(^|[\s_-])(meteorite(?:[\s_-]*crater)?|star[\s_-]*(iron|metal))([\s_-]|$)/i.test(s));
  }
  function resourceType(node,defs={}){
    const values=['kind','resource_type','harvest_item','item_id'].map(k=>clean(node?.[k]));values.push(clean(defs[node?.harvest_item]?.label));
    if(values.some(s=>/^star[ _-]+sap$/i.test(s)))return 'star_sap';
    return meteor(node,defs)?'meteorite':null;
  }
  const resourceLabel=row=>row.type==='star_sap'?'Star Sap':row.size==='unknown'?'Meteorite':row.size+' meteor';
  function depositKey(row){return JSON.stringify([row.realm,row.zone,row.id,row.x,row.y]);}
  function regionLabel(zone,name){return name&&name!==zone?name+' ('+zone+')':zone+' (name unavailable)';}
  function meteorDetails(n){return {crumbleMs:Number.isFinite(n.meteor_crumble_ms)&&n.meteor_crumble_ms>0?n.meteor_crumble_ms:null,digProgress:Number.isFinite(n.dig_progress)?Math.max(0,Math.min(1,n.dig_progress)):null,maxRemaining:Number.isFinite(n.max_remaining)&&n.max_remaining>0?n.max_remaining:null};}
  function crumbleText(row,now){if(!row.crumbleMs)return 'Crumble timer not provided';const s=Math.ceil((row.crumbleMs-now)/1000);if(s<=0)return 'Crumble deadline passed; waiting for updated state';return 'Crumble in '+Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m '+s%60+'s';}
  function sanitize(raw){
    const falls=[],deposits=[],keys=new Set();
    for(const r of Array.isArray(raw?.falls)?raw.falls.slice(-150):[]){
      if(!Number.isFinite(r?.receivedAt)||r.receivedAt<946684800000)continue;
      const next=fallRecord({kind:r.type==='star_sap'?'sky':r.local===true?'meteorite':'meteorite_hint',arrival:r.type==='star_sap'?'star_sap':undefined,key:r.key,size:r.size,direction:r.direction,...(r.local===true?position(r.position):{})},{realm:r.realm,zone:r.observerZone,zoneName:r.observerZoneName,pose:r.observer},r.receivedAt);
      if(next){const key=JSON.stringify([next.realm,next.observerZone,next.key]);if(!keys.has(key)){keys.add(key);falls.push(next);}}
    }
    for(const r of Array.isArray(raw?.deposits)?raw.deposits.slice(-300):[]){
      if(!position(r)||!clean(r.realm)||!clean(r.zone)||!clean(r.id)||!Number.isFinite(r.firstSeen)||!Number.isFinite(r.lastSeen))continue;
      deposits.push({type:r.type==='star_sap'?'star_sap':'meteorite',realm:clean(r.realm),zone:clean(r.zone),zoneName:clean(r.zoneName),id:clean(r.id),...position(r),size:['shard','stone','great'].includes(r.size)?r.size:'unknown',firstSeen:r.firstSeen,lastSeen:r.lastSeen,depleted:r.depleted===true,everAvailable:r.everAvailable===true||r.depleted===false||Number.isFinite(r.alertAt)&&r.alertAt>0?true:r.everAvailable===false?false:null,alertAt:Number.isFinite(r.alertAt)?r.alertAt:null,...meteorDetails({meteor_crumble_ms:r.crumbleMs,dig_progress:r.digProgress,max_remaining:r.maxRemaining})});
    }
    const readAt={};for(const realm of ['na','eu','ap','unknown'])if(Number.isFinite(raw?.readAt?.[realm]))readAt[realm]=raw.readAt[realm];
    return {falls,deposits,readAt};
  }
  function pendingAlerts(book,realm){
    const since=book.readAt?.[realm]||0;
    return [...book.falls.filter(r=>r.realm===realm&&r.receivedAt>since).map(r=>({...r,alertKind:'notice',alertTime:r.receivedAt})),...book.deposits.filter(r=>r.realm===realm&&r.alertAt>since).map(r=>({...r,alertKind:'deposit',alertTime:r.alertAt}))].sort((a,b)=>b.alertTime-a.alertTime);
  }
  function createBook(raw){
    const book=sanitize(raw);
    return {book,notice(n,context,now){
      const row=fallRecord(n,context,now);if(!row||book.falls.some(r=>r.realm===row.realm&&r.observerZone===row.observerZone&&r.key===row.key))return null;
      book.falls.push(row);book.falls=book.falls.slice(-150);return row;
    },scan(nodes,context,defs,now){
      let changed=false;const active=[];
      for(const n of nodes.slice(0,20000)){
        const type=resourceType(n,defs);
        if(!type||!position(n)||!clean(n.id)||!Number.isFinite(n.remaining))continue;
        const entry={type,realm:context.realm,zone:context.zone,zoneName:clean(context.zoneName),id:n.id,...position(n)},details=meteorDetails(n),key=depositKey(entry),old=book.deposits.find(r=>depositKey(r)===key),depleted=n.remaining<=0;
        if(n.remaining>0)active.push({...entry,size:n.meteor_size||'unknown',remaining:n.remaining,...details});
        if(!old){book.deposits.push({...entry,size:n.meteor_size||'unknown',firstSeen:now,lastSeen:now,depleted,everAvailable:!depleted,alertAt:depleted?null:now,...details});changed=true;}
        else {
          if(!depleted&&old.everAvailable!==true){old.everAvailable=true;changed=true;}
          if(!depleted&&!old.alertAt){old.alertAt=now;changed=true;}
          if(old.type!==type||old.depleted!==depleted||now-old.lastSeen>=30000||old.crumbleMs!==details.crumbleMs||old.digProgress!==details.digProgress){old.type=type;old.lastSeen=now;old.depleted=depleted;old.size=n.meteor_size||'unknown';Object.assign(old,details);changed=true;}
        }
      }
      book.deposits=book.deposits.slice(-300);return {active,changed};
    }};
  }
  function distance(node,pose){return position(pose)?Math.hypot(node.x-pose.x,node.y-pose.y):null;}
  function age(ms,now){const sec=Math.max(0,Math.floor((now-ms)/1000));return sec<60?sec+'s':sec<3600?Math.floor(sec/60)+'m':Math.floor(sec/3600)+'h '+Math.floor(sec%3600/60)+'m';}
  if(typeof module==='object'&&module.exports){module.exports={fallRecord,meteor,resourceType,depositKey,sanitize,createBook,distance,pendingAlerts,regionLabel,crumbleText};return;}
  let initial;try{initial=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{}
  const notebook=createBook(initial),attached=new WeakSet();let selected='',selectedSaved=false,active=[],saveFailed=false,signature='',lastRealm='';
  const root=document.documentElement,host=document.createElement('div');host.id='al-meteor-watch';host.style.cssText='position:fixed;right:156px;bottom:17px;z-index:2147483646;pointer-events:auto';
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>:host{font:13px system-ui;color:#ece4ff}*{box-sizing:border-box}[hidden]{display:none!important}button{font:inherit;background:#30263f;color:inherit;border:1px solid #a183bf;border-radius:5px;padding:6px 9px;cursor:pointer}button:focus-visible{outline:2px solid #ffd774}#toggle{width:36px;height:36px;padding:0;font-size:22px;position:relative}#unread{position:absolute;right:-7px;top:-8px;font:11px system-ui;border-radius:10px;background:#e9c96f;color:#21192e;padding:1px 4px}section{position:fixed;right:12px;bottom:64px;width:min(430px,calc(100vw - 24px));max-height:calc(100vh - 90px);overflow:auto;padding:14px;background:#191522;border:1px solid #a183bf;border-radius:9px;box-shadow:0 8px 30px #0009}header{display:flex;align-items:center;gap:8px}header strong{font-size:17px;flex:1}h3{font-size:13px;color:#d8bbff;margin:17px 0 7px}p{font-size:12px;line-height:1.5;color:#bcb0cc;margin:7px 0}ul{list-style:none;padding:0;margin:0}li{border-top:1px solid #49394f;padding:9px 0;line-height:1.5;overflow-wrap:anywhere}li small{display:block;color:#c5b8d5;font-size:11px}li button{margin-top:5px}#banner{position:fixed;right:12px;bottom:64px;max-width:min(360px,calc(100vw - 24px));padding:12px;background:#30213f;border:1px solid #c49bea;box-shadow:0 6px 24px #0009;text-align:left}#health{color:#e9c96f}#banner{top:70px;bottom:auto;left:50%;right:auto;transform:translateX(-50%);width:min(520px,calc(100vw - 24px));max-width:none;font-size:14px;line-height:1.6;white-space:pre-line;border:2px solid #ffdc7e;background:#30213ff5}#toggle.attention{border:2px solid #ffdc7e;box-shadow:0 0 14px #e8b95b;animation:meteor-attention 1.5s ease-in-out infinite}@keyframes meteor-attention{50%{box-shadow:0 0 24px #ffdc7e}}@media(prefers-reduced-motion:reduce){#toggle.attention{animation:none}}</style>
  <button id="toggle" type="button" title="Meteor & Star Sap watch" aria-label="Meteor & Star Sap watch" aria-expanded="false">★<span id="unread" hidden></span></button><button id="banner" type="button" aria-live="polite" hidden></button>
  <section id="panel" role="dialog" aria-label="Meteor watch" hidden><header><strong>Meteor & Star Sap watch</strong><button id="close" type="button" aria-label="Close meteor watch">✕</button></header><p>Fall clues stay here after the game notice disappears. Times are when this client received them, not a forecast.</p><p id="health" role="status"></p><h3>Loaded deposits · current region</h3><p id="guidance"></p><ul id="loaded"></ul><h3>Arrival notices · this realm</h3><ul id="falls"></ul><h3>Saved deposit sightings · this realm</h3><ul id="saved"></ul><details id="empty-history" hidden><summary>Unverified empty records</summary><p>These entries were empty when checked. They are not verified past meteor sightings and are not navigation targets.</p><ul id="empty"></ul></details><details><summary>Meteor sizes and timers</summary><p>Sizes: shard, stone and great. Small shards have more limited arrival notices. A supplied crumble timer is the deadline of an existing meteor, not the next fall. Mining can exhaust it earlier. Current-piece digging progress is not a spawn countdown. No reliable next-fall timestamp was found in the inspected public data.</p></details><p>Directions are from your location when the notice arrived. A distant clue does not identify a destination region. Saved deposits may be mined out. No next-fall countdown is known.</p></section>`;
  document.body.append(host);
  const el=id=>shadow.getElementById(id),panel=el('panel');
  el('toggle').hidden=true;
  const notificationSettings=document.createElement('div');notificationSettings.setAttribute('data-al-notification-settings','');notificationSettings.hidden=true;
  const notificationOpen=document.createElement('button'),notificationStatus=document.createElement('p');notificationOpen.type='button';notificationOpen.textContent='Meteor & Star Sap history';notificationStatus.setAttribute('role','status');
  notificationSettings.append(notificationOpen,notificationStatus);document.body.append(notificationSettings);
  notificationOpen.onclick=()=>{if(root.getAttribute('data-al-extension-stale')==='true')return;window.AsciilandsSettings?.close?.();window.BrowserlandsMenu?.close?.();open();};
  const realm=()=>clean(window.BROWSERLANDS_RUNTIME?.realm)||'unknown';
  function regionName(zone){
    if(!zone)return '';
    const ws=window.ak_wsState;
    if(zone===ws?.currentZoneId&&clean(ws.currentZoneName))return clean(ws.currentZoneName);
    try{const name=clean(window.zoneDisplayName?.(zone,''));if(name&&name!==zone&&name!=='Unknown Zone')return name;}catch{}
    return '';
  }
  const region=(zone,savedName='')=>regionLabel(zone,regionName(zone)||savedName);
  function context(){const ws=window.ak_wsState;return {realm:realm(),zone:clean(ws?.currentZoneId),zoneName:regionName(ws?.currentZoneId),pose:position({x:ws?.lastPose?.posX??ws?.lastPose?.x,y:ws?.lastPose?.posY??ws?.lastPose?.y})};}
  function serverClock(){
    try{const now=window.BrowserlandsCombat?.serverNow?.();if(Number.isFinite(now)&&now>0)return {now,label:'server clock'};}catch{}
    const c=window.akWorldClock;if(Number.isFinite(c?.clock?.server_time_ms)&&Number.isFinite(c.at))return {now:c.clock.server_time_ms+performance.now()-c.at,label:'server clock'};
    return {now:Date.now(),label:'local clock estimate'};
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(notebook.book));saveFailed=false;}catch{saveFailed=true;}}
  function acknowledge(){notebook.book.readAt[realm()]=Date.now();save();}
  function open(){panel.hidden=false;el('banner').hidden=true;acknowledge();el('toggle').setAttribute('aria-expanded','true');document.exitPointerLock?.();signature='';render();}
  el('toggle').onclick=()=>{if(panel.hidden)open();else close();};
  function close(){panel.hidden=true;el('toggle').setAttribute('aria-expanded','false');document.getElementById('browserlands_canvas')?.focus?.({preventScroll:true});}
  el('close').onclick=close;el('banner').onclick=open;
  host.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
  for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','keydown','keyup','wheel','contextmenu'])host.addEventListener(type,e=>e.stopPropagation());
  const nativeUI=window.isUIEvent;
  if(typeof nativeUI==='function')window.isUIEvent=function(e){if(e?.composedPath?.().includes(host)||host.contains(e?.target))return true;return nativeUI.apply(this,arguments);};
  function attach(){
    const socket=window.ak_wsState?.socket;if(!socket||attached.has(socket))return;attached.add(socket);
    socket.addEventListener('message',event=>{
      if(root.getAttribute('data-al-extension-stale')==='true'||window.ak_wsState?.socket!==socket||window.akZoneTransferActive||typeof event.data!=='string'||event.data.length>1000000||!event.data.includes('world_notices'))return;
      try{
        const msg=JSON.parse(event.data),ctx=context();
        if(msg.type!=='state_delta'||!ctx.zone||msg.zone_id&&msg.zone_id!==ctx.zone||!Array.isArray(msg.world_notices))return;
        let latest;
        for(const notice of msg.world_notices.slice(0,100)){const row=notebook.notice(notice,ctx,Date.now());if(row)latest=row;}
        if(latest){if(!panel.hidden)acknowledge();else save();signature='';render();}
      }catch{/* Only selected notice fields are retained. No payloads or identities. */}
    });
  }
  function item(list,title,detail){const li=document.createElement('li'),strong=document.createElement('strong'),small=document.createElement('small');strong.textContent=title;small.textContent=detail;li.append(strong,small);list.append(li);return li;}
  const time=t=>new Date(t).toLocaleString('en-CA',{timeZone:'America/Toronto'})+' Toronto';
  function marker(){
    document.querySelector('[data-al-meteor-focus]')?.remove();
    const live=active.find(n=>depositKey(n)===selected),target=live||(selectedSaved?notebook.book.deposits.find(n=>depositKey(n)===selected):null),ws=window.ak_wsState,svg=document.getElementById('minimap-svg');
    if(!target||!live&&target.everAvailable!==true||target.realm!==realm()||target.zone!==ws?.currentZoneId||!ws?.connected||ws.travelBusy||ws.loadedZoneId&&ws.loadedZoneId!==target.zone||window.akZoneTransferActive||window.akBuildPlacementActive||!svg||typeof window.minimapLocalPoint!=='function')return;
    const p=window.minimapLocalPoint(target.x,target.y,ws.zonePlayBounds,{x:0,y:0,width:240,height:240});if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y))return;
    const ns='http://www.w3.org/2000/svg',group=document.createElementNS(ns,'g'),ring=document.createElementNS(ns,'circle'),title=document.createElementNS(ns,'title');group.setAttribute('data-al-meteor-focus','');group.setAttribute('pointer-events','none');
    for(const [k,v] of Object.entries({cx:p.x,cy:p.y,r:8,fill:'none',stroke:'#ffe177','stroke-width':2}))ring.setAttribute(k,v);
    title.textContent=(live?'Selected ':'Last-seen ')+(target.type==='star_sap'?'Star Sap site':'Star Iron deposit')+(live?'':target.depleted?' (observed depleted)':' (availability unknown)');
    if(!live){
      ring.setAttribute('stroke-dasharray','3 2');
      const label=document.createElementNS(ns,'text');label.setAttribute('x',p.x);label.setAttribute('y',p.y-12);label.setAttribute('text-anchor','middle');label.setAttribute('fill','#ffe177');label.setAttribute('stroke','#17121f');label.setAttribute('stroke-width','2');label.setAttribute('paint-order','stroke');label.setAttribute('font-size','8');label.textContent='Last seen';group.append(label);
    }
    group.append(title,ring);svg.append(group);
  }
  function render(){
    const pending=pendingAlerts(notebook.book,realm()),latest=pending[0];
    el('unread').textContent=String(pending.length);el('unread').hidden=!pending.length;
    el('toggle').classList.toggle('attention',pending.length>0);
    el('toggle').hidden=!pending.length;
    const notificationText=pending.length?pending.length+' unread sighting'+(pending.length===1?'':'s'):'No unread sightings. The star will appear when a new event is observed.';
    if(notificationStatus.textContent!==notificationText)notificationStatus.textContent=notificationText;
    el('banner').hidden=!pending.length||!panel.hidden;
    if(latest){
      const name=latest.type==='star_sap'?'Star Sap':'Meteorite / Star Iron';
      const location=latest.alertKind==='deposit'?region(latest.zone,latest.zoneName)+' · '+latest.x.toFixed(1)+', '+latest.y.toFixed(1):latest.local?'Reported in '+region(latest.observerZone,latest.observerZoneName):latest.direction+' · seen from '+region(latest.observerZone,latest.observerZoneName);
      const text=pending.length+' unread sighting'+(pending.length===1?'':'s')+' — '+name+' '+(latest.alertKind==='deposit'?'deposit observed':'arrival notice')+'\n'+location+'\n'+time(latest.alertTime)+' — Click to review';
      if(el('banner').textContent!==text)el('banner').textContent=text;
    }
    if(panel.hidden)return;
    const ctx=context(),now=Date.now(),rows=active.filter(n=>n.realm===ctx.realm&&n.zone===ctx.zone).map(n=>({...n,distance:distance(n,ctx.pose)})).sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity));
    const next=JSON.stringify([ctx.realm,ctx.zone,Math.floor(now/1000),rows,selected,selectedSaved,notebook.book,saveFailed]);if(next===signature)return;signature=next;
    el('health').textContent=saveFailed?'Could not save sightings; new entries are available this session only.':window.ak_wsState?.connected?'Listening for meteor and Star Sap notices · '+ctx.realm+' · '+region(ctx.zone,ctx.zoneName):'Disconnected · showing saved history';
    const savedTarget=selectedSaved?notebook.book.deposits.find(n=>depositKey(n)===selected&&n.realm===ctx.realm&&n.zone===ctx.zone&&n.everAvailable===true):null;
    const savedDistance=savedTarget?distance(savedTarget,ctx.pose):null;
    el('guidance').textContent=savedTarget?'Follow the gold minimap ring to the last-seen location'+(savedDistance===null?'':' · '+Math.round(savedDistance)+' units away')+'. '+(savedTarget.depleted?'It was observed depleted; this marks its old position.':'Availability may have changed.'): 'Choose Highlight for an active deposit, or Show last-seen location in saved sightings. A dashed gold ring marks a historical position, not confirmed loot.';
    const loaded=el('loaded');loaded.replaceChildren();
    for(const n of rows.slice(0,30)){
      const distanceText=n.distance===null?'Distance unavailable':Math.round(n.distance)+' units away';
      const clock=serverClock();
      const extra=n.type==='meteorite'?' · '+crumbleText(n,clock.now)+(n.crumbleMs?' ('+clock.label+')':'')+(n.digProgress===null?'':' · Current piece '+Math.round(n.digProgress*100)+'% mined'):'';
      const li=item(loaded,resourceLabel(n)+' · '+distanceText,'Position '+n.x.toFixed(1)+', '+n.y.toFixed(1)+' · '+Math.round(n.remaining)+(n.maxRemaining?' / '+n.maxRemaining:'')+' remaining'+extra);
      const b=document.createElement('button');b.type='button';b.textContent=selected===depositKey(n)?'Clear highlight':'Highlight on minimap';b.onclick=()=>{selected=selected===depositKey(n)?'':depositKey(n);selectedSaved=false;signature='';marker();render();};li.append(b);
    }
    if(!rows.length)item(loaded,'No active meteor or Star Sap sites in the loaded data.','This does not mean the rest of the world has none.');
    const falls=el('falls');falls.replaceChildren();
    for(const row of notebook.book.falls.filter(r=>r.realm===ctx.realm).slice(-30).reverse()){
      const loc=row.type==='star_sap'?'Star Sap · seen from '+region(row.observerZone,row.observerZoneName):row.local?'Reported in '+region(row.observerZone,row.observerZoneName):'Distant · seen from '+region(row.observerZone,row.observerZoneName);
      const origin=row.observer?' (from '+row.observer.x.toFixed(1)+', '+row.observer.y.toFixed(1)+')':'';
      item(falls,resourceLabel(row)+' · '+row.direction+' · received '+age(row.receivedAt,now)+' ago',loc+origin+' · '+time(row.receivedAt)+(row.position?' · Reported position '+row.position.x.toFixed(1)+', '+row.position.y.toFixed(1):' · Exact landing point not provided'));
    }
    if(!falls.children.length)item(falls,'No meteor or Star Sap notices recorded yet.','Only notices received while this client is running can be captured.');
    const saved=el('saved');saved.replaceChildren();
    for(const row of notebook.book.deposits.filter(r=>r.realm===ctx.realm&&r.everAvailable===true).slice().sort((a,b)=>Number(b.zone===ctx.zone)-Number(a.zone===ctx.zone)||b.lastSeen-a.lastSeen).slice(0,20)){
      const li=item(saved,resourceLabel(row)+' · '+region(row.zone,row.zoneName)+' · '+row.x.toFixed(1)+', '+row.y.toFixed(1),(row.depleted?'Observed depleted':'Last observed available; may have changed')+' · First observed '+time(row.firstSeen)+' · Last observed '+time(row.lastSeen)+' · Observation times, not fall time');
      const b=document.createElement('button');b.type='button';
      b.disabled=row.zone!==ctx.zone||!window.ak_wsState?.connected;
      b.textContent=row.zone!==ctx.zone?'Enter '+(regionName(row.zone)||row.zoneName||row.zone)+' to highlight':selectedSaved&&selected===depositKey(row)?'Clear highlight':'Show last-seen location';
      b.onclick=()=>{selected=selectedSaved&&selected===depositKey(row)?'':depositKey(row);selectedSaved=!!selected;signature='';marker();render();};li.append(b);
    }
    if(!saved.children.length)item(saved,'No deposits verified with material yet.','Empty records alone do not establish a meteor arrival or a visible crater.');
    const empty=el('empty');empty.replaceChildren();
    for(const row of notebook.book.deposits.filter(r=>r.realm===ctx.realm&&r.everAvailable!==true).slice(-20).reverse())item(empty,'Unverified empty record · '+region(row.zone,row.zoneName),'No recorded positive material observation. This does not prove a meteor ever landed here. Last checked '+time(row.lastSeen));
    el('empty-history').hidden=!empty.children.length;
  }
  function tick(){
    const stale=root.getAttribute('data-al-extension-stale')==='true';host.hidden=stale||!!document.body?.classList.contains('camera-capture');
    if(stale){active=[];document.querySelector('[data-al-meteor-focus]')?.remove();return;}
    attach();const ws=window.ak_wsState,ctx=context();
    let namesChanged=false;
    for(const row of notebook.book.deposits.filter(r=>r.realm===ctx.realm&&!r.zoneName)){const name=regionName(row.zone);if(name){row.zoneName=name;namesChanged=true;}}
    for(const row of notebook.book.falls.filter(r=>r.realm===ctx.realm&&!r.observerZoneName)){const name=regionName(row.observerZone);if(name){row.observerZoneName=name;namesChanged=true;}}
    if(namesChanged)save();
    if(lastRealm&&lastRealm!==ctx.realm){selected='';el('banner').hidden=true;}lastRealm=ctx.realm;
    if(ws?.connected&&!ws.travelBusy&&!window.akZoneTransferActive&&ctx.zone&&(!ws.loadedZoneId||ws.loadedZoneId===ctx.zone)){
      const auth=ws.authoritativeState||{},result=notebook.scan(Object.values(auth.resourceNodes||{}),ctx,auth.itemDefs||{},Date.now());active=result.active;if(result.changed){if(!panel.hidden)acknowledge();else save();}
    }else active=[];
    marker();render();
  }
  attach();tick();setInterval(tick,1000);
})();
