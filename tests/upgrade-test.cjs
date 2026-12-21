const fs=require('node:fs'),assert=require('node:assert/strict'),{test}=require('node:test');
const {JSDOM}=require('jsdom');
const read=n=>fs.readFileSync('nepu-lounge/'+n,'utf8');
const manifest=JSON.parse(read('manifest.json'));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const navigation='<header><input id="search-input"></header><aside><ul><li><a href="/shows">TV Shows</a></li><li><a href="/movies">Movies</a></li><li><a href="/movies?filter=4k">↳ 4K</a></li><li><a href="/anime">Anime</a></li><li><a href="/anime?filter=sub">Sub series</a></li></ul></aside>';
const cards='<article><a href="/movie/last"><img alt="Last (2023)" src="/last.jpg"></a></article><article><a href="/movie/first"><img alt="First (2025)" src="/first.jpg"></a></article>';
const anime=['[SUB] Friend','[DUB] Another','[DUB] Friend','[SUB] My Show','[SUB] More','[DUB] Adventure'].map((n,i)=>
  '<article data-genre="'+(n.includes('Friend')?'Adventure':'Drama')+'"><a href="/show/show-'+i+'"><img alt="'+n+'" src="/poster'+i+'.jpg"></a></article>').join('');
const watch='<h1>[DUB] My Show</h1><div class="genre">Adventure</div><div id="oframeplayer"><video controls></video></div><a href="/show/test/season/1/episode/2">Next episode Season 1 Episode 2</a>';
async function boot(t,path,body){
 const w=new JSDOM('<!doctype html><style>'+read('site.css')+'</style><div>'+navigation+'<main>'+body+'</main></div>',{runScripts:'outside-only',url:'https://nepu.io'+path,pretendToBeVisual:true}).window;
 t.after(()=>w.close());const d=w.document;
 const log=[],store={};
 w.fetch=async(path,opts)=>{if(path==='https://extension.example/build.json')return {ok:true,json:async()=>JSON.parse(read('build.json'))};log.push(path);return {ok:true,text:async()=>'<main>'+anime+'</main>'}};
 w.chrome={runtime:{getURL:n=>'https://extension.example/'+n},storage:{local:{get:async()=>store,set:async n=>Object.assign(store,JSON.parse(JSON.stringify(n)))}}};
 w.HTMLElement.prototype.scrollIntoView=()=>{};
 const v=d.querySelector('video');
 if(v){
   d.getElementById('oframeplayer').getBoundingClientRect=()=>({top:100,left:0,bottom:640,right:960,width:960,height:540});
   for(const [k,value] of Object.entries({paused:true,readyState:4,duration:1600,ended:false}))Object.defineProperty(v,k,{value,writable:true});
   v.play=async()=>v.paused=false;v.pause=()=>v.paused=true;
 }
 for(const file of manifest.content_scripts[0].js) w.eval(read(file));
 await w.__nepuLoungeReady;await delay(65);
 return {w,d,v,log,store,app:d.getElementById('nl-app').shadowRoot,player:d.getElementById('nl-screen').shadowRoot,side:d.getElementById('nl-recommendations')?.shadowRoot};
}
test('Movies cannot be combined with a TV Shows filter, and native subcategories and sorting still work',async t=>{
 const {w,app}=await boot(t,'/movies',cards+'<div class="pagination"><a href="/movies?page=2">2</a></div>');
 assert.equal(app.querySelector('.grid').childElementCount,2);
 assert.equal(app.querySelector('[data-kind]'),null);
 assert.equal(app.querySelector('.result-count').textContent,'2 titles');
 assert(app.querySelector('.subcategories a[href*="4k"]'));assert(!app.querySelector('.subcategories a[href*="anime"]'));
 assert(app.querySelector('.pages a'));
 const select=app.querySelector('#sort');select.value='newest';select.dispatchEvent(new w.Event('change',{bubbles:true}));
 assert(app.querySelector('.grid .art').href.endsWith('/first'));
 app.querySelector('[data-view=browse]').click();assert(!app.querySelector('[data-kind]'));
 assert(app.querySelector('.directory a'));
 w.__nlAppAPI.state.kind='shows';w.__nlAppAPI.render();assert.equal(app.querySelectorAll('.grid .card').length,2);
});
test('Empty listings show recovery in place of orphaned pagination',async t=>{
 const {app}=await boot(t,'/movies?filter=4k','<div class="pagination"><a href="/movies?page=2">2</a></div>');
 assert(app.querySelector('.empty a[href="/movies"]'));assert(!app.querySelector('.pages'));
});
test('Next episode, similar anime, dub and sub filters and direct Watchlist actions',async t=>{
 const {d,w,side,log,store}=await boot(t,'/show/test/season/1/episode/1',watch);
 assert.deepEqual(log,['/anime']);
 assert(d.querySelector('.nl-suggest-layout'));
 assert(side.querySelector('[data-advance]').href.endsWith('/episode/2'));
 const titles=[...side.querySelectorAll('article strong')].map(n=>n.textContent);
 assert.deepEqual(titles,['Friend','Another','Adventure','More']);
 assert(side.querySelector('article a').href.endsWith('show-2'));
 side.querySelector('[data-save]').click();assert.equal(store['nepu-lounge-v1'].profiles.You.saved.length,1);
 assert.equal(side.querySelector('[data-save]').getAttribute('aria-pressed'),'true');
 side.querySelector('[data-pick=sub]').click();assert.equal(side.querySelectorAll('article').length,1);
 side.querySelector('[data-auto]').click();assert(w.__nepuLoungeAPI.getData().next);
 w.history.pushState({},'','/');w.__nlAppAPI.refresh(true);
 assert.equal(d.getElementById('nl-recommendations'),null);
});
test('Player CC starts and stops local audio, handles seeking, imports subtitles and adjusts timing',async t=>{
 const {w,d,v,player}=await boot(t,'/show/test/season/1/episode/1',watch);
 const cmd=id=>player.querySelector('[data-cmd="'+id+'"]');
 let message,processNode,trackStopped=false,portClosed=false,packets=[];
 w.chrome.runtime.connect=()=>({onMessage:{addListener:f=>message=f},onDisconnect:{addListener(){}},postMessage:m=>packets.push(m),disconnect:()=>{portClosed=true}});
 const track=new w.EventTarget();track.stop=()=>{trackStopped=true};
 v.captureStream=()=>({getAudioTracks:()=>[track],getTracks:()=>[track]});
 w.MediaStream=class {};
 w.AudioContext=class {sampleRate=16000;async resume(){} async close(){} createMediaStreamSource(){return {connect(){},disconnect(){}}} createScriptProcessor(){return processNode={connect(){},disconnect(){}}}};
 d.querySelector('[data-watch=cc]').click();cmd('voice').click();await delay(5);message({type:'ready'});
 processNode.onaudioprocess({inputBuffer:{getChannelData:()=>[0,.5,-.5]}});
 assert.equal(packets[0].samples.length,3);assert.equal(packets[0].samples[1],16384);
 message({type:'caption',epoch:0,text:'hello world'});assert.equal(player.querySelector('.spoken').textContent,'Hello world');
 v.dispatchEvent(new w.Event('seeking'));message({type:'caption',epoch:0,text:'stale'});assert(player.querySelector('.spoken').hidden);
 cmd('cc').click();cmd('track-off').click();assert(portClosed&&trackStopped);
 const input=player.querySelector('#sub-file');
 Object.defineProperty(input,'files',{value:[{name:'local.srt',size:60,text:async()=> '1\n00:00:01,000 --> 00:00:03,000\nTest line'}]});
 v.currentTime=1.25;await input.onchange({target:input});assert.equal(player.querySelector('.spoken').textContent,'Test line');
 cmd('cc').click();cmd('late').click();assert(player.querySelector('.spoken').hidden);
 cmd('early').click();assert(!player.querySelector('.spoken').hidden);
});
