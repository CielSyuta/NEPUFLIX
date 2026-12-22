// Read Nepu's own catalog and search suggestions, keeping the original links and listeners intact.
(() => {
  'use strict';
  const owned = '[data-nl-owned],#nepu-lounge,#nl-app';
  const excluded = owned + ',nav[aria-label="breadcrumb"],.breadcrumb,#oframeplayer,.nl-native-sidebar,' +
    '#catch-up-button,#full-watch-history-button,[role="tabpanel"][id^="season-"],#videoSource';
  const suggestions = '[role="listbox"],[role="search"],.app-search,.search-dropdown,.search-suggestions,' +
    '.search-content,.search-list,.search-suggest,.search-popup,.search-autocomplete,.tt-suggestion,' +
    '[id*="search-result" i],[class*="search-result" i],[id*="searchResult" i],[class*="searchResult" i],' +
    '[id*="search_result" i],[class*="search_result" i],.autocomplete-results,.ui-autocomplete,.tt-menu';
  const slide = '.hero,.hero-slide,.hero-item,.featured,.featured-item,.banner,.slider-item,.carousel-item';
  const feature = slide + ',.slideshow,.slide-content,.slider-content,.slider-cover,.featured-slider,.app-slider';
  const heading = 'h1,h2,h3,h4,.app-heading,.heading,.section-title,[role="heading"]';
  const artwork = 'img,source,[data-poster],[data-image],[data-lazy-bg],[data-background],[data-background-image],[data-bg],[data-backdrop],' +
    '[style*="background" i],.backdrop,.slider-cover,.hero-image';
  const card = '.list-item,.flw-item,.card,.poster-item,.movie-item,.search-item,.swiper-slide,.owl-item,article,li';
  const seenResults = new WeakMap();
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const fold = s => clean(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const nativeInput = () => document.querySelector('input#search-input,header input[type="search"],.app-header input[type="search"]');

  function resultArea(a, input) {
    if (seenResults.has(a) && seenResults.get(a) === a.href) return true;
    if (/^\/search(?:\/|$)/i.test(location.pathname) && a.closest('main,.app-content') && !a.closest('header')) return false;
    if (a.closest(suggestions)) return true;
    if (!input) return false;
    const related = input.getAttribute('aria-controls') || input.getAttribute('aria-owns');
    if (related && a.ownerDocument.getElementById(related)?.contains(a)) return true;
    return input.closest('header,.app-header,.navbar,.search-box')?.contains(a) || input.form?.contains(a) || false;
  }

  function titleURL(a) {
    if (!a.getAttribute('href')?.trim() || a.getAttribute('href').trim().startsWith('#')) return '';
    const url = window.__nepuLoungeAPI.safe(a.href);
    return url && /^\/(?:show|movie|serie|series|anime|watch)\/[^/]/i.test(new URL(url).pathname) ? url : '';
  }

  function image(src) {
    src = clean(src);
    if (!src || /^(?:data:|blob:|#)|(?:placeholder|transparent|spacer)\.(?:png|gif|svg)/i.test(src)) return '';
    return window.__nepuLoungeAPI.imageURL(src);
  }

  function art(node) {
    const d = node.dataset;
    const background = d.poster || d.image || d.lazyBg || d.backdrop || d.backgroundImage || d.background || d.bg;
    const url = css => css?.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/i)?.[1];
    if (background) return image(url(background) || background);
    if (node.tagName === 'IMG' || node.tagName === 'SOURCE') {
      const srcset = d.srcset || d.lazySrcset || node.getAttribute('srcset');
      return image(d.src || d.lazySrc || d.original || d.lazy || d.originalSrc) ||
        image(srcset?.split(',').at(-1)?.trim().split(/\s/)[0]) || image(node.currentSrc) || image(node.getAttribute('src'));
    }
    const bg = node.style.backgroundImage || node.style.background;
    return image(url(bg) || d.src || (node.ownerDocument===document && node.matches(feature + ',.backdrop,.hero-image') && url(getComputedStyle(node).backgroundImage)));
  }

  // A card may link the poster and the title separately. Never borrow art or text
  // from a neighboring card, even when both are in the same unlabelled wrapper.
  function scopes(links) {
    const owners = new WeakMap();
    for (const [a, url] of links) {
      let p = a.parentElement;
      for (let i = 0; p && p !== a.ownerDocument.body && i < 5; i++, p = p.parentElement) {
        owners.set(p, owners.has(p) && owners.get(p) !== url ? null : url);
      }
    }
    return links.map(([a, url]) => {
      let box = a;
      for (let i = 0; i < 5; i++) {
        const p = box.parentElement;
        if (owners.get(p) !== url || p.matches('main,nav,aside,header,.app-content,.app-main,.swiper-wrapper,.owl-stage')) break;
        if (!p.matches(card + ',' + feature) && p.querySelector(':scope > h2,:scope > .app-heading,:scope > .heading') && !p.matches('.title')) break;
        box = p;
        if (box.matches(card + ',' + slide)) break;
      }
      return {a, url, box};
    });
  }

  function read({a, url, box}, group = '') {
    const {cleanTitle} = window.__nlIdentity;
    const isHero = box.matches(feature) || !!box.querySelector(feature) || !!a.closest(feature);
    const nodes = [...box.querySelectorAll(artwork)];
    if (box.matches(artwork + ',' + feature)) nodes.unshift(box);
    const img = a.querySelector('img') || box.querySelector('img');
    const poster = [...(img?.closest('picture')?.querySelectorAll('source')||[])].map(art).find(Boolean) || (img && art(img));
    const bg = nodes.filter(el => el.tagName !== 'IMG').map(art).find(Boolean);
    const source = poster || bg || nodes.map(art).find(Boolean) || '';
    const label = box.querySelector('.list-title,.movie-title,.title,.name,.title-text,h1,h2,h3,h4,h5,h6,[itemprop="name"]');
    const choices = [a.getAttribute('title'), label?.textContent, img?.alt, a.getAttribute('aria-label'), a.textContent, box.getAttribute('title')];
    const name = choices.map(clean).find(s => s && !/^(?:(?:watch|play|stream)(?: now| online)?|more info|poster|image|next episode|previous episode|episode\s*\d+|full hd|hd|logo)$/i.test(s));
    if (!name || (!source && !label && /^(?:(?:next|previous)\s+)?(?:season|episode|ep)\s*\d*\b/i.test(name))) return;
    const title = cleanTitle(name.split(/\s+IMDb\s*:?\s*\d/i)[0]).slice(0, 190);
    if (!title) return;
    const path = new URL(url).pathname;
    const meta = clean([name, ...[...box.querySelectorAll('.meta,.info,.detail,.year,.rating,.duration,.imdb,.runtime,time,span')].map(n => n.textContent), box.textContent].join(' '));
    const pagePath=box.ownerDocument===document?location.pathname:new URL(box.ownerDocument.baseURI,location.href).pathname;
    const anime = /(?:^|\W)(?:anime|dub(?:bed)?|sub(?:bed)?)(?:\W|$)/i.test(group + ' ' + name) || /^\/anime\/|-(?:sub|dub)-/i.test(path) || /^\/anime(?:\/|$)/i.test(pagePath);
    const item = {url, title, image:source, kind: /^\/movie\//i.test(path) ? 'movies' : anime ? 'anime' : 'shows'};
    const variants=[...new Set([bg,img?.getAttribute('src'),img?.currentSrc,...nodes.map(art)].map(image).filter(value=>value&&value!==source))];
    if(variants.length)item.alternates=variants.slice(0,3);
    const genres=[box.dataset.genre,box.dataset.genres,...[...box.querySelectorAll('.genre,.genres,[itemprop="genre"],a[href*="/genre/"]')].map(n=>n.textContent)].filter(Boolean);
    if(genres.length)item.genres=[...new Set(genres.flatMap(g=>g.split(/[,|·]/)).map(clean).filter(Boolean))].slice(0,10).map(g=>g.slice(0,40));
    const released=box.dataset.releaseDate||box.querySelector('time[datetime],[itemprop="datePublished"]')?.getAttribute('datetime');
    if(released&&/^\d{4}-\d\d-\d\d/.test(released))item.releaseDate=released.slice(0,10);
    const year = meta.match(/\b(?:19|20)\d{2}\b/)?.[0];
    const rating = meta.match(/\bIMDb\s*:?\s*(10|[0-9](?:\.\d)?)\b/i)?.[1];
    const runtime = meta.match(/\b\d{1,3}\s*min\b|\b\d{1,2}\s*h(?:\s*\d{1,2}\s*m)?\b/i)?.[0];
    const description = clean(box.querySelector('.description,.overview,.summary,.synopsis,[itemprop="description"],p')?.textContent);
    if (year) item.year = year;
    if (rating) item.rating = rating;
    if (runtime) item.runtime = runtime;
    if (description.length > 30 && description !== name) item.description = description.slice(0, 400);
    const wide = img && (img.naturalWidth || img.width) > 1.3 * (img.naturalHeight || img.height) && (img.naturalHeight || img.height);
    if (bg || isHero || wide) item.backdrop = bg || source;
    return {item, isHero};
  }

  function add(map, item) {
    const key = window.__nlIdentity.key(item) || item.url;
    const prior = map.get(key);
    if (!prior) map.set(key, item);
    else for (const k of Object.keys(item)) if (!prior[k]) prior[k] = item[k];
    return map.get(key);
  }

  function collect(doc=document) {
    const input = doc.querySelector('input#search-input,header input[type="search"],.app-header input[type="search"]');
    const all = new Map(), rows = new Map(), heroes = new Map();
    const nodes = [...doc.querySelectorAll(heading + ',a[href]')].filter(n => !n.closest(excluded) && !resultArea(n, input));
    const links = nodes.filter(n => n.tagName === 'A').map(a => [a, titleURL(a)]).filter(([,url]) => url);
    const cards = scopes(links);
    const byAnchor = new Map(cards.map(c => [c.a, c]));
    const boxes = new Set(cards.map(c => c.box));
    let group = 'Discover on Nepu';
    for (const node of nodes) {
      if (node.tagName !== 'A') {
        if (node.closest('a[href],' + feature)) continue;
        let ancestor = node;
        while (ancestor && !boxes.has(ancestor)) ancestor = ancestor.parentElement;
        if (ancestor) continue;
        const name = clean(node.textContent).replace(/\s*(?:see|view|show)\s+all\s*[›»→]?\s*$/i, '').trim();
        if (name.length > 1 && name.length < 90) group = name;
        continue;
      }
      const info = byAnchor.get(node);
      if (!info) continue;
      const found = read(info, group);
      if (!found) continue;
      const item = add(all, found.item);
      if (found.isHero && item.image) add(heroes, item);
      else {
        if (!rows.has(group)) rows.set(group, new Map());
        add(rows.get(group), item);
      }
    }
    const catalog = [...all.values()];
    const groups = [...rows].map(([name, row]) => ({name, items:[...row.values()]}));
    if (!groups.length && catalog.length) groups.push({name:group, items:catalog});
    for (const item of catalog) if (item.backdrop && heroes.size < 8) add(heroes, item);
    for (const item of catalog) if (item.image && heroes.size < 8) add(heroes, item);
    return {catalog, groups, features:[...heroes.values()].slice(0, 8)};
  }

  let active;
  // The public search page can supply more results than the header dropdown.
  function resultsPath(query) {
    const term = clean(query).slice(0,180);
    if (!term || /^\.+$/.test(term)) return '';
    try { return '/search/' + encodeURIComponent(term); } catch { return ''; }
  }
  async function fullSearch(job,path,publish) {
    if(active!==job)return;
    job.abort=new AbortController();
    const timeout=setTimeout(()=>job.abort.abort(),5500);
    try {
      const response=await fetch(path,{credentials:'same-origin',mode:'same-origin',signal:job.abort.signal});
      if(!response.ok || (response.url && new URL(response.url).origin!==location.origin))return;
      const html=await response.text();
      if(active!==job)return;
      const doc=new DOMParser().parseFromString(html,'text/html');
      const entries=new Map();
      const links=[];
      for(const a of doc.querySelectorAll('a[href]')){
        if(a.closest(excluded+',header,.app-header,.app-sidebar,aside,nav,footer'))continue;
        const url=titleURL(a);
        if(url)links.push([a,url]);
      }
      for(const info of scopes(links)){
        const found=read(info);
        if(found)add(entries,found.item);
      }
      if(active===job && entries.size){
        job.full=[...entries.values()];
        publish();
      }
    }catch{ /* Suggestions and the results-page link remain available. */ }
    finally{clearTimeout(timeout)}
  }
  function cancel() {
    if (!active) return;
    clearTimeout(active.delay);
    clearTimeout(active.update);
    clearTimeout(active.lookup);
    active.abort?.abort();
    active.observer?.disconnect();
    active = null;
  }
  function mirror(input, value) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', {bubbles:true}));
    input.dispatchEvent(new KeyboardEvent('keyup', {key:'Unidentified', bubbles:true}));
  }
  function stop() {
    const prev = active;
    cancel();
    if (prev?.input?.isConnected && prev.input.value === prev.sent && prev.sent !== prev.initial) {
      mirror(prev.input, prev.initial);
    }
  }
  function search(query, callback) {
    const input = nativeInput();
    query = clean(query).slice(0, 200);
    const path=resultsPath(query);
    const canFetch=path && query.length>=2 && typeof window.fetch==='function';
    if (!query || ((!input || input.disabled) && !canFetch)) { stop(); return !!input && !input.disabled; }
    const prev = active?.input === input ? active : null;
    cancel();
    const job = active = {input, initial:prev?.initial ?? input?.value, sent:prev?.sent, full:[], suggestions:[]};
    let signature;
    function publish(){
      const found=new Map();
      for(const item of [...job.full,...job.suggestions])add(found,item);
      const items=[...found.values()].slice(0,100);
      const next=JSON.stringify(items);
      if(signature!==next && active===job){signature=next;callback(items)}
    }
    if(canFetch)job.lookup=setTimeout(()=>fullSearch(job,path,publish),470);
    if(!input || input.disabled)return true;
    job.delay = setTimeout(() => {
      if (job !== active || !input.isConnected) return;
      const baseline = new WeakSet(document.querySelectorAll('a[href]'));
      const words = fold(query).split(' ');
      function update() {
        if (job !== active || !input.isConnected || input.value !== query) return;
        const results = new Map();
        const links = [];
        for (const a of document.querySelectorAll('a[href]')) {
          if (a.closest(excluded)) continue;
          const known = resultArea(a, input);
          if (!known && baseline.has(a)) continue;
          const url = titleURL(a);
          if (url) links.push([a, url]);
        }
        for (const info of scopes(links)) {
          const found = read(info);
          if (!found) continue;
          const label = fold([found.item.title, info.a.textContent, info.a.getAttribute('aria-label'), found.item.year].join(' '));
          if (!words.every(word => label.includes(word))) continue;
          seenResults.set(info.a, info.a.href);
          add(results, found.item);
        }
        job.suggestions=[...results.values()];
        publish();
      }
      job.observer = new MutationObserver(records => {
        if (job !== active || job.update || !records.some(r => !(r.target.parentElement?.closest(owned + ',#oframeplayer')))) return;
        job.update = setTimeout(() => { job.update = null; update(); }, 80);
      });
      job.observer.observe(document.body, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['href','src','data-src']});
      job.sent = query;
      mirror(input, query);
      update();
    }, 220);
    return true;
  }
  window.__nlCatalog = {collect, search, stop, resultsPath};
})();
