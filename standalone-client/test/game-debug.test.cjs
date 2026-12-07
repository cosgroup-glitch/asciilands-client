'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{sanitize,createCollector,createHistory}=require('../game-debug.js');
const at='2026-11-18T02:16:57.000Z';
test('game Debug capture keeps diagnostic rows while removing identity and URL credentials',()=>{
  const entry=sanitize({capturedAt:at,status:'available',text:'Character: PRIVATE NAME\nBuild: bcbfc6df8902\nConnection: offline\nGateway: wss://api-na.asciilands.io/gateway?ticket=SECRET\nLast status: PRIVATE NAME disconnected\nFull page URL: https://asciilands.io/?session_token=SECRET\nUnknown: SECRET'});
  assert.match(entry.text,/Build: bcbfc6df8902/);assert.match(entry.text,/Connection: offline/);assert.equal(entry.text.includes('SECRET'),false);assert.equal(entry.text.includes('PRIVATE NAME'),false);
});
test('collector throttles automatic sampling, forces a manual refresh, and handles a failing native getter',()=>{
  let now=0,calls=0,fail=false;const capture=createCollector(()=>{calls++;if(fail)throw Error('SECRET');return 'Build: test\nConnection: online';},()=>now);
  capture();now=100;capture();assert.equal(calls,1);capture(true);assert.equal(calls,2);
  fail=true;now=1200;assert.equal(capture().status,'error');assert.equal(calls,3);
});
test('last failure and previous available sample survive a fresh menu report and unavailable getter',()=>{
  const history=createHistory();history.update({capturedAt:at,status:'available',text:'Build: test\nConnection: online'});
  history.update({capturedAt:'2026-11-18T02:16:58.000Z',status:'available',text:'Connection: offline'},true,'socket-closed');
  history.update({capturedAt:'2026-11-18T02:17:00.000Z',status:'available',text:'Connection: menu'},true,'loading-start');
  history.update({capturedAt:'2026-11-18T02:17:01.000Z',status:'unavailable',text:''});
  assert.match(history.state.lastFailure.text,/offline/);assert.match(history.state.lastFailure.previousAvailable.text,/online/);assert.match(history.state.lastAvailable.text,/menu/);
});
