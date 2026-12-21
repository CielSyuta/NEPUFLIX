const fs=require('fs'),assert=require('assert');
const {JSDOM}=require('jsdom');
const files=JSON.parse(fs.readFileSync('nepu-lounge/manifest.json')).content_scripts[0].js.map(n=>fs.readFileSync('nepu-lounge/'+n,'utf8'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const posters=Array.from({length:8},(_,i)=>`<article><a href="/show/title-${i}"><img src="https://example.com/${i}.jpg" alt="Show ${i}"></a></article>`).join('');
const base=`<header class="app-header"><input id="search-input"></header><aside><a href="/">Home</a><a href="/shows">Shows</a><a href="/movies">Movies</a><a href="/anime">Anime</a></aside><main><h2>Latest episodes</h2><div>${posters}</div></main>`;
async function boot(path,body){
 const dom=new JSDOM('<!doctype html><title>Watch Test show Shows & Cartoons Free in HD</title>'+body,{url:'https://nepu.io'+path,runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;w.HTMLElement.prototype.scrollIntoView=function(){};w.HTMLElement.prototype.scrollTo=function(){};w.HTMLElement.prototype.scrollBy=function(){};
 w.fetch=async url=>({ok:true,text:async()=>'<title>Show details</title><meta property="og:description" content="A test description."><a href="'+url+'/season/1/episode/1">Episode 1 Pilot</a><a href="/show/unrelated/season/1/episode/5">Episode 5</a>'});
 const stored={};w.chrome={runtime:{getURL:n=>'https://extension.example/'+n},storage:{local:{get:async()=>stored,set:async x=>Object.assign(stored,JSON.parse(JSON.stringify(x)))}}};
 for(const s of files)w.eval(s);await w.__nepuLoungeReady;await wait(300);
 return {dom,w,ui:w.document.querySelector('#nl-app').shadowRoot,stored};
}
(async()=>{
 const {w,ui,stored}=await boot('/',base);
 assert(w.document.documentElement.classList.contains('nl-app-active'));
 assert.equal(w.__nlAppAPI.state.catalog.length,8);
 assert.equal(ui.querySelectorAll('.hero').length,1);assert(ui.querySelectorAll('.rail .card').length>=8);
 ui.querySelector('[data-save]').click();assert.equal(w.__nepuLoungeAPI.profile().saved.length,1);
 ui.querySelector('[data-view=saved]').click();assert.equal(ui.querySelectorAll('.grid .card').length,1);
 ui.querySelector('[data-view=browse]').click();const search=ui.querySelector('#find');search.value='Show 3';search.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(ui.querySelectorAll('.grid .card').length,1);
 ui.querySelector('[data-detail]').click();await wait(30);assert(ui.querySelector('.dialog').textContent.includes('A test description.'));assert.equal(ui.querySelectorAll('.episode-list a').length,1);assert(ui.querySelector('.episode-list a').href.endsWith('/title-3/season/1/episode/1'));
 ui.querySelector('#detail-like').click();assert.equal(w.__nepuLoungeAPI.profile().liked.length,1);
 ui.querySelector('[data-close]').click();
 ui.querySelector('[data-action=profiles]').click();const form=ui.querySelector('#profile-form');form.elements.name.value='Movie night';form.elements.avatar.value='2';form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(w.__nepuLoungeAPI.getData().active,'Movie night');assert.equal(w.__nepuLoungeAPI.profile().saved.length,0);assert.equal(w.__nepuLoungeAPI.profile().avatar,2);
 assert(stored['nepu-lounge-v1'].profiles.You.liked.length===1);
 w.close();
 const watch=await boot('/show/test/season/1/episode/1',base+'<div id="oframeplayer"><video></video></div>');
 const frame=watch.w.document.querySelector('#oframeplayer'),button=watch.w.document.querySelector('[data-watch=save]');
 assert(button,'Watchlist button must exist on video page');assert.equal(button.textContent,'＋ Watchlist');
 button.click();assert.equal(button.textContent,'✓ In watchlist');assert.equal(button.getAttribute('aria-pressed'),'true');assert.equal(watch.w.__nepuLoungeAPI.profile().saved.length,1);
 assert.equal(watch.stored['nepu-lounge-v1'].profiles.You.saved.length,1);
 button.click();assert.equal(button.textContent,'＋ Watchlist');assert.equal(watch.w.__nepuLoungeAPI.profile().saved.length,0);
 assert.strictEqual(watch.w.document.querySelector('#oframeplayer'),frame);assert.strictEqual(frame.previousElementSibling.id,'nl-watch-tools');
 watch.w.close();console.log('Passed: complete browse UI, page search, details and episodes, likes, isolated profiles, persistent video-page Watchlist add/remove, and preserved player.');
})().catch(e=>{console.error(e);process.exit(1);});
