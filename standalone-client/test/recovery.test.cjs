const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {recoverRenderer}=require('../recovery.cjs');
test('recovery waits for the renderer to stop before starting a fresh navigation',async()=>{
  const calls=[],contents=new EventEmitter();
  Object.assign(contents,{isDestroyed:()=>false,getURL:()=> 'https://asciilands.io/play/?zone=example',getOSProcessId:()=>123,
    forcefullyCrashRenderer:()=>calls.push('stop'),loadURL:async url=>calls.push('load:'+url)});
  assert.equal(recoverRenderer(contents,event=>calls.push(event)),true);
  assert.deepEqual(calls,['manual-renderer-recovery','stop']);
  assert.equal(recoverRenderer(contents,()=>assert.fail('duplicate recovery')),false);
  contents.emit('render-process-gone');await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,['manual-renderer-recovery','stop','renderer-recovery-loading','load:https://asciilands.io/play/?zone=example','renderer-recovery-loaded']);
  assert.equal(recoverRenderer({isDestroyed:()=>true},()=>assert.fail('Destroyed renderer')),false);
});
test('recovery also loads when the previous attempt left no renderer process',async()=>{
  const contents=new EventEmitter(),calls=[];
  Object.assign(contents,{isDestroyed:()=>false,getURL:()=> 'https://asciilands.io/play/',getOSProcessId:()=>0,forcefullyCrashRenderer:()=>assert.fail('already stopped'),loadURL:async()=>calls.push('load')});
  recoverRenderer(contents,()=>{});await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(calls,['load']);
});
