window.__nfStudio = function({api,ui,state,desk,details,toast,watch}) {
  let config={statusUrl:'https://rar.to/',trailerIds:{}};
  const pref='nepuflix-studio-v1';
  let prefs={};
  const store=chrome.storage.local;
  const ready=store.get(pref).then(row=>{prefs=row[pref]||{}}).catch(()=>{});
  async function save(key,value){await ready;prefs[key]=value;await store.set({[pref]:{...prefs}})}
  const build=Promise.resolve().then(()=>fetch(chrome.runtime.getURL('build.json'))).then(r=>r.json()).then(c=>{
    config={...config,...c};
    if(/^#[a-fA-F0-9]{6}$/.test(c.accent))ui.host.style.setProperty('--nf-build-accent',c.accent);
    if(Array.isArray(c.nativeSections))document.documentElement.toggleAttribute('data-nf-section',c.nativeSections.includes(location.pathname.split('/')[1]));
    window.__nlAppAPI?.refresh(true);
  }).catch(()=>{});
  const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text||'';return el};
  function button(label,handler){const b=make('button',label);b.type='button';b.className='btn glass';b.onclick=handler;return b}
  function panel(name){
    ui.querySelector('.nf-studio')?.remove();
    const dlg=make('dialog');dlg.className='nf-studio';dlg.setAttribute('aria-label',name);
    const header=make('header');header.append(make('h2',name),button('Close',()=>dlg.close()));
    dlg.append(header);ui.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();return dlg;
  }
  function videoId(href){
    try{
      const u=new URL(href);
      if(u.protocol!=='https:')return '';
      let id='';
      if(u.hostname==='youtu.be')id=u.pathname.slice(1);
      if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(u.hostname)){
        if(u.pathname==='/watch')id=u.searchParams.get('v');
        else if(u.pathname.startsWith('/embed/'))id=u.pathname.split('/')[2];
      }
      return /^[\w-]{11}$/.test(id||'')?id:'';
    }catch{return ''}
  }
  function findTrailer(doc){
    for(const node of doc.querySelectorAll('a[href*="youtu"],iframe[src*="youtu"]')){
      const id=videoId(node.getAttribute('href')||node.getAttribute('src'));if(id)return id;
    }
    return '';
  }
  async function trailer(item){
    await build;
    const dlg=panel('Trailer');
    watch.video()?.pause();
    const title=item?.title||document.title;
    dlg.append(make('p',title));
    const slot=make('div');dlg.append(slot);
    const external=make('a','Find official trailer on YouTube');external.target='_blank';external.rel='noopener noreferrer';
    external.href='https://www.youtube.com/results?search_query='+encodeURIComponent(title+' official trailer');
    const paste=make('input');paste.type='url';paste.placeholder='Paste a YouTube trailer link';paste.setAttribute('aria-label',paste.placeholder);
    const message=make('p');
    function play(id){
      if(!/^[\w-]{11}$/.test(id||'')){message.textContent='Enter a YouTube video link.';return}
      const frame=make('iframe');frame.title=title+' trailer';frame.src='https://www.youtube-nocookie.com/embed/'+id;
      frame.allow='encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
      slot.replaceChildren(frame);external.href='https://www.youtube.com/watch?v='+id;external.textContent='Watch on YouTube';message.textContent='';
    }
    dlg.append(external,paste,button('Play trailer',()=>play(videoId(paste.value))),message);
    const id=details.get(item?.url)?.trailerId||config.trailerIds?.[title]||(state.watch?findTrailer(document):'');
    if(id)play(id);
  }
  async function share(item){
    if(!item?.title)return;
    const clean=s=>String(s||'').replace(/[@*_<>~|\x00-\x1f\x7f\x60\\]/g,' ').trim();
    const text='**'+clean(item.title)+'** '+clean(window.__nlIdentity.episodeLabel(item))+'\n<'+location.origin+'/search/'+encodeURIComponent(item.title)+'>';
    try{await navigator.clipboard.writeText(text);toast('Episode copied for Discord')}
    catch{const dlg=panel('Copy for Discord');const field=make('textarea');field.value=text;dlg.append(field);field.select()}
  }
  async function output(){
    const dlg=panel('Audio output'),status=make('p');
    dlg.append(status);const video=watch.video()||document.querySelector('video');
    if(!video?.setSinkId||!navigator.mediaDevices?.enumerateDevices){status.textContent='Open Audio output in the Windows launcher to route this browser to a speaker or headset.';return}
    try {
      const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audiooutput'&&d.deviceId&&d.deviceId!=='default');
      const select=make('select');select.setAttribute('aria-label','Playback device');select.add(new Option('System default',''));
      devices.forEach((d,i)=>select.add(new Option(d.label||'Output '+(i+1),d.deviceId)));
      select.value=video.sinkId||'';
      dlg.append(select,button('Use output',async()=>{try{await video.setSinkId(select.value);await save('sink',select.value);status.textContent='Playback output updated.'}catch{status.textContent='Device unavailable. Choose Audio output in the Windows launcher.'}}));
      status.textContent='Choose a playback device. The Windows launcher also opens the volume mixer.';
    }catch{status.textContent='Open Audio output in the Windows launcher to choose a device.'}
  }
  document.addEventListener('loadedmetadata',async ev=>{await ready;if(prefs.sink&&ev.target?.setSinkId)ev.target.setSinkId(prefs.sink).catch(()=>{})},true);
  async function tools(){
    await ready;const dlg=panel('Developer tools');
    const check=(label,key)=>{const line=make('label'),input=make('input');input.type='checkbox';input.checked=!!prefs[key];
      input.onchange=async()=>{await save(key,input.checked);refresh()};line.append(input,document.createTextNode(' '+label));return line};
    const pre=make('pre');dlg.append(check('Developer mode · show local data', 'developer'),check('Debug mode · include runtime diagnostics','debug'),pre);
    async function refresh(){
      if(!prefs.developer){pre.textContent='Enable Developer mode to inspect this viewer.';return}
      const p=api.profile(),rows=await store.get(null);
      const report={viewer:api.getData().active,watchlist:p.saved?.map(i=>i.title),recent:p.history?.slice(0,25).map(i=>i.title)};
      if(prefs.debug)Object.assign(report,{routeFamily:location.pathname.split('/')[1]||'home',catalogCount:state.catalog.length,video:!!document.querySelector('video'),online:navigator.onLine,cacheEntries:Object.keys(rows).filter(desk.cacheKey).length});
      pre.textContent=JSON.stringify(report,null,2);
    }
    dlg.append(button('Refresh data',refresh));refresh();
  }
  async function clearCache(){
    try{desk.stop();await desk.clearCache();details.clear();toast('Catalog cache cleared. Your library is saved.')}
    catch{toast('Cache could not be cleared. Try again.')}
  }
  function connection(){
    document.getElementById('nf-disconnect')?.remove();if(navigator.onLine)return;
    const alert=make('aside');alert.setAttribute('role','alert');alert.className='nf-disconnect';alert.id='nf-disconnect';alert.dataset.nlOwned='status';
    const link=make('a','Check network status');link.href=/^https:\/\//i.test(config.statusUrl)?config.statusUrl:'https://rar.to/';link.target='_blank';link.rel='noopener';
    alert.append('OFFLINE   ·   Check your connection or the current Nepu domain.   ',link);document.body.append(alert);
  }
  window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();
  function notes(){
    const video=watch.video();
    if(!video){toast('Open a playable episode to add notes.');return}
    const id=window.__nlIdentity.key(api.current()).slice(0,512);
    const profile=api.profile(), time=Math.floor(video.currentTime);
    const dlg=panel('Episode notes'), field=make('textarea'), list=make('div');
    const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    field.placeholder='Note at '+stamp(time);field.maxLength=500;
    function display(){
      list.replaceChildren();
      for(const note of profile.notes.filter(n=>n.id===id).sort((a,b)=>a.time-b.time)){
        const row=make('p');
        row.append(button(stamp(note.time),()=>{video.currentTime=note.time;dlg.close()}),make('span',note.text),
          button('Delete',()=>{profile.notes=profile.notes.filter(n=>n!==note);api.write();display()}));
        list.append(row);
      }
    }
    dlg.append(field,button('Save at '+stamp(time),()=>{
      if(!field.value.trim())return;
      if(profile.notes.length>=500){toast('Remove an older note first.');return}
      profile.notes.push({id,time,text:field.value.trim()});field.value='';api.write();display();
    }),list);display();field.focus();
  }
  ready.then(()=>{if(prefs.stock)watch.stock(true)});
  function action(id){
    if(id==='notes'){notes();return true}
    if(id==='controls'){
      const on=!prefs.stock;save('stock',on);
      watch.stock(on);
      toast('Original controls '+(on?'enabled':'disabled'));return true
    }
    if(!['trailer','share','audio','developer','cache'].includes(id))return false;
    const item=state.modal?.item||api.current();
    if(id==='trailer')trailer(item);else if(id==='share')share(item);else if(id==='audio')output();else if(id==='developer')tools();else if(id==='cache')clearCache();else return false;
    return true;
  }
  window.addEventListener('nf-watch-action',ev=>action(ev.detail));
  return {action,findTrailer,config:()=>config};
};
