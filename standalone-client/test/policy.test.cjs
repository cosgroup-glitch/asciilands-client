'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const policy=require('../policy.cjs');
test('clipboard paste permission is limited to the game and its loaded addon',()=>{
  assert.equal(policy.permissionAllowed('clipboard-read','https://asciilands.io/play/','https://asciilands.io/',null),true);
  assert.equal(policy.permissionAllowed('clipboard-read','https://asciilands.io/play/','chrome-extension://addon-id/','addon-id'),true);
  assert.equal(policy.permissionAllowed('clipboard-read','https://asciilands.io/play/','https://evil.test/','addon-id'),false);
  assert.equal(policy.permissionAllowed('clipboard-read','https://discord.com/','https://discord.com/','addon-id'),false);
  assert.equal(policy.permissionAllowed('clipboard-read','https://asciilands.io/play/','chrome-extension://other/','addon-id'),false);
  assert.equal(policy.permissionAllowed('media','https://asciilands.io/play/','https://asciilands.io/',null),false);
});
test('Windows Chrome user agent uses the bundled Chromium major without application tokens',()=>{
  const ua=policy.chromeUserAgent('156.0.8078.49');
  assert.match(ua,/Windows NT 10\.0; Win64; x64/);
  assert.match(ua,/Chrome\/156\.0\.0\.0/);
  assert.doesNotMatch(ua,/Electron|Asciilands/i);
  assert.throws(()=>policy.chromeUserAgent('bad\r\nheader'));
});
test('only the game and approved sign-in hosts can navigate inside the app',()=>{
  assert.equal(policy.gameURL('https://asciilands.io/play/'),true);
  for(const value of ['https://asciilands.io.evil.test/play/','file:///C:/Windows','javascript:alert(1)','https://user:secret@asciilands.io/'])assert.equal(policy.appNavigation(value),false);
  assert.equal(policy.appNavigation('https://discord.com/oauth2/authorize?client_id=1'),true);
  assert.equal(policy.appNavigation('https://api.asciilands.io/v1/auth/discord/callback?code=AUTH_CODE&state=STATE'),true);
  assert.equal(policy.appNavigation('https://api-na.asciilands.io/v1/auth/discord/callback?code=AUTH_CODE&state=STATE'),true);
  assert.equal(policy.appNavigation('https://api-ap.asciilands.io/v1/auth/discord/callback?code=AUTH_CODE&state=STATE'),true);
  for(const value of ['https://api-ap.asciilands.io/v1/admin','https://api-ap.asciilands.io.evil.test/v1/auth/discord/callback','http://api-ap.asciilands.io/v1/auth/discord/callback','https://user:secret@api-ap.asciilands.io/v1/auth/discord/callback'])assert.equal(policy.appNavigation(value),false);
  assert.equal(policy.appNavigation('https://api-na.asciilands.io/v1/admin'),false);
  assert.equal(policy.appNavigation('https://api-na.asciilands.io.evil.test/v1/auth/discord/callback'),false);
  assert.equal(policy.appNavigation('https://api-other.asciilands.io/v1/auth/discord/callback'),false);
  assert.equal(policy.appNavigation('https://api.asciilands.io/v1/admin'),false);
  assert.equal(policy.appNavigation('https://api.asciilands.io.evil.test/v1/auth/discord/callback'),false);
  assert.equal(policy.appNavigation('http://api.asciilands.io/v1/auth/discord/callback'),false);
  assert.equal(policy.gameURL('https://api.asciilands.io/v1/auth/discord/callback'),false);
  assert.equal(policy.appNavigation('https://example.com'),false);
  assert.equal(policy.externalURL('https://example.com'),true);
  assert.equal(policy.externalURL('powershell:command'),false);
});
test('wiki redirects are allowed only inside subframes on the exact wiki origin',()=>{
  assert.equal(policy.frameRedirectAllowed('https://wiki.asciilands.io/region/p13-m5',false),true);
  assert.equal(policy.frameRedirectAllowed('https://wiki.asciilands.io/region/p13-m5',true),false);
  assert.equal(policy.frameRedirectAllowed('https://wiki.asciilands.io.evil.test/',false),false);
  assert.equal(policy.frameRedirectAllowed('https://name:password@wiki.asciilands.io/',false),false);
  assert.equal(policy.frameRedirectAllowed('http://wiki.asciilands.io/',false),false);
});
test('diagnostics omit query strings, fragments, identity and session fields',()=>{
  assert.equal(policy.diagnosticURL('https://asciilands.io/auth/callback?code=SECRET#token=SECRET'),'https://asciilands.io/auth/callback');
  const state=policy.connectionState({connected:true,sessionToken:'SECRET',profileKey:'PRIVATE',closeCode:1006,reconnectAttempts:2});
  assert.equal(state.closeCode,1006);assert.equal(state.reconnectAttempts,2);
  assert.equal(JSON.stringify(state).includes('SECRET'),false);assert.equal(JSON.stringify(state).includes('PRIVATE'),false);
  const error=policy.runtimeErrorDetail({name:'RuntimeError',trap:'memory access out of bounds',wasmFrames:['wasm-function[123]:0xabcd','SECRET'],source:'https://asciilands.io/play/index.js?token=SECRET',message:'SECRET',stack:'SECRET'});
  assert.equal(error.trap,'memory access out of bounds');assert.equal(error.wasmFrames.length,1);assert.equal(JSON.stringify(error).includes('SECRET'),false);
});
