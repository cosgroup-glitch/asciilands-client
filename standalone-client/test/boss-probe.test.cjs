'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {sanitizeBossProbe}=require('../boss-probe.cjs');
test('desktop monitor no longer reads or returns boss tracking data',()=>{
  const window={ak_wsState:{connected:true},BrowserlandsCombat:{state:()=>assert.fail('Removed boss probe must not scan combat')},addEventListener:()=>{}};
  const context={window,document:{hidden:false,addEventListener:()=>{}},navigator:{onLine:true},performance:{now:()=>0},setInterval:()=>{},URL,console:{info:()=>{}}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer-monitor.js'),'utf8'),context);
  assert.equal(Object.hasOwn(window.__asciilandsDesktopMonitor.read(),'bossProbe'),false);
});
test('boss diagnostic validates timestamps and retains raw numbers without assuming their meaning',()=>{
  const base={zone:'zone-a',status:'boss-data-reported',bosses:[{health:0,respawnFieldPresent:true,respawnValueType:'number',respawnMs:12345,sessionToken:'SECRET'}]};
  assert.equal(sanitizeBossProbe(base).bosses[0].respawnMs,12345);
  for(const value of [0,-1,Infinity,NaN,1e30]){base.bosses[0].respawnMs=value;assert.equal(sanitizeBossProbe(base).bosses[0].candidateRespawnAt,null);}
  base.bosses=[null];assert.equal(sanitizeBossProbe(base).bosses[0].interpretation,'no-valid-timer-reported');
});
