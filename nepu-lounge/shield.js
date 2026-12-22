(() => {
  // The host denies all new windows. Only direct clicks on NEPUFLIX's own
  // support links can request an external destination.
  window.addEventListener('click',event=>{
    if(!event.isTrusted || !document.documentElement.dataset.nfDesktop)return;
    const path=event.composedPath();
    const a=path.find(node=>node.tagName==='A');
    if(!a || a.target!=='_blank')return;
    event.preventDefault();
    if(a.origin===location.origin){
      location.assign(a.href);
      return;
    }
    if(!path.some(node=>node.dataset?.nlOwned))return;
    window.dispatchEvent(new CustomEvent('nf-external',{detail:a.href}));
  },true);

  // Clear injected ad layers without touching media, captions or app dialogs.
  const selectors=[
    'iframe[src*="popads.net/"]','iframe[src*="popcash.net/"]',
    'iframe[src*="doubleclick.net/"]','iframe[src*="googlesyndication.com/"]',
    '[data-ad-slot]','[data-ad-client]','.adsbygoogle','.ad-overlay','.ad-popup',
    '.popunder','.ad-banner','[id^="google_ads_iframe_"]'
  ].join(',');
  function clean(node){
    if(node.nodeType!==1||node.closest('[data-nl-owned]'))return;
    if(node.matches(selectors)&&!node.querySelector('video,#oframeplayer'))node.remove();
    else for(const ad of node.querySelectorAll(selectors)){
      if(!ad.closest('[data-nl-owned]')&&!ad.querySelector('video,#oframeplayer'))ad.remove();
    }
  }
  new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes)clean(node);
  }).observe(document,{subtree:true,childList:true});
  if(document.body)clean(document.body);
})();
