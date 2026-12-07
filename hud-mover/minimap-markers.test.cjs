const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
class Element{
  constructor(){this.style={};this.attrs={};this.children=[];this.parentNode=null;}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  append(child){this.children.push(child);child.parentNode=this;}
  replaceChildren(...children){for(const child of this.children)child.parentNode=null;this.children=[];for(const child of children)this.append(child);}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
  querySelector(){return null;}
  addEventListener(){}
  getBoundingClientRect(){return {left:0,top:0,width:800,height:600};}
}
const root=new Element(),svg=new Element(),body=new Element(),canvas=new Element();
root.setAttribute('data-al-ore-enabled','true');body.classList={contains:()=>false};
const rows={unknown:{id:'u',kind:'ore',remaining:5,x:10,y:20,z:0},copper:{id:'c',kind:'copper_ore',remaining:3,x:20,y:30,z:0},empty:{id:'e',kind:'ore',remaining:0,x:0,y:0,z:0}};
let tick,time=0;
const projectionCalls=[];
const window={
  ak_wsState:{loadedMapRel:'test',authoritativeState:{resourceNodes:rows},zonePlayBounds:{min_x:0,max_x:100,min_y:0,max_y:100}},
  Browserlands:{state:{snapshot:()=>({connected:true})}},
  minimapLocalPoint:(x,y,bounds,frame)=>{projectionCalls.push({x,y,bounds,frame});return {x:x*2.4,y:240-y*2.4};},
  ProjectWorldVisible:()=>false,ProjectWorldNormX:()=>0,ProjectWorldNormY:()=>0
};
vm.runInNewContext(fs.readFileSync(__dirname+'/ore-markers.js','utf8'),{
  window,document:{documentElement:root,body,createElement:()=>new Element(),createElementNS:()=>new Element(),createDocumentFragment:()=>new Element(),getElementById:id=>id==='minimap-svg'?svg:canvas},
  performance:{now:()=>time},setInterval:fn=>{tick=()=>{time+=600;fn();};}
});
tick();
let dots=svg.children[0].children[0].children;
assert.equal(dots.length,2);
assert.equal(dots[0].attrs.fill,'#c26bff');
assert.equal(dots[1].attrs.fill,'#edaa62');
assert.equal(dots[0].attrs.cx,'24');assert.equal(dots[0].attrs.cy,'192');
assert.equal(projectionCalls[0].frame.width,240);
rows.jade={id:'jade',kind:'ore',harvest_item:'jade',remaining:3,x:35,y:35,z:0};
tick();dots=svg.children[0].children[0].children;
assert.equal(dots.find(dot=>dot.attrs.cx==='84').attrs.fill,'#b6ff00');
rows.jade.remaining=0;tick();assert.equal(svg.children[0].children[0].children.length,2);
// Manual assignments use area + ID + coordinates and share a type color.
window.ak_wsState.currentZoneId='zone-a';
root.setAttribute('data-al-ore-catalog',JSON.stringify({nodes:[{zone:'zone-a',id:'u',x:10,y:20,type:'Copper'}],colors:[{type:'Copper',color:'#ff8800'}]}));
tick();dots=svg.children[0].children[0].children;
assert.equal(dots[0].attrs.fill,'#ff8800');assert.equal(dots[1].attrs.fill,'#ff8800');
window.ak_wsState.currentZoneId='zone-b';tick();
dots=svg.children[0].children[0].children;assert.equal(dots[0].attrs.fill,'#c26bff');
window.ak_wsState.currentZoneId='zone-a';rows.unknown.x=11;tick();
dots=svg.children[0].children[0].children;assert.equal(dots[0].attrs.fill,'#c26bff');
// A game redraw removes custom groups; the next refresh recreates them.
svg.replaceChildren();tick();assert.equal(svg.children.length,1);
rows.unknown.remaining=0;time+=600;tick();
dots=svg.children[0].children[0].children;assert.equal(dots.length,1);
rows.reed={id:'reed',kind:'fiber',harvest_item:'tildereed',remaining:2,x:40,y:50,z:0};
rows.fern={id:'fern',kind:'fiber',harvest_item:'hashfern',remaining:2,x:50,y:60,z:0};
root.setAttribute('data-al-plants-enabled','true');tick();
dots=svg.children[0].children[0].children;assert.equal(dots.length,2);
const plant=dots.find(dot=>dot.attrs['data-al-plant']==='Tildereed');
assert.equal(plant.attrs.stroke,'#55e879');
assert.equal(plant.attrs.d,'M-2.5,-2.5 L2.5,2.5 M-2.5,2.5 L2.5,-2.5');
assert.equal(plant.attrs.transform,'translate(96 120)');
// Plant radar works independently when ore markers are off.
root.setAttribute('data-al-ore-enabled','false');tick();
dots=svg.children[0].children[0].children;assert.equal(dots.length,1);
rows.reed.remaining=0;tick();dots=svg.children[0].children[0].children;assert.equal(dots.length,0);
root.setAttribute('data-al-plants-enabled','false');
root.setAttribute('data-al-ore-enabled','false');tick();assert.equal(svg.children.length,0);
rows.crosswort={id:'cross',kind:'fiber',harvest_item:'crosswort',remaining:3,x:30,y:40,z:0};
root.setAttribute('data-al-plants-enabled','true');tick();
dots=svg.children[0].children[0].children;assert.equal(dots.length,1);
assert.equal(dots[0].attrs['data-al-plant'],'Crosswort');assert.equal(dots[0].attrs.stroke,'#55e879');
assert.equal(dots[0].attrs.d,'M-2.5,-2.5 L2.5,2.5 M-2.5,2.5 L2.5,-2.5');
rows.crosswort.remaining=0;tick();assert.equal(svg.children[0].children[0].children.length,0);
root.setAttribute('data-al-ore-enabled','true');rows.crater={id:'meteor',kind:'meteorite_crater',harvest_item:'starmetal',remaining:2,x:10,y:20,z:0};tick();
dots=svg.children[0].children[0].children;
const meteor=dots.find(dot=>dot.attrs['data-al-meteorite']==='meteor');
assert.equal(meteor.attrs.fill,'#bd62ff');assert.match(meteor.attrs.d,/M0,-5.*Z$/);assert.equal(meteor.attrs.transform,'translate(24 192)');
rows.crater.remaining=0;tick();assert.equal(svg.children[0].children[0].children.some(dot=>dot.attrs['data-al-meteorite']),false);
let bossChecks=0;window.AsciilandsBossTracker={tick:()=>bossChecks++};
root.setAttribute('data-al-build-performance','true');window.akBuildPlacementActive=true;
const beforePause=projectionCalls.length;tick();tick();
assert.equal(root.getAttribute('data-al-build-paused'),'true');assert.equal(svg.children.length,0);
assert.equal(projectionCalls.length,beforePause);assert.equal(bossChecks,0);
window.akBuildPlacementActive=false;window.ak_uiState={buildOpen:true};tick();assert.equal(svg.children.length,0);
root.setAttribute('data-al-build-performance','false');tick();assert.equal(root.getAttribute('data-al-build-paused'),'false');assert.equal(svg.children.length,1);
assert.ok(projectionCalls.length>beforePause);
root.setAttribute('data-al-build-performance','true');tick();assert.equal(svg.children.length,0);
window.ak_uiState.buildOpen=false;tick();assert.equal(svg.children.length,1);
console.log('Minimap checks passed: ore colors, Tildereed green X, projection, depletion, redraw and independent toggles.');
