(() => {
  'use strict';
  const categories=['Rocks','Plants','Ores','Animals','Other'];
  const clean=value=>String(value||'').trim().slice(0,80);
  const pretty=value=>clean(value).replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  function redwoodBurl(node,defs={}){
    if(!node||!(Number(node.remaining)>0))return null;
    const matches=value=>/^redwood[ _-]+burl$/i.test(clean(value));
    const item=value=>matches(value)||matches(defs[value]?.label)||matches(defs[value]?.name);
    if([node.harvest_item,node.item_id,node.item,node.resource_type].some(item))return {bonus:false};
    return item(node.rare_item)?{bonus:true}:null;
  }
  function apple(node,defs={}){
    if(!node||!(Number(node.remaining)>0))return null;
    const matches=value=>/^apples?$/i.test(clean(value));
    const item=value=>matches(value)||matches(defs[value]?.label)||matches(defs[value]?.name);
    if([node.harvest_item,node.item_id,node.item,node.resource_type].some(item))return {bonus:false};
    if(item(node.rare_item))return {bonus:true};
    return typeof window!=='undefined'&&window.AsciilandsAppleObservations?.match(node)?{bonus:true,observed:true}:null;
  }
  function mangroveRoot(node,defs={}){
    if(!node||!(Number(node.remaining)>0))return null;
    const matches=value=>/^mangrove[ _-]+roots?$/i.test(clean(value));
    const item=value=>matches(value)||matches(defs[value]?.label)||matches(defs[value]?.name);
    if([node.harvest_item,node.item_id,node.item,node.resource_type].some(item))return {bonus:false};
    return item(node.rare_item)?{bonus:true}:null;
  }
  function moorHeather(node,defs={}){
    if(!node||!(Number(node.remaining)>0))return null;
    const matches=value=>/^moor[ _-]+heather$/i.test(clean(value));
    const item=value=>matches(value)||matches(defs[value]?.label)||matches(defs[value]?.name);
    if([node.harvest_item,node.item_id,node.item,node.resource_type].some(item))return {bonus:false};
    if(item(node.rare_item))return {bonus:true};
    return typeof window!=='undefined'&&window.AsciilandsHeatherObservations?.match(node)?{bonus:true,observed:true}:null;
  }
  function resource(node,hint='',legacy=false,defs={}){
    if(!node||!(Number(node.remaining)>0))return null;
    if(redOchre(node,defs))return {key:'Rocks:red_ochre',category:'Rocks',label:'Red Ochre stones',defaultEnabled:true};
    const targets=[[moorHeather,'moor_heather','Moor Heather plants'],[apple,'apple','Apple trees'],[redwoodBurl,'redwood_burl','Redwood Burl trees'],[mangroveRoot,'mangrove_root','Mangrove Root trees']].filter(([match])=>match(node,defs));
    if(targets.length){const [,id,label]=targets[0];return {key:'Plants:'+id,category:'Plants',label,defaultEnabled:true,...(targets.length>1?{alternateKeys:targets.slice(1).map(([,id])=>'Plants:'+id)}:{})};}
    const primary=clean(node.harvest_item||node.item_id||node.item||node.resource_type||node.kind||'unknown');
    const text=[node.kind,node.resource_type,node.material,primary,hint].map(clean).join(' ').toLowerCase();
    let category='Other';
    if(/\b(fiber|wood|tree|plant|crop|herb|flower|bush|fruit)\b|tildereed|crosswort|hashfern/.test(text.replace(/_/g,' ')))category='Plants';
    else if(/\b(ore|copper|iron|tin|coal|silver|gold|emberstone|meteorite|starmetal|jade)\b/.test(text.replace(/_/g,' ')))category='Ores';
    else if(/\b(rock|stone|sand|clay|gravel|quartz|obsidian|limestone|salt)\b/.test(text.replace(/_/g,' ')))category='Rocks';
    const knownHint=hint&&hint!=='Unknown';
    const label=knownHint?hint:clean(defs[primary]?.label||defs[primary]?.name||node.name)||pretty(primary);
    const id=knownHint?hint.toLowerCase():primary.toLowerCase();
    return {key:category+':'+id,category,label:label||'Unknown resource',defaultEnabled:legacy||category==='Plants'||category==='Ores'};
  }
  function animal(row){
    const species=clean(row?.species)||'unknown';
    return {key:'Animals:'+species.toLowerCase(),category:'Animals',label:pretty(species)||'Unknown creature',defaultEnabled:true};
  }
  function redOchre(node,defs={}){
    if(!node||!(Number(node.remaining)>0))return null;
    const matches=value=>/^red[ _-]+ochre$/i.test(clean(value));
    const item=value=>matches(value)||matches(defs[value]?.label)||matches(defs[value]?.name);
    if([node.harvest_item,node.item_id,node.item,node.resource_type].some(item))return {bonus:false};
    if(item(node.rare_item))return {bonus:true};
    return typeof window!=='undefined'&&window.AsciilandsOchreObservations?.match(node)?{bonus:true,observed:true}:null;
  }
  if(typeof module==='object'&&module.exports){module.exports={resource,animal,categories,redwoodBurl,apple,mangroveRoot,redOchre,moorHeather};return;}
  const root=document.documentElement,seen=new Map();let cached='',config={},dirty=false;
  const nativeUIEvent=window.isUIEvent;
  if(typeof nativeUIEvent==='function')window.isUIEvent=function(event){const panel=document.getElementById('al-radar-panel-host');if(panel&&(event?.composedPath?.().includes(panel)||panel.contains(event?.target)))return true;if(root.getAttribute('data-al-ui-editing')==='true'&&event?.target?.closest?.('[data-al-move]'))return true;return nativeUIEvent.apply(this,arguments);};
  function remember(info){if(!info)return null;const old=seen.get(info.key);if(!old||old.label!==info.label||old.defaultEnabled!==info.defaultEnabled){if(seen.size<2000||old){seen.set(info.key,info);dirty=true;}}return info;}
  function allowed(info){
    if(!info)return false;const text=root.getAttribute('data-al-radar-config')||'';
    if(text!==cached){cached=text;try{config=JSON.parse(text)||{};}catch{config={};}}
    return [info.key,...info.alternateKeys||[]].some(key=>typeof config.enabled?.[key]==='boolean'?config.enabled[key]:info.defaultEnabled);
  }
  window.AsciilandsRadarCatalog={
    redwoodBurl,apple,mangroveRoot,redOchre,moorHeather,
    resource:(node,hint,legacy)=>remember(resource(node,hint,legacy,window.ak_wsState?.authoritativeState?.itemDefs||{})),
    animal:row=>remember(animal(row)),allowed,
    other:(id,label)=>remember({key:'Other:'+id,category:'Other',label,defaultEnabled:true}),
    flush(){if(dirty){dirty=false;root.setAttribute('data-al-radar-seen',JSON.stringify([...seen.values()]));}}
  };
  remember({key:'Plants:moor_heather',category:'Plants',label:'Moor Heather plants',defaultEnabled:true});
  remember({key:'Plants:apple',category:'Plants',label:'Apple trees',defaultEnabled:true});
  remember({key:'Plants:redwood_burl',category:'Plants',label:'Redwood Burl trees',defaultEnabled:true});
  remember({key:'Plants:mangrove_root',category:'Plants',label:'Mangrove Root trees',defaultEnabled:true});
  remember({key:'Rocks:red_ochre',category:'Rocks',label:'Red Ochre stones',defaultEnabled:true});
})();
