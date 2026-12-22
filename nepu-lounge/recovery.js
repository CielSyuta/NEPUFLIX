// Attach a new presentation to Nepu's actual, user-operated continuation link.
(() => {
  try{
    const handoff=JSON.parse(sessionStorage.getItem('nepu-lounge-next-view'));
    if(handoff?.until>Date.now()&&/^\/(show|movie|watch)\//.test(location.pathname)){
      document.documentElement.dataset.nfTransition='1';
      setTimeout(()=>document.documentElement.removeAttribute('data-nf-transition'),6500);
    }
  }catch{}
  const key = 'nf-last-play-v1';
  const currentPick = () => {
    try {
      const pick = JSON.parse(sessionStorage.getItem(key));
      return pick && Date.now() - pick.at < 15 * 60000 ? pick : null;
    } catch { return null; }
  };
  function remember(item) {
    if (!item?.title) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({
        title: String(item.title).slice(0,220), episode: window.__nlIdentity.episodeLabel(item),
        identity: window.__nlIdentity.key(item), at: Date.now()
      }));
    } catch {}
  }
  function show(back, pick) {
    if (document.querySelector('#nf-recovery')) return;
    const panel = document.createElement('section');
    panel.id = 'nf-recovery'; panel.dataset.nlOwned = 'recovery';
    const title = document.createElement('h1');
    title.textContent = pick?.title || 'Return to Nepu';
    const explanation = document.createElement('p');
    explanation.textContent = back ? 'Continue through Nepu to open its current catalog.' : 'This title link is unavailable. Try the current catalog.';
    const status = document.createElement('a');
    status.href = 'https://rar.to/'; status.textContent = 'Network status'; status.target = '_blank'; status.rel='noopener noreferrer';
    const recovery = document.createElement('a');
    recovery.href = pick ? '/search/'+encodeURIComponent(pick.title) : '/';
    recovery.textContent = pick ? 'Find title'+(pick.episode?' · '+pick.episode:'') : 'Open catalog';
    panel.append(title,explanation,recovery,status);
    document.body.append(panel);
    if(back) {
      // Preserve the original element, form ownership, handlers and trusted user click.
      back.setAttribute('data-nf-continue','');
      for(let node=back.parentElement;node && node!==document.body;node=node.parentElement)node.setAttribute('data-nf-ancestor','');
      back.addEventListener('click',()=>{try{sessionStorage.setItem('nf-returning','1')}catch{}},{once:true});
    }
    document.documentElement.dataset.nfRecovery = back?'continue':'missing';
  }
  function inspect() {
    if(!document.body || document.querySelector('#nf-recovery')) return;
    const heading=[...document.querySelectorAll('h1,h2')].some(n=>/^(404|page not found)$/i.test(n.textContent.trim()));
    if(!/page not found|^404\b/i.test(document.title) && !heading) return;
    const back=[...document.querySelectorAll('a,button,input[type=submit]')].find(el=>/^homepage\s*go$/i.test((el.textContent||el.value||'').trim()));
    if(back || document.readyState==='complete' && heading)show(back,currentPick());
  }
  function returnTitle(state) {
    try{
      if(location.pathname!=='/' || !state.full || sessionStorage.getItem('nf-returning')!=='1')return;
      const pick=currentPick(); if(!pick)return;
      const found=state.catalog.find(item=>window.__nlIdentity.key(item)===pick.identity);
      const notice=document.createElement('aside');
      notice.className='nf-return-pick'; notice.dataset.nlOwned='recovery';
      const link=document.createElement('a');
      link.href=found?.url||'/search/'+encodeURIComponent(pick.title);
      link.textContent=(found?'Continue ':'Find ')+pick.title+' '+(pick.episode||'');
      const close=document.createElement('button');close.textContent='Dismiss';close.onclick=()=>notice.remove();
      notice.append(link,close);document.body.append(notice);sessionStorage.removeItem('nf-returning');
    }catch{}
  }
  window.__nfRecovery={remember,returnTitle};
  document.addEventListener('DOMContentLoaded',inspect,{once:true});
  window.addEventListener('load',inspect,{once:true});
  let queued=false;
  const observer=new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;inspect()})}});
  observer.observe(document,{subtree:true,childList:true});
  window.addEventListener('load',()=>setTimeout(()=>observer.disconnect(),2500),{once:true});
  inspect();
})();
