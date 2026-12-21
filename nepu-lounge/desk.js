/* Smooth in-place catalog navigation and bounded, browser-local snapshots.
   Only Nepu catalog metadata is cached. Video and account pages always navigate normally. */
window.__nlDesk = function({api,read,show,position,loading,restore,goNative}){
  const prefix='nepu-lounge-desk-v1:',store=chrome.storage.local;
  const initial=location.href, homeOrigin=location.origin;
  const memory=new Map();
  const appStart=location.hash==='#nepu-lounge';
  let launched=appStart;
  try{
    if(appStart)sessionStorage.setItem('nl-standalone','1');
    launched=appStart||sessionStorage.getItem('nl-standalone')==='1';
  }catch{}
  const supported=url=>url.origin===homeOrigin && !url.username&&!url.password &&
    /^\/(?:(?:movies|shows|anime|trends)(?:\/page\/\d+)?|search\/[^/]+)?\/?$/.test(url.pathname);
  const path=url=>url.pathname+url.search;
  const cacheable=url=>supported(url)&&!url.search&&!url.pathname.includes('/search/')&&!url.pathname.includes('/page/');
  const entry=url=>prefix+homeOrigin+url.pathname;
  const cursor=()=>prefix+'position:'+homeOrigin+':'+encodeURIComponent(api.getData().active);
  let current=initial,serial=0,controller,saveTimer,started=false,busy=false;
  async function get(key){
    try{return (await store.get(key))[key]}catch{return null}
  }
  async function set(key,value){
    try{await store.set({[key]:value})}catch{/* Optional cache. The site's own links still work. */}
  }
  function cache(url,data){
    if(!data.catalog.length)return;
    const map=new Map(data.catalog.map((i,n)=>[i.url,n]));
    const ids=items=>items.map(i=>map.get(i.url)).filter(Number.isInteger);
    const value={
      time:Date.now(),catalog:data.catalog,groups:data.groups.map(g=>[g.name,ids(g.items)]),
      features:ids(data.features),links:data.links,pagination:data.pagination
    };
    if(memory.size>=12)memory.delete(memory.keys().next().value);
    memory.set(path(url),value);
    if(launched&&cacheable(url)&&JSON.stringify(value).length<370000)set(entry(url),value);
  }
  function decode(value){
    if(!value || !Array.isArray(value.catalog)||!value.catalog.length || Date.now()-value.time>3600000)return null;
    try{
      if(value.catalog.some(i=>!api.safe(i.url)||!i.title))return null;
      const items=ids=>ids.map(id=>value.catalog[id]).filter(Boolean);
      return {catalog:value.catalog,groups:value.groups.map(([name,ids])=>({name,items:items(ids)})),
        features:items(value.features),links:value.links.filter(a=>api.safe(a.url)),pagination:value.pagination.filter(a=>api.safe(a.url))};
    }catch{return null}
  }
  function remember(){
    if(!started||!launched||busy||!supported(new URL(location.href)))return;
    clearTimeout(saveTimer);
    const pos=position();
    if(!pos||!cacheable(new URL(location.href)))return;
    set(cursor(),{...pos,path:location.pathname});
  }
  function schedule(){
    if(!launched||!started)return;
    clearTimeout(saveTimer);saveTimer=setTimeout(remember,250);
  }
  function stop(){
    controller?.abort();serial++;busy=false;loading(false);
  }
  function rememberBack(){
    const pos=position();
    if(!pos)return;
    try{history.replaceState({...history.state,nlDesk:pos},'',location.href)}catch{}
    remember();
  }
  async function navigate(target,{pop=false,replace=false,pose=null}={}){
    const url=new URL(target,location.href);
    if(!supported(url))return false;
    stop();
    const ticket=serial;
    controller=new AbortController();
    const request=controller;
    const same=path(url)===path(new URL(location.href));
    if(!pop&&!replace)rememberBack();
    busy=true;
    const cached=memory.get(path(url))||(launched&&cacheable(url)?await get(entry(url)):null);
    if(ticket!==serial)return true;
    const data=decode(cached);
    const commit=(page,refresh=false)=>{
      if(ticket!==serial)return;
      if(!pop&&!refresh){
        if(!replace&&!same)history.pushState({nlDesk:pose},'',path(url));
        else history.replaceState({...history.state,nlDesk:pose},'',path(url));
      }
      current=location.href;
      busy=false;loading(false);
      show(page,pose,refresh);
      if(!refresh)schedule();
    };
    if(data){
      commit(data);
      if(Date.now()-cached.time<90000)return true;
    }else{loading(true)}
    const timeout=setTimeout(()=>request.abort(),7000);
    try{
      const res=await fetch(path(url),{mode:'same-origin',credentials:'same-origin',signal:request.signal});
      if(!res.ok || res.url&&new URL(res.url).origin!==homeOrigin)throw Error('Page unavailable');
      const doc=new DOMParser().parseFromString(await res.text(),'text/html');
      if(ticket!==serial)return true;
      doc.querySelectorAll('script,iframe,base,object,embed').forEach(n=>n.remove());
      const base=doc.createElement('base');base.href=url.href;doc.head.prepend(base);
      const page=read(doc,url);
      if(!page.catalog.length && !(url.pathname.startsWith('/search/')&&doc.querySelector('main,#search-input,.app-content')))throw Error('No usable catalog');
      cache(url,page);
      commit(page,!!data);
    }catch{
      if(ticket===serial&&!data){busy=false;loading(false);goNative(url.href,pop)}
    }finally{clearTimeout(timeout)}
    return true;
  }
  function boot(data){
    if(started)return;
    started=true;
    const url=new URL(initial);
    if(!supported(url))return;
    cache(url,data);
    if(!appStart){
      if(launched&&history.state?.nlDesk)restore(history.state.nlDesk);
      return;
    }
    history.replaceState(history.state,'',path(url));current=location.href;
    const ticket=serial;
    get(cursor()).then(pos=>{
      if(!pos||serial!==ticket||current!==location.href)return;
      let target;
      try{target=new URL(pos.path,homeOrigin)}catch{return}
      if(!cacheable(target))return;
      if(target.pathname===location.pathname)restore(pos);
      else navigate(target.href,{pose:pos,replace:true});
    });
  }
  window.addEventListener('pagehide',()=>{if(launched)rememberBack();stop()});
  const cacheKey=k=>k.startsWith(prefix)&&!k.startsWith(prefix+'position:');
  async function clearCache(){stop();memory.clear();const keys=Object.keys(await store.get(null)).filter(cacheKey);if(keys.length)await store.remove(keys)}
  return {boot,navigate,stop,schedule,remember,rememberBack,launched,supported,clearCache,cacheKey,
    active:()=>busy||path(new URL(current))!==path(new URL(initial)),
    pending:()=>busy,
    pop:ev=>navigate(location.href,{pop:true,pose:ev.state?.nlDesk||null})};
};
