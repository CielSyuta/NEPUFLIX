const fs = require('node:fs');
const assert = require('node:assert/strict');
const {JSDOM} = require('jsdom');
const slug = 'a-story-2015-dub-2015-123456';
const route = (n, s = 1) => slug + '/season/' + s + '/episode/' + n;
const plain = (n, s) => '/show/' + route(n, s);
const signed = (n, s) => '/show/fake-prefix-' + 'a'.repeat(32) + '-' + route(n, s);
const encoded = (n, s) => '/show/other-prefix-' + 'b'.repeat(32) + '-' +
  Buffer.from('1795901234|' + route(n, s)).toString('hex');
const dom = new JSDOM('<!doctype html><title>Watch A Story Shows &amp; Cartoons Free in HD</title>' +
  '<meta property="og:image" content="/poster.png"><body><h1>[DUB] A Story (2015)</h1>' +
  '<nav aria-label="breadcrumb"><a href="/serie/' + slug + '">A Story</a>' +
  '<span>Season 1 : Episode 2</span></nav><div id="oframeplayer"></div><main></main></body>',
  {url:'https://nepu.io' + encoded(2),runScripts:'outside-only'});
const w = dom.window;
w.eval(fs.readFileSync('nepu-lounge/identity.js', 'utf8'));
const {current, key, episodeLabel, cleanTitle, episodes, nextLink} = w.__nlIdentity;
assert.equal(current().title, '[DUB] A Story (2015)');
assert.equal(current().kind, 'anime');
assert.equal(current().image, 'https://nepu.io/poster.png');
assert.equal(episodeLabel(current()), 'S1 E2');
assert.equal(cleanTitle(w.document.title), 'A Story');
assert.equal(cleanTitle('Profile of [DUB] A Story (2015) - Shows & Cartoons'), '[DUB] A Story (2015)');
assert.equal(cleanTitle('A Movie (2026) Free Online in HD'), 'A Movie (2026)');
assert.equal(cleanTitle('A Story   — S1 E2  | Nepu'), 'A Story');
assert.equal(cleanTitle('Watch A Story Season 1: Episode 2 Online Free in HD'), 'A Story');
assert.equal(episodeLabel({title:'A Story S10E20'}), 'S10 E20');
assert.equal(episodeLabel({url:'/movie/a-story'}), '');
assert.equal(key(current()), key({title:'Watch A Story Shows & Cartoons Free in HD',url:plain(2)}));
assert.equal(key(current()), key({url:'https://nepu.to' + signed(2) + '?ref=test#chapter'}));
assert.notEqual(key(current()), key({url:signed(2, 2)}));
assert.notEqual(key(current()), key({url:signed(3)}));
assert.notEqual(key({url:'/movie/test'}), key({url:'/show/test'}));
assert.equal(key({url:'/serie/' + slug}), key({url:'/show/' + slug}));
assert.equal(episodeLabel({url:'/show/test?season=4&episode=11'}), 'S4 E11');
assert.equal(episodeLabel({url:'/show/test',season:1,episode:0}), 'S1 E0');
const main = w.document.querySelector('main');
main.innerHTML =
  '<a href="' + signed(1) + '">Next episode</a>' +
  '<a href="' + plain(2) + '">Next episode</a>' +
  '<a href="https://nepu.io.evil.invalid' + plain(3) + '">Next episode</a>' +
  '<a href="http://nepu.io' + plain(3) + '">Next episode</a>' +
  '<a href="https://nepu.io@evil.invalid' + plain(3) + '">Next episode</a>' +
  '<a href="/show/other-title/season/1/episode/3">Next episode</a>' +
  '<a href="' + signed(3) + '">Recommended</a>' +
  '<div data-nl-owned><a href="' + signed(3) + '">Next episode</a></div>';
assert.equal(nextLink(), null);
main.innerHTML +=
  '<div role="tabpanel" id="season-2"><a id="first" href="' + signed(1,2) + '">Episode 1 New year</a></div>' +
  '<div role="tabpanel" id="season-1"><a id="tenth" href="' + plain(10) + '">Episode 10</a>' +
  '<a id="third" href="' + signed(3) + '">Episode 3 A Surprise</a>' +
  '<a href="' + plain(1) + '">Episode 1 Pilot</a></div>';
assert.equal(nextLink().id, 'third');
main.insertAdjacentHTML('afterbegin', '<a id="next" href="' + encoded(4) + '">Next episode Season 1: Episode 4</a>');
assert.equal(nextLink().id, 'next');
assert.equal(episodeLabel({url:nextLink().href}), 'S1 E4');
assert.deepEqual(Array.from(episodes(), episodeLabel), ['S1 E1','S1 E2','S1 E3','S1 E4','S1 E10','S2 E1']);
assert.equal(episodes()[2].title, 'Episode 3 A Surprise');
w.history.pushState({}, '', plain(9));
assert.equal(nextLink().id, 'tenth');
w.history.pushState({}, '', plain(10));
assert.equal(nextLink().id, 'first');
w.history.pushState({}, '', plain(1,2));
assert.equal(nextLink(), null);
w.history.pushState({}, '', '/show/' + slug);
assert.equal(episodeLabel(current()), 'S1 E2');
const doc = new w.DOMParser().parseFromString('<a href="/show/demo/season/2/episode/8">Episode 8 Finale</a>', 'text/html');
assert.equal(episodes(doc, 'https://nepu.to/show/demo')[0].url, 'https://nepu.to/show/demo/season/2/episode/8');
w.close();
console.log('Passed episode identity, URL rotation, legacy titles, next link validation, season rollover, dynamic and fetched episode lists.');
