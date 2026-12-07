(() => {
  'use strict';
  const targets=typeof module==='object'&&module.exports?require('./radar-catalog.js'):window.AsciilandsRadarCatalog;
  const burl=node=>targets?.redwoodBurl?.(node,typeof window!=='undefined'?window.ak_wsState?.authoritativeState?.itemDefs||{}:{});
  const apple=node=>targets?.apple?.(node,typeof window!=='undefined'?window.ak_wsState?.authoritativeState?.itemDefs||{}:{});
  const mangrove=node=>targets?.mangroveRoot?.(node,typeof window!=='undefined'?window.ak_wsState?.authoritativeState?.itemDefs||{}:{});
  const ochre=node=>targets?.redOchre?.(node,typeof window!=='undefined'?window.ak_wsState?.authoritativeState?.itemDefs||{}:{});
  const heather=node=>targets?.moorHeather?.(node,typeof window!=='undefined'?window.ak_wsState?.authoritativeState?.itemDefs||{}:{});
  const heatherLabel=node=>heather(node)?.observed?'Moor Heather (previously yielded)':heather(node)?.bonus?'Moor Heather (possible)':'Moor Heather';
  const sought=node=>!!burl(node)||!!apple(node)||!!mangrove(node)||!!ochre(node)||!!heather(node);
  const metadataFields=['harvest_item','kind','item','item_id','resource','resource_type','ore_type','material','name'];
  const typePatterns=[{type:'Meteorite',pattern:/(^|[\s_-])(meteorite(?:[\s_-]*crater)?|star[\s_-]*metal)([\s_-]|$)/i},...['Copper','Iron','Emberstone','Tin','Coal','Silver','Gold','Obsidian','Quartz','Jade'].map(type=>({type,pattern:new RegExp('(^|[\\s_-])'+(type==='Emberstone'?'ember[\\s_-]*stone':type)+'([\\s_-]|$)','i')}))];
  const typeCache=new WeakMap();
  // Confirmed by the user from the in-game deposit, scoped to its location.
  const confirmedNodes=[];
  function confirmedType(node,area){
    return confirmedNodes.find(row=>row.area===area&&row.id===String(node?.id)&&Math.abs(row.x-Number(node?.x))<.01&&Math.abs(row.y-Number(node?.y))<.01)?.type||null;
  }
  function plantType(node){
    if(heather(node))return 'Moor Heather';
    if(apple(node))return 'Apple';
    if(burl(node))return 'Redwood Burl';
    if(mangrove(node))return 'Mangrove Root';
    const values=[...metadataFields,'rare_item'].map(key=>String(node?.[key]||''));
    if(values.some(value=>/(^|[\s_-])tilde[\s_-]*reed([\s_-]|$)/i.test(value)))return 'Tildereed';
    if(values.some(value=>/(^|[\s_-])cross[\s_-]*w[oa]rt([\s_-]|$)/i.test(value)))return 'Crosswort';
    return null;
  }
  function typeFromMetadata(node,itemDefs=typeof window!=='undefined'?window.ak_wsState?.authoritativeState?.itemDefs:undefined){
    if(!node||typeof node!=='object')return null;
    const values=metadataFields.map(k=>String(node[k]||''));
    // A generic item ID can have a specific display label (ore_chunk = Iron Ore).
    const definition=itemDefs?.[node.harvest_item];
    if(definition){values.push(String(definition.label||''),String(definition.name||''));}
    const signature=JSON.stringify(values);
    const cached=typeCache.get(node);if(cached?.signature===signature)return cached.type;
    const type=typePatterns.find(row=>values.some(v=>row.pattern.test(v)))?.type||null;
    typeCache.set(node,{signature,type});return type;
  }
  function labelFor(node){
    if(!node || !(Number(node.remaining)>0))return null;
    if(heather(node))return heatherLabel(node);
    if(ochre(node))return ochre(node).observed?'Red Ochre (previously yielded)':ochre(node).bonus?'Red Ochre (possible)':'Red Ochre';
    const plant=plantType(node);if(plant)return plant;
    const type=typeFromMetadata(node);if(type)return type;
    if(['ore','ore_chunk'].includes(node.kind))return 'Ore — type unknown';
    return null;
  }
  // Allow the filtering logic to be checked without launching the game.
  if(typeof module==='object' && module.exports){module.exports={labelFor,typeFromMetadata,plantType,confirmedType};return;}
  const layer=document.createElement('div');
  layer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:1200;overflow:hidden';
  document.body.append(layer);
  const labels=new Map();
  const defaults={'Moor Heather':'#d29cf0','Red Ochre':'#df704e',Apple:'#ff6d73','Redwood Burl':'#ffc071','Mangrove Root':'#77d3bd',Copper:'#edaa62',Iron:'#b8c2d0',Emberstone:'#ff6448',Tin:'#67d6cf',Coal:'#657080',Silver:'#e0e5ff',Gold:'#ffcf4a',Jade:'#b6ff00',Meteorite:'#bd62ff',Tildereed:'#55e879',Crosswort:'#55e879',Unknown:'#c26bff'};
  const defaultColor=type=>Object.hasOwn(defaults,type)?defaults[type]:'#8dcb76';
  let catalog={nodes:[],colors:[]},catalogText='',editor=null;
  const editing=()=>document.documentElement.getAttribute('data-al-ui-editing')==='true';
  function syncCatalog(){
    const text=document.documentElement.getAttribute('data-al-ore-catalog')||'';
    if(text===catalogText)return;
    catalogText=text;
    try{const value=JSON.parse(text);if(Array.isArray(value.nodes)&&Array.isArray(value.colors))catalog=value;}catch{}
  }
  function zoneId(){return String(window.ak_wsState?.currentZoneId||'');}
  function sameNode(record,node){return record.zone===zoneId()&&record.id===String(node.id)&&Math.abs(record.x-Number(node.x))<.01&&Math.abs(record.y-Number(node.y))<.01;}
  function appearance(node){
    const assigned=catalog.nodes.find(r=>sameNode(r,node));
    const type=assigned?.type || confirmedType(node,zoneId()) || (ochre(node)?'Red Ochre':null) || plantType(node) || typeFromMetadata(node) || 'Unknown';
    const color=catalog.colors.find(c=>c.type===type)?.color || defaultColor(type);
    return {type,color};
  }
  function radarInfo(node){return window.AsciilandsRadarCatalog?.resource(node,appearance(node).type,!!labelFor(node));}
  function radarLabel(node){return labelFor(node)||radarInfo(node)?.label||null;}
  function radarLook(node){const look=appearance(node);if(!labelFor(node)){const info=radarInfo(node);if(info)return {type:info.label,color:info.category==='Plants'?'#55e879':info.category==='Rocks'?'#b6bfca':'#75cbd5'};}return look;}
  function closeEditor(){
    const wasOpen=!!editor;editor?.remove();editor=null;
    if(wasOpen)document.getElementById('browserlands_canvas')?.focus?.({preventScroll:true});
  }
  function openEditor(node,event){
    if(!editing())return;
    event.preventDefault();event.stopImmediatePropagation();closeEditor();
    const selected=appearance(node),zone=zoneId();
    editor=document.createElement('div');
    editor.setAttribute('role','dialog');editor.setAttribute('aria-label','Set ore type');
    editor.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;pointer-events:auto';
    const shadow=editor.attachShadow({mode:'closed'});
    shadow.innerHTML=`<style>:host{font:14px system-ui;color:#eee}form{width:min(310px,85vw);padding:16px;background:#191323;border:1px solid #bc86ed;border-radius:10px;box-shadow:0 10px 50px #000b}label{display:block;margin:10px 0}input,button{font:inherit}input[type=text]{width:95%;padding:5px}button{padding:6px 10px;margin-right:6px}p{overflow-wrap:anywhere;color:#c8b6d5;font-size:12px}h3{margin:0}</style><form><h3>Set ore type</h3><p id="identity"></p><label>Type <input id="type" type="text" maxlength="40" list="types" required autocomplete="off"></label><datalist id="types"></datalist><label>Color for this type <input id="color" type="color"></label><p>All nodes you assign this type share its color. Unknown clears this node's assignment.</p><button type="submit">Save</button><button type="button" id="cancel">Cancel</button></form>`;
    const details=document.createElement('details'),summary=document.createElement('summary'),report=document.createElement('textarea');
    summary.textContent='Inspect node data';
    const info={area:zone};
    for(const key of ['id','kind','harvest_item','item','item_id','resource','resource_type','ore_type','material','name','rare_item','remaining','max_remaining','size_tier','x','y','z'])if(node[key]!==undefined)info[key]=node[key];
    const binding=window.ak_biomeAssets?.get(window.ak_wsState?.currentMapRel)?.bindings?.[String(node.id)];
    if(binding!==undefined)info.visual_binding=binding;
    info.detected_type=typeFromMetadata(node)||'No explicit ore type in known fields';
    const harvestDefinition=window.ak_wsState?.authoritativeState?.itemDefs?.[node.harvest_item];
    if(harvestDefinition)info.harvest_item_label=harvestDefinition.label||harvestDefinition.name||'';
    const confirmed=confirmedType(node,zone);if(confirmed)info.user_confirmed_type=confirmed;
    report.readOnly=true;report.value=JSON.stringify(info,null,2);report.rows=9;
    report.style.cssText='width:100%;box-sizing:border-box;font:11px monospace';
    report.setAttribute('aria-label','Node details; select and copy to share');
    const copy=document.createElement('button'),copyStatus=document.createElement('span');
    copy.type='button';copy.textContent='Copy node data';
    copyStatus.setAttribute('role','status');copyStatus.setAttribute('aria-live','polite');
    copy.addEventListener('click',async()=>{
      try{
        await navigator.clipboard.writeText(report.value);
        copyStatus.textContent='Copied!';
      }catch{
        report.focus();report.select();
        let copied=false;
        try{copied=document.execCommand('copy');}catch{}
        copyStatus.textContent=copied?'Copied!':'Press Ctrl+C to copy the selected data.';
      }
    });
    details.append(summary,report,copy,copyStatus);shadow.querySelector('form').append(details);
    const type=shadow.querySelector('#type'),color=shadow.querySelector('#color');
    type.value=selected.type;color.value=selected.color;
    shadow.querySelector('#identity').textContent=`Area: ${zone}\nNode: ${String(node.id)} · ${Number(node.x).toFixed(1)}, ${Number(node.y).toFixed(1)}`;
    const choices=new Set([...Object.keys(defaults),...catalog.colors.map(c=>c.type)]);
    for(const name of choices){const option=document.createElement('option');option.value=name;shadow.querySelector('#types').append(option);}
    type.addEventListener('input',()=>{const name=type.value.trim();color.value=catalog.colors.find(c=>c.type===name)?.color||defaultColor(name);});
    shadow.querySelector('#cancel').addEventListener('click',closeEditor);
    shadow.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();const name=type.value.trim();if(!name)return;
      // Abort rather than assigning a stale node after an area change.
      if(zone!==zoneId()){closeEditor();return;}
      catalog.nodes=catalog.nodes.filter(r=>!sameNode(r,node));
      if(name!=='Unknown')catalog.nodes.push({zone,id:String(node.id),x:Number(node.x),y:Number(node.y),type:name});
      catalog.colors=catalog.colors.filter(c=>c.type!==name);catalog.colors.push({type:name,color:color.value});
      document.documentElement.setAttribute('data-al-ore-save',JSON.stringify(catalog));
      closeEditor();tick();
    });
    editor.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();closeEditor();}});
    document.body.append(editor);type.focus();type.select();
  }
  let mapDots=null,mapSignature='';
  let nextScan=0,nodes=[],nextMap=0,lastFilters='';
  function status(text){
    if(document.documentElement.getAttribute('data-al-ore-status')!==text)
      document.documentElement.setAttribute('data-al-ore-status',text);
  }
  function clear(){layer.replaceChildren();labels.clear();mapDots?.remove();mapDots=null;mapSignature='';closeEditor();}
  function renderMinimap(ws){
    const svg=document.getElementById('minimap-svg');
    if(!svg || typeof window.minimapLocalPoint!=='function')return;
    const ns='http://www.w3.org/2000/svg';
    if(!mapDots || mapDots.parentNode!==svg){
      mapSignature='';
      mapDots?.remove();mapDots=document.createElementNS(ns,'g');
      mapDots.setAttribute('data-al-ore-dots','');
      mapDots.setAttribute('pointer-events','none');svg.append(mapDots);
    }
    const signature=JSON.stringify([zoneId(),ws.zonePlayBounds,editing(),nodes.map(n=>[n.id,n.x,n.y,radarLabel(n),radarLook(n)])]);
    if(signature===mapSignature)return;
    mapSignature=signature;
    const fragment=document.createDocumentFragment();
    for(const node of nodes){
      const label=radarLabel(node);if(!label)continue;
      if(!Number.isFinite(Number(node.x))||!Number.isFinite(Number(node.y)))continue;
      const p=window.minimapLocalPoint(node.x,node.y,ws.zonePlayBounds,{x:0,y:0,width:240,height:240});
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
      const look=radarLook(node);
      const isPlant=radarInfo(node)?.category==='Plants'||['Tildereed','Crosswort'].includes(look.type);
      const isMeteorite=look.type==='Meteorite';
      const dot=document.createElementNS(ns,isPlant||isMeteorite?'path':'circle');
      const attrs=isMeteorite
        ? {d:'M0,-5 L1.5,-1.7 L4.8,-1.5 L2,1 L3,4.5 L0,2.5 L-3,4.5 L-2,1 L-4.8,-1.5 L-1.5,-1.7 Z',transform:`translate(${p.x} ${p.y})`,fill:look.color,stroke:'#29113e','stroke-width':.8,'data-al-meteorite':String(node.id)}
        : isPlant
        ? {d:'M-2.5,-2.5 L2.5,2.5 M-2.5,2.5 L2.5,-2.5',transform:`translate(${p.x} ${p.y})`,fill:'none',stroke:look.color,'stroke-width':1.6,'stroke-linecap':'round','data-al-plant':look.type}
        : {cx:p.x,cy:p.y,r:editing()?3.3:2.3,fill:look.color,stroke:'#29113e','stroke-width':.65};
      for(const [key,value] of Object.entries({...attrs,'pointer-events':editing()?'all':'none'}))dot.setAttribute(key,String(value));
      dot.style.cursor=editing()?'pointer':'default';
      // Open on press: the game can redraw the minimap before a click releases.
      dot.addEventListener('pointerdown',e=>{if(e.button===0)openEditor(node,e);},true);
      dot.addEventListener('click',e=>{if(editing()){e.preventDefault();e.stopImmediatePropagation();}},true);
      const title=document.createElementNS(ns,'title');title.textContent=`${heather(node)?heatherLabel(node):ochre(node)?.observed?'Red Ochre (previously yielded)':ochre(node)?.bonus?'Red Ochre (possible)':look.type} · ${node.id}${editing()?' · Click to assign type':''}`;dot.append(title);fragment.append(dot);
    }
    mapDots.replaceChildren(fragment);
    // Keep the player's direction arrow readable over deposits.
    const dynamic=svg.querySelector('[data-map-dynamic]');
    if(dynamic)svg.insertBefore(mapDots,dynamic);
  }
  let maxTickMs=0,nextCatalogScan=0;
  function tick(){
    const started=performance.now();
    const root=document.documentElement;
    const buildPaused=root.getAttribute('data-al-build-performance')==='true'&&!!(window.akBuildPlacementActive||window.ak_uiState?.buildOpen);
    if(root.getAttribute('data-al-build-paused')!==String(buildPaused))root.setAttribute('data-al-build-paused',String(buildPaused));
    // Populate the checklist even when resource/plant radar is switched off.
    if(window.AsciilandsRadarCatalog&&!buildPaused&&!window.akZoneTransferActive&&window.ak_wsState?.connected&&performance.now()>=nextCatalogScan&&root.getAttribute('data-al-ore-enabled')!=='true'&&root.getAttribute('data-al-plants-enabled')!=='true'){
      nextCatalogScan=performance.now()+1000;for(const node of Object.values(window.ak_wsState.authoritativeState?.resourceNodes||{}))radarInfo(node);
    }


    try{window.AsciilandsGameData?.tick();}catch{}
    try{render();}catch{clear();status('Markers unavailable: game data or projection changed.');}
    window.AsciilandsRadarCatalog?.flush();
    const elapsed=Math.round(performance.now()-started);maxTickMs=Math.max(maxTickMs,elapsed);
    const loadedPlants=nodes.filter(n=>radarInfo(n)?.category==='Plants'||plantType(n)).length;
    const timing=JSON.stringify({lastTickMs:elapsed,maxTickMs,buildPaused,loadedOreNodes:nodes.length-loadedPlants,loadedPlantNodes:loadedPlants,worldLabels:labels.size});
    if(root.getAttribute('data-al-ore-timing')!==timing)root.setAttribute('data-al-ore-timing',timing);
  }
  function render(){
    const root=document.documentElement;
    if(root.getAttribute('data-al-build-paused')==='true'){
      if(labels.size||mapDots||editor)clear();nodes=[];nextScan=0;nextMap=0;lastFilters='';status('Paused while building');return;
    }
    syncCatalog();
    if(!editing())closeEditor();
    const oreEnabled=root.getAttribute('data-al-ore-enabled')==='true',plantsEnabled=root.getAttribute('data-al-plants-enabled')==='true';
    if(root.getAttribute('data-al-extension-stale')==='true'||(!oreEnabled&&!plantsEnabled)){
      if(labels.size || mapDots)clear();status('Off');return;
    }
    const filters=String(oreEnabled)+String(plantsEnabled);
    if(filters!==lastFilters){lastFilters=filters;nextScan=0;nextMap=0;}
    const ws=window.ak_wsState,canvas=document.getElementById('browserlands_canvas');
    const connected=window.Browserlands?.state.snapshot(['connected']).connected;
    if(!connected || !ws?.loadedMapRel || window.akZoneTransferActive || !canvas){
      clear();nodes=[];nextScan=0;status('Waiting for the current area…');return;
    }
    if(performance.now()>=nextScan){
      nodes=Object.values(ws.authoritativeState?.resourceNodes||{}).filter(n=>{
        const info=radarInfo(n);if(info)return (info.category==='Plants'?plantsEnabled:oreEnabled)&&window.AsciilandsRadarCatalog.allowed(info);
        return labelFor(n)&&(plantType(n)?plantsEnabled:oreEnabled);
      });
      nextScan=performance.now()+500;
    }
    if(performance.now()>=nextMap){renderMinimap(ws);nextMap=performance.now()+500;}
    if(typeof window.ProjectWorldNormX!=='function'||typeof window.ProjectWorldNormY!=='function'||typeof window.ProjectWorldVisible!=='function'){
      layer.replaceChildren();labels.clear();status('Minimap markers on; waiting for world projection…');return;
    }
    const rect=canvas.getBoundingClientRect(),seen=new Set();
    let visible=0;
    const pose=ws.lastPose;
    const worldNodes=pose&&Number.isFinite(Number(pose.posX))&&Number.isFinite(Number(pose.posY))
      ? nodes.filter(n=>(!(radarInfo(n)?.category==='Plants'||plantType(n))||sought(n))&&Math.hypot(Number(n.x)-Number(pose.posX),Number(n.y)-Number(pose.posY))<=120)
      : nodes.filter(n=>!(radarInfo(n)?.category==='Plants'||plantType(n))||sought(n)).slice(0,80);
    worldNodes.sort((a,b)=>Number(sought(b))-Number(sought(a)));
    for(const node of worldNodes){
      if(visible>=80)break;
      const label=radarLabel(node);if(!label)continue;
      const look=radarLook(node);
      const x=Number(node.x),y=Number(node.y),z=Number(node.z)+12;
      if(![x,y,z].every(Number.isFinite)||!window.ProjectWorldVisible(x,y,z))continue;
      const px=Number(window.ProjectWorldNormX(x,y,z)),py=Number(window.ProjectWorldNormY(x,y,z));
      if(!Number.isFinite(px)||!Number.isFinite(py)||px<0||px>1||py<0||py>1)continue;
      const id=String(node.id);seen.add(id);visible++;
      let mark=labels.get(id);
      if(!mark){
        mark=document.createElement('button');mark.type='button';
        mark.style.cssText='position:absolute;transform:translate(-50%,-100%);padding:3px 6px;border:1px solid #e9aa65;border-radius:5px;background:#24180ee8;color:#ffe1ae;font:12px system-ui;white-space:nowrap;box-shadow:0 0 9px #c9784277';
        layer.append(mark);labels.set(id,mark);
        mark.addEventListener('click',e=>{
          const current=window.ak_wsState?.authoritativeState?.resourceNodes?.[id];
          if(current)openEditor(current,e);
        },true);
      }
      const text='◆ '+(heather(node)?heatherLabel(node):ochre(node)?.observed?'Red Ochre (previously yielded)':ochre(node)?.bonus?'Red Ochre (possible)':ochre(node)?'Red Ochre':apple(node)?.observed?(burl(node)?'Redwood Burl / Apple (previously yielded)':'Apple (previously yielded)'):apple(node)?.bonus?(burl(node)?'Redwood Burl / Apple (possible)':'Apple (possible)'):burl(node)?.bonus?'Redwood Burl (possible)':mangrove(node)?.bonus?'Mangrove Root (possible)':look.type==='Unknown'?'Ore — type unknown':look.type);
      if(mark.textContent!==text)mark.textContent=text;
      mark.style.color=look.color;mark.style.borderColor=look.color;
      mark.style.pointerEvents=editing()?'auto':'none';mark.style.cursor=editing()?'pointer':'default';
      mark.title=`Node: ${id}${editing()?' · Click to assign type':''}`;
      mark.style.left=(rect.left+px*rect.width)+'px';mark.style.top=(rect.top+py*rect.height)+'px';
    }
    for(const [id,mark] of labels)if(!seen.has(id)){mark.remove();labels.delete(id);}
    layer.hidden=document.body.classList.contains('game-menu-open');
    status(`${nodes.length} selected resources in loaded area; ${visible} world labels.`);
  }
  setInterval(tick,200);
})();
