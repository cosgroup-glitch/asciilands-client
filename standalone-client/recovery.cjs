'use strict';
const recovering=new WeakSet();
function recoverRenderer(contents,log){
  if(!contents||contents.isDestroyed()||recovering.has(contents))return false;
  recovering.add(contents);
  const target=contents.getURL()||'https://asciilands.io/play/';
  log('manual-renderer-recovery');
  let timer,started=false;
  function load(){
    if(started)return;started=true;clearTimeout(timer);contents.removeListener('render-process-gone',gone);
    setImmediate(()=>{
      if(contents.isDestroyed()){recovering.delete(contents);return;}
      log('renderer-recovery-loading');
      Promise.resolve().then(()=>contents.loadURL(target)).then(()=>log('renderer-recovery-loaded'),error=>log('renderer-recovery-failed',{name:error.name})).finally(()=>recovering.delete(contents));
    });
  }
  function gone(){load();}
  contents.once('render-process-gone',gone);
  // A previous recovery can leave the renderer already dead. In that state
  // there may be no second process-gone event to wait for.
  if(contents.getOSProcessId()===0)load();
  else{
    timer=setTimeout(load,3000);timer.unref?.();
    try{contents.forcefullyCrashRenderer();}catch(error){log('renderer-recovery-stop-failed',{name:error.name});load();}
  }
  return true;
}
module.exports={recoverRenderer};
