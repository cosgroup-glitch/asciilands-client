const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {createVisualHistory}=require('../visual-history.cjs');
test('visual capture records a bounded loading transition and mark without changing renderer controls',()=>{
  let clock=0,tick;const window={ak_entry_ready:false,devicePixelRatio:1,ak_wsState:{connected:false},akGpuRenderer:{enabled:true,glyphs:true,active:false}};
  const values={'graphics-detail':{type:'select-one',value:'1.5'},'effects-strength':{type:'range',value:'.65'}};
  const document={body:{classList:{contains:()=>false}},getElementById:id=>values[id]};
  vm.runInNewContext(fs.readFileSync(require.resolve('../visual-trace.js'),'utf8'),{window,document,performance:{now:()=>clock},Date,JSON,Number,String,setInterval:fn=>tick=fn});
  assert.equal(window.AsciilandsVisualTrace.read().samples[0].loading,true);
  clock=100;window.ak_entry_ready=true;window.ak_wsState.connected=true;tick();
  clock=15200;tick();window.AsciilandsVisualTrace.mark();
  const packet=window.AsciilandsVisualTrace.read();
  assert.ok(packet.samples.some(s=>s.reason==='loading-end'));assert.ok(packet.marks.includes('loading-settled'));assert.ok(packet.marks.includes('clean-look-marked'));
  assert.equal(packet.samples[0].controls['graphics-detail'],'1.5');assert.equal(values['effects-strength'].value,'.65');
  assert.equal(window.akGpuRenderer.enabled,true);
  for(let i=0;i<500;i++){clock+=1000;tick();}assert.equal(window.AsciilandsVisualTrace.read().samples.length,400);
});
test('visual history stays bounded and accepts only supported save markers',()=>{
  const history=createVisualHistory(),row={time:new Date().toISOString(),loading:false,controls:{}};
  for(let i=0;i<4;i++)history.append({samples:Array(400).fill(row),marks:[]});
  assert.equal(history.samples.length,900);
  assert.deepEqual(history.append({samples:[],marks:['clean-look-marked','arbitrary','loading-settled']}),['clean-look-marked','loading-settled']);
});
