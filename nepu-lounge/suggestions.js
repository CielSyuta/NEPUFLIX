/* The native player stays mounted. Its existing column makes room for this list. */
window.__nlSuggestions = function({save,openDetails,advance}){
  const api=window.__nepuLoungeAPI, {escape:e, safe, imageURL}=api;
  const {key,cleanTitle,episodeLabel,episodes}=window.__nlIdentity;
  const {rank,load}=window.__nlRecommend;
  const icon=window.__nlIcon;
  const host=document.createElement('aside');
  host.id='nl-recommendations';host.dataset.nlOwned='recommendations';
  host.setAttribute('aria-label','Watch next');
  const ui=host.attachShadow({mode:'open'});
  ui.innerHTML=`<link rel="stylesheet" href="${e(chrome.runtime.getURL('suggestions.css'))}"><link rel="stylesheet" href="${e(chrome.runtime.getURL('watch-themes.css'))}"><section></section>`;
  const pane=ui.querySelector('section');
  let owner,request,here,route='',selected='all',items=[],remote=[],local=[],loading=false,limit=10,last='';
  const mediaType=()=>here.kind==='anime'?'anime':here.kind==='movies'?'movies':'shows';
  const track=i=>(i.title+' '+key(i)).match(/\b(dub|sub)(?:bed)?\b/i)?.[1].toLowerCase()||'';
  const name=i=>(cleanTitle(i.title)||i.title).replace(/^\s*\[(?:dub|sub)\]\s*/i,'').replace(/\s*\((?:19|20)\d{2}\)\s*$/,'')||i.title;
  const art=i=>{
    const src=imageURL(i.backdrop||i.image);
    return `<div class="thumb">${icon('play')}${src?`<img loading="lazy" src="${e(src)}" alt="">`:''}
      ${episodeLabel(i)?`<small>${e(episodeLabel(i))}</small>`:''}</div>`;
  };
  function upNext(){
    const a=api.nextLink();
    if(!a)return '';
    const episode=episodes().find(i=>i.url===a.href)||{url:a.href,title:a.textContent};
    const label=episodeLabel(episode);
    const title=episode.title.replace(/^(?:next\s+)?(?:season\s*\d+\s*:?[\s-]*)?episode\s*\d*\s*[:.–-]?\s*/i,'').trim();
    const subtitle=title&&!/^season\b/i.test(title)?title:name(here);
    return `<div class="heading"><h2>Up next</h2><button class="auto" role="switch" aria-checked="${api.getData().next}" title="Automatically play next episode" data-auto>Autoplay <i></i></button></div>
      <a class="next" href="${e(a.href)}" data-advance>${art({...here,...episode})}
       <div class="description"><strong>${e(subtitle)}</strong><span>Next episode${label?' · '+e(label):''}</span></div>${icon('next')}</a>`;
  }
  function card(item,index){
    const on=api.has('saved',item);
    const year=item.year||item.title.match(/\b(?:19|20)\d{2}\b/)?.[0];
    const type=({anime:'Anime',movies:'Movie',shows:'TV series'})[item.kind];
    const info=[item.reason||type,year].filter(Boolean).join(' · ');
    const footer=[track(item).toUpperCase(),item.rating?'IMDb '+item.rating:'',item.runtime].filter(Boolean);
    const action=on?'Remove from Watchlist':'Add to Watchlist';
    return `<article>
      <a href="${e(safe(item.url))}" title="${e(item.title)}">${art(item)}
        <div class="description"><strong>${e(name(item))}</strong><span>${e(info)}</span>
         ${footer.length?`<em>${e(footer.join(' · '))}</em>`:''}</div></a>
      <div class="tools"><button data-save="${index}" aria-pressed="${on}" title="${action}" aria-label="${action} · ${e(name(item))}">${icon(on?'check':'plus')}</button>
      <button data-info="${index}" title="More info" aria-label="More info · ${e(name(item))}">${icon('more')}</button></div>
    </article>`;
  }
  function paint(){
    if(!here)return;
    const type=mediaType(),prev=pane.scrollTop;
    const tracks=new Set(items.map(track).filter(Boolean));
    const choices=tracks.size>1?[['all','All'],['dub','Dubbed'],['sub','Subbed']]:[];
    if(!choices.length)selected='all';
    const filtered=items.map((i,n)=>({i,n})).filter(({i})=>selected==='all'||track(i)===selected);
    const heading=type==='anime'?'More anime':'More like this';
    pane.innerHTML=upNext()+`<div class="heading related"><h2>${heading}</h2><a href="/${type}">Explore ${icon('right')}</a></div>
      ${choices.length?`<div class="picks">${choices.map(([id,label])=>`<button data-pick="${id}" aria-pressed="${selected===id}">${label}</button>`).join('')}</div>`:''}
      <div class="cards">${filtered.slice(0,limit).map(({i,n})=>card(i,n)).join('')}</div>
      ${filtered.length>limit?'<button class="more" data-more>Show more</button>':''}
      ${!filtered.length?(loading?'<div class="load" role="status">Finding similar titles…</div>':`<p>Recommendations are unavailable on this page.</p><a class="more" href="/${type}">Browse ${type}</a>`):''}`;
    pane.scrollTop=prev;
  }
  function update(){
    if(!here)return;
    const p=api.profile(),type=mediaType();
    const candidates=[...local,...remote,...p.liked,...p.saved].filter(i=>i.image||i.backdrop||i.related);
    const ranked=rank(here,candidates,p,{limit:60});
    const same=ranked.filter(i=>i.kind===type || i.related);
    items=(same.length||type==='anime'?same:ranked).slice(0,36);
    paint();
  }
  function close(){
    request?.abort();request=null;host.remove();
    owner?.classList.remove('nl-suggest-layout');owner=null;
    route='';here=null;last='';remote=[];local=[];items=[];pane.innerHTML='';
  }
  function refresh(watching,catalog){
    const bar=document.querySelector('#nl-watch-tools');
    if(!watching||!bar||document.documentElement.classList.contains('nf-trailer')){if(owner)close();return}
    const frame=bar.nextElementSibling;
    const column=bar.closest('.nl-watch-content')||bar.closest('main,.app-content')||bar.parentElement;
    if(!column||!frame)return;
    if(owner!==column||!host.isConnected){
      owner?.classList.remove('nl-suggest-layout');owner=column;
      let branch=frame;
      while(branch.parentElement&&branch.parentElement!==owner)branch=branch.parentElement;
      if(column!==document.body)column.classList.add('nl-suggest-layout');
      host.classList.toggle('beside',column!==document.body);
      branch.after(host);
    }
    const next=bar.querySelector('[data-watch=next]')?.getAttribute('href');
    const marker=[next,api.getData().active,api.getData().next,catalog.length].join('|');
    if(route===location.href){
      if(last!==marker){last=marker;local=catalog;update()}
      return;
    }
    request?.abort();
    route=location.href;here=api.current();last=marker;selected='all';limit=10;
    local=catalog;remote=[];items=[];loading=true;pane.scrollTop=0;
    const id=request=new AbortController();
    update();
    load(here,id.signal).then(results=>{
      if(id!==request||id.signal.aborted)return;
      remote=results;loading=false;update();
    });
  }
  ui.addEventListener('error',ev=>{if(ev.target.matches?.('img'))ev.target.remove()},true);
  ui.addEventListener('click',ev=>{
    const el=ev.target.closest('a,button');if(!el)return;
    const d=el.dataset;
    if('advance' in d && !ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey){ev.preventDefault();advance();return}
    if('auto' in d){api.getData().next=!api.getData().next;api.write();paint();return}
    if('more' in d){limit+=10;paint();return}
    if(d.pick){selected=d.pick;limit=10;paint();return}
    if(d.save!==undefined){save(items[Number(d.save)]);return}
    if(d.info!==undefined)openDetails(items[Number(d.info)]);
  });
  return {refresh,update,close};
};
