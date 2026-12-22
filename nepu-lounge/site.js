/* Keep Nepu's player and text tracks in place. Only draw over a usable HTML5 video. */
window.__nlWatch = function (app) {
  'use strict';
  const api = window.__nepuLoungeAPI;
  const {escape:e, current, nextLink, getData, has} = api;
  const {episodes, episodeLabel, key} = window.__nlIdentity;
  const icon = window.__nlIcon, root = document.documentElement;
  let frame, video, bar, controller, resize, idle, pulseTimer, positionFrame, pendingClick;
  let visit = '', resumed = false, nativeMode = false, controls, menu = '', menuSignature = '';
  let dismissed = false, countdown, nextAt = 0, signature = '', movie = null;
  let carryCinema = false;
  let preferOriginal=false;
  const handoff = 'nepu-lounge-next-view';
  const marked = new Set();
  const screen = document.createElement('div');
  screen.id='nl-screen'; screen.dataset.nlOwned='controls'; screen.hidden=true;
  document.body.append(screen);
  const ui = screen.attachShadow({mode:'open'});
  const find = q=>ui.querySelector(q);
  const clock = sec=>{
    const t=Math.max(0, Math.floor(Number.isFinite(sec)?sec:0)), two=n=>String(n).padStart(2,'0');
    return (t>=3600?Math.floor(t/3600)+':'+two(Math.floor(t/60)%60):Math.floor(t/60))+':'+two(t%60);
  };
  const tool = (id, glyph, label, extra='') => `<button data-cmd="${id}" title="${label}" aria-label="${label}" ${extra}>${icon(glyph)}</button>`;
  ui.innerHTML=`<link rel="stylesheet" href="${e(chrome.runtime.getURL('player.css'))}">
    <section class="player" aria-label="Nepu playback">
      <div class="tap"></div>
      <div class="spoken" hidden><span></span></div>
      <input type="file" id="sub-file" accept=".vtt,.srt,text/vtt,application/x-subrip" hidden>
      <div class="upper">
        ${tool('back','back','Back to browsing')}
        <div class="now"><b></b><small></small></div>
        <div class="gap"></div>
        ${tool('search','search','Search (/)')}
        <button class="save" data-cmd="save"></button>
      </div>
      <div class="pulse" aria-hidden="true"></div>
      <div class="lower">
        <div class="timeline">
          <div class="seek"><input id="seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Seek"><span id="hint" hidden></span></div>
          <time id="remaining"></time>
        </div>
        <div class="actions">
          ${tool('play','play','Play (Space)')}
          ${tool('rewind','rewind','Back 10 seconds (J)')}
          ${tool('forward','forward','Forward 10 seconds (L)')}
          <div class="audio">${tool('mute','sound','Mute (M)')}<input id="volume" aria-label="Volume" type="range" min="0" max="1" step="0.02" value="1"></div>
          <time id="elapsed"></time>
          <div class="gap"></div>
          <a class="next" data-cmd="next" hidden></a>
          ${tool('episodes','episodes','Episodes (E)')}
          ${tool('cc','cc','Subtitles (C)')}
          ${tool('settings','adjust','Playback settings')}
          ${tool('full','full','Fullscreen (F)')}
        </div>
      </div>
      <aside class="drawer" hidden></aside>
      <div class="upnext" hidden><div><strong></strong><span></span></div><a class="next"></a>${tool('dismiss','close','Cancel next episode')}</div>
    </section>`;
  const player=find('.player'), seek=find('#seek'), panel=find('.drawer'), up=find('.upnext');
  const cmd=id=>find('[data-cmd="'+id+'"]');
  const captions=window.__nlCaptions;
  const captionHooks={
    render(text){find('.spoken span').textContent=text;find('.spoken').hidden=!text},
    status:app.toast,
    change(){
      const on=!!(voice?.active()||captions?.getState().enabled||Array.from(video?.textTracks||[]).some(t=>/subtitles|captions/.test(t.kind)&&t.mode==='showing'));
      cmd('cc').setAttribute('aria-pressed',String(on));
      bar?.querySelector('[data-watch=cc]')?.setAttribute('aria-pressed',String(on));
      if(menu==='cc'&&video)openMenu('cc',true);
    }
  };
  const voice=window.__nlVoice?.(captionHooks);
  function nativeTrack(index=-1){
    Array.from(video?.textTracks||[]).forEach((t,n)=>{
      if(/subtitles|captions/.test(t.kind))t.mode=index===n?'showing':'disabled';
    });
  }
  find('#sub-file').onchange=async ev=>{
    const file=ev.target.files?.[0];ev.target.value='';
    if(!file || !captions || !video)return;
    if(await captions.importFile(file)){
      voice?.stop();nativeTrack();
      captions.attach(video,captionHooks);
      closeMenu();captionHooks.change();
    }
  };
  const cinema=()=>root.classList.contains('nl-cinema');
  const wide=()=>!!document.fullscreenElement || cinema();
  const setIcon=(b,id,label)=>{
    if(b.title===label)return;
    b.title=label;b.setAttribute('aria-label',label);b.innerHTML=icon(id);
  };
  function wake(){
    clearTimeout(idle); player.classList.remove('idle');
    if (video && !video.paused && !video.ended && !menu)
      idle=setTimeout(()=>{if(!menu && !video?.paused && !find('.lower:hover,.upper:hover,.upnext:hover,:focus-visible'))player.classList.add('idle')},2600);
  }
  function pulse(glyph,text=''){
    const p=find('.pulse'); p.innerHTML=icon(glyph)+e(text); p.classList.add('on');
    clearTimeout(pulseTimer);pulseTimer=setTimeout(()=>p.classList.remove('on'),610); wake();
  }
  function position(){
    positionFrame=0;
    if (!frame || !video || !frame.isConnected || nativeMode || app.original() || !video.readyState || video.error) {
      screen.hidden=true; return;
    }
    const box=frame.getBoundingClientRect();
    const visible = box.width>0 && box.height>0 && box.bottom>0 && box.top<innerHeight && box.right>0 && box.left<innerWidth;
    if(!visible && !wide()){screen.hidden=true;return}
    const fixed=cinema() || document.fullscreenElement===frame;
    screen.style.cssText='left:'+(fixed?0:box.left)+'px;top:'+(fixed?0:box.top)+'px;width:'+(fixed?'100vw':box.width+'px')+';height:'+(fixed?'100dvh':box.height+'px');
    screen.hidden=false;
    if(video.controls)video.controls=false;
  }
  function place(){
    if(!positionFrame)positionFrame=requestAnimationFrame(position);
  }
  function restoreNative(){
    for(const n of marked)n.classList.remove('nl-stock');
    marked.clear();
    if(video && controls!==undefined)video.controls=controls;
    screen.hidden=true;
  }
  // Only suppress recognizable control strips. Skip all video and subtitle layers.
  function quietStock(){
    if(!video || !video.readyState || video.error || nativeMode || app.original() || !frame)return;
    const box=frame.getBoundingClientRect();
    for(const n of frame.querySelectorAll('.vjs-control-bar,.plyr__controls,.jw-controls,.jw-display,.jw-logo,.vjs-big-play-button,[id^="pjs"],[class*="player-controls"]')){
      if(marked.has(n)||n===video||n.contains(video)||n.matches('video,iframe')||n.querySelector('video,iframe')||/subtitle|caption|texttrack|advert|preroll/i.test(n.id+' '+n.className)) continue;
      const r=n.getBoundingClientRect();
      const strip=r.width>box.width*.65 && r.height>0 && r.height<85 && Math.abs(box.bottom-r.bottom)<38 && !!n.querySelector('svg,button,[role=button]');
      if(strip || n.matches('.vjs-control-bar,.plyr__controls,.jw-controls,.jw-display,.jw-logo,.vjs-big-play-button,[class*="player-controls"]') || /^pjs(?:control|settings|share|playbutton|bigplay)/i.test(n.id)){
        n.classList.add('nl-stock');marked.add(n);
      }
    }
  }
  function showNative(on){
    nativeMode=on;
    if(on){voice?.stop();closeMenu();cancelNext();restoreNative();if(wide())leave();}
    else{position();quietStock();wake();}
    refreshButtons(true);
  }
  function layout(on){
    root.classList.toggle('nl-cinema',on);
    document.querySelectorAll('.nl-film-path,.nl-stage').forEach(n=>n.classList.remove('nl-film-path','nl-stage'));
    if(on && frame){
      frame.classList.add('nl-stage');
      for(let n=frame.parentElement;n&&n!==root;n=n.parentElement)n.classList.add('nl-film-path');
    }
    refreshButtons(true);place();wake();
  }
  const desktop=command=>window.dispatchEvent(new CustomEvent('nf-window',{detail:command}));
  window.addEventListener('nf-exit',()=>leave());
  async function leave(){
    if(root.dataset.nfDesktop)desktop('exit');
    carryCinema=false;
    try{sessionStorage.removeItem(handoff)}catch{}
    if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}
    layout(false);
  }
  async function fullscreen(){
    if(document.fullscreenElement)return leave();
    layout(true);
    if(root.dataset.nfDesktop){desktop('full');return}
    try{await root.requestFullscreen()}
    catch{app.toast('Window view • press Esc to return');}
  }
  document.addEventListener('fullscreenchange',()=>{
    // A site-owned fullscreen container can also contain our controls, unlike a video-only fullscreen.
    const f=document.fullscreenElement;
    const container=f && f!==root && f!==video && f.contains(video)?f:document.body;
    if(screen.parentElement!==container)container.append(screen);
    if(app.host.parentElement!==container)container.append(app.host);
    if(!f && cinema())layout(false);
    position();wake();refreshButtons(true);
  });
  function barMount(){
    bar=document.createElement('section');bar.id='nl-watch-tools';bar.dataset.nlOwned='watch';
    bar.setAttribute('aria-label','Episode controls');
    bar.innerHTML=`<div class="nl-ident"><strong></strong><span></span></div>
      <button data-watch="save"></button>
      <button data-watch="episodes">${icon('episodes')} Episodes</button>
      <button data-watch="share">Share</button><button data-watch="trailer">Trailer</button>
      <a data-watch="next" hidden></a>
      <button data-watch="cc" title="Free captions (C)" aria-label="Free captions">${icon('cc')}</button>
      <button data-watch="theater" title="Theater mode" aria-label="Theater mode">${icon('theater')}</button>
      <button data-watch="options" title="Source and subtitles" aria-label="Source and subtitles" aria-expanded="false">${icon('adjust')}</button>
      <button data-watch="notes">Notes</button><button hidden data-watch="stock" aria-label="Use original player controls"></button>`;
    let anchor=frame;
    const wrap=frame.parentElement;
    if(wrap && wrap!==document.body && (wrap.matches('.ratio,.embed-responsive,.video-container') || getComputedStyle(frame).position==='absolute'))anchor=wrap;
    anchor.before(bar);
    const embed=frame.matches('iframe')?frame:frame.querySelector('iframe');
    if(embed && /^https:\/\/(?:www\.|m\.)?youtube(?:-nocookie)?\.com\//i.test(embed.src)){
      root.classList.add('nf-trailer');
      anchor.classList.add('nf-trailer-stage');
      for(let node=anchor.parentElement;node&&node!==document.body;node=node.parentElement)
        node.classList.add('nf-trailer-column');
    }
    bar.addEventListener('click',ev=>{
      const action=ev.target.closest('[data-watch]')?.dataset.watch;
      if(action==='share'||action==='trailer'||action==='notes')window.dispatchEvent(new CustomEvent('nf-watch-action',{detail:action}));
      if(action==='next' && !ev.ctrlKey && !ev.shiftKey && !ev.metaKey){ev.preventDefault();advance();return}
      if(action==='stock')showNative(!nativeMode);
      if(action==='options'){
        const opened=root.classList.toggle('nl-options-open');
        bar.querySelector('[data-watch=options]').setAttribute('aria-expanded',String(opened));
        if(opened)document.querySelector('.nl-source-options')?.scrollIntoView({block:'nearest'});
      }
      if(action==='save')save();
      if(action==='cc'){
        if(!video){app.toast('Embedded player. Use Win + Ctrl + L for Windows live captions.');return}
        if(nativeMode)showNative(false);
        frame.scrollIntoView({block:'center',behavior:'smooth'});
        position();
        if(!screen.hidden)openMenu('cc');
        else app.toast('Start the video, then select CC.');
      }
      if(action==='episodes'){
        if(!screen.hidden){frame.scrollIntoView({block:'center',behavior:'smooth'});openMenu('episodes')}
        else app.open('episodes');
      }
      if(action==='theater'){if(nativeMode)showNative(false);layout(!cinema());}
    });
  }
  function save(){
    const item=current();app.save(item);refreshButtons(true);wake();
  }
  function refreshButtons(force=false){
    if(!frame || !bar)return;
    const item=movie=current(), ep=episodeLabel(item), next=nextLink();
    const label=next?episodeLabel({url:next.href,title:next.textContent}):'';
    const saved=has('saved',item), active=getData().active;
    const options=!!document.querySelector('.nl-source-options');
    const sig=JSON.stringify([item.title,ep,next?.href,label,saved,active,wide(),nativeMode,!!video,options]);
    if(menu==='episodes' && menuSignature!==JSON.stringify(episodes()))openMenu('episodes',true);
    if(!force && signature===sig)return;
    signature=sig;
    const b=q=>bar.querySelector(q);
    b('strong').textContent=item.title;b('.nl-ident span').textContent=[ep,active].filter(Boolean).join('  •  ');
    b('[data-watch=save]').textContent=saved?'✓ In watchlist':'＋ Watchlist';
    b('[data-watch=save]').title=`${saved?'Remove from':'Save to'} ${active}’s Watchlist`;
    b('[data-watch=save]').setAttribute('aria-pressed',String(saved));
    b('[data-watch=stock]').hidden=true;
    b('[data-watch=options]').hidden=!options;
    b('[data-watch=options]').setAttribute('aria-expanded',String(root.classList.contains('nl-options-open')));
    b('[data-watch=stock]').textContent=nativeMode?'NEPUFLIX controls':'Original controls';
    b('[data-watch=stock]').setAttribute('aria-label',b('[data-watch=stock]').textContent);
    b('[data-watch=theater]').hidden=!video;
    b('[data-watch=episodes]').hidden=cmd('episodes').hidden=!ep && !next && !document.querySelector('[role=tabpanel],.tab-pane');
    find('.now b').textContent=item.title;find('.now small').textContent=ep;
    cmd('save').innerHTML=icon(saved?'check':'plus')+`<span>${saved?'In watchlist':'Watchlist'}</span>`;
    cmd('save').setAttribute('aria-pressed',String(saved));
    cmd('save').title=b('[data-watch=save]').title;cmd('save').setAttribute('aria-label',cmd('save').title);
    for(const link of [b('[data-watch=next]'),cmd('next'),up.querySelector('a')]){
      link.hidden=!next;
      if(!next){link.removeAttribute('href'); continue}
      link.href=next.href;link.title='Next episode'+(label?' · '+label:'')+' (N)';
      link.setAttribute('aria-label',link.title);
      link.innerHTML=icon('next')+`<span>Next episode</span>${label?`<small>${e(label)}</small>`:''}`;
    }
    if(!next)cancelNext();
    setIcon(cmd('full'),wide()?'shrink':'full',wide()?'Exit full view (F)':'Fullscreen (F)');
    setIcon(cmd('back'),'back',wide()?'Return to page':'Back to browsing');
  }
  function cancelNext(){
    clearInterval(countdown);countdown=null;nextAt=0;up.hidden=true;
  }
  function watchLabel(item){
    const row=api.profile().history.find(h=>key(h)===key(item));
    if(!row?.duration)return '';
    const percent=Math.floor(100*row.time/row.duration);
    return percent>=95?' · Watched':percent?' · '+percent+'%':'';
  }
  function advance(){
    const next=nextLink();
    if(!next){cancelNext();return}
    // Full-document navigation drops browser fullscreen. Preserve window theater
    // only for this tab and the intended episode, without storing a signed URL.
    if(wide() && !nativeMode){
      if(root.dataset.nfDesktop)root.dataset.nfTransition='1';
      setTimeout(()=>root.removeAttribute('data-nf-transition'),6500);
      try{sessionStorage.setItem(handoff,JSON.stringify({id:key({url:next.href}),until:Date.now()+45000}))}catch{}
    }
    cancelNext(); if(video)api.record(video,true);next.click();
  }
  function showNext(){
    if(dismissed || !video || !movie || nativeMode || app.original() || app.isOpen() || menu || cmd('next').hidden)return;
    const remaining=video.duration-video.currentTime;
    if(!video.ended && !(video.duration>60 && remaining<=25 && remaining>0)){
      if(!up.hidden)cancelNext();
      return;
    }
    up.hidden=false;
    up.querySelector('strong').textContent='Up next';
    up.querySelector('span').textContent=movie.title;
    if(video.ended && getData().next && !countdown && nextLink()){
      nextAt=Date.now()+6000;
      const tick=()=>{
        if(!video?.ended || dismissed || menu || app.isOpen() || nativeMode || app.original() || !getData().next)return cancelNext();
        const seconds=Math.ceil((nextAt-Date.now())/1000);
        if(seconds<=0)return advance();
        up.querySelector('strong').textContent='Playing in '+seconds+'s';
      };
      countdown=setInterval(tick,250);tick();
    }
  }
  function sync(){
    if(!video)return;
    const t=video.currentTime,d=video.duration, finite=Number.isFinite(d)&&d>0;
    seek.disabled=!finite;seek.max=finite?d:100;
    seek.value=finite?t:0;
    seek.style.setProperty('--pos', (finite?t/d*100:0)+'%');
    seek.setAttribute('aria-valuetext',clock(t)+(finite?' of '+clock(d):''));
    find('#remaining').textContent=finite?'−'+clock(d-t):'';
    find('#elapsed').textContent=clock(t)+(finite?' / '+clock(d):'');
    setIcon(cmd('play'),video.ended?'replay':video.paused?'play':'pause',video.ended?'Replay':video.paused?'Play (Space)':'Pause (Space)');
    const muted=video.muted||!video.volume;
    setIcon(cmd('mute'),muted?'mute':'sound',muted?'Unmute (M)':'Mute (M)');
    const volume=find('#volume');volume.value=video.muted?0:video.volume;volume.style.setProperty('--pos',volume.value*100+'%');
    if(!video.ended)showNext();
  }
  function closeMenu(){
    menu='';panel.hidden=true;panel.innerHTML='';wake();
  }
  function openMenu(id,update=false){
    if(!video)return;
    if(id===menu && !update)return closeMenu();
    menu=id;cancelNext();wake();panel.hidden=false;
    const oldScroll=panel.scrollTop;
    const button=(action,text,checked=false)=>`<button data-cmd="${action}" aria-pressed="${checked}">${text}${checked?icon('check'):''}</button>`;
    const tracks=Array.from(video.textTracks||[]);
    let content='',title;
    if(id==='episodes'){
      title='Episodes';
      const list=episodes();menuSignature=JSON.stringify(list);
      content=list.map(i=>`<a href="${e(i.url)}" ${key(i)===key(movie)?'aria-current="true"':''}><b>${e(episodeLabel(i))}</b><span>${e(i.title)} ${watchLabel(i)}</span>${icon('play')}</a>`).join('') ||
        `<p>Open the season list on the title page.</p>${button('season','View seasons')}`;
    }else if(id==='cc'){
      title='Captions';
      const native=tracks.map((track,n)=>({track,n})).filter(({track})=>/subtitles|captions/.test(track.kind));
      const local=captions?.getState();
      content=button('track-off','Off',!voice?.active()&&!local?.enabled&&!native.some(x=>x.track.mode==='showing'));
      if(voice)content+=button('voice',voice.active()&&!voice.ready()?'Starting English captions…':'English · Auto captions',voice.active())+
        '<p class="voice-note">Free, on this device. For English dialogue.</p>';
      content+=native.map(({track,n})=>button('track-'+n,e(track.label||track.language||'Track '+(n+1)),track.mode==='showing')).join('');
      if(local?.count){
        content+=button('local',e(local.name),local.enabled);
        if(local.enabled)content+='<div class="adjust-time"><button data-cmd="early" title="Show captions earlier">−0.5s</button><button data-cmd="zero" title="Reset sync">'+(local.offset>0?'+':'')+local.offset.toFixed(1)+'s</button><button data-cmd="late" title="Show captions later">+0.5s</button></div>';
      }
      if(captions)content+=button('import-cc','Load subtitle file · SRT or VTT');
      if(document.querySelector('#nepuSubtitleToggle'))content+=button('nepu-cc','Nepu subtitles');
      content+='<p class="voice-note">For protected audio, try Windows live captions with Win + Ctrl + L.</p>';
    }else{
      title='Playback';
      content=`<p>Speed</p><div class="rates">${[.5,.75,1,1.25,1.5,1.75,2].map(n=>button('rate-'+n,n+'×',n===video.playbackRate)).join('')}</div>`+
        button('auto','Auto-play next episode',getData().next)+button('theater',cinema()?'Return to page':'Theater mode')+
        (video.requestPictureInPicture?button('pip','Picture in picture'):'')+button('notes','Timestamp notes');
    }
    panel.innerHTML=`<header>${title}${tool('close','close','Close menu')}</header>${content}`;
    if(update)panel.scrollTop=oldScroll;
    else {panel.scrollTop=0;panel.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});}
  }

  async function action(id){
    if(id==='notes'){closeMenu();window.dispatchEvent(new CustomEvent('nf-watch-action',{detail:'notes'}));return}
    if(id==='next')return advance();
    if(!video)return;
    switch(id){
      case 'play':
        if(video.paused || video.ended){
          cancelNext();
          try{await video.play();pulse('play')}catch{showNative(true);app.toast('Use the original Play button to start')}
        }else {video.pause();pulse('pause')}
        break;
      case 'forward':case 'rewind':
        if(Number.isFinite(video.duration))video.currentTime=Math.min(video.duration,Math.max(0,video.currentTime+(id==='forward'?10:-10)));
        pulse(id);break;
      case 'mute': video.muted=!video.muted;if(!video.volume){video.volume=.5;video.muted=false}break;
      case 'dismiss':dismissed=true;cancelNext();break;
      case 'search':closeMenu();app.open('search');break;
      case 'save':save();break;
      case 'back':
        if(wide())leave();
        else {
          let back='/';
          try{if(sessionStorage.getItem('nl-standalone')==='1')back+='#nepu-lounge'}catch{}
          location.assign(back);
        }
        break;
      case 'full':closeMenu();wide()?leave():fullscreen();break;
      case 'theater':closeMenu();wide()?leave():layout(true);break;
      case 'cc':case 'episodes':case 'settings':openMenu(id);break;
      case 'import-cc':find('#sub-file').click();break;
      case 'voice':
        if(voice.active())voice.stop();
        else{captions?.setEnabled(false);nativeTrack();voice.start(video)}
        closeMenu();break;
      case 'local':
        voice?.stop();nativeTrack();captions.setEnabled(true);closeMenu();break;
      case 'early':case 'late':case 'zero':
        captions.shift(id==='early'?-.5:id==='late'?.5:-captions.getState().offset);break;
      case 'close':closeMenu();break;
      case 'auto':getData().next=!getData().next;api.write();openMenu('settings',true);break;
      case 'stock':showNative(true);break;
      case 'season':
        closeMenu();await leave();document.querySelector('#season-1-tab,[role=tablist],.nav-tabs,[role=tabpanel]')?.scrollIntoView({block:'center'});break;
      case 'nepu-cc':
        voice?.stop();captions?.setEnabled(false);
        closeMenu();await leave();root.classList.add('nl-options-open');refreshButtons(true);
        document.querySelector('#nepuSubtitleToggle')?.click();break;
      case 'pip':
        closeMenu();
        try{document.pictureInPictureElement?await document.exitPictureInPicture():await video.requestPictureInPicture()}
        catch{app.toast('Picture in picture is unavailable on this video')}
        break;
      default:
        if(id.startsWith('rate-')){video.playbackRate=Number(id.slice(5));pulse('adjust',video.playbackRate+'×');closeMenu()}
        if(id.startsWith('track-')){
          voice?.stop();captions?.setEnabled(false);nativeTrack(Number(id.slice(6)));captionHooks.change();
          closeMenu();
        }
    }
    sync();wake();
  }
  ui.addEventListener('click',ev=>{
    ev.stopPropagation();
    if(ev.target.closest('.upnext a') && !ev.ctrlKey && !ev.shiftKey && !ev.metaKey){ev.preventDefault();advance();return}
    const button=ev.target.closest('[data-cmd]');
    if(button){
      if(button.tagName==='A' && (ev.ctrlKey || ev.metaKey || ev.shiftKey))return;
      ev.preventDefault();action(button.dataset.cmd);return;
    }
    if(ev.target.matches('.tap')){
      if(menu)return closeMenu();
      if(ev.pointerType==='touch' && player.classList.contains('idle'))return wake();
      clearTimeout(pendingClick);
      if(ev.detail>1)action('full');
      else pendingClick=setTimeout(()=>action('play'),215);
    }
  });
  ui.addEventListener('pointermove',wake);
  ui.addEventListener('focusin',wake);
  ui.addEventListener('focusout',wake);
  ui.addEventListener('pointerout',wake);
  seek.oninput=()=>{if(video && Number.isFinite(video.duration))video.currentTime=+seek.value;sync();wake()};
  seek.onpointermove=ev=>{
    const rect=seek.getBoundingClientRect(), frac=Math.max(0,Math.min(1,(ev.clientX-rect.left)/rect.width));
    const hint=find('#hint');hint.hidden=false;hint.textContent=clock(video.duration*frac);hint.style.left='clamp(40px, '+frac*100+'%, calc(100% - 40px))';
  };
  seek.onpointerleave=()=>find('#hint').hidden=true;
  find('#volume').oninput=ev=>{video.volume=Number(ev.target.value);video.muted=!video.volume;sync()};
  window.addEventListener('keydown',ev=>{
    if(!frame || app.original() || app.isOpen() || ev.ctrlKey || ev.metaKey || ev.altKey || ev.defaultPrevented)return;
    const target=ev.composedPath()[0], k=ev.key.toLowerCase();
    if(target?.isContentEditable || target?.matches?.('textarea,select,input:not([type=range])'))return;
    if(k==='escape' && (menu||cinema())){
      ev.preventDefault();ev.stopImmediatePropagation();menu?closeMenu():leave();return;
    }
    if(target?.matches?.('input[type=range]') && k.startsWith('arrow'))return;
    if(k===' ' && target?.closest?.('button,a'))return;
    const id={' ':'play',k:'play',j:'rewind',l:'forward',arrowleft:'rewind',arrowright:'forward',f:'full',m:'mute',c:'cc',n:'next',e:'episodes'}[k];
    if(!id || (screen.hidden && id!=='next') || (id==='next' && (cmd('next').hidden||ev.repeat)))return;
    ev.preventDefault();ev.stopImmediatePropagation();action(id);
  },true);

  function start(){
    if(!video?.readyState || app.original())return;
    position();quietStock();sync();wake();
    if(resumed)return;
    resumed=true;
    const prior=api.profile().history.find(i=>key(i)===key(current()));
    if(prior?.time>4 && video.currentTime<3 && prior.time<video.duration*.95){
      try{video.currentTime=prior.time;app.toast('Resuming at '+clock(prior.time))}catch{}
    }
    if(getData().autoplay && video.paused && !video.ended && !app.isOpen()){
      try{video.play()?.catch(()=>wake())}catch{}
    }
  }
  function teardown(keepView=false){
    carryCinema=keepView && (cinema()||carryCinema);
    controller?.abort();resize?.disconnect();clearTimeout(pendingClick);cancelNext();closeMenu();restoreNative();clearTimeout(idle);
    voice?.stop();captions?.detach();
    if(cinema())layout(false);
    root.classList.remove('nf-trailer');
    document.querySelectorAll('.nf-trailer-column,.nf-trailer-stage').forEach(n=>n.classList.remove('nf-trailer-column','nf-trailer-stage'));
    bar?.remove();bar=video=frame=undefined;controls=undefined;signature='';resumed=false;dismissed=false;
  }
  function mount(newFrame,newVideo){
    teardown(true);frame=newFrame;video=newVideo;
    if(!frame)return;
    root.removeAttribute('data-nf-transition');
    barMount();refreshButtons(true);
    if((carryCinema || document.fullscreenElement===root) && !app.original() && !nativeMode){
      carryCinema=false;layout(true);
    }
    if(!video)return;
    controller=new AbortController();controls=video.controls;
    captions?.attach(video,captionHooks);
    video.textTracks?.addEventListener?.('change',captionHooks.change,{signal:controller.signal});
    captionHooks.change();
    const on=(type,fn)=>video.addEventListener(type,fn,{signal:controller.signal});
    on('loadedmetadata',start);on('canplay',start);on('play',()=>{cancelNext();start()});
    on('playing',()=>{position();quietStock();sync();wake()});
    on('volumechange',sync);
    const tracking=()=>!app.original() && visit===location.href;
    on('timeupdate',()=>{sync();if(tracking() && !video.ended && !video.paused)api.record(video)});
    on('pause',()=>{sync();wake();if(tracking())api.record(video,true)});
    on('ended',()=>{if(tracking()){api.record(video,true);sync();wake();showNext()}});
    on('emptied',()=>{voice?.stop();resumed=false;cancelNext();restoreNative()});
    on('error',()=>{voice?.stop();restoreNative();cancelNext()});
    if(window.ResizeObserver){resize=new ResizeObserver(place);resize.observe(frame);resize.observe(document.body)}
    start();
  }
  function refresh(watching){
    if(!watching){
      if(frame)teardown();
      carryCinema=false;visit='';return;
    }
    if(visit!==location.href){
      if(frame)teardown(true);
      visit=location.href;nativeMode=preferOriginal;
      try{
        const pending=JSON.parse(sessionStorage.getItem(handoff));
        if(pending){
          sessionStorage.removeItem(handoff);
          if(pending.until>Date.now() && pending.id===key(current()))carryCinema=true;
          else if(root.dataset.nfDesktop)desktop('exit');
        }
      }catch{}
      api.record();
    }
    const container=document.querySelector('#oframeplayer');
    const videos=Array.from(document.querySelectorAll('video')).filter(v=>!v.closest('[data-nl-owned]'));
    const best=videos.sort((a,b)=>Number(container?.contains(b) || false)-Number(container?.contains(a) || false)||b.clientWidth-a.clientWidth)[0];
    const v=container && !container.contains(best||null)?undefined:best;
    const target=container||v?.closest('.video-js,.jwplayer,.plyr')||v||document.querySelector('iframe[src*="embed"],.player iframe[src]:not([src="about:blank"])');
    if(target!==frame || video!==v)mount(target,v);
    else if(frame){
      if(!bar?.isConnected)barMount();
      refreshButtons();place();quietStock();
    }
  }
  window.addEventListener('resize',place);
  window.addEventListener('scroll',place,{capture:true,passive:true});
  window.addEventListener('pagehide',()=>{voice?.stop();if(video&&!app.original()&&visit===location.href)api.record(video,true);cancelNext()});
  window.addEventListener('pageshow',place);
  return {refresh,refreshButtons,leave,closeMenu,advance,video:()=>video,stock:on=>{preferOriginal=on;if(frame)showNative(on)},
    pause(){cancelNext();closeMenu();if(video && !video.paused)video.pause()},
    profileChanged(){
      if(!video || !video.readyState)return;
      cancelNext();dismissed=false;
      const prior=api.profile().history.find(i=>key(i)===key(current()));
      try{video.currentTime=prior?.time && prior.time<video.duration*.95?prior.time:0}catch{}
      sync();wake();
    },
    original(on){if(on){voice?.stop();cancelNext();restoreNative();if(wide())leave()}else if(video){start()}},
    hasPlayer:()=>!!frame
  };
};
