(() => {
  'use strict';
  const root=document.documentElement,key='asciilandsOreCatalogV1';
  function clean(raw){
    const nodes=Array.isArray(raw?.nodes)?raw.nodes.filter(n=>n&&typeof n.zone==='string'&&n.zone.length<=200&&typeof n.id==='string'&&n.id.length<=200&&typeof n.type==='string'&&n.type.length<=40&&Number.isFinite(n.x)&&Number.isFinite(n.y)).slice(-20000):[];
    const colors=Array.isArray(raw?.colors)?raw.colors.filter(c=>c&&typeof c.type==='string'&&c.type.length<=40&&/^#[0-9a-f]{6}$/i.test(c.color)).slice(-200):[];
    return {nodes,colors};
  }
  AsciilandsStorage.get(key).then(saved=>root.setAttribute('data-al-ore-catalog',JSON.stringify(clean(saved[key]))));
  new MutationObserver(()=>{
    try{
      const catalog=clean(JSON.parse(root.getAttribute('data-al-ore-save')));
      AsciilandsStorage.set({[key]:catalog});
      root.setAttribute('data-al-ore-catalog',JSON.stringify(catalog));
    }catch{/* Ignore malformed page-side requests. */}
  }).observe(root,{attributes:true,attributeFilter:['data-al-ore-save']});
})();
