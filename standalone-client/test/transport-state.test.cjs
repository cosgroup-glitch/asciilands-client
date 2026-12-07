'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {sanitizeTransport}=require('../transport-state.cjs'),{diagnosticURL}=require('../policy.cjs');
test('transport retains only selected timestamps/counts and gateway origin, excluding tickets, identities and payloads',()=>{
  const out=sanitizeTransport({realm:'na',gateway:'wss://api-na.asciilands.io/gateway?ticket=SECRET',receiveQuietMs:120,lastCloseQuietMs:120,framesCompleted:100,messageAgeMs:{action_ack:20,SECRET:33},sessionToken:'SECRET',lastCloseReason:'SECRET'});
  assert.equal(out.gateway,'wss://api-na.asciilands.io');assert.equal(out.messageAgeMs.action_ack,20);assert.equal(out.lastCloseQuietMs,120);assert.equal(JSON.stringify(out).includes('SECRET'),false);
  assert.equal(sanitizeTransport({gateway:'wss://evil.test/'}).gateway,'unknown');
  assert.equal(diagnosticURL('wss://api-na.asciilands.io/private/SECRET?ticket=SECRET'),'wss://api-na.asciilands.io');
  assert.deepEqual(sanitizeTransport({addonWork:{hud_scanCount:15,hud_scanMaxMs:1.5,radar_maxTickMs:2,identity:'SECRET',payload:{secret:true},hud_fitMaxMs:-1}}).addonWork,{hud_scanCount:15,hud_scanMaxMs:1.5,radar_maxTickMs:2});
});
