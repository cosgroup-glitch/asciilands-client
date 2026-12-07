'use strict';
const hosts={eu:'api.asciilands.io',na:'api-na.asciilands.io',ap:'api-ap.asciilands.io'};
async function runNetworkCheck({realm,chromiumFetch,nodeFetch=globalThis.fetch,now=()=>Date.now()}){
  const targets=[{label:'game-site',url:'https://asciilands.io/play/build.json'}];
  if(hosts[realm])targets.push({label:'selected-gateway',url:`https://${hosts[realm]}/healthz/gateway`});
  const samples=[];
  for(let round=1;round<=2;round++){
    const rows=await Promise.all(targets.flatMap(target=>[['chromium',chromiumFetch],['node',nodeFetch]].map(async([engine,fetcher])=>{
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000),start=now();
      try{
        if(typeof fetcher!=='function')return {round,target:target.label,engine,error:'unavailable'};
        const response=await fetcher(target.url,{signal:controller.signal,credentials:'omit',redirect:'error',cache:'no-store'});
        await response.text();
        return {round,target:target.label,engine,status:response.status,ok:response.ok,durationMs:Math.max(0,now()-start)};
      }catch(error){
        const code=error?.cause?.code||error?.code;
        return {round,target:target.label,engine,durationMs:Math.max(0,now()-start),error:controller.signal.aborted?'timeout':['ECONNRESET','ENOTFOUND','EAI_AGAIN','ETIMEDOUT','ECONNREFUSED'].includes(code)?code:'network-error'};
      }finally{clearTimeout(timer);}
    })));
    samples.push(...rows);
  }
  return {captured:new Date().toISOString(),realm:hosts[realm]?realm:'unknown',scope:'Public HTTPS reachability only; does not test persistent WebSocket stability or game simulation',samples};
}
module.exports={runNetworkCheck};
