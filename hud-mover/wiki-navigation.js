(() => {
  'use strict';
  if(window.parent===window)return;
  let previous='';
  function report(){
    const signature=location.href+'\n'+document.title;if(signature===previous)return;previous=signature;
    window.parent.postMessage({type:'asciilands-wiki-navigation',url:location.href,title:document.title.slice(0,80)},'https://asciilands.io');
  }
  document.addEventListener('click',event=>{
    const link=event.target.closest?.('a[href]');if(!link||event.button!==0)return;
    let target;try{target=new URL(link.href);}catch{return;}
    if(target.origin!=='https://wiki.asciilands.io'||!(link.target==='_blank'||event.ctrlKey||event.metaKey))return;
    event.preventDefault();window.parent.postMessage({type:'asciilands-wiki-open-tab',url:target.href,title:link.textContent.trim().slice(0,80)},'https://asciilands.io');
  },true);
  window.addEventListener('popstate',report);window.addEventListener('hashchange',report);window.addEventListener('load',report);
  report();setInterval(report,500);
})();
