/* Local caption files stay in memory and follow the active HTML5 video's clock. */
(() => {
  'use strict';
  const timing = /^((?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?)\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?)(?:\s+.*)?$/;
  const entities = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', lrm: '\u200e', rlm: '\u200f'};
  function plainText(line) {
    // Never parse subtitle text in a DOM or attach a user-supplied URL.
    return line.replace(/\{\\[^{}]*\}/g, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/?[a-z][^<>]*>|<[\d:.,]+>/gi, '')
      .replace(/&(amp|lt|gt|quot|apos|nbsp|lrm|rlm|#\d+|#x[\da-f]+);/gi, (match, token) => {
        const code = token.toLowerCase();
        if (code[0] !== '#') return entities[code];
        const n = code[1] === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
        return n > 0 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : match;
      }).trim();
  }
  function seconds(stamp) {
    const values = stamp.replace(',', '.').split(':').map(Number);
    const s = values.pop(), m = values.pop(), h = values.pop() ?? 0;
    if (m >= 60 || s >= 60) return NaN;
    return h * 3600 + m * 60 + s;
  }
  function parse(source) {
    const cues = [], lines = source.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (/^(?:NOTE(?:\s|$)|STYLE$|REGION$)/.test(line)) {
        while (lines[i + 1]?.trim()) i++;
        continue;
      }
      const match = timing.exec(line);
      if (!match) continue;
      const start = seconds(match[1]), end = seconds(match[2]);
      const body = [];
      while (lines[i + 1]?.trim()) {
        const next = lines[i + 1].trim();
        // Some SRT exports omit the blank line between numbered cues.
        if (timing.test(next) || (/^\d+$/.test(next) && timing.test(lines[i + 2]?.trim()))) break;
        body.push(next);
        i++;
      }
      const text = plainText(body.join('\n'));
      if (text && end > start && Number.isFinite(end)) cues.push({start, end, text});
    }
    cues.sort((a, b) => a.start - b.start);
    // A cue can outlast several later cues. Track the latest end in each prefix
    // so that even a backward seek can find all overlapping lines.
    let latest = 0;
    for (const cue of cues) cue.latest = latest = Math.max(latest, cue.end);
    return cues;
  }
  async function read(file) {
    if (file.arrayBuffer && typeof TextDecoder === 'function') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes[0] === 255 && bytes[1] === 254) return new TextDecoder('utf-16le').decode(bytes);
      if (bytes[0] === 254 && bytes[1] === 255) return new TextDecoder('utf-16be').decode(bytes);
      try { return new TextDecoder('utf-8', {fatal: true}).decode(bytes); }
      catch { return new TextDecoder('windows-1252').decode(bytes); }
    }
    if (file.text) return file.text();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reader.onabort = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  let video, hooks = {}, cues = [], name = '', enabled = false, offset = 0;
  let timer, displayed, generation = 0;
  const events = ['timeupdate', 'seeking', 'seeked', 'play', 'playing', 'pause', 'ratechange', 'ended', 'emptied', 'loadedmetadata'];
  const getState = () => ({name, enabled, offset, count: cues.length});
  function display(text) {
    if (displayed === text) return;
    displayed = text;
    hooks.render?.(text);
  }
  function sync(event) {
    clearTimeout(timer);
    if (!enabled || !video || video.ended || event?.type === 'ended' || event?.type === 'emptied')
      return display('');
    const at = video.currentTime - offset;
    if (!Number.isFinite(at)) return display('');
    let lo = 0, hi = cues.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (cues[mid].start <= at) lo = mid + 1;
      else hi = mid;
    }
    let boundary = cues[lo]?.start ?? Infinity;
    const showing = [];
    for (let i = lo - 1; i >= 0 && cues[i].latest > at; i--) {
      if (cues[i].end <= at) continue;
      showing.push(cues[i].text);
      boundary = Math.min(boundary, cues[i].end);
    }
    display(showing.reverse().join('\n'));
    // timeupdate can miss short lines. Wake up at the next cue boundary,
    // then read the actual playhead again in case playback has stalled.
    if (!video?.paused && !video?.seeking && video?.playbackRate > 0 && Number.isFinite(boundary)) {
      const delay = Math.ceil(1000 * (boundary - at) / video.playbackRate);
      timer = setTimeout(sync, Math.min(2147483647, Math.max(delay, 16)));
    }
  }
  function detach() {
    generation++;
    clearTimeout(timer);
    const reset = cues.length > 0;
    if (video) for (const event of events) video.removeEventListener(event, sync);
    video = null;
    cues = [];
    name = '';
    enabled = false;
    offset = 0;
    display('');
    if (reset) hooks.change?.();
    hooks = {};
    displayed = undefined;
  }
  function attach(target, callbacks = {}) {
    if (!target) return detach();
    if (target !== video) {
      detach();
      video = target;
      for (const event of events) video.addEventListener(event, sync);
    }
    hooks = callbacks;
    displayed = undefined;
    sync();
  }
  async function importFile(file) {
    if (!video || !file) return false;
    const ticket = ++generation;
    let parsed;
    try {
      const source = await read(file);
      if (ticket !== generation) return false;
      parsed = parse(source);
    } catch {
      if (ticket === generation) hooks.status?.('Couldn’t read that subtitle file.');
      return false;
    }
    if (!parsed.length) {
      hooks.status?.('No timed subtitles found. Choose an SRT or WebVTT file.');
      return false;
    }
    name = file.name || 'Local subtitles';
    cues = parsed;
    offset = 0;
    enabled = true;
    sync();
    hooks.change?.();
    hooks.status?.('Local subtitles enabled');
    return true;
  }
  function setEnabled(on) {
    const value = !!on && cues.length > 0;
    if (value === enabled) return;
    enabled = value;
    sync();
    hooks.change?.();
  }
  function shift(deltaSeconds) {
    if (!cues.length || !Number.isFinite(deltaSeconds) || !deltaSeconds) return;
    // Positive offsets delay a cue, negative offsets bring it forward.
    const value = Math.round((offset + deltaSeconds) * 1000) / 1000;
    if (!Number.isFinite(value) || value === offset) return;
    offset = value;
    sync();
    hooks.change?.();
  }
  window.__nlCaptions = {attach, detach, importFile, shift, getState, setEnabled};
})();
