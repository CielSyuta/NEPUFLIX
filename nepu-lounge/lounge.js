// Local data shared by the catalog and player. Keep the original key for existing libraries.
(() => {
  'use strict';
  if (window.__nepuLoungeReady) return;
  const KEY = 'nepu-lounge-v1';
  const LIMIT = 200;
  const LISTS = ['saved', 'liked', 'hidden'];
  const storage = chrome.storage.local;
  const writer = window.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
  const current = () => window.__nlIdentity.current();
  const nextLink = () => window.__nlIdentity.nextLink();
  const key = item => window.__nlIdentity.key(item);
  const profile = () => data.profiles[data.active];
  const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
  let data, localActive, defaultActive, lastVisit, lastVideo, lastSave = 0;
  const viewer=window.__nfViewer;
  let writable = true;

  function urlOf(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 8192 ||
        /[\u0000-\u001f\u007f]/.test(value) || value.trim().startsWith('#')) return;
    try {
      const url = new URL(value, location.href);
      if (!url.username && !url.password) return url;
    } catch { /* Skip malformed links without discarding the rest of the library. */ }
  }
  function safe(value) {
    const u = urlOf(value);
    return u?.protocol === 'https:' && !u.port && (window.nfDomains?.includes(u.hostname)||/(^|\.)nepu\.(io|to)$/.test(u.hostname)) ? u.href : '';
  }
  function imageURL(value) {
    const u = urlOf(value);
    return u && /^https?:$/.test(u.protocol) ? u.href : '';
  }

  const number = v => (typeof v === 'number' || typeof v === 'string') && Number.isFinite(+v)
    ? Math.max(0, +v) : 0;
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);

  function entry(item) {
    if (!object(item) || typeof item.title !== 'string') return null;
    const url = safe(item.url);
    const title = item.title.trim().slice(0, 300);
    if (!url || !title) return null;
    const image = imageURL(item.image);
    const duration = number(item.duration);
    const path = new URL(url).pathname;
    const kind = ['movies', 'shows', 'anime'].includes(item.kind) ? item.kind
      : /^\/movie\//i.test(path) ? 'movies'
      : /^\/anime\//i.test(path) || /\[(sub|dub)\]/i.test(title) ? 'anime' : 'shows';
    const result = {
      url, title, kind, image: image === url ? '' : image,
      time: Math.min(duration || Infinity, number(item.time)), duration, at: number(item.at)
    };
    for (const prop of ['season', 'episode']) {
      const n = item[prop];
      if ((typeof n === 'number' || typeof n === 'string' && /^\d+$/.test(n)) &&
          Number.isSafeInteger(+n) && +n >= 0) result[prop] = +n;
    }
    if(Array.isArray(item.genres))result.genres=item.genres.filter(g=>typeof g==='string').slice(0,10).map(g=>g.slice(0,40));
    if(typeof item.description==='string')result.description=item.description.slice(0,340);
    for (const prop of ['year', 'rating', 'runtime','releaseDate']) {
      if (typeof item[prop] === 'string' || typeof item[prop] === 'number')
        result[prop] = String(item[prop]).slice(0, 32);
    }
    return result;
  }

  function validate(raw) {
    if (!object(raw) || !object(raw.profiles)) throw Error('Missing profiles');
    const profiles = Object.create(null);
    const names = Object.keys(raw.profiles);
    if (!names.length || names.length > 8) throw Error('Expected one to eight profiles');
    for (const name of names) {
      const p = raw.profiles[name];
      if (!name.trim() || name.length > 24 || !object(p)) throw Error('Invalid profile');
      const clean = {avatar: Math.min(7, Math.floor(number(p.avatar))),...viewer?.preferences(p)};
      for (const list of ['history', ...LISTS]) {
        const items = p[list] === undefined && ['liked', 'hidden'].includes(list) ? [] : p[list];
        if (!Array.isArray(items)) throw Error('Invalid profile list');
        clean[list] = items.slice(0, LIMIT).map(entry).filter(Boolean);
      }
      clean.notes=(Array.isArray(p.notes)?p.notes:[]).filter(n=>typeof n?.id==='string'&&typeof n.text==='string'&&Number.isFinite(n.time)&&n.time>=0).slice(0,500).map(n=>({id:n.id.slice(0,512),text:n.text.slice(0,500),time:n.time}));
      profiles[name] = clean;
    }
    const active = typeof raw.active === 'string' && Object.hasOwn(profiles, raw.active) ? raw.active : names[0];
    return {active, profiles, autoplay: raw.autoplay !== false, next: raw.next === true, compact: raw.compact === true};
  }
  const defaults = () => validate({profiles: {You: {history: [], saved: []}}});

  function storageError() {
    window.dispatchEvent(new Event('nl-storage-error'));
  }
  function playback(){
    return {autoplay:data.autoplay,next:data.next,compact:data.compact};
  }
  function write() {
    // A tab playing a video must not undo a profile switch made in another tab.
    if (data.active !== localActive) {
      if(viewer)Object.assign(data,profile().playback||{autoplay:true,next:false,compact:false});
      defaultActive = localActive = data.active;
    }
    if(viewer)profile().playback=playback();
    let pending;
    try {
      if (!writable) throw Error('Existing library unavailable');
      pending = Promise.resolve(storage.set({[KEY]: {...data,...data.profiles[defaultActive]?.playback,active:defaultActive,_writer:writer}}));
    } catch (err) {
      pending = Promise.reject(err);
    }
    pending.catch(storageError);
    return pending;
  }
  async function replace(raw) {
    const incoming = validate(raw);
    const previous = {data, localActive, defaultActive, writable};
    data = incoming;
    localActive = defaultActive = incoming.active;
    writable = true;
    try {
      await write();
      lastVisit = lastVideo = null;
    } catch (err) {
      ({data, localActive, defaultActive, writable} = previous);
      throw err;
    }
  }

  // Changes replace the list array, so repeated lookups while painting a rail
  // can share the same episode index without retaining obsolete profiles.
  const indexes = new WeakMap();
  function has(list, item) {
    if (!item || !LISTS.includes(list)) return false;
    const items = profile()[list];
    let index = indexes.get(items);
    if (!index || index.count !== items.length) {
      index = {count: items.length, ids: new Set(items.map(key))};
      indexes.set(items, index);
    }
    const id = key(item);
    return !!id && index.ids.has(id);
  }
  function toggle(list, item) {
    const clean = entry(item);
    if (!clean || !LISTS.includes(list)) return false;
    const id = key(clean);
    if (!id) return false;
    const p = profile();
    const rest = p[list].filter(other => key(other) !== id);
    const adding = rest.length === p[list].length;
    if (adding) rest.unshift({...clean, at: Date.now()});
    p[list] = rest.slice(0, LIMIT);
    write();
    return adding;
  }

  // A visit refreshes metadata and ordering without erasing a resume position.
  // During playback commit at most once every eight seconds, plus pause/end/pagehide.
  function record(video = null, force = false) {
    const now = Date.now();
    const visit = data.active + '\n' + location.href;
    const duration = number(video?.duration);
    const time = video?.ended ? duration : Math.min(duration, number(video?.currentTime));
    if (video && (!duration || time < 1)) return;
    if (video && !force && !video.paused && !video.ended && lastVideo === video &&
        lastVisit === visit && now - lastSave < 8000) return;
    const item = entry(current());
    if (!item || /^(?:page not found|404(?: not found)?|just a moment(?:\.{3}|…)?|attention required|nepu)$/i.test(item.title)) return;
    const id = key(item);
    if (!id) return;
    const p = profile();
    if(video&&viewer)viewer.measure(p,item,id,video,now);
    const old = p.history.find(other => key(other) === id);
    if (old) {
      item.image ||= old.image;
      item.time = old.time;
      item.duration = old.duration;
      if (lastVisit === visit && old.url === item.url && old.title === item.title &&
          old.image === item.image && (!video || old.duration === duration && old.time === time)) return;
    }
    if (video) {
      item.time = time;
      item.duration = duration;
      lastSave = now;
      lastVideo = video;
    } else lastVideo = null;
    lastVisit = visit;
    item.at = now;
    p.history = [item, ...p.history.filter(other => key(other) !== id)].slice(0, LIMIT);
    write();
  }

  function changed(changes, area) {
    if (area !== 'local' || !changes[KEY]) return;
    const raw = changes[KEY].newValue;
    if (raw?._writer === writer) return;
    try {
      const incoming = raw === undefined ? defaults() : validate(raw);
      defaultActive = incoming.active;
      if (Object.hasOwn(incoming.profiles, localActive)) {
        incoming.active = localActive;
        if(viewer)Object.assign(incoming,incoming.profiles[localActive].playback||{});
      }
      localActive = incoming.active;
      data = incoming;
      writable = true;
      window.dispatchEvent(new Event('nl-external'));
    } catch {
      writable = false;
      storageError();
    }
  }

  window.__nepuLoungeReady = (async () => {
    let migrate=false;
    try {
      const raw = (await storage.get(KEY))[KEY];
      data = raw === undefined ? defaults() : validate(raw);
      if(viewer&&!raw?.profiles?.[data.active]?.taste) {
        Object.assign(profile(),viewer.preferences(raw?.profiles?.[data.active],window.__nfLocalDefaults),{playback:playback()});
        migrate=true;
      }
    } catch {
      // Never overwrite an unreadable library automatically with empty defaults.
      data = defaults();
      writable = false;
    }
    localActive = defaultActive = data.active;
    if(migrate&&chrome.runtime?.id&&writable)write();
    window.__nepuLoungeAPI = {
      getData: () => data, profile, current, nextLink, safe, imageURL, escape,
      write, validate, replace, record, toggle, has
    };
    chrome.storage.onChanged?.addListener(changed);
    if (!writable) setTimeout(storageError, 0);
    return window.__nepuLoungeAPI;
  })();
})();
