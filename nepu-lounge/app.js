/* One browsing surface for the catalog, personal library and in-player search. */
(() => {
  'use strict';
  if(window.__nlApp)return;
  window.__nlApp=true;
  window.__nepuLoungeReady.then(api=>{
    const {safe,imageURL,escape:e,getData:data,profile:p,has,write}=api;
    const {key,episodeLabel,cleanTitle,episodes}=window.__nlIdentity;
    const catalog=window.__nlCatalog, icon=window.__nlIcon, root=document.documentElement;
    const host=document.createElement('div');
    host.id='nl-app';host.dataset.nlOwned='app';
    document.body.append(host);
    const ui=host.attachShadow({mode:'open'});
    ui.innerHTML=`${['app.css','themes.css','personalize.css'].map(name=>`<link rel="stylesheet" href="${e(chrome.runtime.getURL(name))}">`).join('')}
      <div class="app">
        <header class="top"></header>
        <main class="viewport" hidden></main>
        <div class="modal" hidden></div>
        <button data-action="restore" class="restore" hidden>Back to NEPUFLIX</button>
        <div class="toast" role="status"></div>
      </div>`;
    const $=s=>ui.querySelector(s), top=$('.top'), main=$('main'), modal=$('.modal');
    const state={view:'home',query:'',kind:'all',sort:'page',featured:0,modal:null,original:false,route:location.href,
      catalog:[],groups:[],features:[],links:[],pagination:[],remote:[],watch:false,full:false,signature:'',waiting:false};
    let detailAbort, timer, toastTimer, searchTimer, returnFocus, overlay=false;
    const details=new Map(), staged=new Map(), live=new Map();
    const watch=window.__nlWatch({host,open,toast,save,original:()=>state.original,isOpen:()=>overlay||!!state.modal});
    const suggestions=window.__nlSuggestions({save,openDetails,advance:watch.advance});
    const desk=window.__nlDesk({
      api, read:(doc,url)=>({...catalog.collect(doc),links:categoryLinks(doc,url),pagination:readPages(doc)}),
      position:()=>!state.watch&&state.full&&!state.original&&state.view!=='search'?{
        view:state.view,sort:state.sort,kind:state.kind,featured:state.featured,top:main.scrollTop,
        rails:[...ui.querySelectorAll('.rail')].map(n=>n.scrollLeft).slice(0,35)
      }:null,
      loading:on=>{$('.app').classList.toggle('loading',on);main.setAttribute('aria-busy',String(on))},
      restore:restorePage,
      show:(page,pos,background)=>{
        if(background){
          if(state.route===location.href && !state.watch && !state.modal){
            Object.assign(state,page);paint();
          }
          return;
        }
        closeModal();stopSearch();
        Object.assign(state,page,{route:location.href,full:true,watch:false,original:false});
        restorePage(pos);
        if(desk.launched)document.title=(destination()?.[1]||'Home')+' · NEPUFLIX';
      },
      goNative:(url,pop)=>pop?location.replace(url):location.assign(url)
    });
    function animate(){
      if(!main.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
      main.animate([{opacity:.45,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'});
    }
    function restorePage(pos){
      state.view=['home','browse','liked','saved','history','settings'].includes(pos?.view)?pos.view:'home';
      state.sort=pos?.sort||'page';state.kind=pos?.kind||'all';
      state.featured=state.features[pos?.featured]?pos.featured:0;
      render(true);main.scrollTop=Number(pos?.top)||0;
      ui.querySelectorAll('.rail').forEach((r,i)=>r.scrollLeft=Number(pos?.rails?.[i])||0);
      animate();styleTop();
    }
    const title=i=>cleanTitle(i.title)||i.title;
    const kind=i=>({anime:'Anime',movies:'Movie',shows:'TV show'})[i.kind]||'Series';
    const unique=items=>{
      const seen=new Set();
      return items.filter(i=>{const id=key(i);if(!id||seen.has(id)||!safe(i.url))return false;seen.add(id);return true});
    };
    const all=()=>unique([...state.remote,...state.catalog,...p().saved,...p().history,...p().liked]);
    const lookup=url=>staged.get(url)||all().find(i=>i.url===url);
    const ratio=i=>i?.duration?Math.min(100,Math.max(0,(i.time||0)/i.duration*100)):0;
    const playing=i=>p().history.find(x=>key(x)===key(i));
    const saved=i=>has('saved',i);
    const artwork=(src,lazy=true,alternates=[])=>imageURL(src)?`<img decoding="async" data-sources="${e(JSON.stringify(alternates))}" ${lazy?'loading="lazy"':'fetchpriority="high"'} src="${e(imageURL(src))}" alt="" draggable="false">`:'';
    const mark='<svg viewBox="0 0 36 38" aria-hidden="true"><path fill="#ff3a32" d="m21 0 2 13 13 5-15 5-8 15-1-15L0 18l13-5z"/><path fill="#fff" d="m15 13 10 5-10 5z"/></svg>';
    const picture=(name,person)=>`<span class="avatar a${person.avatar||0}">${e([...name][0].toUpperCase())}</span>`;
    const closeBtn=`<button class="round close" data-close aria-label="Close">${icon('close')}</button>`;
    const personalTools=window.__nfPersonalize({api,ui,state,desk,dialog,closeModal,render,paint,toast,rail,closeBtn,refreshSuggestions:suggestions.update});
    const studio=window.__nfStudio?.({api,ui,state,desk,details,toast,watch});
    const sections={home:'Home',browse:'Browse',saved:'Watchlist',history:'Watch history',liked:'Favorites',settings:'Settings',search:'Search',episodes:'Episodes'};
    const home=()=>location.pathname==='/'||/^\/home\/?$/.test(location.pathname);
    const routeQuery=()=>{
      const query=location.pathname.match(/^\/search\/([^/]+)/i)?.[1];
      try{return query?decodeURIComponent(query.replace(/\+/g,' ')):''}catch{return ''}
    };
    const nav=[['/','Home'],['/shows','TV Shows'],['/movies','Movies'],['/anime','Anime'],['/trends','Trending']];
    function toast(msg){
      const t=$('.toast'); t.textContent=msg;t.classList.add('visible');clearTimeout(toastTimer);
      toastTimer=setTimeout(()=>t.classList.remove('visible'),2600);
    }
    function save(item){
      if(!item)return;
      const added=api.toggle('saved',item);
      suggestions.update();
      watch.refreshButtons(true);
      if(!main.hidden)paint();
      if(state.modal?.item)detailBody();
      toast((added?'Saved to ':'Removed from ')+data().active+'’s Watchlist'+(episodeLabel(item)?' · '+episodeLabel(item):''));
    }
    function header(){
      const tabs=nav.map(([path,label])=>{
        const active=state.view==='home' && (path==='/'?home():location.pathname===path||location.pathname.startsWith(path+'/'));
        return `<a href="${path}" ${active?'aria-current="page"':''}>${label}</a>`;
      }).join('');
      const view=(v)=>`<button data-view="${v}" ${state.view===v?'aria-current="page"':''}>${sections[v]}</button>`;
      top.innerHTML=`${desk.launched?'<button class="round desk-back" data-action="desk-back" title="Back" aria-label="Back">'+icon('back')+'</button>':''}<a class="brand" href="/" aria-label="NEPUFLIX home"><img src="${e(chrome.runtime.getURL('nepuflix.png'))}" alt="NEPUFLIX"></a>
        <nav>${tabs}${view('saved')}${view('browse')}</nav>
        <button class="mini" data-action="menu" aria-label="Browse sections">Browse ${icon('down')}</button>
        <div class="spacer"></div>
        <label class="find">${icon('search')}<input id="find" type="search" value="${e(state.view==='home'?routeQuery():state.query)}" autocomplete="off" maxlength="180" placeholder="Search Nepu" aria-label="Search Nepu"><kbd>/</kbd></label>
        ${overlay && state.view!=='home'?`<button class="round" data-action="return" aria-label="Back to ${state.watch?'video':'home'}">${icon('close')}</button>`:''}
        <button class="user" data-action="profiles" title="${e(data().active)} · Switch profile">${picture(data().active,p())}${icon('down')}</button>
        <button class="round options" data-action="menu" aria-label="Library and settings">${icon('adjust')}</button>`;
    }
    function saveBtn(i,large=false){
      const on=saved(i),label=on?'Remove from Watchlist':'Add to Watchlist';
      return `<button class="${large?'btn glass':'round add'}" data-save="${e(i.url)}" aria-label="${label}" title="${label}" aria-pressed="${on}">${icon(on?'check':'plus')}${large?(on?'In watchlist':'Watchlist'):''}</button>`;
    }
    function meta(i,featured=false){
      const values=[featured?'':kind(i),episodeLabel(i),i.year&&(featured||!i.title.includes(i.year))?i.year:'',i.runtime,i.rating?'IMDb '+i.rating:''];
      return values.filter(Boolean).map(s=>`<span>${e(s)}</span>`).join('');
    }
    function card(i,history=false,portrait=false){
      // Prefer the fresh Nepu link for the same episode over an older saved link.
      const fresh=live.get(key(i));
      if(fresh && fresh!==i)i={...i,...fresh,image:fresh.image||i.image};
      const href=e(i.url),label=e(title(i)),ep=episodeLabel(i),prog=history?i:playing(i),percent=ratio(prog);
      staged.set(i.url,i);
      const image=(portrait?i.image:i.backdrop)||i.image;
      return `<article class="card ${portrait?'portrait':''}">
        <div class="tile">
          <a class="art" href="${href}" aria-label="Play ${label} ${ep}">
            <span class="fallback"><strong>${label}</strong></span>${artwork(image,!portrait,i.alternates)}
            ${ep?`<b class="tag">${ep}</b>`:''}
            <span class="start">${icon('play')}</span>
            ${percent?`<span class="progress"><i style="width:${percent}%"></i></span>`:''}
          </a>
          ${saveBtn(i)}
          ${history?`<button class="round hide" data-hide="${href}" title="${has('hidden',i)?'Show in Continue watching':'Hide from Continue watching'}" aria-label="Toggle in Continue watching">${icon(has('hidden',i)?'replay':'close')}</button>`:''}
        </div>
        <div class="caption"><div><a href="${href}" title="${label}">${label}</a>
        <small>${e([i.reasons?.[0]||ep||kind(i),percent?(percent>=95?'Watched':Math.ceil((prog.duration-prog.time)/60)+' min left'):i.year||''].filter(Boolean).join('  ·  '))}</small></div>
        <button class="round" title="More info" aria-label="Details for ${label}" data-detail="${href}">${icon('more')}</button></div></article>`;
    }
    function rail(name,items,history=false,portrait=false,view=''){
      if(!items.length)return '';
      return `<section class="shelf"><div class="rowhead"><h2>${e(name)}</h2>${view?`<button data-view="${view}">View all ${icon('right')}</button>`:''}
        <div class="spacer"></div>
        <button data-scroll="-1" aria-label="Scroll left">${icon('left')}</button><button data-scroll="1" aria-label="Scroll right">${icon('right')}</button>
        </div><div class="rail ${portrait?'posters':''}">${items.map(i=>card(i,history,portrait)).join('')}</div></section>`;
    }
    function hero(){
      const list=state.features, i=list[state.featured]||list[0];
      if(!i)return '';
      staged.set(i.url,i);
      const label=i.year?title(i).replace(/\s*\((?:19|20)\d{2}\)$/,''):title(i),progress=ratio(playing(i));
      return `<section class="hero ${i.backdrop?'wide':'poster'}">
        <div class="backdrop">${artwork(i.backdrop||i.image,false)}</div>
        ${!i.backdrop?`<div class="cover">${artwork(i.image,false)}</div>`:''}
        <div class="shade"></div><div class="lead">
          <div class="eyebrow">${mark} ${kind(i)}</div>
          <h1 class="${label.length>46?'long':''}">${e(label)}</h1>
          <div class="meta">${meta(i,true)}</div>
          ${i.description?`<p>${e(i.description)}</p>`:''}
          <div class="buttons"><a class="btn white" href="${e(i.url)}">${icon('play')}${progress>0&&progress<95?'Resume':'Play'}</a>
          <button class="btn glass" data-detail="${e(i.url)}">${icon('info')}More info</button>${saveBtn(i)}</div>
        </div>
        ${list.length>1?`<div class="slider"><button class="round" data-step="-1" aria-label="Previous feature">${icon('left')}</button>
          ${list.map((item,n)=>`<button class="pip" data-feature="${n}" aria-label="Feature ${e(title(item))}" aria-pressed="${n===state.featured}"></button>`).join('')}
          <button class="round" data-step="1" aria-label="Next feature">${icon('right')}</button></div>`:''}
        </section>`;
    }
    function readPages(doc=document){
      return [...doc.querySelectorAll('.pagination a[href],main a[rel=next],main a[rel=prev],.pager a[href]')].filter(a=>safe(a.href)&&!a.closest('[data-nl-owned]')).map(a=>({url:a.href,label:a.textContent.trim()||a.rel}));
    }
    function pages(){
      return state.pagination.length?`<nav class="pages">${state.pagination.map(a=>`<a href="${e(a.url)}">${e(a.label)}</a>`).join('')}</nav>`:'';
    }
    function personal(){
      // Older versions recorded visits to title profiles and error pages.
      // Keep the library intact, but limit this rail to one entry per show.
      const shows=new Set();
      const history=unique(p().history).filter(i=>{
        if(/^(?:page not found|404(?: not found)?|just a moment(?:\.{3}|…)?|attention required|nepu)$/i.test(title(i)))return false;
        if(!i.time && !episodeLabel(i) && (/^profile of /i.test(i.title)||/^\/serie(?:s)?\//.test(new URL(i.url).pathname)))return false;
        const id=i.kind==='movies'?key(i):fold(title(i));
        if(shows.has(id))return false;
        shows.add(id);
        return !has('hidden',i);
      });
      const ongoing=history.filter(i=>ratio(i)<95);
      return (ongoing.length?rail('Continue watching',ongoing.slice(0,24),true,false,'history'):rail('Recently watched',history.slice(0,24),true,false,'history'))+
        personalTools.forYou()+rail('Watchlist',unique(p().saved).slice(0,24),false,false,'saved');
    }
    const types=[['shows','TV Shows'],['movies','Movies'],['anime','Anime']];
    const destination=()=>nav.slice(1,4).find(([path])=>location.pathname===path||location.pathname.startsWith(path+'/'));
    const fold=s=>String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const byTitle=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
    const yearOf=i=>Number(String(i.year||i.title).match(/\b(?:19|20)\d{2}\b/)?.[0])||0;
    function queried(items,query){
      const words=fold(query).split(' ').filter(Boolean);
      return words.length?items.filter(i=>{
        const label=fold([title(i),episodeLabel(i),i.year,kind(i)].join(' '));
        return words.every(w=>label.includes(w));
      }):items;
    }
    function matches(items,query=state.query){
      const out=queried(unique(items),query).filter(i=>state.kind==='all'||i.kind===state.kind);
      if(state.sort==='az'||state.sort==='za')out.sort((a,b)=>byTitle.compare(title(a),title(b))*(state.sort==='az'?1:-1));
      if(state.sort==='newest'||state.sort==='oldest')out.sort((a,b)=>{
        const x=yearOf(a), y=yearOf(b);
        if(!x||!y)return Number(!x)-Number(!y);
        return state.sort==='newest'?y-x:x-y;
      });
      return out;
    }
    function sorting(items){
      const label=({saved:'Recently saved',history:'Recently watched',liked:'Recently liked',search:'Best match'})[state.view]||'Default order';
      const choices=[['page',label]];
      if(new Set(items.map(yearOf)).size>1)choices.push(['newest','Newest first'],['oldest','Oldest first']);
      choices.push(['az','A–Z'],['za','Z–A']);
      if(!choices.some(([v])=>v===state.sort))state.sort='page';
      return items.length<2?'':`<label class="sort-by">${icon('adjust')}<select id="sort" aria-label="Sort titles on this page">${choices.map(([v,t])=>`<option value="${v}" ${v===state.sort?'selected':''}>${t}</option>`).join('')}</select>${icon('down')}</label>`;
    }
    function typeFilters(available){
      if(available.length<2)return '';
      return `<div class="type-tabs" role="group" aria-label="Title types">${[['all','All'],...available].map(([id,name])=>`<button data-kind="${id}" aria-pressed="${id===state.kind}">${name}</button>`).join('')}</div>`;
    }
    // These are Nepu destinations, not local tests against the current page's cards.
    function subcategories([path,name]){
      const links=state.links.filter(a=>a.path===path);
      const selected=links.find(a=>a.active);
      if(!links.length)return '';
      const option=(href,text,on)=>`<a href="${e(href)}" ${on?'aria-current="page"':''}>${e(text)}${on?icon('check'):''}</a>`;
      return `<details class="subcategories"><summary>${e(selected?.name||'All '+name.toLowerCase())}${icon('down')}</summary>
        <nav aria-label="${name} categories">${option(path,'All '+name.toLowerCase(),!selected)}${links.map(a=>option(a.url,a.name,a.active)).join('')}</nav></details>`;
    }
    function directory(){
      const links=new Map([['/categories','Categories'],['/collections','Collections'],['/discovery','Discover']]);
      for(const a of state.links){
        const prefix=types.find(([id])=>a.path==='/'+id)?.[1];
        links.set(a.url,prefix?prefix+' · '+a.name:a.name);
      }
      return `<nav class="directory" aria-label="Browse Nepu">${[...links].map(([url,name])=>`<a href="${e(url)}">${e(name)}${icon('right')}</a>`).join('')}</nav>`;
    }
    function collection(){
      const v=state.view, search=v==='search', browse=v==='browse', route=v==='home';
      const category=(route||browse)&&destination(), query=route?routeQuery():state.query.trim();
      const library=({saved:p().saved,liked:p().liked,history:p().history})[v];
      const source=unique(search?[...state.remote,...queried(all(),query)]:library||state.catalog);
      const available=category?[]:types.filter(([id])=>source.some(i=>i.kind===id));
      // A previous filter can become invalid after typing, switching profiles, or removing a bookmark.
      if(available.length<2||!available.some(([id])=>id===state.kind))state.kind='all';
      const sort=sorting(source);
      const items=matches(source,'');
      const pageName=category?.[1]||nav.find(([path])=>path==='/trends'&&location.pathname.startsWith(path))?.[1]||state.groups[0]?.name||'Explore';
      const heading=query?'Results for “'+query+'”':route?pageName:search?'Search Nepu':sections[v];
      const count=items.length.toLocaleString()+(items.length===1?' title':' titles');
      const filters=category?subcategories(category):typeFilters(available);
      const reset=category&&location.search;
      const empty=search?(state.waiting?'Searching Nepu…':query?'No matching titles':'Type a show or movie title'):
        ({saved:'Use + on a title or episode to save it here.',history:'Your recently watched titles will appear here.',liked:'Like a title in More info to find it here.'})[v]||'No titles found';
      const recovery=search&&query?'<button class="btn glass" data-action="clear-search">Clear search</button>':
        route&&query?'<button class="btn glass" data-action="clear-search">New search</button>':
        reset?`<a class="btn glass" href="${category[0]}">View all ${category[1].toLowerCase()}</a>`:
        route?'<button class="btn glass" data-action="native">Open original page</button>':'<a class="btn glass" href="/">Explore Nepu</a>';
      const paginate=items.length&&(route||browse&&!state.watch)&&state.kind==='all';
      return `<section class="collection">
        <div class="collection-head">
          <div class="collection-title"><h1>${e(heading)}</h1>${!items.length&&state.waiting?'':`<span class="result-count" role="status">${count}</span>`}</div>
          ${filters||sort?`<div class="filters">${filters}${sort}</div>`:''}
        </div>
        ${browse?directory():''}
        ${search?`<div class="search-note"><span role="status">${query?(state.waiting?'Searching Nepu…':state.remote.length?'Nepu results and your library':'Matches from this page and your library'):'Browse this page and your library'}</span>${catalog.resultsPath(query)?`<a href="${e(catalog.resultsPath(query))}">See all results ${icon('right')}</a>`:'<button data-action="site-search">Open Nepu search '+icon('right')+'</button>'}</div>`:''}
        ${items.length?`<div class="grid">${items.map(i=>card(i,v==='history',true)).join('')}</div>`:`<div class="empty">${icon(search?'search':'list')}<h2>${e(empty)}</h2>${recovery}</div>`}
        ${paginate?pages():''}</section>`;
    }
    function homeView(){
      if(routeQuery()||destination()||(!home()&&state.groups.length<2))return collection();
      return hero()+`<div class="shelves ${!state.features.length?'nohero':''}">${home()?personal():''}
        ${state.groups.map(g=>rail(g.name,g.items,false,!/episode|continue|trending/i.test(g.name))).join('')}
        ${pages()}<footer><button data-view="settings">Settings</button><button data-action="native">Original page</button></footer></div>`;
    }
    function settings(){
      return `<section class="collection settings"><h1>Settings</h1>
        <input type="search" id="nf-filter" placeholder="Search settings" aria-label="Search settings">
        <div class="buttons"><button class="btn glass" data-action="desktop">Ad blocking, domains, extensions &amp; Windows sound</button>
        <button class="btn glass" data-action="controls">Original player controls</button>
        <a class="btn glass" href="https://github.com/CielSyuta/NEPUFLIX" target="_blank" rel="noopener">GitHub</a></div>
        ${personalTools.controls()}
        <h2>Playback and storage</h2><div class="buttons"><button class="btn glass" data-action="audio">Audio output</button><button class="btn glass" data-action="cache">Clear catalog cache</button><button class="btn glass" data-action="developer">Developer tools</button></div>
        ${[['autoplay','Autoplay videos','Try to play when an episode opens. Some videos need a click to begin.'],
          ['next','Play next episode automatically','A six-second countdown follows the credits when Nepu lists another episode.'],
          ['compact','Compact layout','Fit more artwork on each row.']].map(([id,name,desc])=>`<label class="setting"><span>${name}<small>${desc}</small></span><input type="checkbox" data-setting="${id}" ${data()[id]?'checked':''}></label>`).join('')}
        <h2>Profiles and library</h2><p>Bookmarks, favorites, notes and progress are stored locally. A backup includes every profile and its Nepu links. Video files are not included.</p>
        <div class="buttons"><button class="btn white" data-action="profiles">Manage profiles</button><button class="btn glass" data-action="export">Export backup</button><button class="btn glass" data-action="import">Import backup</button></div>
        <input hidden type="file" accept=".json,application/json" id="backup">
        <h2>Player shortcuts</h2><p>Space to play or pause, J and L to skip ten seconds, M for mute, F for fullscreen, E for episodes, N for the next episode and / to search.</p>
        <button class="btn glass" data-action="native">Use original Nepu page</button></section>`;
    }

    function paint(reset=false){
      if(main.hidden)return;
      const old=reset?0:main.scrollTop;
      const rails=reset?[]:[...ui.querySelectorAll('.rail')].map(n=>n.scrollLeft);
      staged.clear();live.clear();
      for(const item of [...state.catalog,...state.remote])live.set(key(item),item);
      main.innerHTML=state.view==='home'?homeView():state.view==='settings'?settings():collection();
      main.scrollTop=old;
      ui.querySelectorAll('.rail').forEach((n,i)=>n.scrollLeft=rails[i]||0);
      styleTop();
    }
    function styleTop(){
      top.classList.toggle('solid',main.hidden||main.scrollTop>38||!main.querySelector('.hero'));
    }
    function render(reset=false){
      const focus=ui.activeElement?.id==='find',pos=focus?$('#find').selectionStart:null;
      overlay=!state.original && (state.view!=='home'||state.full);
      root.classList.toggle('nl-enabled',!state.original);
      root.classList.toggle('nl-app-active',overlay||!!state.modal);
      main.hidden=!overlay;
      top.hidden=state.original||(!overlay&&!!(root.classList.contains('nl-cinema')||document.fullscreenElement));
      $('.restore').hidden=!state.original;
      $('.app').classList.toggle('compact',data().compact);
      personalTools.apply();
      header();paint(reset);styleTop();
      if(focus && !state.original){
        const input=$('#find');input.focus();input.setSelectionRange(pos,pos);
      }
    }
    function stopSearch(){
      clearTimeout(searchTimer);catalog.stop();state.query='';state.remote=[];state.waiting=false;
    }
    function open(view){
      if(view==='episodes')return dialog('episodes');
      desk.stop();
      closeModal();stopSearch();
      state.view=view;state.kind='all';state.sort='page';
      if(state.watch && view!=='home')watch.pause();
      render(true);animate();desk.schedule();
      if(view==='search')$('#find').focus();
    }
    function search(value){
      desk.stop();
      clearTimeout(searchTimer);
      if(state.view!=='search'){
        state.view='search';state.kind='all';state.sort='page';
        top.querySelector('[aria-current]')?.removeAttribute('aria-current');
        if(state.watch)watch.pause();
        overlay=true;root.classList.add('nl-app-active');main.hidden=false;
        if(!top.querySelector('[data-action=return]')){
          const close=document.createElement('button');close.className='round';close.dataset.action='return';
          close.setAttribute('aria-label','Close search');close.innerHTML=icon('close');$('.user').before(close);
        }
      }
      state.query=value;state.remote=[];state.waiting=!!value.trim();
      if(value.trim()){
        const connected=catalog.search(value,items=>{
          if(state.view!=='search'||state.query!==value)return;
          state.remote=items;
          if(items.length){state.waiting=false;clearTimeout(searchTimer)}
          paint();
        });
        state.waiting=connected;
        if(connected)searchTimer=setTimeout(()=>{state.waiting=false;paint()},2300);
      }else catalog.stop();
      paint(true);
    }
    function closeModal(){
      personalTools.stop();
      detailAbort?.abort();detailAbort=null;state.modal=null;modal.hidden=true;modal.innerHTML='';
      root.classList.toggle('nl-app-active',overlay);
      if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
      returnFocus=null;
    }
    function episodeList(list){
      return `<div class="episode-list">${list.map(i=>{
        const prog=ratio(playing(i));
        return `<a href="${e(i.url)}"><b>${e(episodeLabel(i))}</b><span>${e(i.title)} ${prog>=95?" · Watched":prog?Math.round(prog)+"%":""}</span>${icon(prog>=95?'check':'play')}</a>`;
      }).join('')}</div>`;
    }
    function profiles(){
      const entries=Object.entries(data().profiles);
      return `<section class="dialog people-page" role="dialog" aria-modal="true" aria-label="Profiles">${closeBtn}
        <h1>Who’s watching?</h1>
        <div class="people">${entries.map(([name,person])=>`<button data-profile="${e(name)}" aria-pressed="${name===data().active}">${picture(name,person)}<span>${e(name)}</span></button>`).join('')}</div>
        ${entries.length<8?`<form id="profile-form"><input name="name" maxlength="24" required placeholder="New profile name" aria-label="New profile name"><select name="avatar" aria-label="Color">${['Ocean','Lavender','Coral','Forest','Gold','Rose','Indigo','Slate'].map((n,id)=>`<option value="${id}" ${id===entries.length?'selected':''}>${n}</option>`).join('')}</select><button class="btn white">Add profile</button></form>`:''}
        <form id="rename-form"><input name="name" id="rename" aria-label="Current profile name" maxlength="24" required value="${e(data().active)}"><button class="btn glass">Rename</button></form>
        <p class="error" role="status"></p></section>`;
    }
    function dialog(type){
      returnFocus=ui.activeElement;
      if(state.watch)watch.pause();
      state.modal={type};modal.hidden=false;root.classList.add('nl-app-active');
      if(type==='profiles')modal.innerHTML=profiles();
      if(type==='preferences')modal.innerHTML=personalTools.quiz();
      if(type==='recap')modal.innerHTML=personalTools.report();
      if(type==='menu')modal.innerHTML=`<section class="dialog menu" role="dialog" aria-modal="true" aria-label="Menu">${closeBtn}
        <button class="switch" data-action="profiles">${picture(data().active,p())}${e(data().active)} ${icon('down')}</button>
        <div class="links">${nav.map(([url,name])=>`<a href="${url}">${name}</a>`).join('')}<a href="/categories">Categories</a><a href="/collections">Collections</a><a href="/discovery">Discover</a>${nativeFilters()}</div>
        ${['browse','saved','history','liked','settings'].map(v=>`<button data-view="${v}">${sections[v]}${icon('right')}</button>`).join('')}
        <button data-action="preferences">Taste quiz ${icon('heart')}</button>
        <button data-action="recap">Weekly recap ${icon('right')}</button>
        ${!desk.launched?'<button data-action="launch-app">Open app window '+icon('theater')+'</button>':''}
        <button data-action="native">Original page ${icon('right')}</button></section>`;
      if(type==='episodes'){
        const list=episodes();
        modal.innerHTML=`<section class="dialog" role="dialog" aria-modal="true" aria-label="Episodes">${closeBtn}<h1>Episodes</h1>
          ${list.length?episodeList(list):'<p>Check the season selector on the original title page.</p><button data-action="native" class="btn glass">Open original page</button>'}</section>`;
      }
      modal.querySelector('[data-close]')?.focus();
    }
    function detailBody(){
      const m=state.modal,i=m.item,d=details.get(i.url);
      const art=artwork(i.backdrop||d?.image||i.image,false);
      const y=modal.firstElementChild?.scrollTop||0;
      modal.innerHTML=`<section class="dialog detail" role="dialog" aria-modal="true" aria-labelledby="detail-name">${closeBtn}
        <div class="scene">${art}</div><div class="copy">
        <h1 id="detail-name">${e(title(i))}</h1><div class="meta">${meta(i)}</div>
        ${i.reasons?.length?'<p class="nf-why">Picked for you · '+e(i.reasons.join(' · '))+'</p>':''}
        <div class="buttons"><a class="btn white" href="${e(i.url)}">${icon('play')}Play</a>${saveBtn(i,true)}
        <button class="btn glass" data-action="trailer">Trailer</button><button class="btn glass" data-action="share">Share</button>
        <button id="detail-like" class="round" aria-pressed="${has('liked',i)}" aria-label="Favorite" title="Favorite">${icon('heart')}</button>
        <button id="detail-watched" class="round" title="${has('hidden',i)?'Restore to Continue watching':'Hide from Continue watching'}" aria-label="Toggle Continue watching">${icon(has('hidden',i)?'replay':'close')}</button></div>
        <p>${e(d?.description||i.description||(m.loading?'Loading details…':'Open the title on Nepu for more information.'))}</p>
        ${d?.episodes?.length?'<h2>Episodes</h2>'+episodeList(d.episodes):''}
        </div></section>`;
      modal.firstElementChild.scrollTop=y;
      modal.querySelector('[data-close]').focus({preventScroll:true});
    }
    async function openDetails(item){
      if(!item)return;
      dialog('detail');
      const model=state.modal;model.item=item;model.loading=!details.has(item.url);detailBody();
      if(!model.loading)return;
      const abort=detailAbort=new AbortController(), timeout=setTimeout(()=>abort.abort(),6500);
      try{
        if(new URL(item.url).origin!==location.origin)throw Error('Other Nepu domain');
        const res=await fetch(item.url,{credentials:'same-origin',signal:abort.signal});
        if(!res.ok||res.url&&new URL(res.url).origin!==location.origin)throw Error('Unavailable');
        const doc=new DOMParser().parseFromString(await res.text(),'text/html');
        const description=(doc.querySelector('meta[property="og:description"],meta[name=description]')?.content||doc.querySelector('.description,.overview,.summary,.synopsis')?.textContent||'').trim();
        const image=doc.querySelector('meta[property="og:image"]')?.content;
        details.set(item.url,{description:description.slice(0,850),image,trailerId:studio?.findTrailer(doc),episodes:episodes(doc,res.url||item.url)});
      }catch{/* The direct Play link remains available if Nepu blocks details. */}
      finally{clearTimeout(timeout)}
      if(state.modal===model){model.loading=false;detailBody()}
    }
    function choose(name){
      const switched=data().active!==name;
      data().active=name;write();closeModal();
      if(switched)watch.profileChanged();
      suggestions.update();
      watch.refreshButtons(true);render();
      personalTools.start();
      toast('Watching as '+name);
    }
    ui.addEventListener('submit',ev=>{
      ev.preventDefault();
      if(ev.target.id==='taste-form')return personalTools.submit(ev.target);
      const f=ev.target,editing=f.id==='rename-form',name=f.elements.name.value.trim(),map=data().profiles;
      if(!name || name.length>24 || (!editing && Object.keys(map).length>=8) || (Object.hasOwn(map,name) && (!editing||name!==data().active))){
        $('.error').textContent='Choose a unique profile name of up to 24 characters.';return;
      }
      if(editing){
        const person=p();delete map[data().active];map[name]=person;
      }else map[name]={avatar:Number(f.elements.avatar.value),history:[],saved:[],liked:[],hidden:[],...window.__nfViewer.preferences()};
      choose(name);
    });
    async function original(on,focus=false){
      if(on&&desk.active()){location.assign(location.pathname+location.search+'#nl-original');location.reload();return}
      const q=state.query;
      closeModal();stopSearch();state.view='home';state.original=on;
      watch.original(on);
      if(on && (document.fullscreenElement||root.classList.contains('nl-cinema')))await watch.leave();
      render(true);
      if(on && focus){
        const native=document.querySelector('#search-input,header input[type=search],.app-header input[type=search]');
        if(!native){toast('Use the search menu on the original page');return}
        native.scrollIntoView({block:'center'});native.focus();
        native.value=q;native.dispatchEvent(new Event('input',{bubbles:true}));
        native.dispatchEvent(new KeyboardEvent('keyup',{key:'Unidentified',bubbles:true}));
      }
      if(!on)refresh(true);
    }
    function action(id){
      if(id==='desktop'){if(root.dataset.nfDesktop)window.dispatchEvent(new CustomEvent('nf-window',{detail:'settings'}));else toast('Available in the Windows app');return}
      if(studio?.action(id))return;
      switch(id){
        case 'desk-back':
          if(state.view!=='home')open('home');
          else if(history.length>1)history.back();
          else if(!home())location.assign('/');
          break;
        case 'launch-app':
          closeModal();
          chrome.runtime.sendMessage({type:'open-lounge'}).then(ok=>{if(!ok)toast('Use the NEPUFLIX launcher.')}).catch(()=>toast('Use the NEPUFLIX launcher.'));
          break;
        case 'menu':case 'profiles':case 'preferences':case 'recap':closeModal();dialog(id);break;
        case 'read-report':personalTools.speak();break;
        case 'config':personalTools.download();break;
        case 'load-config':$('#load-viewer').click();break;
        case 'return':open('home');break;
        case 'clear-search':open('search');break;
        case 'site-search':original(true,true);break;
        case 'native':original(true);break;
        case 'restore':original(false);break;
        case 'export':{
          const a=document.createElement('a');
          a.href=URL.createObjectURL(new Blob([JSON.stringify(data(),null,2)],{type:'application/json'}));
          a.download='NEPUFLIX-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break;
        }
        case 'import':$('#backup').click();break;
      }
    }
    ui.addEventListener('click',ev=>{
      const picker=$('.subcategories[open]');
      if(picker&&!picker.contains(ev.target))picker.open=false;
      const b=ev.target.closest('button,a');
      if(ev.target===modal||b?.hasAttribute('data-close'))return closeModal();
      if(!b)return;
      if(b.tagName==='A'&&!ev.defaultPrevented&&!ev.shiftKey&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&ev.button===0){
        const url=new URL(b.href);
        if(/^\/(show|movie|watch)\//.test(url.pathname))window.__nfRecovery?.remember(lookup(b.href)||state.modal?.item);
        if(state.full&&!state.watch&&!state.original&&desk.supported(url)){
          ev.preventDefault();desk.navigate(url);return;
        }
        if(state.full&&!state.watch)desk.rememberBack();
      }
      const d=b.dataset;
      if(d.action)return action(d.action);
      if(d.view)return open(d.view);
      if(d.profile)return choose(d.profile);
      if(d.save)return save(lookup(d.save));
      if(d.hide){api.toggle('hidden',lookup(d.hide));paint();return}
      if(d.detail)return openDetails(lookup(d.detail));
      if(d.kind){state.kind=d.kind;paint(true);desk.schedule();$('[data-kind][aria-pressed=true]')?.focus({preventScroll:true});return}
      if(d.scroll){const rail=b.closest('.shelf').querySelector('.rail');rail.scrollBy({left:rail.clientWidth*.88*Number(d.scroll),behavior:'smooth'});return}
      if(d.step||d.feature!==undefined){
        const n=state.features.length;
        state.featured=d.step?(state.featured+Number(d.step)+n)%n:Number(d.feature);
        $('.hero').outerHTML=hero();desk.schedule();return;
      }
      if(b.id==='detail-like'||b.id==='detail-watched'){
        api.toggle(b.id==='detail-like'?'liked':'hidden',state.modal.item);detailBody();paint();
      }
    });
    ui.addEventListener('input',ev=>{if(ev.target.id==='find')search(ev.target.value)});
    ui.addEventListener('change',async ev=>{
      const el=ev.target;
      if(el.id==='sort'){state.sort=el.value;paint(true);desk.schedule();$('#sort')?.focus({preventScroll:true})}
      if(el.dataset.setting){data()[el.dataset.setting]=el.checked;write();$('.app').classList.toggle('compact',data().compact)}
      if(el.id==='backup' && el.files[0]){
        try{
          const file=el.files[0];el.value='';
          if(file.size>12*1024*1024)throw Error('File too large');
          const clean=api.validate(JSON.parse(await file.text()));
          if(!confirm('Replace all local Nepu profiles and lists with this backup?'))return;
          await api.replace(clean);render();watch.profileChanged();watch.refreshButtons(true);toast('Library restored');
        }catch{toast('Couldn’t import this backup. Your library is unchanged.')}
      }
    });
    main.addEventListener('scroll',styleTop,{passive:true});
    main.addEventListener('scroll',desk.schedule,{capture:true,passive:true});
    ui.addEventListener('error',ev=>{
      const img=ev.target;
      if(!img.matches?.('img[data-sources]'))return;
      const sources=JSON.parse(img.dataset.sources);
      const next=sources.shift();
      img.dataset.sources=JSON.stringify(sources);
      if(next&&imageURL(next)){img.src=imageURL(next);return}
      if(!img.dataset.retried){
        img.dataset.retried='1';
        img.referrerPolicy='no-referrer';
        setTimeout(()=>{if(img.isConnected)img.src=img.src},450);
      }else img.hidden=true;
    },true);
    window.addEventListener('keydown',ev=>{
      if(state.original||ev.ctrlKey||ev.altKey||ev.metaKey||ev.defaultPrevented)return;
      const target=ev.composedPath()[0];
      if(ev.key==='Escape'){
        const picker=$('.subcategories[open]');
        if(state.modal)closeModal();
        else if(picker){picker.open=false;picker.querySelector('summary').focus()}
        else if(state.view!=='home')open('home');
        else if(ui.activeElement?.id==='find')ui.activeElement.blur();
        else return;
      }else if(ev.key==='/'&&!target?.matches?.('input,textarea,select')&&!target?.isContentEditable){
        if(state.view!=='search'||state.modal)open('search');else $('#find').focus();
      }else if(ev.key==='Enter' && target.id==='find'){
        const path=catalog.resultsPath(target.value);
        if(!path)open('search');
        else if(state.full&&!state.watch)desk.navigate(path);
        else location.assign(path);
      }else if(ev.key==='Tab' && state.modal){
        const nodes=[...modal.querySelectorAll('a[href],button,input,select')],first=nodes[0],last=nodes.at(-1);
        if(ev.shiftKey&&ui.activeElement===first)last.focus();
        else if(!ev.shiftKey&&ui.activeElement===last)first.focus();
        else return;
      }else if(overlay&&target?.getRootNode()===ui){ev.stopImmediatePropagation();return}
      else return;
      ev.preventDefault();ev.stopImmediatePropagation();
    },true);

    function categoryLinks(doc=document,current=new URL(location.href)){
      const found=new Map();
      for(const a of doc.querySelectorAll('a[href]')){
        if(a.closest('[data-nl-owned],.pagination,.pager,.search-results,#oframeplayer'))continue;
        const url=safe(a.href);
        if(!url)continue;
        const u=new URL(url), path=u.pathname.replace(/\/+$/,'');
        const major=types.some(([id])=>path==='/'+id);
        const param=major&&['filter','genre','category','type','tag'].find(k=>u.searchParams.get(k));
        const directory=/^\/(?:categories|category|genre|genres|collections|collection)\/[^/]+/i.test(path);
        const other=/^\/(?:ebooks|audiobooks|playlists)$/.test(path)&&a.closest('.nl-native-sidebar');
        if(!param&&!directory&&!other)continue;
        const name=(a.textContent.trim()||a.title||a.getAttribute('aria-label')||'').replace(/^[\s↳]+/,'').replace(/\s+/g,' ').trim();
        if(!name||name.length>60)continue;
        const active=!!param&&path===current.pathname.replace(/\/+$/,'')&&u.searchParams.get(param)===current.searchParams.get(param);
        const id=param?path+'?'+param+'='+u.searchParams.get(param):path;
        if(!found.has(id))found.set(id,{url,path,name,active});
      }
      return [...found.values()];
    }
    function nativeFilters(){
      return state.links.filter(a=>/^\/(movies|shows|anime|ebooks|audiobooks|playlists)$/.test(a.path)).map(a=>{
        const name=a.name==='Cartoons'?(a.path==='/movies'?'Cartoon films':'Cartoon shows'):a.name;
        return `<a href="${e(a.url)}">${e(name)}</a>`;
      }).join('');
    }
    function markNative(){
      const input=document.querySelector('#search-input');
      const head=input?.closest('header,.app-header,.navbar');
      if(head&&!head.querySelector('#oframeplayer,video'))head.classList.add('nl-native-header');
      // Nepu uses both absolute and relative links, with unlabelled column wrappers.
      // Hide only the navigation branch, stopping before its shared parent with the video.
      const columns=[...document.querySelectorAll('aside,.app-sidebar,.sidebar,nav,ul,ol')];
      let sidebar=columns.find(n=>{
        if(n.querySelector('video,#oframeplayer,#search-input,h1,main'))return false;
        const paths=new Set([...n.querySelectorAll('a[href]')].filter(a=>safe(a.href)).map(a=>a.pathname.replace(/\/$/,'')));
        return paths.has('/movies')&&paths.has('/shows')&&paths.has('/anime');
      });
      const video=document.querySelector('#oframeplayer,main video,#videoSource');
      root.classList.toggle('nl-watching',state.watch);
      if(sidebar && video && state.watch){
        while(sidebar.parentElement && sidebar.parentElement!==document.body && !sidebar.parentElement.contains(video) &&
          !sidebar.parentElement.querySelector('#search-input,main,h1,[role=tabpanel]'))sidebar=sidebar.parentElement;
        const parent=sidebar.parentElement;
        if(parent && parent!==document.body && parent.contains(video)){
          for(let n=parent;n && n!==document.body;n=n.parentElement)n.classList.add('nl-watch-shell');
          [...parent.children].find(n=>n.contains(video))?.classList.add('nl-watch-content');
        }
      }
      sidebar?.classList.add('nl-native-sidebar');
      if(state.watch){
        const source=document.getElementById('videoSource');
        const options=document.getElementById('browserFullscreenToggle')||document.getElementById('nepuSubtitleToggle');
        if(source && options){
          let section=source.parentElement;
          while(section && section!==document.body && !section.contains(options))section=section.parentElement;
          if(section && section!==document.body && !section.querySelector('video,#oframeplayer,iframe,#nl-watch-tools,main,[role=tabpanel],h1'))section.classList.add('nl-source-options');
        }
        document.querySelectorAll('[role=tabpanel] a[href],.tab-pane a[href]').forEach(a=>{
          if(/^episode\s*\d+/i.test(a.textContent.trim())||a.href.includes('/episode/'))a.classList.add('nl-episode');
        });
        api.nextLink()?.classList.add('nl-next');
      }
    }
    function refresh(force=false){
      const changed=location.href!==state.route;
      if(!force&&!state.watch&&(desk.pending()||(!changed&&desk.active())))return;
      if(changed){
        closeModal();stopSearch();state.view='home';state.kind='all';state.sort='page';state.featured=0;
        state.route=location.href;state.original=false;
      }
      const path=location.pathname;
      state.watch=/^\/(show|watch|movie)\//i.test(path)||(!home()&&!!document.querySelector('#oframeplayer, main video'));
      markNative();
      const needsCatalog=!state.watch||state.view==='search'||!state.signature||changed||force;
      if(needsCatalog){
        Object.assign(state,catalog.collect());
        state.links=categoryLinks();
        state.pagination=readPages();
        if(state.featured>=state.features.length)state.featured=0;
      }
      const listing=(destination()||routeQuery())&&document.querySelector('main,.app-content')&&document.querySelector('.nl-native-sidebar,#search-input,.pagination');
      state.full=!state.watch && (state.catalog.length>0||!!listing) && !/^\/(?:login|register|account|profile|settings|ebooks|playlists|serie|series|user)(?:\/|$)/i.test(path);
      if(root.hasAttribute('data-nf-recovery')){state.watch=false;state.full=false}
      if(studio?.config().nativeSections?.includes(path.split('/')[1]))state.full=false;
      window.__nfRecovery?.returnTitle(state);
      const showPage=/^\/(serie|series|show)\//.test(path)&&!!document.querySelector('.seasons,.episodes')&&!document.querySelector('#oframeplayer,video');
      root.classList.toggle('nf-show',showPage);
      if(showPage){
        for(const a of document.querySelectorAll('.tab-pane a[href],[role=tabpanel] a[href],.episode-list a[href]')){
          const item=playing({url:a.href});
          a.classList.add('nf-episode-row');
          const progress=ratio(item);
          a.dataset.progress=progress>=95?'Watched':progress?Math.round(progress)+'%':'';
        }
      }
      const sig=JSON.stringify([state.route,state.watch,state.full,state.groups,state.features,state.links,state.pagination]);
      if(force||sig!==state.signature){
        state.signature=sig;render(changed);
      }
      watch.refresh(state.watch);
      suggestions.refresh(state.watch,state.catalog);
      if(state.full&&!changed){
        desk.boot(state);state.route=location.href;
        if(desk.launched)document.title=(destination()?.[1]||'Home')+' · NEPUFLIX';
      }
    }
    const schedule=()=>{
      if(timer)return;
      timer=setTimeout(()=>{timer=null;refresh()},160);
    };
    const own=n=>n?.closest?.('[data-nl-owned]');
    new MutationObserver(records=>{
      for(const r of records){
        const n=r.target.nodeType===1?r.target:r.target.parentElement;
        if(!n||own(n))continue;
        if(n.closest('#oframeplayer')&&!Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).some(x=>x.matches?.('video,iframe')||x.querySelector?.('video,iframe')))continue;
        if(r.type==='childList'&&[...r.addedNodes,...r.removedNodes].every(own))continue;
        if(state.watch&&n.closest('.nl-native-header')&&state.view==='search')continue;
        schedule();break;
      }
    }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','src','data-src']});
    new MutationObserver(()=>{
      top.hidden=state.original||(!overlay&&!!(root.classList.contains('nl-cinema')||document.fullscreenElement));
    }).observe(root,{attributes:true,attributeFilter:['class']});
    document.addEventListener('fullscreenchange',()=>{top.hidden=state.original||(!overlay&&!!(root.classList.contains('nl-cinema')||document.fullscreenElement))});
    window.addEventListener('nl-external',()=>{watch.refreshButtons();suggestions.update();if(!state.modal)render()});
    let updateNotified=false;
    window.addEventListener('nl-storage-error',()=>{
      if(chrome.runtime?.id)toast('Unable to save locally. Check extension storage.');
      else if(!updateNotified){
        updateNotified=true;toast('NEPUFLIX was updated. Refresh this tab to resume saving.');
      }
    });
    window.addEventListener('popstate',ev=>{
      if(state.full&&!state.watch&&!state.original&&desk.supported(new URL(location.href)))desk.pop(ev);
      else schedule();
    });
    window.addEventListener('hashchange',schedule);
    setInterval(()=>{if(location.href!==state.route)schedule()},800);
    window.__nlAppAPI={refresh,state,matches,unique,key,openDetails,render,open};
    state.original=location.hash==='#nl-original';
    refresh(true);
    personalTools.start();
    if(root.dataset.nfDesktop && state.full && desk.launched && !sessionStorage.getItem('nf-picked') && !state.watch){
      sessionStorage.setItem('nf-picked','1');
      if(!state.modal)dialog('profiles');
    }
    ui.addEventListener('input',ev=>{
      if(ev.target.id!=='nf-filter')return;
      const query=ev.target.value.trim().toLowerCase();
      for(const el of ui.querySelectorAll('.settings > :not(h1,input)')){
        el.hidden=!!query&&!el.textContent.toLowerCase().includes(query);
      }
    });
  });
})();
