// Profile tools run entirely inside the browser's isolated extension context.
window.__nfPersonalize=function({api,ui,state,desk,dialog,closeModal,render,paint,toast,refreshSuggestions,rail,closeBtn}){
  const {getData:data,profile:p,escape:e,write}=api;
  const {rank,day,recap,genres}=window.__nfTaste;
  const {themes,filename}=window.__nfViewer;
  const setPets=window.__nfPets(ui);
  const root=document.documentElement,app=ui.querySelector('.app');
  let extra=[],started='',speaking=null,timer;
  function choices(){
    // Favor a series landing page over dropping a new viewer into a late episode.
    const options=[...state.catalog,...extra];
    const titles=options.filter(i=>!window.__nlIdentity.episodeLabel(i));
    return rank(titles.length>=10?titles:[...titles,...options],p()).filter(x=>x.points>0);
  }
  function apply(){
    const id=p().theme||'midnight';
    if(state.original)delete root.dataset.nfTheme;
    else root.dataset.nfTheme=id;
    app.dataset.nfTheme=id;
    setPets(id,p().pets!==false&&!state.original);
  }
  function forYou(){
    const ranked=choices();
    const bl=p().taste.genres.includes('Boys’ Love');
    // Never send profile terms as a background search. These are explicit user links.
    const ideas=bl?rank(['Sasaki and Miyano','Given','Twilight Out of Focus','Cherry Magic','The Stranger by the Shore']
      .filter(t=>!ranked.some(i=>i.title.toLowerCase().includes(t.toLowerCase())))
      .map(title=>({title,kind:'anime'})),p()).slice(0,4):[];
    return rail('Picked for '+data().active,ranked.slice(0,18),false,true)+
      (ideas.length?`<section class="nf-discover"><span>Explore Boys’ Love</span>${ideas.map(i=>`<a href="${e(window.__nlCatalog.resultsPath(i.title))}" title="Search Nepu for ${e(i.title)}">${e(i.title)} ↗</a>`).join('')}</section>`:'');
  }
  function controls(){
    return `<div class="nf-personal">
      <div class="nf-toolbar"><button data-action="preferences">Taste quiz</button><button data-action="recap">Weekly recap</button>
      <button data-action="config">Save ${e(filename(data().active))}</button>
      <button data-action="load-config">Import viewer</button><input id="load-viewer" type="file" accept=".config,application/json" hidden></div>
      <h2>Choose your theme</h2>
      <div class="nf-themes">${Object.entries(themes).map(([id,[name,mood,base,accent]])=>`<button data-theme="${id}" aria-pressed="${p().theme===id}" style="--chip:${base};--ink:${accent}"><b>${name}</b><small>${mood}</small></button>`).join('')}</div>
      ${[['pets','Screen pets','Tap for a playful ambush, Shift + click to dance, or drag to pin. Pets hide during videos.'],
      ['friday','Friday recap','Show a summary on the first visit each Friday. Open Weekly recap any day.'],
      ['narrate','Read the recap aloud','Uses an installed English voice on this device. The browser may require a click.']].map(([id,name,hint])=>`<label class="setting"><span>${name}<small>${hint}</small></span><input type="checkbox" data-personal="${id}" ${p()[id]?'checked':''}></label>`).join('')}
      </div><h2>Playback</h2>`;
  }
  function quiz(){
    const t=p().taste;
    const select=(id,label,options)=>`<label>${label}<select name="${id}">${Object.entries(options).map(([val,text])=>`<option value="${val}" ${val===t[id]?'selected':''}>${text}</option>`).join('')}</select></label>`;
    return `<section class="dialog nf-dialog" role="dialog" aria-modal="true" aria-label="Taste quiz">${closeBtn}
      <small>${e(data().active)} · Taste quiz</small><h1>What pulls you in?</h1>
      <form id="taste-form"><fieldset><legend>Pick any genres you love</legend>
      <div class="nf-genres">${genres.map((g,i)=>`<label><input type="checkbox" name="genres" value="${i}" ${t.genres.includes(g)?'checked':''}><span>${e(g)}</span></label>`).join('')}</div></fieldset>
      <div class="nf-selects">${select('format','What do you watch?',{any:'Any format',anime:'Anime',shows:'TV shows',movies:'Movies'})}
      ${select('era','When was it made?',{any:'Any release year',new:'This year or last',recent:'Last 10 years',classic:'10+ years ago'})}
      ${select('audio','Preferred audio',{any:'Either',sub:'Subtitled',dub:'Dubbed'})}</div>
      <label>What stories do you like?<input name="keywords" maxlength="180" value="${e(t.keywords)}" placeholder="Slow burn, found family, rivals…"></label>
      <p>Use commas between ideas. NEPUFLIX matches titles and descriptions on this device. Hearts, saves and viewing history also shape your picks.</p>
      <button class="btn white" type="submit">Update my picks</button></form></section>`;
  }
  function report(){
    const r=recap(p());
    const picks=choices().slice(0,3);
    return `<section class="dialog nf-dialog" role="dialog" aria-modal="true" aria-label="Weekly recap">${closeBtn}
      <small>${e(data().active)} · Last seven days</small><h1>${e(r.heading)}</h1><p>${e(r.summary)}</p>
      ${r.lines.map(text=>`<div class="nf-entry">${e(text)}</div>`).join('')}
      ${picks.length?'<h2>Try next</h2>'+picks.map(i=>`<a class="nf-entry" href="${e(i.url)}"><b>${e(i.title)}</b><span>${e(i.reasons[0])} ↗</span></a>`).join(''):''}
      <div class="nf-toolbar"><button data-action="read-report">Read aloud</button><button data-action="preferences">Refine picks</button></div>
      <p>Only measured playback counts. Time before this update and jumps on the seek bar are left out.</p></section>`;
  }
  function stop(){
    if(!speaking)return;
    speaking=null;window.speechSynthesis?.cancel();
    const b=ui.querySelector('[data-action=read-report]');if(b)b.textContent='Read aloud';
  }
  function speak(){
    if(speaking){stop();return}
    const b=ui.querySelector('[data-action=read-report]');if(!b)return;
    const synth=window.speechSynthesis;
    const voice=synth?.getVoices().find(v=>v.localService&&/^en\b/i.test(v.lang));
    if(!voice||!window.SpeechSynthesisUtterance){toast('No local English voice is ready. Try again or read the report here.');return}
    const lines=choices().slice(0,3).map(x=>x.title);
    const speech=speaking=new SpeechSynthesisUtterance(recap(p()).spoken+(lines.length?' Your next picks are '+lines.join(', ')+'.':''));
    speech.voice=voice;speech.lang=voice.lang;b.textContent='Stop reading';
    speech.onend=speech.onerror=ev=>{
      if(speaking!==speech)return;
      speaking=null;b.textContent='Read aloud';
      if(ev.type==='error')toast('Select Read aloud to try again.');
    };
    synth.speak(speech);
  }
  function start(){
    if(state.watch||state.original||!state.full||document.hidden)return;
    const now=new Date(),today=day(now),token=today+'|'+data().active;
    if(started===token)return;
    started=token;
    clearTimeout(timer);
    const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
    timer=setTimeout(()=>start(),midnight-now+1000);
    if(now.getDay()===5&&p().friday&&p().lastReport!==today&&!state.modal){
      p().lastReport=today;write();dialog('recap');
      if(p().narrate){
        window.speechSynthesis?.getVoices();
        setTimeout(()=>{if(state.modal?.type==='recap'&&!speaking&&started===token)speak()},850);
      }
    }
    if(!desk.launched)return;
    const type=p().taste.format;
    extra=[];
    // Public shelves only. No user query, genre choices or watched IDs leave the device.
    window.__nlRecommend.load({kind:type==='any'?'anime':type}).then(items=>{
      if(token!==started||!items.length)return;
      extra=items;
      if(state.view==='home'&&!state.watch&&location.pathname==='/')paint();
    });
  }
  function download(){
    const name=data().active,profile=p(),a=document.createElement('a');
    const blob=new Blob([JSON.stringify({version:1,name,profile},null,2)],{type:'application/json'});
    a.href=URL.createObjectURL(blob);a.download=filename(name);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  async function upload(input){
    const file=input.files?.[0];input.value='';if(!file)return;
    try{
      if(file.size>9*1024*1024)throw Error();
      const {name,profile,version}=JSON.parse(await file.text());
      if(version!==1||typeof name!=='string')throw Error();
      const current=data();
      const clean=api.validate({...current,profiles:{...current.profiles,[name]:profile}});
      if(Object.hasOwn(current.profiles,name)&&!confirm('Replace '+name+' with this viewer file?'))return;
      if(name===current.active)Object.assign(clean,clean.profiles[name].playback||{});
      await api.replace(clean);render();refreshSuggestions();toast('Imported '+name);
    }catch{toast('Check your viewer file and the eight-profile limit.')}
  }
  function submit(f){
    const form=new FormData(f);
    p().taste={genres:form.getAll('genres').map(n=>genres[Number(n)]).filter(Boolean),
      keywords:form.get('keywords').trim().slice(0,180),era:form.get('era'),format:form.get('format'),audio:form.get('audio')};
    write();started='';closeModal();render();refreshSuggestions();start();toast('Picks updated for '+data().active);
  }
  ui.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-theme]');if(!b||!Object.hasOwn(themes,b.dataset.theme))return;
    p().theme=b.dataset.theme;write();apply();
    ui.querySelectorAll('[data-theme]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
  });
  ui.addEventListener('change',ev=>{
    const el=ev.target,id=el.dataset.personal;
    if(el.id==='load-viewer')upload(el);
    if(['friday','narrate','pets'].includes(id)){p()[id]=el.checked;write();apply()}
  });
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
  window.addEventListener('pagehide',()=>{stop();clearTimeout(timer)});
  return {apply,forYou,controls,quiz,report,start,stop,speak,submit,download};
};
