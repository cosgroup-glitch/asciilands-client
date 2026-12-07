(() => {
  'use strict';
  const values=value=>Array.isArray(value)?value:Object.values(value||{});
  const safeKey=key=>!/(token|session|password|secret|profile|owner|email|cookie)/i.test(key);
  function creatureIdentity(row){
    const clean=value=>typeof value==='string'?value.trim().slice(0,80):'';
    const species=clean(row?.species),name=clean(row?.name);
    const meaningful=value=>value&&!/^(unknown|creature|animal|monster)$/i.test(value);
    const label=row?.companion?(meaningful(species)?species.replace(/_/g,' '):'Pet'):meaningful(name)?name:meaningful(species)?species.replace(/_/g,' '):'Unknown creature';
    return {label,species:species||null,name:name||null,visualKind:Number.isFinite(row?.visual_kind)?row.visual_kind:null};
  }
  function hiddenWisp(row){
    const species=String(row?.species||'').trim().toLowerCase();
    return row?.hidden===true&&(species==='wisp'||(!species&&/\bwisp\b/i.test(String(row?.name||''))));
  }
  function isColossus(row){
    if(row?.companion)return false;
    const species=String(row?.species||'').trim();
    return /^cinder[\s_-]+colossus$/i.test(species)||((!species||species==='colossus')&&/^cinder[\s_-]+colossus$/i.test(String(row?.name||'').trim()));
  }
  function radarEligible(row,includeHidden,includeWispRecords){
    return Number(row?.health)>0&&!!position(row)&&(row.hidden!==true||includeHidden)&&(!hiddenWisp(row)||includeWispRecords);
  }
  function position(row){
    const p=row?.pose||row||{},x=p.posX??p.x,y=p.posY??p.y;
    if(x===null||x===undefined||y===null||y===undefined||!Number.isFinite(Number(x))||!Number.isFinite(Number(y)))return null;
    return {x:Number(x),y:Number(y)};
  }
  function schema(value){
    if(value===null)return {type:'null'};
    if(typeof value!=='object')return {type:typeof value};
    const rows=values(value),fields=new Set();
    for(const row of rows.slice(0,100))if(row&&typeof row==='object')for(const key of Object.keys(row))if(safeKey(key))fields.add(key);
    return {type:Array.isArray(value)?'array':'object',count:rows.length,recordFields:[...fields].sort()};
  }
  function group(rows,keyFor){
    const result=new Map();
    for(const row of rows){if(!row||typeof row!=='object')continue;const key=keyFor(row);let entry=result.get(key);if(!entry){entry={type:key,total:0,active:0,hidden:0,withPosition:0};result.set(key,entry);}entry.total++;if(Number(row.health??row.remaining)>0)entry.active++;if(row.hidden===true)entry.hidden++;if(position(row))entry.withPosition++;}
    return [...result.values()].sort((a,b)=>a.type.localeCompare(b.type));
  }
  function buildReport(ws,combat){
    const auth=ws?.authoritativeState||{},nodes=values(auth.resourceNodes),creatures=values(combat?.creatures);
    const categories={};
    for(const key of Object.keys(auth).sort())if(safeKey(key))categories[key]=schema(auth[key]);
    const defs=Object.entries(auth.itemDefs||{}).map(([id,row])=>({id,name:String(row?.name||row?.label||id)}));
    return {
      captured:new Date().toISOString(),area:String(ws?.currentZoneId||''),connected:!!ws?.connected,
      scope:'Current client data only. Definitions describe possible content; they do not prove it is nearby. Creature locations require current-area coordinates. Hidden entries may be stale or inactive. Record-field schemas sample up to 100 entries per category. Credentials and player identities are omitted.',
      categories,
      resourceTypes:group(nodes,row=>[row.kind||'unknown',row.harvest_item||'',row.rare_item?'bonus: '+row.rare_item:''].filter(Boolean).join(' / ')),
      creatureAreaMatches:combat?.zone_id===ws?.currentZoneId,
      creatureTypes:group(creatures,row=>String(row.species||row.name||'unknown')),
      hiddenCreatureDetails:creatures.filter(row=>row.hidden===true).slice(0,1000).map(row=>({id:String(row.id||''),...creatureIdentity(row),position:position(row),health:Number.isFinite(row.health)?row.health:null,visibility:'Not rendered by the game client (hidden flag)',hiddenWispRecord:hiddenWisp(row)})),
      creatureFields:[...new Set(creatures.slice(0,100).flatMap(row=>Object.keys(row).filter(safeKey)))].sort(),
      combatCategories:Object.fromEntries(Object.entries(combat||{}).filter(([key])=>safeKey(key)).map(([key,value])=>[key,schema(value)])),
      itemDefinitions:{total:defs.length,items:defs.slice(0,2000),truncated:defs.length>2000},
      inventory:Object.entries(auth.inventory||{}).map(([item,quantity])=>({item,quantity:Number(quantity)||0})),
      recipeDefinitions:values(auth.recipes).slice(0,1000).map(row=>String(row.id||row.item_id||row.name||'unnamed recipe')),
      constructionTypes:values(auth.constructionDefs).slice(0,1000).map(row=>String(row.id||row.type||row.name||'unnamed construction')),
      structureTypes:group(values(auth.structures),row=>String(row.structure_type||'unknown')),
      frontierCategories:Object.fromEntries(Object.entries(auth.frontier||{}).filter(([key])=>safeKey(key)).map(([key,value])=>[key,schema(value)])),
      floorItemTypes:[...new Set(values(auth.floorItems).map(row=>String(row.item_id||row.item||row.kind||'unknown')))].sort()
    };
  }
  if(typeof module==='object'&&module.exports){module.exports={position,schema,buildReport,creatureIdentity,hiddenWisp,radarEligible,isColossus};return;}
  const root=document.documentElement,ns='http://www.w3.org/2000/svg';
  let markers=null,signature='',next=0,playerLabels=null,playerSignature='';
  function clear(){markers?.remove();markers=null;signature='';root.setAttribute('data-al-creatures-active','false');}
  function clearPlayers(){playerLabels?.remove();playerLabels=null;playerSignature='';}
  function drawPlayers(svg,ws,combat){
    const playerType=window.AsciilandsRadarCatalog?.other('players','Player names');
    if(playerType&&!window.AsciilandsRadarCatalog.allowed(playerType)){clearPlayers();return;}
    const peers=typeof window.minimapPeers==='function'?window.minimapPeers():values(combat?.players).filter(row=>(ws.publicId==null||row.pid!==ws.publicId)&&(ws.playerId==null||row.id!==ws.playerId));
    const players=peers.map(row=>({id:row.slot??row.pid??row.id,name:typeof row.name==='string'?row.name.trim():'',pos:position(row)})).filter(row=>row.name&&row.pos);
    if(!players.length){clearPlayers();return;}
    if(!playerLabels||playerLabels.parentNode!==svg){clearPlayers();playerLabels=document.createElementNS(ns,'g');playerLabels.setAttribute('data-al-player-names','');playerLabels.setAttribute('pointer-events','none');svg.append(playerLabels);}
    const key=JSON.stringify([ws.currentZoneId,ws.zonePlayBounds,players]);if(key===playerSignature)return;playerSignature=key;
    const fragment=document.createDocumentFragment();
    for(const row of players){
      const p=window.minimapLocalPoint(row.pos.x,row.pos.y,ws.zonePlayBounds,{x:0,y:0,width:240,height:240});if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
      const text=document.createElementNS(ns,'text');
      for(const [key,value] of Object.entries({x:p.x,y:p.y-6,'text-anchor':'middle','font-size':5.5,'font-family':'system-ui, sans-serif',fill:'#8ed1dd',stroke:'#171019','stroke-width':1.5,'paint-order':'stroke','pointer-events':'none','data-al-player-name':String(row.id??'')}))text.setAttribute(key,String(value));
      text.textContent=row.name.slice(0,80);fragment.append(text);
    }
    playerLabels.replaceChildren(fragment);
  }
  function tick(){
    if(performance.now()<next)return;next=performance.now()+500;
    if(root.getAttribute('data-al-extension-stale')==='true'||root.getAttribute('data-al-build-paused')==='true'){clear();clearPlayers();return;}
    const ws=window.ak_wsState,combat=window.BrowserlandsCombat?.state?.(),svg=document.getElementById('minimap-svg');
    if(!ws?.connected||window.akZoneTransferActive||combat?.zone_id!==ws.currentZoneId||!svg||typeof window.minimapLocalPoint!=='function'){clear();clearPlayers();return;}
    drawPlayers(svg,ws,combat);
    for(const row of values(combat.creatures))window.AsciilandsRadarCatalog?.animal(row);
    if(root.getAttribute('data-al-creatures-enabled')!=='true'){if(markers)clear();return;}
    const hidden=root.getAttribute('data-al-hidden-creatures')==='true';
    const wispRecords=root.getAttribute('data-al-wisp-records')==='true';
    const rows=values(combat.creatures).filter(row=>radarEligible(row,hidden,wispRecords)&&(!window.AsciilandsRadarCatalog||window.AsciilandsRadarCatalog.allowed(window.AsciilandsRadarCatalog.animal(row))));
    if(!markers||markers.parentNode!==svg){clear();markers=document.createElementNS(ns,'g');markers.setAttribute('data-al-creatures','');markers.setAttribute('pointer-events','none');svg.append(markers);}
    const nextSignature=JSON.stringify([ws.currentZoneId,ws.zonePlayBounds,rows.map(row=>[row.id,creatureIdentity(row),isColossus(row),row.hidden,position(row)])]);
    if(nextSignature===signature)return;signature=nextSignature;
    const fragment=document.createDocumentFragment();
    for(const row of rows){
      const pos=position(row),p=window.minimapLocalPoint(pos.x,pos.y,ws.zonePlayBounds,{x:0,y:0,width:240,height:240});
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
      const marker=document.createElementNS(ns,'path'),identity=creatureIdentity(row);
      const boss=isColossus(row);
      const attrs={d:boss?'M0,-5 L1.5,-1.7 L4.8,-1.5 L2,1 L3,4.5 L0,2.5 L-3,4.5 L-2,1 L-4.8,-1.5 L-1.5,-1.7 Z':'M0,-3.6 L3.3,2.8 L-3.3,2.8 Z',transform:`translate(${p.x} ${p.y})`,fill:row.hidden?'none':boss?'#ff5050':'#ffbc77',stroke:boss?'#ff5050':row.hidden?'#ff70ad':'#382719','stroke-width':1,'data-al-creature':String(row.id||'')};
      if(boss)attrs['data-al-colossus']='true';
      if(row.hidden)attrs['stroke-dasharray']='1.5 1';
      for(const [key,value] of Object.entries(attrs))marker.setAttribute(key,String(value));
      marker.setAttribute('pointer-events','visiblePainted');
      const title=document.createElementNS(ns,'title');
      title.textContent=identity.label+(identity.species&&identity.species!==identity.name?` (${identity.species})`:'')+` · ID: ${String(row.id||'')}`+(row.hidden?' — not rendered by game; coordinates do not confirm presence':'');
      marker.append(title);fragment.append(marker);
      {
        const text=document.createElementNS(ns,'text');
        const textAttrs={x:p.x,y:p.y-6,'text-anchor':'middle','font-size':5.5,'font-family':'system-ui, sans-serif',fill:row.hidden?'#ffd3e5':'#ffe3b7',stroke:'#171019','stroke-width':1.5,'paint-order':'stroke','pointer-events':'none','data-al-creature-label':String(row.id||'')};
        for(const [key,value] of Object.entries(textAttrs))text.setAttribute(key,String(value));
        const label=(hiddenWisp(row)?'Unrendered: ':'')+identity.label;
        text.textContent=label.length>32?label.slice(0,31)+'…':label;
        fragment.append(text);
      }
    }
    markers.replaceChildren(fragment);
    const dynamic=svg.querySelector('[data-map-dynamic]');if(dynamic&&!rows.some(isColossus))svg.insertBefore(markers,dynamic);
    else if(dynamic)svg.append(markers); // Keep the boss star above native wildlife triangles.
    root.setAttribute('data-al-creatures-active','true');
  }
  new MutationObserver(()=>{
    try{root.setAttribute('data-al-game-data',JSON.stringify(buildReport(window.ak_wsState,window.BrowserlandsCombat?.state?.())));}
    catch{root.setAttribute('data-al-game-data',JSON.stringify({error:'Game data is not available yet.'}));}
  }).observe(root,{attributes:true,attributeFilter:['data-al-game-data-request']});
  window.AsciilandsGameData={tick};
})();
