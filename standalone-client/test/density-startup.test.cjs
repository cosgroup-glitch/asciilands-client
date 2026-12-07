const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('saved custom density waits for entry readiness, context and fonts before triggering resize',()=>{
  let tick,changes=0;const handlers={};
  const density={dataset:{},options:[{value:'1'},{value:'2'}],value:'1',type:'select-one',append(option){this.options.push(option);},addEventListener(type,fn){handlers[type]=fn;},dispatchEvent(event){if(event.type==='change'){assert.ok(window.ak_ctx?.canvas);assert.ok(window.ak_fonts?.length);assert.equal(window.ak_entry_ready,true);changes++;handlers.change?.();}}};
  const elements={'settings-modal':{dataset:{}},'settings-root-view':{},'graphics-detail':density,'al-settings-home':{}};
  const document={getElementById:id=>elements[id],querySelector:()=>null,documentElement:{setAttribute(){}},createElement:()=>({})};
  const window={BrowserlandsMenu:{},ak_entry_ready:false};
  vm.runInNewContext(fs.readFileSync(require.resolve('../unified-settings.js'),'utf8'),{window,document,localStorage:{getItem:key=>key==='browserlands.graphicsDetail'?'4.25':'{}'},MutationObserver:class{observe(){}},setInterval:fn=>tick=fn,Event:class{constructor(type){this.type=type;}},Number,Math,JSON});
  assert.equal(changes,0);tick();assert.equal(changes,0);
  window.ak_ctx={canvas:{}};window.ak_fonts=[{}];tick();assert.equal(changes,0);
  window.ak_entry_ready=true;tick();assert.equal(changes,1);assert.equal(density.value,'4.25');
  tick();assert.equal(changes,1);
});
