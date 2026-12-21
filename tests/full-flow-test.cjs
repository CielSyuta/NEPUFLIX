// Integration smoke test. Simulates Nepu's own input handler, an accessible video and client navigation.
const {JSDOM}=require('jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync('nepu-lounge/'+name,'utf8');
const manifest=JSON.parse(read('manifest.json'));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const path=ep=>'/show/blue-sky/season/1/episode/'+ep;
const body=`<!doctype html><html><head><title>Blue sky</title><style>${read('site.css')}</style></head>
<body><header><input id="search-input"><div class="search-results"></div></header>
<div class="columns"><div class="left"><ul><li><a href="https://nepu.io/movies">Movies</a></li><li><a href="https://nepu.io/shows">Shows</a></li><li><a href="https://nepu.io/anime">Anime</a></li></ul></div>
<main><h1>Blue sky</h1><div id="source-group"><button id="videoSource">Source</button><button id="browserFullscreenToggle">Fullscreen</button></div><div id="oframeplayer"><video controls></video></div>
<a id="go" href="${path(2)}">Next episode Season 1: Episode 2</a>
<div role="tabpanel"><a href="${path(1)}">Episode 1</a><a href="${path(2)}">Episode 2</a></div></main></body></html>`;
(async()=>{
 const w=new JSDOM(body,{url:'https://nepu.io'+path(1),runScripts:'outside-only',pretendToBeVisual:true}).window;
 const d=w.document,root=d.documentElement,v=d.querySelector('video'),frame=d.getElementById('oframeplayer');
 const stored={};
 w.chrome={runtime:{getURL:n=>'https://extension.example/'+n},storage:{local:{get:async()=>stored,set:async x=>Object.assign(stored,JSON.parse(JSON.stringify(x)))}}};
 const event=(el,type)=>el.dispatchEvent(new w.Event(type,{bubbles:true,composed:true}));
 const press=(el,key)=>el.dispatchEvent(new w.KeyboardEvent('keydown',{bubbles:true,composed:true,key,cancelable:true}));
 w.HTMLElement.prototype.scrollIntoView=()=>{};
 for (const [k,value] of Object.entries({duration:1500,paused:true,readyState:4,ended:false}))Object.defineProperty(v,k,{writable:true,value});
 v.play=async()=>{v.paused=false;event(v,'play')};v.pause=()=>{v.paused=true;event(v,'pause')};
 root.requestFullscreen=async()=>{d.fullscreenElement=root;event(d,'fullscreenchange')};
 d.exitFullscreen=async()=>{d.fullscreenElement=null;event(d,'fullscreenchange')};
 frame.getBoundingClientRect=()=>({top:90,left:0,width:922,height:520,bottom:610,right:922});
 d.querySelector('#search-input').oninput=({target})=>{
   d.querySelector('.search-results').innerHTML=target.value==='Nights'?'<a href="/movie/late-nights"><img alt="Late Nights" src="/late.jpg"></a>':'';
 };
 let advances=0;
 d.getElementById('go').onclick=ev=>{ev.preventDefault();advances++;v.currentTime=0;w.history.pushState({},'',path(2));event(w,'popstate')};
 for(const script of manifest.content_scripts[0].js)w.eval(read(script));
 await w.__nepuLoungeReady;await wait(80);
 const app=d.getElementById('nl-app').shadowRoot,player=d.getElementById('nl-screen').shadowRoot;
 for(const [ui,css] of [[app,'app.css'],[player,'player.css']]){
   const style=d.createElement('style');style.textContent=read(css);d.head.append(style);
   assert.ok(style.sheet.cssRules.length>60);style.remove();
   assert(ui.querySelector('link').href.endsWith('/'+css));
 }
 const cmd=id=>player.querySelector('[data-cmd="'+id+'"]');
 assert.equal(w.getComputedStyle(d.querySelector('.left')).display,'none');
 assert(d.querySelector('main').classList.contains('nl-watch-content'));
 const sourceGroup=d.getElementById('source-group');
 assert.equal(w.getComputedStyle(sourceGroup).display,'none');
 d.querySelector('[data-watch=options]').click();
 assert.notEqual(w.getComputedStyle(sourceGroup).display,'none');
 assert.equal(v.paused,false);v.currentTime=203;event(v,'timeupdate');
 cmd('full').click();await wait(20);
 assert.equal(d.fullscreenElement,root);assert.equal(app.querySelector('.top').hidden,true);
 assert.equal(w.getComputedStyle(frame).position,'fixed');
 cmd('save').click();assert.equal(d.querySelector('[data-watch=save]').getAttribute('aria-pressed'),'true');
 cmd('search').click();assert(v.paused);assert(!app.querySelector('main').hidden);assert(!app.querySelector('.top').hidden);
 const q=app.querySelector('#find');assert.equal(app.activeElement,q);
 q.value='Nights';event(q,'input');press(q,'n');assert.equal(advances,0);
 await wait(500);
 assert.equal(app.querySelector('.grid .art').href,'https://nepu.io/movie/late-nights');
 app.querySelector('[data-view=saved]').click();assert.equal(app.querySelector('.grid .tag').textContent,'S1 E1');
 app.querySelector('[data-action=return]').click();assert.equal(d.fullscreenElement,root);
 assert.equal(app.querySelector('.top').hidden,true);assert.equal(v.currentTime,203);
 cmd('play').click();cmd('next').click();await wait(300);
 assert.equal(advances,1);assert.equal(d.querySelector('[data-watch=next]').hidden,true);
 assert.equal(d.querySelector('[data-watch=save]').getAttribute('aria-pressed'),'false');
 assert.equal(w.__nepuLoungeAPI.profile().history.find(i=>i.episode===1).time,203);
 cmd('save').click();assert.equal(stored['nepu-lounge-v1'].profiles.You.saved.length,2);
 assert.equal(d.querySelectorAll('#nl-watch-tools').length,1);
 assert.equal(d.querySelector('video'),v);
 assert.equal(root.classList.contains('nl-cinema'),true,'Fullscreen should still fill the screen after SPA episode change');
 await d.exitFullscreen();
 v.currentTime=120;event(v,'timeupdate');
 app.querySelector('[data-action=profiles]').click();
 const form=app.querySelector('#profile-form');form.elements.name.value='Guest';event(form,'submit');
 assert.equal(v.currentTime,0);
 assert.equal(w.__nepuLoungeAPI.profile().history.length,0);
 assert.equal(w.__nepuLoungeAPI.profile().saved.length,0);
 assert.equal(d.querySelector('[data-watch=save]').getAttribute('aria-pressed'),'false');
 app.querySelector('[data-action=profiles]').click();app.querySelector('[data-profile=You]').click();
 assert.equal(v.currentTime,120);
 assert.equal(d.querySelector('[data-watch=save]').getAttribute('aria-pressed'),'true');
 w.close();console.log('Passed fullscreen watch → search → library → continue → next episode flow.')
})().catch(e=>{console.error(e);process.exit(1)});
