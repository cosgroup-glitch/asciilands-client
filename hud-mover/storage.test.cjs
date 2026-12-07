const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/storage.js','utf8');
function setup(local,id='test'){
  const attrs={},notes=[];
  const context={chrome:{runtime:{id},storage:{local}},document:{documentElement:{setAttribute:(k,v)=>attrs[k]=v},body:{append:n=>notes.push(n)},createElement:()=>({style:{},setAttribute:()=>{}})}};
  vm.runInNewContext(source,context);return {storage:context.AsciilandsStorage,attrs,notes};
}
(async()=>{
  let env=setup({get:async()=>({saved:42}),set:async()=>{}});
  assert.equal((await env.storage.get('saved')).saved,42);
  env=setup({set:()=>{throw Error('Extension context invalidated.');}});
  assert.equal(await env.storage.set({x:1}),false);
  assert.equal(env.storage.stale,true);
  assert.equal(env.attrs['data-al-ore-enabled'],'false');
  assert.equal(env.attrs['data-al-ui-editing'],'false');
  await env.storage.set({x:2});assert.equal(env.notes.length,1);
  env=setup({get:async()=>{throw Error('Extension context invalidated.');}});
  assert.equal(Object.keys(await env.storage.get('x')).length,0);
  assert.equal(env.storage.stale,true);
  env=setup({set:async()=>{throw Error('quota exceeded');}});
  await env.storage.set({x:1});assert.equal(env.storage.stale,false);
  assert.equal(env.attrs['data-al-storage-error'],'Settings could not be saved.');
  console.log('Storage checks passed: sync/async invalidation, no repeat calls, notice, and ordinary errors.');
})().catch(e=>{console.error(e);process.exitCode=1;});
