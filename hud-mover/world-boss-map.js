(() => {
  'use strict';
  const normalized=value=>String(value||'').trim().replace(/\s+/g,' ').toLowerCase();
  const killTime=row=>row.estimatedKilledAt||row.diedAt||row.receivedAt;
  function timerColor(row,now=Date.now()){
    const hours=Math.max(0,now-Date.parse(killTime(row)))/3600000;
    return hours<6?'#ff5050':hours<8?'#ffd34d':'#55e879';
  }
  function elapsedTimer(row,now=Date.now()){
    const seconds=Math.max(0,Math.floor((now-Date.parse(killTime(row)))/1000));
    if(!Number.isFinite(seconds))return '--:--:--';
    return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  function displayTimer(row,now=Date.now()){
    const elapsed=Math.max(0,now-Date.parse(killTime(row)));
    if(!Number.isFinite(elapsed))return '--:--:--';
    if(elapsed>=8*3600000)return elapsedTimer(row,now);
    const seconds=Math.ceil(((elapsed<6*3600000?6:8)*3600000-elapsed)/1000);
    return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  function deathZones(deaths,nodes){
    const names=new Map(),zones=new Map(),seen=new Set();let unmatched=0;
    for(const node of nodes||[]){const key=normalized(node.name);if(!key)continue;const ids=names.get(key)||new Set();ids.add(String(node.id));names.set(key,ids);}
    for(const row of deaths||[]){
      if(!row||row.boss!=='Cinder Colossus'||seen.has(row.eventId)||!Number.isFinite(Date.parse(killTime(row))))continue;
      seen.add(row.eventId);
      let area=row.area,matchedBy='area ID';
      if(!area){const matches=names.get(normalized(row.areaName));if(matches?.size===1){area=[...matches][0];matchedBy='unique exact area name';}}
      if(!area){unmatched++;continue;}
      const old=zones.get(area),time=Date.parse(killTime(row));
      if(!old)zones.set(area,{latest:row,count:1,matchedBy});
      else{old.count++;if(time>Date.parse(killTime(old.latest))){old.latest=row;old.matchedBy=matchedBy;}}
    }
    return {zones,unmatched};
  }
  function description(entry,now=Date.now()){
    const row=entry.latest,time=killTime(row),minutes=Math.max(0,Math.floor((now-Date.parse(time))/60000));
    return ['Cinder Colossus — recorded death',row.areaName||row.area||'',
      `${row.estimatedKilledAt?'Discord estimate of kill time':row.diedAt?'Server death time':'Notification received'}: ${new Date(time).toLocaleString()}`,
      `Elapsed: ${Math.floor(minutes/60)}h ${minutes%60}m`,`${entry.count} saved kill record${entry.count===1?'':'s'} in this zone.`,
      minutes<360?`Until yellow (might be back): ${displayTimer(row,now)}`:minutes<480?`Until green (8h since kill): ${displayTimer(row,now)}`:'Green timer shows time since the kill.',
      'Colors: under 6h red; 6–8h yellow; 8h+ green (temporary user timing rule).',
      'Respawn timing unknown; this does not indicate a living boss.',`Zone match: ${entry.matchedBy}`].join('\n');
  }
  if(typeof module==='object'&&module.exports){module.exports={deathZones,description,elapsedTimer,displayTimer,timerColor};return;}
  const root=document.documentElement,ns='http://www.w3.org/2000/svg',marked=new Map();
  let next=0;
  function remove(group,state){state.badge.remove();if(state.title&&state.title.textContent===state.modifiedTitle)state.title.textContent=state.originalTitle;marked.delete(group);}
  function clear(){for(const [group,state] of marked)remove(group,state);}
  function tick(){
    if(performance.now()<next)return;next=performance.now()+500;
    if(root.getAttribute('data-al-extension-stale')==='true'||root.getAttribute('data-al-boss-map-enabled')!=='true'){clear();return;}
    const host=document.getElementById('travel-worldmap'),modal=document.getElementById('travel-modal');
    if(!host||modal?.hidden||!host.getClientRects().length)return;
    const groups=host.querySelectorAll('g[data-zone-id]');if(!groups.length){clear();return;}
    let deaths=[];try{deaths=JSON.parse(root.getAttribute('data-al-boss-log')||'[]');}catch{}
    const graph=window.ak_worldGraphState?.data?.nodes||[];
    const {zones,unmatched}=deathZones(deaths,graph),live=new Set();let visible=0;
    for(const group of groups){
      const area=group.getAttribute('data-zone-id'),entry=zones.get(area);
      if(!entry)continue;live.add(group);
      let state=marked.get(group);
      if(!state||state.badge.parentNode!==group){
        if(state)remove(group,state);
        const shape=group.querySelector('polygon,circle');if(!shape)continue;
        let box;try{box=shape.getBBox();}catch{continue;}
        if(!(box.width>0&&box.height>0))continue;
        const size=Math.min(box.width*.12,box.height*.14),cx=box.x+box.width/2,cy=box.y+box.height*.25;
        const badge=document.createElementNS(ns,'g');badge.setAttribute('data-al-boss-map-marker',area);
        const glyph=document.createElementNS(ns,'text');
        for(const [key,value] of Object.entries({x:cx,y:cy,'text-anchor':'middle','dominant-baseline':'central','font-size':size,'font-family':'monospace','font-weight':700,fill:'#ff5050',stroke:'#170708','stroke-width':size*.16,'paint-order':'stroke',textLength:box.width*.78,lengthAdjust:'spacingAndGlyphs','pointer-events':'all','data-al-boss-map-timer':area}))glyph.setAttribute(key,String(value));
        // Map node CSS overrides SVG presentation attributes. Keep timer styling
        // on this glyph so selected/hovered node labels cannot recolor it.
        for(const [key,value] of Object.entries({'font-size':`${size}px`,'font-family':'monospace','font-weight':'700',stroke:'#170708','stroke-width':`${size*.16}px`,'paint-order':'stroke','pointer-events':'all','letter-spacing':'0'}))glyph.style.setProperty(key,value);
        const hover=document.createElementNS(ns,'title');badge.append(glyph,hover);group.append(badge);
        const title=[...group.children].find(child=>child.localName==='title');
        state={badge,glyph,hover,title,originalTitle:title?.textContent||'',modifiedTitle:''};marked.set(group,state);
      }
      const timer=displayTimer(entry.latest);if(state.glyph.textContent!==timer)state.glyph.textContent=timer;
      const color=timerColor(entry.latest);if(state.glyph.getAttribute('fill')!==color)state.glyph.setAttribute('fill',color);
      if(state.glyph.style.getPropertyValue('fill')!==color)state.glyph.style.setProperty('fill',color,'important');
      const text=description(entry);
      if(state.hover.textContent!==text)state.hover.textContent=text;
      if(state.title){const full=state.originalTitle+'\n\n'+text;if(state.title.textContent!==full)state.title.textContent=full;state.modifiedTitle=full;}
      visible++;
    }
    for(const [group,state] of marked)if(!live.has(group)||!group.isConnected)remove(group,state);
    const summary=`${visible} recorded-death zone${visible===1?'':'s'} marked${unmatched?`; ${unmatched} announcement${unmatched===1?'':'s'} need an unambiguous area match`:''}.`;
    if(root.getAttribute('data-al-boss-map-status')!==summary)root.setAttribute('data-al-boss-map-status',summary);
  }
  window.AsciilandsWorldBossMap={tick};
})();
