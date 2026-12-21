// Simulated media and fullscreen events. No external requests, media or browser required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM} = require('jsdom');
const scripts = ['identity.js', 'lounge.js', 'icons.js', 'site.js'].map(file =>
  fs.readFileSync('nepu-lounge/' + file, 'utf8'));
const path = ep => '/show/blue-sky/season/2/episode/' + ep;
const url = ep => 'https://nepu.io' + path(ep);
const episode = ep => '<a href="' + path(ep) + '">Episode ' + ep + ' Day ' + ep + '</a>';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fixture(t, options = {}) {
  const media = options.iframe ? '<iframe src="https://unrelated.example/embed/1"></iframe>'
    : '<video controls></video><div id="pjscontrols"><button>Original play</button></div>' +
      '<div id="pjssubtitle">A caption</div><iframe id="pjsfrrsplayer" src="about:blank"></iframe>';
  const html = '<!doctype html><title>Blue Sky</title><header><input id="search-input"></header>' +
    '<main><h1>Blue Sky</h1><div id="oframeplayer">' + media + '</div>' +
    '<a id="next" href="' + path(4) + '">Next episode Season 2: Episode 4</a>' +
    '<div id="season-2" role="tabpanel">' + [2, 3, 4].map(episode).join('') + '</div></main>';
  const w = new JSDOM(html, {url:url(3), runScripts:'outside-only', pretendToBeVisual:true}).window;
  t.after(() => w.close());
  const d = w.document;
  const root = d.documentElement;
  const frame = d.querySelector('#oframeplayer');
  const video = d.querySelector('video');
  const next = d.querySelector('#next');
  const season = d.querySelector('#season-2');
  const nativeClicks = [], views = [], messages = [];
  const stored = {'nepu-lounge-v1': {profiles:{You:{saved:[],history:options.history || []}},
    next:!!options.next, autoplay:!!options.autoplay}};
  w.chrome = {runtime:{getURL:s => 'https://extension.example/' + s},
    storage:{local:{get:async()=>stored, set:async value=>Object.assign(stored, JSON.parse(JSON.stringify(value)))}}};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  frame.getBoundingClientRect = () => ({left:10,top:30,right:970,bottom:570,width:960,height:540});
  const fire = (node, type) => node.dispatchEvent(new w.Event(type));
  const press = (key, node = d, init = {}) => !node.dispatchEvent(new w.KeyboardEvent('keydown',
    {key, bubbles:true, composed:true, cancelable:true,...init}));
  root.requestFullscreen = async () => { d.fullscreenElement = root; fire(d, 'fullscreenchange'); };
  d.exitFullscreen = async () => { d.fullscreenElement = null; fire(d, 'fullscreenchange'); };
  d.addEventListener('click', ev => {
    const a = ev.target.closest('a[href]');
    if (!a) return;
    ev.preventDefault();
    if (a === next || season.contains(a)) nativeClicks.push(a.href);
  });
  const tracks = [{kind:'subtitles',language:'en',mode:'disabled'}, {kind:'metadata',mode:'hidden'}];
  if (video) {
    for (const [name, value] of Object.entries({paused:true, ended:false, readyState:4, duration:1400, textTracks:tracks})) {
      Object.defineProperty(video, name, {writable:true, value});
    }
    video.play = async () => {
      if (video.ended) video.currentTime = 0;
      video.ended = video.paused = false;
      fire(video,'play'); fire(video,'playing');
    };
    video.pause = () => { video.paused = true; fire(video,'pause'); };
  }
  const finish = () => {
    video.ended = video.paused = true;
    video.currentTime = video.duration;
    fire(video,'ended');
  };
  for (const script of scripts) w.eval(script);
  const api = await w.__nepuLoungeReady;
  const host = d.createElement('div');
  host.id = 'nl-app'; d.body.append(host);
  const app = {host, original:()=>false, isOpen:()=>false, save:i=>api.toggle('saved',i),
    open:v=>views.push(v), toast:m=>messages.push(m)};
  const watch = w.__nlWatch(app);
  watch.refresh(true);
  const screen = d.querySelector('#nl-screen');
  const ui = screen.shadowRoot;
  const q = selector => ui.querySelector(selector);
  const cmd = id => q('[data-cmd="' + id + '"]');
  const bar = id => d.querySelector('[data-watch="' + id + '"]');
  return {w,d,root,video,frame,host,screen,ui,q,cmd,bar,watch,api,next,season,stored,
    views,messages,nativeClicks,tracks,fire,press,finish};
}

