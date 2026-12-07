const test=require('node:test'),assert=require('node:assert/strict');
const {mergePreferences}=require('../addon-profile.cjs');
test('addon migration prefers newest explicit settings and fills missing keys from older versions',()=>{
  const result=mergePreferences([
    {asciilandsOreEnabled:false,asciilandsHudPositionsV1:{}},
    {asciilandsOreEnabled:true,asciilandsHudPositionsV1:{health:{x:100,y:20}},asciilandsCreaturesEnabled:true,asciilandsMinimapSizeV1:{width:400,height:300}},
    {asciilandsCreaturesEnabled:false,sessionToken:'SECRET'}
  ]);
  assert.equal(result.asciilandsOreEnabled,false);
  assert.deepEqual(result.asciilandsHudPositionsV1,{});
  assert.equal(result.asciilandsCreaturesEnabled,true);
  assert.equal(result.asciilandsMinimapSizeV1.width,400);
  assert.equal(Object.hasOwn(result,'sessionToken'),false);
});
