'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {postsFrom,fingerprint,compare,checkUpdates,sources}=require('../game-updates.cjs');
const post={id:'1',version:'0.4.12',title:'Asciilands 0.4.12',body:'Notes',posted_ms:100};
const review={posts:{'1':fingerprint(post)}};
const response=data=>({ok:true,text:async()=>JSON.stringify(data)});
test('new and edited notes are detected without trusting version numbers or array order',()=>{
  const newer={...post,id:'2',version:'',posted_ms:200};
  const posts=postsFrom({ok:true,posts:[post,newer]});
  assert.equal(posts[0].id,'2');
  assert.equal(compare(posts,review).changes[0].change,'new');
  assert.equal(compare([{...post,body:'Corrected notes'}],review).changes[0].change,'edited');
  assert.equal(compare([post],review).changes.length,0);
  assert.throws(()=>postsFrom({ok:true,posts:[]}));
  assert.throws(()=>postsFrom({posts:[post]}));
});
test('manual check falls back across regional feeds and labels the website snapshot',async()=>{
  const calls=[];
  const result=await checkUpdates(review,async(url,options)=>{
    calls.push(url);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');assert.ok(options.signal);
    if(url!==sources.at(-1))throw Error('offline');
    return response({ok:true,posts:[post]});
  });
  assert.deepEqual(calls,sources);assert.equal(result.savedCopy,true);assert.equal(result.changes.length,0);
});
test('valid live feed stops further requests; malformed feeds fall through and total failure is explicit',async()=>{
  let calls=0;
  const result=await checkUpdates(review,async()=>{calls++;return response({ok:true,posts:[post]});});
  assert.equal(calls,1);assert.equal(result.savedCopy,false);
  await assert.rejects(checkUpdates(review,async()=>response({ok:false})),/unavailable/);
});
