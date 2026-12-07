'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {newTab,restoreTabs,visit,step,wikiURL}=require('./wiki-panel.js');
const home='https://wiki.asciilands.io/',a=home+'region/p13-m5',b=home+'region/m2-p4';
test('wiki tabs keep independent history and clear forward history after branching',()=>{
  const first=newTab(a),second=newTab(home);visit(first,b,'Second region');
  assert.equal(step(first,-1),a);assert.equal(step(first,1),b);assert.equal(step(first,1),null);
  step(first,-1);visit(first,home,'Home');assert.deepEqual(first.history,[a,home]);assert.equal(step(first,1),null);assert.deepEqual(second.history,[home]);
});
test('saved tabs restore their active page and preserve intentionally empty tab lists',()=>{
  const tab=newTab(a);visit(tab,b,'Region B');step(tab,-1);
  const saved=restoreTabs(JSON.parse(JSON.stringify({tabs:[tab],active:tab.id})),home);
  assert.equal(saved.active,tab.id);assert.equal(saved.tabs[0].history[saved.tabs[0].index],a);assert.equal(step(saved.tabs[0],1),b);
  assert.deepEqual(restoreTabs({tabs:[],active:null},home),{tabs:[],active:null});
});
test('restoration rejects non-wiki URLs and bounds saved data',()=>{
  for(const bad of ['javascript:alert(1)','http://wiki.asciilands.io/','https://wiki.asciilands.io.evil.test/','https://name:password@wiki.asciilands.io/'])assert.equal(wikiURL(bad),null);
  const tab=newTab(a);assert.equal(visit(tab,'https://evil.test/'),false);
  const saved=restoreTabs({tabs:[{id:'bad',history:['https://evil.test/'],index:0},tab,tab],active:tab.id},home);assert.equal(saved.tabs.length,1);
  for(let i=0;i<120;i++)visit(tab,home+'?page='+i);assert.equal(tab.history.length,100);assert.equal(tab.index,99);
});
