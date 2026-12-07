const test=require('node:test'),assert=require('node:assert/strict');
const {quantities,count,stockLines,recipeLabel}=require('./chest-tracker.js');
test('saved stock keeps all four ink grades separate without mixing other inks or recipe variants',()=>{
  const items=quantities({ink_ember:2,ink_ember_clear:4,ink_ember_lucid:1,ink_ember_core:9,quench_oil:3,bad:-1,invalid:NaN});
  assert.equal(count(items,'ink_ember'),2);assert.equal(count(items,'ink_ember_core'),9);assert.equal(count(items,'quench_oil'),3);assert.equal(count(items,'ink_soot'),0);
  assert.deepEqual(stockLines(items,{ink_ember_cloudy:5,ink_ember_pure:6,ink_ember_lucid:8,ink_pearl_clear:99},'ink_ember'),[
    'Cloudy: 5','Clear: 4','Pure: 6','Lucid: 9','Ungraded: 2','Total: 26'
  ]);
  assert.deepEqual(stockLines({}, {},'ink_pearl_clear'),['Cloudy: 0','Clear: 0','Pure: 0','Lucid: 0','Total: 0']);
  assert.deepEqual(stockLines({ink_soot:7},{ink_soot:2},'ink_soot'),['Total: 9']);
  assert.deepEqual(stockLines(items,{},'quench_oil'),['Total: 3']);
  assert.equal(recipeLabel('ink_ember_wisp'),'Ember ink (wisp)');assert.equal(recipeLabel('ink_crosswort_far'),'Crosswort ink (pear)');assert.equal(recipeLabel('ink_iron_gall'),'Iron Gall ink');
  assert.equal(recipeLabel('quench_oil_larch'),'Quench oil (larch)');assert.equal(Object.hasOwn(items,'bad'),false);
});
