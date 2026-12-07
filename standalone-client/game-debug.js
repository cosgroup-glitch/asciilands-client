(() => {
  'use strict';
  const fields=new Set(['Build','Connection','Gateway','Gateway probe','Zone','Map','State','Field guide','Viewport','Page','Browser','Last status','World frames','Native readiness','Map readiness','Render configuration','Render phases','Graphics check','Graphics context','Movement transport','Received messages','Last socket close']);
  function sanitize(value){
    if(!value||typeof value!=='object'||typeof value.capturedAt!=='string'||!Number.isFinite(Date.parse(value.capturedAt)))return null;
    const lines=String(value.text||'').slice(0,30000).split(/\r?\n/);
    const identity=lines.find(line=>line.startsWith('Character: '))?.slice(11).trim();
    const text=lines.filter(line=>fields.has(line.split(':',1)[0])).slice(0,40).map(line=>{
      if(identity&&identity.length>2)line=line.split(identity).join('[player]');
      return line.replace(/\b(?:https?|wss?):\/\/[^\s]+/gi,raw=>{try{const url=new URL(raw);return url.origin+url.pathname;}catch{return '[URL]';}})
        .replace(/\b(?:session[_ -]?token|access[_ -]?token|ticket|authorization|password)\s*[:=]\s*[^\s,;]+/gi,'[redacted]').slice(0,1800);
    }).join('\n').slice(0,12000);
    return {capturedAt:value.capturedAt,status:value.status==='available'&&!text?'unavailable':['available','unavailable','error'].includes(value.status)?value.status:'unavailable',text};
  }
  function createCollector(read,now=()=>Date.now()){
    let cached=null,last=-Infinity,collecting=false;
    return function capture(force=false){
      if(collecting||(!force&&now()-last<1000))return cached;
      collecting=true;last=now();
      try{const text=read();cached=sanitize({capturedAt:new Date(now()).toISOString(),status:typeof text==='string'?'available':'unavailable',text:typeof text==='string'?text:''});}
      catch{cached={capturedAt:new Date(now()).toISOString(),status:'error',text:''};}
      finally{collecting=false;}
      return cached;
    };
  }
  function createHistory(){
    const state={latest:null,lastAvailable:null,lastIncident:null,lastFailure:null,recent:[]};
    function update(value,incident=false,reason=null){
      const entry=sanitize(value);if(!entry)return;
      const previousAvailable=state.lastAvailable;
      state.latest=entry;if(entry.status==='available')state.lastAvailable=entry;
      if(incident)state.lastIncident=entry;
      if(['socket-closed','socket-error','offline','script-error','unhandled-rejection','loading-slow','main-thread-stall','problem-marked'].includes(reason))state.lastFailure={...entry,reason,previousAvailable};
      if(state.recent.at(-1)?.capturedAt!==entry.capturedAt){state.recent.push(entry);if(state.recent.length>12)state.recent.shift();}
    }
    return {state,update};
  }
  if(typeof module==='object'&&module.exports){module.exports={sanitize,createCollector,createHistory};return;}
  window.__asciilandsGameDebug={sanitize,createCollector};
})();
