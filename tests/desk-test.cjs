const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const {JSDOM}=require('jsdom');
const read=name=>fs.readFileSync('nepu-lounge/'+name,'utf8');
const manifest=JSON.parse(read('manifest.json'));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function page(section) {
  const cards=['Zulu','Alpha','Kilo'].map((n,i)=>`<article><a href="/${section==='movies'?'movie':'show'}/${section}-${i}"><img alt="${n} ${section} (${2020+i})" src="/${section}-${i}.jpg"></a></article>`);
  return '<header><input id="search-input"></header><aside><a href="/movies">Movies</a><a href="/anime">Anime</a></aside><main><h2>Featured</h2>'+cards.join('')+'</main>';
}
const clone=o=>JSON.parse(JSON.stringify(o));
async function boot(t,store={},url='/#nepu-lounge'){
  const requests=[],w=new JSDOM('<!doctype html><title>Home</title>'+page('home'),{url:'https://nepu.io'+url,pretendToBeVisual:true,runScripts:'outside-only'}).window;
  t.after(()=>w.close());
  w.chrome={runtime:{getURL:n=>'https://extension.example/'+n},storage:{local:{get:async k=>clone({[k]:store[k]}),set:async value=>Object.assign(store,clone(value))}}};
  w.fetch=async (path,opt)=>{
    if(opt.referrerPolicy==='no-referrer')return {ok:false};requests.push(path);assert.equal(opt.mode,'same-origin');
    assert.equal(opt.credentials,'same-origin');
    return {ok:true,url:'https://nepu.io'+path,text:async()=>page(path.slice(1))};
  };
  for(const file of manifest.content_scripts[0].js)w.eval(read(file));
  await w.__nepuLoungeReady;await delay(60);
  const root=w.document.querySelector('#nl-app').shadowRoot;
  const $=s=>root.querySelector(s);
  const go=async path=>{$('nav a[href="'+path+'"]').click();await delay(55)};
  return {w,$,root,requests,go,store};
}
test('App switches without reload, restores Back and Forward and reopens at the preferred sort and scroll position',async t=>{
  const {w,$,requests,go,store}=await boot(t);
  assert($('[data-action=desk-back]'));assert.equal(w.location.hash,'');
  const doc=w.document;
  $('main').scrollTop=82;
  await go('/movies');
  assert.equal(w.location.pathname,'/movies');
  assert.equal($('h1').textContent,'Movies');
  assert.equal($('.grid .art').href,'https://nepu.io/movie/movies-0');
  assert.equal(w.document,doc);
  $('#sort').value='az';$('#sort').dispatchEvent(new w.Event('change',{bubbles:true}));
  $('main').scrollTop=296;
  await go('/anime');assert.equal($('h1').textContent,'Anime');
  assert.equal(w.__nlAppAPI.state.catalog[0].kind,'anime');
  $('[data-action=desk-back]').click();await delay(75);
  assert.equal(w.location.pathname,'/movies');
  assert.equal($('#sort').value,'az');assert.equal($('main').scrollTop,296);
  w.history.back();await delay(70);assert.equal(w.location.pathname,'/');assert.equal($('main').scrollTop,82);
  w.history.forward();await delay(70);assert.equal(w.location.pathname,'/movies');
  assert.deepEqual(requests,['/movies','/anime']);
  await delay(290);
  const second=await boot(t,store);
  assert.equal(second.w.location.pathname,'/movies');
  assert.equal(second.$('#sort').value,'az');
  assert.equal(second.$('main').scrollTop,296);assert.deepEqual(second.requests,[]);
  assert.equal(second.$('.grid .art').href,'https://nepu.io/movie/movies-1');
});
test('A late or canceled request cannot replace the chosen section',async t=>{
  const {w,$,go}=await boot(t);
  const first=w.fetch;let done;
  w.fetch=(p,opt)=>p==='/shows'?new Promise(r=>{done=()=>r(first(p,opt))}):first(p,opt);
  await go('/shows');assert.equal($('main').getAttribute('aria-busy'),'true');
  await go('/anime');done();await delay(60);
  assert.equal(w.location.pathname,'/anime');assert.equal($('h1').textContent,'Anime');
  assert.equal($('main').getAttribute('aria-busy'),'false');
});
test('The desktop remembers library views, skips private searches and ignores external or expired snapshots',async t=>{
  const {w,$,store,go}=await boot(t);
  $('[data-view=saved]').click();await delay(320);
  let next=await boot(t,store);assert.equal(next.w.__nlAppAPI.state.view,'saved');
  await go('/movies');await delay(320);
  const other=clone(store);
  const movies='nepu-lounge-desk-v1:https://nepu.io/movies';
  other[movies].catalog[0].url='https://other.example/title';
  next=await boot(t,other);assert.deepEqual(next.requests,['/movies']);
  store[movies].time=Date.now()-7200000;
  next=await boot(t,store);assert.deepEqual(next.requests,['/movies']);
  const pos=Object.keys(store).find(k=>k.includes('position:'));
  store[pos].path='https://other.example/movies';
  next=await boot(t,store);assert.deepEqual(next.requests,[]);assert.equal(next.w.location.pathname,'/');
  const tab=await boot(t,{},'/');await tab.go('/anime');
  assert(!tab.$('.desk-back'));assert.deepEqual(tab.store,{});
});
test('Extension action opens or focuses a single Lounge window and leaves speech worker intact',async()=>{
  let listener,updated,created,imported=[],message;const session={};
  const chrome={action:{onClicked:{addListener:f=>listener=f}},runtime:{id:'id',getURL:path=>'chrome-extension://id/'+path,onMessage:{addListener:f=>message=f}},
    storage:{session:{get:async()=>session,set:async n=>Object.assign(session,n)}},
    windows:{create:async o=>{created=o;return {id:71}},get:async id=>({id,type:'popup',state:'minimized'}),update:async (id,o)=>updated={id,...o}}};
  vm.runInNewContext(read(manifest.background.service_worker),{chrome,importScripts:n=>imported.push(n)});
  await listener();
  assert.deepEqual(imported,['domains.js','voice-worker.js','files.js']);assert.equal(created.url,'chrome-extension://id/launch.html');
  assert.equal(created.type,'popup');assert.equal(session.loungeWindow,71);
  await listener();assert.deepEqual(updated,{id:71,focused:true,state:'maximized'});
  assert.equal(message({type:'open-lounge'},{id:'wrong'},()=>{}),undefined);
});
