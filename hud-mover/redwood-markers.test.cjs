const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const catalog=require('./radar-catalog.js');
test('burl metadata creates minimap and world markers, honoring depletion and the plant toggle',()=>{
  class Element{
    constructor(){this.style={};this.attrs={};this.children=[];}
    setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
    append(child){this.children.push(child);child.parentNode=this;}
    replaceChildren(...children){for(const child of this.children)child.parentNode=null;this.children=[];children.forEach(child=>this.append(child));}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
    addEventListener(){}querySelector(){return null;}getBoundingClientRect(){return {left:0,top:0,width:800,height:600};}
  }
  const root=new Element(),body=new Element(),svg=new Element(),canvas=new Element();body.classList={contains:()=>false};root.setAttribute('data-al-plants-enabled','true');
  const nodes={ordinary:{id:'plain',kind:'wood',name:'Giant redwood',harvest_item:'wood_log',remaining:3,x:10,y:10,z:0},burl:{id:'burl',kind:'wood',harvest_item:'wood_log',rare_item:'redwood_burl',remaining:3,x:20,y:20,z:0}};
  let tick,time=0,enabled=true;
  const window={AsciilandsRadarCatalog:{...catalog,allowed:info=>enabled&&info.defaultEnabled&&info.key!=='Plants:wood_log',flush(){}},ak_wsState:{connected:true,loadedMapRel:'test',lastPose:{posX:0,posY:0},authoritativeState:{resourceNodes:nodes}},Browserlands:{state:{snapshot:()=>({connected:true})}},minimapLocalPoint:(x,y)=>({x,y}),ProjectWorldVisible:()=>true,ProjectWorldNormX:()=>.5,ProjectWorldNormY:()=>.5};
  vm.runInNewContext(fs.readFileSync(__dirname+'/ore-markers.js','utf8'),{window,document:{documentElement:root,body,createElement:()=>new Element(),createElementNS:()=>new Element(),createDocumentFragment:()=>new Element(),getElementById:id=>id==='minimap-svg'?svg:id==='browserlands_canvas'?canvas:null},performance:{now:()=>time},setInterval:fn=>tick=()=>{time+=600;fn();}});
  tick();const layer=body.children[0];
  assert.equal(layer.children.length,1);assert.match(layer.children[0].textContent,/Redwood Burl \(possible\)/);
  assert.equal(svg.children[0].children[0].children.length,1);
  const dot=svg.children[0].children[0].children[0];assert.equal(dot.attrs['data-al-plant'],'Redwood Burl');assert.equal(dot.attrs.stroke,'#ffc071');
  nodes.burl.remaining=0;tick();assert.equal(layer.children.length,0);assert.equal(svg.children[0].children[0].children.length,0);
  nodes.burl.remaining=2;enabled=false;tick();assert.equal(layer.children.length,0);
  enabled=true;tick();assert.equal(layer.children.length,1);
  nodes.burl.remaining=0;
  nodes.apple={id:'apple',kind:'wood',harvest_item:'wood_log',rare_item:'apple',remaining:2,x:30,y:20,z:0};
  tick();assert.equal(layer.children.length,1);assert.match(layer.children[0].textContent,/Apple \(possible\)/);
  const appleDot=svg.children[0].children[0].children[0];assert.equal(appleDot.attrs['data-al-plant'],'Apple');assert.equal(appleDot.attrs.stroke,'#ff6d73');
  nodes.apple.remaining=0;tick();assert.equal(layer.children.length,0);
  nodes.apple.remaining=1;tick();assert.equal(layer.children.length,1);
  nodes.apple.remaining=0;
  nodes.root={id:'root',kind:'wood',harvest_item:'wood_log',rare_item:'mangrove_root',remaining:2,x:35,y:20,z:0};
  tick();assert.equal(layer.children.length,1);assert.match(layer.children[0].textContent,/Mangrove Root \(possible\)/);
  const rootDot=svg.children[0].children[0].children[0];assert.equal(rootDot.attrs['data-al-plant'],'Mangrove Root');assert.equal(rootDot.attrs.stroke,'#77d3bd');
  nodes.root.remaining=0;tick();assert.equal(layer.children.length,0);
  nodes.root.remaining=1;enabled=false;tick();assert.equal(layer.children.length,0);
  enabled=true;tick();assert.equal(layer.children.length,1);
  root.setAttribute('data-al-plants-enabled','false');tick();assert.equal(layer.children.length,0);assert.equal(svg.children.length,0);
});