test('Active overlay preserves video, native captions, resume and time controls', async t => {
  const ctx = await fixture(t,{autoplay:true,history:[{url:url(3),title:'Blue Sky',time:95,duration:1400}]});
  const {d,video,frame,screen,q,cmd,bar,tracks,press,fire,api} = ctx;
  assert.equal(frame.querySelector('video'),video);
  assert.equal(frame.previousElementSibling.id,'nl-watch-tools');
  assert.equal(screen.hidden,false);
  assert.equal(video.controls,false);
  assert.ok(d.querySelector('#pjscontrols.nl-stock'));
  assert.ok(!d.querySelector('#pjssubtitle.nl-stock'));
  assert.equal(video.paused,false);
  assert.equal(video.currentTime,95);
  cmd('play').click(); assert.equal(video.paused,true);
  cmd('play').click(); assert.equal(video.paused,false);
  cmd('forward').click(); assert.equal(video.currentTime,105);
  press('j'); assert.equal(video.currentTime,95);
  q('#seek').value = '125'; fire(q('#seek'),'input');
  assert.equal(video.currentTime,125);
  assert.equal(q('#elapsed').textContent,'2:05 / 23:20');
  assert.equal(q('#remaining').textContent,'−21:15');
  cmd('mute').click(); assert.equal(video.muted,true);
  q('#volume').value = '.4'; fire(q('#volume'),'input');
  assert.equal(video.muted,false); assert.equal(video.volume,.4);
  cmd('settings').click(); cmd('rate-1.5').click(); assert.equal(video.playbackRate,1.5);
  cmd('cc').click(); cmd('track-0').click();
  assert.equal(tracks[0].mode,'showing'); assert.equal(tracks[1].mode,'hidden');
  video.pause();
  assert.equal(api.profile().history[0].time,125);
  bar('stock').click(); assert.equal(screen.hidden,true); assert.equal(video.controls,true);
  assert.ok(!d.querySelector('#pjscontrols.nl-stock'));
  bar('stock').click(); assert.equal(screen.hidden,false);
});

test('Root fullscreen contains saved episode, native media, search and episode drawer', async t => {
  const {d,root,host,video,screen,views,q,cmd,bar,ui,press,stored} = await fixture(t);
  cmd('full').click();
  assert.equal(d.fullscreenElement,root); assert.ok(root.classList.contains('nl-cinema'));
  for (const node of [screen,host,video]) assert.ok(root.contains(node));
  assert.equal(q('.now small').textContent,'S2 E3');
  cmd('save').click();
  assert.equal(bar('save').getAttribute('aria-pressed'),'true');
  assert.equal(stored['nepu-lounge-v1'].profiles.You.saved[0].url,url(3));
  bar('save').click(); assert.equal(cmd('save').getAttribute('aria-pressed'),'false');
  cmd('search').click(); assert.deepEqual(views,['search']);
  cmd('episodes').click(); assert.equal(ui.querySelectorAll('.drawer a').length,3);
  assert.equal(q('.drawer a[aria-current]').href,url(3));
  press('Escape'); assert.equal(q('.drawer').hidden,true); assert.equal(d.fullscreenElement,root);
  press('f'); await delay(0); assert.equal(d.fullscreenElement,null); assert.ok(!root.classList.contains('nl-cinema'));
});

test('Denied fullscreen keeps window theater controls and Esc restores the page', async t => {
  const {root,screen,messages,cmd,press} = await fixture(t);
  root.requestFullscreen = async () => { throw Error('blocked by browser'); };
  cmd('full').click();
  await delay(30);
  assert.ok(root.classList.contains('nl-cinema'));
  assert.equal(screen.hidden,false);
  assert.equal(messages.length,1);
  press('Escape');
  assert.ok(!root.classList.contains('nl-cinema'));
});

test('Next episode honors actual native link, keyboard modifiers and changing episode routes', async t => {
  const {d,next,season,watch,cmd,bar,press,nativeClicks} = await fixture(t);
  assert.equal(bar('next').href,url(4)); assert.equal(cmd('next').href,url(4));
  assert.match(cmd('next').title,/S2 E4/);
  cmd('next').click(); assert.deepEqual(nativeClicks,[url(4)]);
  press('n'); assert.deepEqual(nativeClicks,[url(4),url(4)]);
  for (const flags of [{repeat:true},{ctrlKey:true},{altKey:true},{metaKey:true}]) assert.equal(press('n',d,flags), false);
  assert.equal(press('n', d.querySelector('#search-input')), false);
  assert.equal(nativeClicks.length,2);
  next.href = url(5); next.textContent = 'Next episode Season 2: Episode 5';
  watch.refresh(true);
  assert.equal(cmd('next').href,url(5)); assert.equal(bar('next').href,url(5));
  cmd('next').click(); assert.equal(nativeClicks.at(-1),url(5));
  next.remove(); watch.refresh(true);
  assert.equal(bar('next').href,url(4));
  season.lastElementChild.remove(); watch.refresh(true);
  assert.ok(bar('next').hidden && cmd('next').hidden);
  assert.equal(cmd('next').hasAttribute('href'),false);
  assert.equal(press('n'),false);
});

