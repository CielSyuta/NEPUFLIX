/* Read Nepu's public title routes without depending on the rotating link prefix. */
(() => {
  'use strict';
  const text = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const number = value => /^\d{1,6}$/.test(String(value)) ? Number(value) : undefined;
  const owned = '[data-nl-owned], #nl-app, #nepu-lounge, #nl-watch-tools';
  const panels = '[role="tabpanel"], .tab-pane, [id^="season-"], .list-episodes, .list-episode, .episode-list, .episodes, [data-season]';
  const crumbs = 'nav[aria-label="breadcrumb" i], .breadcrumb';
  const splitText = node => !node ? '' : node.nodeType === 3 ?
    node.nodeValue : Array.from(node.childNodes, splitText).join(' ');
  const reading = value => {
    const label = text(value);
    return {
      season: number(label.match(/\b(?:season|s)\s*[-:#.]?\s*(\d{1,6})(?=\b|e)/i)?.[1]),
      episode: number(label.match(/(?:\b|s\d{1,6})(?:episode|ep|e)\s*[-:#.]?\s*(\d{1,6})\b/i)?.[1])
    };
  };
  function cleanTitle(value) {
    return text(value)
      .replace(/\s*[|–—-]\s*nepu(?:\.(?:io|to))?\b.*$/i, '')
      .replace(/\s+(?:(?:shows & cartoons|movies|shows|anime|tv shows)\s+)?(?:online\s+)?free in hd.*$/i, '')
      .replace(/\s+free online in hd.*$/i, '')
      .replace(/\s+[-–—|]\s*(?:shows & cartoons|movies|tv shows)\s*$/i, '')
      .replace(/^(?:watch|profile of)\s+/i, '')
      .replace(/\s*(?:[-:|–—·]\s*)?\b(?:season|s)\s*\d+\s*[-:|·,–—]?\s*(?:episode|ep|e)\s*\d+.*$/i, '')
      .replace(/\s*(?:[-:|–—·]\s*)?\b(?:episode|ep)\s+\d+$/i, '')
      .trim();
  }
  function toURL(raw, base) {
    if (!text(raw)) return null;
    try {
      const url = new URL(raw, base);
      if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
          (window.nfDomains?.includes(url.hostname)||/(^|\.)nepu\.(io|to)$/.test(url.hostname))) return url;
    } catch {}
    return null;
  }
  function route(raw, base) {
    if (!raw) return {};
    // Absolute URLs are read repeatedly when matching a rail to a library.
    if (absoluteRoutes.has(raw)) return absoluteRoutes.get(raw);
    const info = parseRoute(raw, base || location.href);
    if (info.url && raw === info.url) {
      if (absoluteRoutes.size >= 1200) absoluteRoutes.delete(absoluteRoutes.keys().next().value);
      absoluteRoutes.set(raw, info);
    }
    return info;
  }
  const absoluteRoutes = new Map();
  function parseRoute(raw, base) {
    const url = toURL(raw, base);
    if (!url) return {};
    const match = url.pathname.match(/^\/(show|watch|serie|series|anime|movie)\/(.+)$/i);
    if (!match) return {};
    const kind = match[1].toLowerCase() === 'movie' ? 'movies' : 'shows';
    let path = match[2].replace(/^[^/]+?-[a-f0-9]{32}-/i, '');
    // Only the slug after the timestamp delimiter is relevant. Never decode
    // the opaque prefix, and never build a playback URL from the slug.
    const encoded = path.match(/^(?:3\d){8,16}7c((?:[\da-f]{2})+)(\/.*)?$/i);
    if (encoded) {
      const bytes = encoded[1].replace(/../g, '%$&');
      try { path = decodeURIComponent(bytes) + (encoded[2] || ''); } catch { return {}; }
    } else {
      try { path = decodeURIComponent(path); } catch { return {}; }
    }
    path = path.replace(/^\/+|\/+$/g, '').toLowerCase();
    const slug = path.split('/')[0];
    if (!slug || slug === '.' || slug === '..') return {};
    return {
      slug, kind, url: url.href,
      season: number(path.match(/\/season\/(\d+)(?:\/|$)/)?.[1] ?? url.searchParams.get('season')),
      episode: number(path.match(/\/episode\/(\d+)(?:\/|$)/)?.[1] ?? url.searchParams.get('episode'))
    };
  }
  function numbers(item, path) {
    if (path.kind === 'movies' || item.kind === 'movies') return {};
    if (path.season !== undefined && path.episode !== undefined) return path;
    const fromTitle = reading(item.title);
    return {
      season: path.season ?? number(item.season) ?? fromTitle.season,
      episode: path.episode ?? number(item.episode) ?? fromTitle.episode
    };
  }
  function label(season, episode) {
    if (episode === undefined) return '';
    return (season === undefined ? '' : 'S' + season + ' ') + 'E' + episode;
  }
  function episodeLabel(item = {}) {
    const {season, episode} = numbers(item, route(item.url));
    return label(season, episode);
  }
  function key(item = {}) {
    const path = route(item.url);
    const {season, episode} = numbers(item, path);
    const id = path.slug || cleanTitle(item.title).toLowerCase();
    if (!id) return '';
    return (path.kind === 'movies' || (!path.kind && item.kind === 'movies') ? 'movie:' : 'show:') +
      id + '|' + label(season, episode);
  }
  function current() {
    const path = route(location.href);
    const meta = property => document.querySelector('meta[property="' + property + '"]')?.content;
    const breadcrumb = document.querySelector(crumbs);
    const show = [...(breadcrumb?.querySelectorAll('a[href]') || [])].find(a =>
      path.slug && route(a.href).slug === path.slug);
    const heading = [...document.querySelectorAll('h1, .movie-title, .video-title')].find(h =>
      !h.closest(owned + ', header, aside, nav') && text(h.textContent) &&
      !/^(?:nepu|season\s+\d+|episode\s+\d+)$/i.test(text(h.textContent)));
    const candidates = [heading?.textContent, show?.textContent, meta('og:title'), document.title];
    const title = candidates.map(cleanTitle).find(t => t && !/^nepu$/i.test(t)) || 'Nepu';
    const marker = [splitText(breadcrumb), ...candidates].map(reading).find(i => i.episode !== undefined);
    let image = '';
    const raw = meta('og:image') || document.querySelector('video[poster]')?.poster ||
      document.querySelector('.poster img, .movie-poster img')?.getAttribute('src');
    if (raw) {
      try {
        const u = new URL(raw, location.href);
        if (/^https?:$/.test(u.protocol)) image = u.href;
      } catch {}
    }
    return {
      url: location.href, title, image, at: Date.now(),
        genres:[...document.querySelectorAll('main .genre,main [itemprop="genre"],.genres a')].filter(n=>!n.closest(owned)).slice(0,8).map(n=>text(n.textContent).slice(0,42)),
        description:(meta('og:description')||'').slice(0,340),
      kind: path.kind === 'movies' ? 'movies' : /\[(?:sub|dub)\]|\banime\b|-(?:sub|dub)-/i.test(title + ' ' + path.slug) ||
        /^\/anime\//i.test(location.pathname) ? 'anime' : 'shows',
      season: path.season ?? marker?.season,
      episode: path.episode ?? marker?.episode
    };
  }
  function candidates(doc, base) {
    const source = route(base);
    if (source.kind !== 'shows') return [];
    const result = [];
    for (const a of doc.querySelectorAll('a[href]')) {
      if (a.closest(owned + ', .pagination, [role="search"], .search-results')) continue;
      const href = text(a.getAttribute('href'));
      if (!href || href.startsWith('#')) continue;
      const item = route(href, base);
      if (item.kind !== 'shows' || item.slug !== source.slug) continue;
      const panel = a.closest(panels);
      const labels = [splitText(a), a.getAttribute('aria-label'), a.title].map(text);
      const next = a.relList.contains('next') ||
        labels.some(t => /^next(?:\s+ep(?:isode)?)?(?:\b|[→›»])/i.test(t));
      const hint = reading(labels.join(' '));
      const episode = item.episode ?? (panel || next ? hint.episode : undefined);
      if (episode === undefined) continue;
      const season = item.season ?? hint.season ?? number(panel?.dataset.season) ??
        reading(panel?.id).season ?? source.season;
      const title = next ? '' : labels.find(Boolean);
      result.push({a, panel, next, info: {
        url: item.url, season, episode, title: title || 'Episode ' + episode
      }});
    }
    return result;
  }
  function order(a, b) {
    return (a.info.season ?? 0) - (b.info.season ?? 0) || a.info.episode - b.info.episode;
  }
  function episodes(doc = document, base = location.href) {
    const unique = new Map();
    for (const entry of candidates(doc, base)) {
      const id = label(entry.info.season, entry.info.episode);
      const prior = unique.get(id);
      if (!prior || (!prior.panel && entry.panel) || prior.next) unique.set(id, entry);
    }
    return [...unique.values()].sort(order).map(entry => entry.info);
  }
  function nextLink() {
    const here = current();
    const links = candidates(document, location.href).filter(({a, info, next, panel}) => {
      if (!(panel || next) || a.matches('[aria-disabled="true"], .disabled, [aria-current="page"]')) return false;
      if (info.url.split('#')[0] === location.href.split('#')[0]) return false;
      if (here.episode === undefined) return next;
      if (here.season !== undefined && info.season !== undefined && here.season !== info.season)
        return info.season > here.season;
      return info.episode > here.episode;
    }).sort(order);
    return (links.find(entry => entry.next) || links[0])?.a || null;
  }
  window.__nlIdentity = {key, episodeLabel, cleanTitle, current, episodes, nextLink};
})();
