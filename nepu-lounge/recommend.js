/* Local, deterministic recommendations. Only the catalog page is requested.
   No title, profile name or viewing history is included in that request. */
(() => {
  'use strict';
  const {key, cleanTitle} = window.__nlIdentity;
  const safe = value => window.__nepuLoungeAPI.safe(value);
  const tidy = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const fold = value => tidy(value).toLowerCase().normalize('NFKD')
    .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const relatedText = /\b(?:related|similar|recommended|recommendations|you (?:might|may) (?:also )?like|more like this|also watched)\b/i;
  const card = 'article,.card,.movie-item,.list-item,.flw-item,.poster-item,.swiper-slide,li';
  const genreNode = '[data-genre],[data-genres],[itemprop="genre"],.genre,.genres,' +
    'a[href*="/genre/"],a[href*="/genres/"],a[href*="/category/"],a[href*="/categories/"],' +
    'meta[property="video:genre"],meta[name="genre"]';
  const cache = new Map();

  function genres(...values) {
    const unique = new Map();
    for (const raw of values.flat(2)) {
      if (typeof raw !== 'string') continue;
      for (const part of raw.split(/[,;|·•/&\n]/)) {
        const label = tidy(part.replace(/^\s*genres?\s*:\s*/i, ''));
        const id = fold(label).replace(/^science fiction$/, 'sci fi');
        if (!id || label.length > 44 || /^\d+$|^(?:genres?|categories|more|all|tv shows?|movies?|episodes?|sub|dub)$/.test(id)) continue;
        if (!unique.has(id)) unique.set(id, label);
      }
    }
    return unique;
  }

  // Resolve local genre and related-title labels without counting navigation
  // categories or a neighboring card's tags as genres of the current show.
  function metadata(doc) {
    const items = new Map(), page = [];
    if (!doc) return {items, page};
    const heading = 'h2,h3,h4,.app-heading,.section-title,[role="heading"]';
    const readGenre = node => node.dataset.genres || node.dataset.genre || node.content ||
      (node.children.length ? [...node.children].map(c => c.textContent).join(',') : node.textContent);
    let related = false;
    for (const n of doc.querySelectorAll(heading + ',' + genreNode + ',a[href]')) {
      if (n.closest('[data-nl-owned],.app-header,.app-sidebar,header,nav,footer,.breadcrumb,[role=tabpanel],#oframeplayer')) continue;
      const owner = n.closest(card);
      if (n.matches(heading) && !owner) related = relatedText.test(n.textContent);
      if (n.matches(genreNode) && !owner && !n.closest('aside,.sidebar,.filters,.filter')) page.push(readGenre(n));
      if (n.tagName !== 'A' || !/^\/(?:show|watch|movie|serie|series|anime)\//i.test(n.pathname)) continue;
      const url = safe(n.href);
      if (!url) continue;
      const id = key({url});
      const info = items.get(id) || {genres: [], related: false};
      info.related ||= related || !!n.closest('.related,.related-items,.recommendations,.similar,[data-related]');
      const box = owner || n;
      if (box.matches(genreNode)) info.genres.push(readGenre(box));
      for (const tag of box.querySelectorAll(genreNode)) info.genres.push(readGenre(tag));
      items.set(id, info);
    }
    return {items, page};
  }

  // Title-level keys collapse alternate tracks, rotating links and all episodes.
  // The identity helper already handles Nepu's encoded public route suffix.
  function base(value) {
    const name = fold(cleanTitle(value)).replace(/\b(?:(?:english|eng) )?(?:dub(?:bed)?|sub(?:bed)?)\b/g, ' ')
      .replace(/\b(?:season|episode|ep|s)\s*\d+\b.*$/, '').replace(/\s+/g, ' ').trim();
    return name.replace(/(?: (?:19|20)\d{2})+$/, '') || name;
  }
  function describe(item, info = {}, extra = []) {
    const slug = key(item).split('|')[0].replace(/^(?:show|movie):/, '');
    const name = base(item.title);
    const route = base(slug.replace(/-\d{5,}$/, ''));
    const tags = genres(item.genres, item.genre, info.genres, extra);
    const text = [item.title, slug, item.audio, item.language, item.group].join(' ');
    const track = text.match(/\b(dub|sub)(?:bed)?\b/i)?.[1]?.toLowerCase() || '';
    const kind = item.kind === 'anime' || tags.has('anime') || /\banime\b/i.test(text) ||
      /^\/anime\//i.test(new URL(safe(item.url) || location.href).pathname) ? 'anime'
      : item.kind === 'movies' || key(item).startsWith('movie:') ? 'movies'
      : track ? 'anime' : item.kind || (item.url || name ? 'shows' : '');
    const related = item.related === true || info.related === true || relatedText.test(item.group || '');
    return {name, route, tags, kind, track, related, ids: [name, route].filter(Boolean)};
  }

  function rank(current = {}, candidates = [], profile = {}, opts = {}) {
    current ||= {};
    profile ||= {};
    const {items, page} = metadata(opts.doc === undefined ? document : opts.doc);
    const here = current.url && key(current).split('|')[0] === key({url: location.href}).split('|')[0];
    const target = describe(current, items.get(key(current)), here || opts.doc ? page : []);
    const exclude = new Set(target.ids);
    const choices = [], catalogTags = new Map();
    for (const candidate of candidates) {
      if (!candidate || !tidy(candidate.title) || /^(?:(?:next|previous) )?(?:episode|season|ep)\b/i.test(tidy(candidate.title))) continue;
      const url = safe(candidate.url);
      if (!url || !/^\/(?:show|watch|movie|serie|series|anime)\/[^/]/i.test(new URL(url).pathname)) continue;
      const details = describe(candidate, items.get(key(candidate)));
      if (!details.name || details.ids.some(id => exclude.has(id))) continue;
      for (const id of details.ids) if (details.tags.size) catalogTags.set(id, details.tags);
      choices.push({candidate, url, details});
    }

    const liked = new Set(), saved = new Set(), hidden = new Set(), affinity = new Map();
    for (const [list, ids, weight] of [['liked', liked, 3], ['saved', saved, 2], ['history',new Set(),1], ['hidden', hidden, 0]]) {
      for (const i of profile[list] || []) {
        const d = describe(i, items.get(key(i)));
        if (d.ids.some(id => ids.has(id))) continue;
        for (const id of d.ids) ids.add(id);
        if (!weight) continue;
        const tags = d.tags.size ? d.tags : catalogTags.get(d.route) || catalogTags.get(d.name);
        for (const id of tags?.keys() || []) affinity.set(id, (affinity.get(id) || 0) + weight);
      }
    }
    const matches=new Map((window.__nfTaste?.rank(choices.map(c=>c.candidate),profile)||[]).map(i=>[i.url,i]));
    const ranked = choices.map(({candidate, details: d, url}) => {
      const overlap = [...d.tags].filter(([id]) => target.tags.has(id) && id !== 'anime');
      const personal = [...d.tags].filter(([id]) => affinity.has(id) && id !== 'anime');
      const sameTrack = !!target.track && d.track === target.track;
      const inList = d.ids.some(id => saved.has(id)), favorite = d.ids.some(id => liked.has(id));
      const match=matches.get(candidate.url);
      const score = Math.min(48,match?.points||0)+(d.kind === target.kind ? 100 : 0) + (d.related ? 24 : 0) +
        Math.min(66, overlap.length * 28) + (sameTrack ? 14 : 0) +
        Math.min(12, personal.reduce((s, [id]) => s + affinity.get(id), 0)) +
        (inList ? 8 : 0) + (favorite ? 6 : 0) + (candidate.image || candidate.backdrop ? 3 : 0) -
        (d.ids.some(id => hidden.has(id)) ? 80 : 0);
      const reason = overlap.length ? overlap.slice(0, 2).map(([, label]) => label).join(' · ')
        : d.related ? 'Related on Nepu' : inList ? 'In your Watchlist' : favorite ? 'In Favorites'
        : sameTrack && d.kind === 'anime' ? (d.track === 'dub' ? 'Dubbed anime' : 'Subbed anime')
        : personal.length ? personal[0][1] : '';
      const item = {...candidate, url, kind: d.kind, genres: [...d.tags.values()], related: d.related, reason:match?.reasons?.[0]||reason};
      return {item, score, ids: d.ids};
    }).sort((a, b) => b.score - a.score);
    const results = [];
    for (const {item, ids} of ranked) {
      if (ids.some(id => exclude.has(id))) continue;
      if (results.length >= (opts.limit ?? Infinity)) break;
      ids.forEach(id => exclude.add(id));
      results.push(item);
    }
    return results;
  }

  async function load(current, signal) {
    if (signal?.aborted || typeof window.fetch !== 'function') return [];
    const kind = describe(current || {}).kind;
    const path = ['anime', 'shows', 'movies'].includes(kind) ? '/' + kind : '/trends';
    const prior = cache.get(path);
    if (prior && Date.now() - prior.at < 300000) return prior.items.slice();
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, {once:true});
    const timeout = setTimeout(abort, 6000);
    try {
      const response = await fetch(path, {credentials:'same-origin', mode:'same-origin', referrerPolicy:'no-referrer', signal:controller.signal});
      if (!response.ok || (response.url && new URL(response.url).origin !== location.origin)) return [];
      const html = await response.text();
      if (controller.signal.aborted) return [];
      const doc = new DOMParser().parseFromString(html, 'text/html');
      doc.querySelectorAll('base,script,iframe,nav,footer,.app-header,.app-sidebar').forEach(n => n.remove());
      const base = doc.createElement('base');
      base.href = new URL(path, location.origin).href;
      doc.head.prepend(base);
      const {catalog} = window.__nlCatalog.collect(doc);
      const {items} = metadata(doc);
      const out = [];
      for (const item of catalog) {
        const url = safe(item.url);
        if (!url || new URL(url).origin !== location.origin) continue;
        const d = describe(item, items.get(key(item)));
        const type = kind === 'anime' && d.kind === 'shows' ? 'anime' : d.kind;
        out.push({...item, url, kind: type, genres: [...d.tags.values()], related: d.related});
        if (out.length >= 150) break;
      }
      if (out.length) cache.set(path, {at: Date.now(), items: out});
      return out.slice();
    } catch {
      // The current page's related titles and profile remain usable offline.
      return [];
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }
  window.__nlRecommend = {rank, load};
})();
