(() => {
  'use strict';
  const KEY='asciilands.trackedChest.v1';
  function quantities(raw){
    const out={};
    for(const [id,n] of Object.entries(raw||{}).slice(0,2000))if(/^[a-zA-Z0-9_-]{1,180}$/.test(id)&&Number.isSafeInteger(n)&&n>0)out[id]=n;
    return out;
  }
  function count(items,id){
    return items?.[id]||0;
  }
  function stockLines(chest,pack,id){
    const base=id.replace(/_(cloudy|clear|pure|lucid)$/,'');
    const combined=key=>count(chest,key)+count(pack,key);
    if(!base.startsWith('ink_')||base==='ink_soot')return ['Total: '+combined(id)];
    let total=0;
    const lines=['Cloudy','Clear','Pure','Lucid'].map(grade=>{const n=combined(base+'_'+grade.toLowerCase());total+=n;return grade+': '+n;});
    // Preserve legacy/ungraded stock without guessing which grade it belongs to.
    if(combined(base)){lines.push('Ungraded: '+combined(base));total+=combined(base);}
    lines.push('Total: '+total);
    return lines;
  }
  function recipeLabel(id){
    const special={ink_asterisk_far:'Asterisk ink (cacao)',ink_tildereed_far:'Tildereed ink (heather)',ink_hashfern_far:'Hashfern ink (lichen)',ink_crosswort_far:'Crosswort ink (pear)',ink_ember_wisp:'Ember ink (wisp)'};
    if(special[id])return special[id];
    if(/^(quench_oil|preserving_oil)/.test(id))return (id.startsWith('quench')?'Quench oil':'Preserving oil')+(id.endsWith('_larch')?' (larch)':'');
    return id.slice(4).split('_').map(s=>s.charAt(0).toUpperCase()+s.slice(1)).join(' ')+' ink';
  }
  function valid(row){return row&&typeof row.realm==='string'&&row.realm.length<100&&typeof row.zone==='string'&&row.zone.length<200&&typeof row.id==='string'&&row.id.length<200&&Number.isFinite(row.x)&&Number.isFinite(row.y)&&Number.isFinite(row.seenAt);}
  if(typeof module==='object'&&module.exports){module.exports={quantities,count,stockLines,recipeLabel,valid};return;}
  let records=[];try{records=JSON.parse(localStorage.getItem(KEY)||'[]').filter(valid).slice(-12).map(row=>({...row,items:quantities(row.items)}));}catch{}
  let opened='',lastContents='',saveFailed=false;
  const realm=()=>String(window.BROWSERLANDS_RUNTIME?.realm||'unknown');
  const tracked=()=>records.find(row=>row.realm===realm());
  function save(){try{localStorage.setItem(KEY,JSON.stringify(records));saveFailed=false;}catch{saveFailed=true;}}
  function capture(s,container,structure){
    const raw=s.frontier?.storage?.[s.currentZoneId+':'+container.key];
    if(!raw||typeof raw!=='object')return false;
    const items=quantities(raw),signature=JSON.stringify(items),identity=JSON.stringify([realm(),s.currentZoneId,structure.id,structure.x,structure.y]);
    if(opened===identity&&lastContents===signature)return true;
    const row={realm:realm(),zone:s.currentZoneId,id:structure.id,x:structure.x,y:structure.y,seenAt:Date.now(),items};
    records=records.filter(r=>r.realm!==row.realm);records.push(row);records=records.slice(-12);opened=identity;lastContents=signature;save();return true;
  }
  function tick(){
    const api=window.Browserlands;if(!api?.state?.snapshot)return;
    const tiles=[...document.querySelectorAll('.alch-still-tile')],head=document.getElementById('inventory-container-head'),container=api.ui?.container;
    const active=!!container&&!!head&&head.getClientRects().length>0;
    if(!active&&!tiles.length){opened='';return;}
    const s=api.state.snapshot(['connected','currentZoneId','structures','frontier','inventory']);
    if(!s.connected||window.akZoneTransferActive||document.documentElement.getAttribute('data-al-extension-stale')==='true'){document.querySelectorAll('[data-al-chest-tracker]').forEach(n=>n.remove());opened='';return;}
    const structure=active?s.structures?.find(row=>row.id===container.key&&row.structure_type==='metal_chest'):null;
    if(structure){
      let controls=head.querySelector('[data-al-chest-tracker]');
      if(!controls){controls=document.createElement('span');controls.dataset.alChestTracker='controls';head.append(controls);}
      let button=controls.querySelector('button');
      if(!button){button=document.createElement('button');button.type='button';controls.append(button);}
      const row=tracked(),same=row?.zone===s.currentZoneId&&row.id===structure.id&&row.x===structure.x&&row.y===structure.y;
      button.textContent=same?'Stop tracking':'Track this chest';button.title='Use this metal chest for saved stock counts on the Still. Tracking another chest replaces it.';
      button.disabled=!same&&!Object.hasOwn(s.frontier?.storage||{},s.currentZoneId+':'+container.key);
      button.onclick=event=>{event.preventDefault();event.stopPropagation();if(same){records=records.filter(r=>r.realm!==realm());opened='';save();}else{opened='';capture(s,container,structure);}tick();};
      if(same)capture(s,container,structure);
    }else{head?.querySelector('[data-al-chest-tracker]')?.remove();opened='';}
    const row=tracked(),group=document.querySelector('.alch-still-tiles');
    if(!group)return;
    let status=group.parentElement.querySelector('[data-al-chest-tracker="status"]');
    if(!status){status=document.createElement('div');status.dataset.alChestTracker='status';status.style.cssText='padding:6px 8px;color:#c9d9bd;font:12px system-ui;line-height:1.4';group.before(status);}
    status.textContent=row?'Tracked metal chest · Last seen '+new Date(row.seenAt).toLocaleString('en-CA',{timeZone:'America/Toronto'})+' Toronto · '+row.zone+'. Reopen the chest to refresh.':'Open a metal chest and choose “Track this chest” to show saved stock here.';
    if(saveFailed)status.textContent+=' Saving failed; counts are available this session only.';
    const recipes=s.frontier?.alchemy?.still||{};
    for(const tile of tiles){
      const label=tile.querySelector('b')?.textContent?.trim().toLowerCase();
      const recipe=Object.entries(recipes).find(([id])=>recipeLabel(id).toLowerCase()===label)?.[1];
      let badge=tile.querySelector('[data-al-chest-tracker]');
      if(!badge){badge=document.createElement('small');badge.dataset.alChestTracker='stock';badge.style.cssText='display:block;grid-column:1/-1;color:#d9e9b9;font:10px system-ui;line-height:1.35;font-variant-numeric:tabular-nums;white-space:pre-line;text-align:left;pointer-events:none';tile.append(badge);}
      const id=recipe&&(recipe.item||'ink_soot');
      badge.textContent=row&&id?stockLines(row.items,quantities(s.inventory),id).join('\n'):'Chest: —';
      badge.title='Counts combine last-seen tracked chest stock and current Pack stock. Total includes all grades and any ungraded stock. Reopen the chest to refresh its saved contents.';
    }
  }
  setInterval(()=>{try{tick();}catch{}},750);
})();
