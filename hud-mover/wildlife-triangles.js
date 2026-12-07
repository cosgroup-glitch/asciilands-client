(() => {
  'use strict';
  const selector='#minimap-svg path[data-wildlife]';
  function update(root){
    if(root.matches?.(selector))root.setAttribute('d','M0,-4 L3.8,3 L-3.8,3 Z');
    for(const marker of root.querySelectorAll?.(selector)||[])
      marker.setAttribute('d','M0,-4 L3.8,3 L-3.8,3 Z');
  }
  update(document);
  // Apply to the game's replacement wildlife markers before the next paint.
  new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes)update(node);
  }).observe(document.body,{childList:true,subtree:true});
})();
