const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {position,buildReport,creatureIdentity,radarEligible,isColossus}=require('./game-data.js');
assert.equal(isColossus({species:'cinder_colossus'}),true);
assert.equal(isColossus({species:'colossus',name:'Cinder Colossus'}),true);
assert.equal(isColossus({species:'wolf',name:'Cinder Colossus',companion:true}),false);
assert.equal(isColossus({species:'wolf',name:'Cinder Colossus'}),false);
const wisp={id:'wisp-1',species:'wisp',name:'Pale ember wisp',health:10,hidden:true,x:1,y:2};
assert.equal(radarEligible(wisp,true,false),false);
assert.equal(radarEligible(wisp,true,true),true);
assert.equal(radarEligible({...wisp,hidden:false},false,false),true);
assert.equal(radarEligible({...wisp,health:0},true,true),false);
assert.equal(radarEligible({...wisp,species:'boar',name:'Boar'},true,false),true);
assert.equal(creatureIdentity({species:'boar',hidden:true}).label,'boar');
assert.equal(creatureIdentity({name:'Creature',species:'frost_rhino'}).label,'frost rhino');
assert.equal(creatureIdentity({name:'Cinder Colossus',species:'colossus'}).label,'Cinder Colossus');
assert.equal(creatureIdentity({name:'Custom pet name',species:'frost_wolf',companion:true}).label,'frost wolf');
assert.equal(creatureIdentity({name:'Custom pet name',companion:true}).label,'Pet');
assert.equal(creatureIdentity({visual_kind:20}).label,'Unknown creature');
assert.equal(position({x:null,y:1}),null);
assert.equal(position({x:1}),null);
assert.deepEqual(position({pose:{posX:0,posY:2}}),{x:0,y:2});
const ws={connected:true,currentZoneId:'a',sessionToken:'SECRET',authoritativeState:{inventory:{iron_ore:3},itemDefs:{iron_ore:{name:'Iron ore'}},sessionToken:'SECRET',resourceNodes:{n:{kind:'ore',harvest_item:'iron_ore',remaining:3,x:1,y:2}},structures:{s:{structure_type:'forge'}},recipes:[{id:'smelt_iron'}],frontier:{survival:{health:100},sessionToken:'SECRET'},floorItems:[{item_id:'wood_log'}]}};
const creatures=[{id:'wolf',species:'wolf',health:5,x:10,y:20},{id:'hidden',species:'boar',health:5,x:20,y:30,hidden:true},{id:'absent',species:'fox',health:5,hidden:true},{id:'dead',species:'wolf',health:0,x:30,y:40}];
const combat={zone_id:'a',creatures,players:[{name:'PRIVATE NAME',pid:'PRIVATE ID'}]};
const report=buildReport(ws,combat);
assert.equal(report.creatureAreaMatches,true);
assert.equal(report.resourceTypes[0].type,'ore / iron_ore');
assert.equal(report.creatureTypes.find(r=>r.type==='fox').withPosition,0);
assert.equal(report.creatureTypes.find(r=>r.type==='boar').hidden,1);
assert.equal(report.itemDefinitions.items[0].name,'Iron ore');
assert.equal(JSON.stringify(report).includes('SECRET'),false);
assert.equal(JSON.stringify(report).includes('PRIVATE NAME'),false);
assert.equal(JSON.stringify(report).includes('PRIVATE ID'),false);
class Element{
  constructor(){this.attrs={};this.children=[];this.parentNode=null;}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  append(n){n.parentNode=this;this.children.push(n);}
  replaceChildren(...nodes){for(const n of this.children)n.parentNode=null;this.children=[];for(const n of nodes)this.append(n);}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
  querySelector(){return null;}
}
const root=new Element(),svg=new Element();let now=0;
root.setAttribute('data-al-creatures-enabled','true');
const window={ak_wsState:ws,BrowserlandsCombat:{state:()=>combat},minimapLocalPoint:(x,y)=>({x,y})};
vm.runInNewContext(fs.readFileSync(__dirname+'/game-data.js','utf8'),{window,document:{documentElement:root,getElementById:()=>svg,createElementNS:()=>new Element(),createDocumentFragment:()=>new Element()},performance:{now:()=>now},MutationObserver:class{observe(){}}});
const tick=()=>{now+=600;window.AsciilandsGameData.tick();};
tick();let marks=svg.children[0].children[0].children;assert.equal(marks.length,2);
assert.equal(marks.find(m=>m.attrs['data-al-creature-label']==='wolf').textContent,'wolf');
assert.equal(marks[1].attrs['font-size'],'5.5');assert.equal(marks[1].attrs['pointer-events'],'none');
assert.equal(marks[1].attrs['text-anchor'],'middle');assert.equal(marks[1].attrs.x,'10');assert.equal(marks[1].attrs.y,'14');
root.setAttribute('data-al-hidden-creatures','true');tick();marks=svg.children[0].children[0].children;assert.equal(marks.length,4);
const hiddenMark=marks.find(m=>m.attrs['data-al-creature']==='hidden');
assert.equal(hiddenMark.attrs.fill,'none');assert.equal(hiddenMark.attrs['stroke-dasharray'],'1.5 1');
assert.equal(marks.find(m=>m.attrs['data-al-creature-label']==='hidden').textContent,'boar');
assert.equal(report.hiddenCreatureDetails.find(row=>row.id==='hidden').species,'boar');
creatures.push(wisp);tick();marks=svg.children[0].children[0].children;assert.equal(marks.length,4);
root.setAttribute('data-al-wisp-records','true');tick();marks=svg.children[0].children[0].children;assert.equal(marks.length,6);
assert.equal(marks.find(m=>m.attrs['data-al-creature-label']==='wisp-1').textContent,'Unrendered: Pale ember wisp');
root.setAttribute('data-al-wisp-records','false');
creatures.push({id:'boss',species:'cinder_colossus',name:'Cinder Colossus',health:100,x:50,y:60});tick();
marks=svg.children[0].children[0].children;
const boss=marks.find(mark=>mark.attrs['data-al-colossus']==='true');assert.equal(boss.attrs.fill,'#ff5050');assert.match(boss.attrs.d,/M0,-5.*Z$/);
creatures.pop();tick();
combat.zone_id='other';tick();assert.equal(svg.children.length,0);
combat.zone_id='a';tick();assert.equal(svg.children.length,1);
root.setAttribute('data-al-creatures-enabled','false');tick();assert.equal(svg.children.length,0);
ws.publicId='self';ws.playerId=1;
combat.players=[{pid:'self',id:1,name:'Me',pose:{posX:1,posY:2}},{pid:'other',id:2,name:'Other player',pose:{posX:30,posY:40}}];
tick();assert.equal(svg.children.length,1);
let names=svg.children[0].children[0].children;
assert.equal(names.length,1);assert.equal(names[0].textContent,'Other player');assert.equal(names[0].attrs.x,'30');
combat.players[1].name='Renamed player';combat.players[1].pose.posX=50;tick();
names=svg.children[0].children[0].children;assert.equal(names[0].textContent,'Renamed player');assert.equal(names[0].attrs.x,'50');
combat.players=[];tick();assert.equal(svg.children.length,0);
window.minimapPeers=()=>[{slot:4,name:'Peer name',x:10,y:20}];tick();assert.equal(svg.children[0].children[0].children[0].textContent,'Peer name');
root.setAttribute('data-al-build-paused','true');tick();assert.equal(svg.children.length,0);
root.setAttribute('data-al-build-paused','false');tick();assert.equal(svg.children.length,1);
ws.connected=false;tick();assert.equal(svg.children.length,0);
console.log('Game data checks passed: catalog, no credentials/player identities, creature positions, hidden toggle, dead/missing-coordinate exclusion, zone reset.');
