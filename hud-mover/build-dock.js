(() => {
  'use strict';
  // Bound the in-world placement toolbar's layout only. Native controls, hidden
  // states, warning text and construction handlers remain owned by the game.
  const style=document.createElement('style');
  style.textContent=`
    html:not([data-al-extension-stale="true"]) body #build-mode-dock {
      height:auto!important; min-height:0!important;
      align-content:start!important; align-items:start!important;
      grid-auto-rows:max-content!important;
    }
    html:not([data-al-extension-stale="true"]) body #build-mode-dock.ui-game-dock {
      grid-template-rows:none!important;
    }
    html:not([data-al-extension-stale="true"]) body #build-mode-dock>.ui-dock-main,
    html:not([data-al-extension-stale="true"]) body #build-mode-dock>#build-mode-quick,
    html:not([data-al-extension-stale="true"]) body #build-mode-dock>#build-mode-copy {
      height:auto!important; min-height:0!important; align-self:start!important;
    }
  `;
  document.head.append(style);
})();