test('Open episode drawer updates even when the immediate Next link is unchanged', async t => {
  const {bar,season,watch,q} = await fixture(t);
  bar('episodes').click();
  season.insertAdjacentHTML('beforeend',episode(5));
  watch.refresh(true);
  assert.equal(q('.drawer a:last-of-type').href,url(5));
});

test('Up next appears near the end and cancellation prevents navigation after six seconds', async t => {
  const {w,video,q,cmd,nativeClicks,finish,fire,api} = await fixture(t);
  cmd('settings').click(); cmd('auto').click(); cmd('close').click();
  assert.equal(api.getData().next,true);
  video.currentTime = video.duration - 22; fire(video,'timeupdate');
  assert.equal(q('.upnext').hidden,false);
  assert.equal(q('.upnext a').href,url(4));
  assert.equal(q('.upnext strong').textContent,'Up next');
  finish();
  assert.match(q('.upnext strong').textContent,/Playing in [56]s/);
  cmd('dismiss').click();
  assert.equal(q('.upnext').hidden,true);
  w.Date.now = () => Date.now()+7000;
  await delay(350);
  assert.deepEqual(nativeClicks,[]);
});

test('Autoplay next advances exactly once, only after the ended event', async t => {
  const {w,nativeClicks,finish} = await fixture(t,{next:true});
  assert.deepEqual(nativeClicks,[]);
  finish();
  assert.deepEqual(nativeClicks,[]);
  w.Date.now = () => Date.now()+7000;
  await delay(600);
  assert.deepEqual(nativeClicks,[url(4)]);
});

test('Inaccessible iframe retains the native player and exposes safe page-level controls', async t => {
  const {frame,screen,bar,api,press,nativeClicks,views} = await fixture(t,{iframe:true});
  assert.ok(frame.querySelector('iframe'));
  assert.equal(screen.hidden,true); assert.equal(bar('stock').hidden,true);
  bar('save').click(); assert.equal(api.profile().saved[0].url,url(3));
  bar('episodes').click(); assert.deepEqual(views,['episodes']);
  assert.equal(bar('next').href,url(4));
  assert.equal(press('k'),false);
  press('n'); assert.deepEqual(nativeClicks,[url(4)]);
});

test('Switching source from video to embed and back restores native controls without duplicate bars', async t => {
  const {d,video,frame,watch,screen,bar,fire,api} = await fixture(t);
  const embed = d.createElement('iframe');
  embed.src = 'https://unrelated.example/embed/other';
  frame.replaceChildren(embed); watch.refresh(true);
  assert.equal(video.controls,true);
  assert.equal(screen.hidden,true);
  assert.equal(bar('stock').hidden,true);
  video.currentTime=333; fire(video,'pause');
  assert.equal(api.profile().history[0].time,0);
  video.currentTime=0; video.readyState=0;
  frame.replaceChildren(video); watch.refresh(true);
  assert.equal(screen.hidden,true);
  video.readyState=4; fire(video,'loadedmetadata');
  assert.equal(screen.hidden,false);
  assert.equal(d.querySelectorAll('#nl-watch-tools').length,1);
  assert.equal(d.querySelectorAll('#nl-screen').length,1);
});

test('Teardown restores original controls and detached video events cannot change history', async t => {
  const {video,watch,bar,press,screen,fire,api,finish,nativeClicks} = await fixture(t,{next:true});
  video.currentTime = 34; video.pause();
  assert.equal(api.profile().history[0].time,34);
  watch.refresh(false);
  assert.equal(bar('save'),null); assert.equal(screen.hidden,true); assert.equal(video.controls,true);
  assert.equal(press('n'),false);
  video.currentTime = 100; fire(video,'pause'); finish();
  assert.equal(api.profile().history[0].time,34);
  assert.deepEqual(nativeClicks,[]);
});
