'use strict';
const {createHash}=require('node:crypto');
const sources=[
  'https://api.asciilands.io/v1/public/changelog',
  'https://api-na.asciilands.io/v1/public/changelog',
  'https://api-ap.asciilands.io/v1/public/changelog',
  'https://asciilands.io/changelog.json'
];
function postsFrom(data){
  if(data?.ok!==true||!Array.isArray(data.posts))throw Error('Invalid patch notes');
  const posts=data.posts.filter(p=>p&&typeof p.id==='string'&&typeof p.body==='string'&&Number.isFinite(p.posted_ms))
    .slice(0,300).map(p=>({id:p.id.slice(0,100),version:String(p.version||'').slice(0,40),title:String(p.title||'Patch notes').slice(0,160),body:p.body.slice(0,30000),posted_ms:p.posted_ms}))
    .sort((a,b)=>b.posted_ms-a.posted_ms);
  if(!posts.length)throw Error('Empty patch notes');
  return posts;
}
function fingerprint(post){return createHash('sha256').update(JSON.stringify([post.version,post.title,post.body])).digest('hex');}
function compare(posts,review){
  const known=review.posts||{};
  return {latest:posts[0],changes:posts.filter(p=>known[p.id]!==fingerprint(p)).map(p=>({...p,change:Object.hasOwn(known,p.id)?'edited':'new'}))};
}
async function checkUpdates(review,fetcher=globalThis.fetch){
  for(const source of sources){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
    try{
      const response=await fetcher(source,{signal:controller.signal,redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'application/json'}});
      if(!response.ok)throw Error('Server unavailable');
      const text=await response.text();if(text.length>1000000)throw Error('Patch notes too large');
      const posts=postsFrom(JSON.parse(text));
      return {...compare(posts,review),source,savedCopy:source===sources.at(-1),checkedAt:new Date().toISOString()};
    }catch{}finally{clearTimeout(timer);}
  }
  throw Error('Patch notes are unavailable from all game servers and the website. Try again later or open the patch notes page.');
}
module.exports={postsFrom,fingerprint,compare,checkUpdates,sources};
