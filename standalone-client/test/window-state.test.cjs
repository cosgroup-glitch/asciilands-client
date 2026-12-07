const test=require('node:test'),assert=require('node:assert/strict');
const {restoreWindowState,captureWindowState}=require('../window-state.cjs');
test('desktop window size and maximized/fullscreen state survive a release restart',()=>{
  const bounds={x:100,y:70,width:1500,height:1000};
  const saved=captureWindowState({getNormalBounds:()=>bounds,isMaximized:()=>true,isFullScreen:()=>true});
  assert.deepEqual(restoreWindowState(saved,[{x:0,y:0,width:1920,height:1080}]),{bounds,maximized:true,fullscreen:true});
});
test('disconnected monitor bounds are moved back onto an available display',()=>{
  assert.deepEqual(restoreWindowState({bounds:{x:2500,y:100,width:1600,height:1000}},[{x:0,y:0,width:1280,height:720}]).bounds,{x:0,y:0,width:1280,height:720});
  assert.deepEqual(restoreWindowState({bounds:{x:NaN,y:0,width:0,height:0}},[]).bounds,{width:1440,height:960});
});
