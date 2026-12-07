const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {deathZones,description,elapsedTimer}=require('./world-boss-map.js');
const time=Date.parse('2026-10-27T22:00:00Z');
const death={eventId:'d1',boss:'Cinder Colossus',area:'zone-a',areaName:'Ashlands',receivedAt:new Date(time).toISOString()};
assert.equal(elapsedTimer(death,time+3661000),'01:01:01');
assert.equal(elapsedTimer(death,time-1000),'00:00:00');
assert.equal(elapsedTimer({...death,diedAt:new Date(time-10000).toISOString()},time),'00:00:10');
let result=deathZones([death,{...death,eventId:'d2',receivedAt:new Date(time+60000).toISOString()},death],[]);
assert.equal(result.zones.get('zone-a').count,2);assert.equal(result.zones.get('zone-a').latest.eventId,'d2');
assert.match(description(result.zones.get('zone-a'),time+120000),/Elapsed: 0h 1m/);
assert.match(description(result.zones.get('zone-a')),/Respawn timing unknown/);
const nameOnly={...death,eventId:'name',area:null,areaName:'Hollowmere Hearth Ashlands'};
result=deathZones([nameOnly],[{id:'zone-b',name:'Hollowmere Hearth Ashlands'}]);
assert.equal(result.zones.get('zone-b').matchedBy,'unique exact area name');
result=deathZones([nameOnly],[{id:'zone-b',name:'Hollowmere Hearth Ashlands'},{id:'zone-c',name:'Hollowmere Hearth Ashlands'}]);
assert.equal(result.zones.size,0);assert.equal(result.unmatched,1);
class Element{
  constructor(name){this.localName=name;this.attrs={};this.children=[];this.parentNode=null;this.isConnected=true;this.textContent='';const styles={};this.style={setProperty:(k,v,priority)=>styles[k]={value:v,priority},getPropertyValue:k=>styles[k]?.value||'',getPropertyPriority:k=>styles[k]?.priority||''};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
  querySelector(){return this.children.find(n=>n.localName==='polygon')||null;}
}
const root=new Element('html'),group=new Element('g'),shape=new Element('polygon'),title=new Element('title');
shape.getBBox=()=>({x:100,y:200,width:100,height:100});title.textContent='Ashlands (Volcanic)';group.append(shape,title);group.setAttribute('data-zone-id','zone-a');
root.setAttribute('data-al-boss-map-enabled','true');root.setAttribute('data-al-boss-log',JSON.stringify([death]));
let now=0,groups=[group];
const window={ak_worldGraphState:{data:{nodes:[{id:'zone-a',name:'Ashlands'}]}}};
const host={getClientRects:()=>[{}],querySelectorAll:()=>groups};
vm.runInNewContext(fs.readFileSync(__dirname+'/world-boss-map.js','utf8'),{
  window,document:{documentElement:root,getElementById:id=>id==='travel-worldmap'?host:{hidden:false},createElementNS:(_,name)=>new Element(name)},performance:{now:()=>now},Date:class extends Date{static now(){return time+now;}}
});
const tick=()=>{now+=600;window.AsciilandsWorldBossMap.tick();};
tick();assert.equal(group.children.length,3);assert.match(title.textContent,/recorded death/);
assert.equal(group.children[2].attrs['data-al-boss-map-marker'],'zone-a');
assert.equal(group.children[2].children[0].attrs.fill,'#ff5050');
assert.equal(group.children[2].children[0].style.getPropertyValue('fill'),'#ff5050');
assert.equal(group.children[2].children[0].style.getPropertyPriority('fill'),'important');
assert.equal(group.children[2].children[0].textContent,'06:00:00');
assert.equal(group.children[2].children.some(n=>n.localName==='circle'),false);
tick();assert.equal(group.children.length,3);assert.equal(group.children[2].children[0].textContent,'05:59:59');
now=6*3600000;tick();assert.equal(group.children[2].children[0].style.getPropertyValue('fill'),'#ffd34d');
now=8*3600000;tick();assert.equal(group.children[2].children[0].style.getPropertyValue('fill'),'#55e879');
root.setAttribute('data-al-boss-log',JSON.stringify([death,{...death,eventId:'new-death',receivedAt:new Date(time+now).toISOString()}]));
tick();assert.equal(group.children[2].children[0].textContent,'06:00:00');
root.setAttribute('data-al-boss-map-enabled','false');tick();assert.equal(group.children.length,2);assert.equal(title.textContent,'Ashlands (Volcanic)');
root.setAttribute('data-al-boss-map-enabled','true');tick();assert.equal(group.children.length,3);
groups=[];tick();assert.equal(group.children.length,2);
console.log('World boss map checks passed: zone IDs, unique names, ambiguous names skipped, latest death, deduplication, markers/tooltips, toggle cleanup and local-map cleanup.');
