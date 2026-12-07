'use strict';
const WIKI_ORIGIN='https://wiki.asciilands.io';
function isolateWiki(app){
  // The wiki is a same-site subdomain. Give it a dedicated renderer even when
  // embedded, so synchronous wiki work cannot monopolize the game's JS thread.
  app.commandLine.appendSwitch('isolate-origins',WIKI_ORIGIN);
}
function observeWiki(contents,log){
  const isWiki=value=>{try{const u=new URL(value);return u.origin===WIKI_ORIGIN&&!u.username&&!u.password;}catch{return false;}};
  contents.on('did-start-navigation',(event,url,_inPlace,isMainFrame)=>{
    if((event.isMainFrame??isMainFrame)===false&&isWiki(event.url||url))log('wiki-navigation-started');
  });
  contents.on('did-frame-finish-load',(_event,isMainFrame,processId,routingId)=>{
    if(isMainFrame)return;
    try{
      const frame=contents.mainFrame.framesInSubtree.find(f=>f.processId===processId&&f.routingId===routingId);
      if(frame&&isWiki(frame.url))log('wiki-frame-loaded',{isolated:frame.osProcessId!==contents.mainFrame.osProcessId});
    }catch{/* A frame can disappear during close or tab switching. */}
  });
  contents.on('did-fail-load',(_event,code,_description,url,isMainFrame)=>{
    if(isMainFrame===false&&isWiki(url)&&code!==-3)log('wiki-frame-load-failed',{code});
  });
}
module.exports={isolateWiki,observeWiki,WIKI_ORIGIN};
