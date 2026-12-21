const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM} = require('jsdom');
const js = file => fs.readFileSync('nepu-lounge/' + file, 'utf8');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const markup = [
  '<header class="app-header"><form><input id="search-input" value="before" aria-controls="out"></form></header>',
  '<div id="out"><a href="/movie/old">Old</a></div>',
  '<div class="search-results"><a href="/movie/older">Older</a></div>',
  '<div id="nl-app"><a href="/movie/me">Me</a></div>',
  '<div data-nl-owned="true"><a href="/movie/me2">Me</a></div>',
  '<div id="nepu-lounge"><a href="/movie/me3">Me</a></div>',
  '<main><section class="hero" style="background-image: url(/hero.jpg)">',
  '<div class="slider-content"><h1>Blue Sky (2026)</h1><span>IMDb</span><span>7.4</span><span>188 min</span>',
  '<p>Two friends head to the mountains to paint a sunrise.</p><a href="/movie/blue">Watch now</a></div></section>',
  '<h2>Subbed episodes <a href="/anime">See all</a></h2>',
  '<div><article><img data-src="/lazy.jpg" src="/placeholder.jpg"><h3><a href="/show/test/season/1/episode/1">Test Season 1 Episode 1</a></h3></article>',
  '<div class="list-item"><a href="/show/test/season/1/episode/2"><div data-bg="/episode.jpg"></div></a>',
  '<a href="/show/test/season/1/episode/2">Test Season 1 Episode 2</a></div></div>',
  '<h2>Movies</h2><div><a title="Glow" href="/movie/glow"><img srcset="/small.png 1x, /large.jpg 2x"></a>',
  '<a href="/movie/red"><img src="https://example.com/reddish.png" alt="Red"></a>',
  '<a href="javascript:fake()"><img alt="Bad"></a><a href="https://nepu.io.example.com/movie/unsafe">Bad</a></div></main>',
  '<input id="unrelated">'
].join('');

(async () => {
  const w = new JSDOM('<!doctype html>' + markup, {url:'https://nepu.io/', runScripts:'outside-only'}).window;
  const d = w.document;
  const sanitize = (path, remote) => {
    const u = new URL(path, w.location.href);
    return u.protocol === 'https:' && (remote || u.hostname === 'nepu.io') ? u.href : '';
  };
  w.__nepuLoungeAPI = {safe:s => sanitize(s, false), imageURL:s => sanitize(s, true)};
  for (const file of ['identity.js','catalog.js']) w.eval(js(file));
  const {collect, search, stop} = w.__nlCatalog;
  const {catalog, groups, features} = collect();
  assert.deepEqual(Array.from(catalog, i => i.title), ['Blue Sky (2026)','Test','Test','Glow','Red']);
  assert.deepEqual(Array.from(groups, g => g.name), ['Subbed episodes', 'Movies']);
  assert.equal(groups[0].items.length, 2);
  assert.equal(features[0].backdrop, 'https://nepu.io/hero.jpg');
  assert.equal(features[0].year, '2026');
  assert.equal(features[0].runtime, '188 min');
  assert.equal(features[0].rating, '7.4');
  assert.match(features[0].description, /friends/);
  assert.equal(groups[0].items[0].kind, 'anime');
  assert.equal(groups[0].items[0].image, 'https://nepu.io/lazy.jpg');
  assert.equal(groups[0].items[1].image, 'https://nepu.io/episode.jpg');
  assert.equal(groups[1].items[0].image, 'https://nepu.io/large.jpg');
  const input = d.querySelector('#search-input');
  const unrelated = d.querySelector('#unrelated');
  const calls = [], replies = [];
  unrelated.focus();
  input.oninput = () => calls.push(input.value);
  const out = d.querySelector('#out');
  assert.equal(search('skip', () => assert.fail('debounce')), true);
  search('mystery', items => replies.push(Array.from(items, i => i.title)));
  await delay(275);
  assert.deepEqual(calls, ['mystery']);
  out.innerHTML = '<a href="/show/mystery"><img alt="Mystery" src="/mystery.jpg"></a><a href="https://evil.test/show/test">Mystery</a>';
  await delay(130);
  assert.deepEqual(replies.at(-1), ['Mystery']);
  assert.equal(collect().catalog.length, 5);
  search('étoile', items => replies.push(Array.from(items, i => i.title)));
  await delay(260);
  out.innerHTML = '<a href="/movie/late">Mystery Returns</a>';
  await delay(140);
  assert.deepEqual(replies.at(-1), []);
  out.innerHTML = '<a href="/movie/star">Une Etoile</a>';
  await delay(130);
  assert.deepEqual(replies.at(-1), ['Une Etoile']);
  assert.equal(collect().catalog.length, 5);
  assert.equal(d.activeElement, unrelated);
  stop();
  assert.equal(input.value, 'before');
  assert.equal(w.location.pathname, '/');
  input.remove();
  assert.equal(search('test', () => assert.fail('no input')), false);
  const requests = [];
  w.fetch = async (path, init) => {
    requests.push(path);
    assert.equal(init.mode, 'same-origin');
    return {ok:true, text:async()=>'<main><a href="/movie/from-nepu"><img src="/result.jpg" alt="Beyond this page"></a><a href="https://example.com/show/bad">Outside</a></main>'};
  };
  search('old', () => assert.fail('superseded request'));
  search('Beyond this page', items => replies.push(Array.from(items, i=>i.title)));
  await delay(630);
  assert.deepEqual(requests,['/search/Beyond%20this%20page']);
  assert.deepEqual(replies.at(-1),['Beyond this page']);
  assert.equal(w.__nlCatalog.resultsPath('..'),'');
  assert.equal(w.__nlCatalog.resultsPath('A & B'),'/search/A%20%26%20B');
  stop();
  w.close();
  console.log('Passed native collection, separate episodes, lazy art, hero metadata, live suggestions, debounce, stale results, scope and cleanup.');
})().catch(err => { console.error(err); process.exitCode = 1; });
