(() => {
  'use strict';
  // Keep native rack tiles/handlers in place; allow this flex child to shrink
  // within the station pane instead of being clipped by its parent.
  const style = document.createElement('style');
  style.textContent = `
    html:not([data-al-extension-stale="true"]) body #game-menu .alchemy-cellar .alch-cellar-screen > .alch-grind-main > .alch-batch-tiles {
      flex: 0 1 auto !important;
      min-height: 0 !important;
      overflow-y: scroll !important;
      overflow-x: hidden !important;
      scrollbar-gutter: stable;
      overscroll-behavior-y: contain;
      align-content: start;
    }
  `;
  document.head.append(style);
})();
