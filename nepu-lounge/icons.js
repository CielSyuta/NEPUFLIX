/* Small, consistent 24px icons, shared between the catalog and the video surface. */
(() => {
  const shapes = {
    play: '<path fill="currentColor" stroke="none" d="M5 3.5Q5 1.5 7 2.6L21 11q1.6 1 0 2L7 21.4Q5 22.5 5 20.5Z"/>',
    pause: '<path stroke-width="5" stroke-linecap="butt" d="M7 3v18M17 3v18"/>',
    next: '<path fill="currentColor" stroke="none" d="M3 4Q3 2 5 3L17 11v-7h3v16h-3v-7L5 21q-2 1-2-1Z"/>',
    search: '<circle cx="10" cy="10" r="7.5"/><path d="m16 16 5 5"/>',
    info: '<circle cx="12" cy="12" r="9.25"/><path d="M12 11v5m0-9v.5"/>',
    left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', back: 'M21 12H3l8-8m-8 8 8 8',
    down: 'M5 9l7 7 7-7', close: 'M5 5l14 14M19 5 5 19', plus:'M4 12h16M12 4v16',
    check:'M3 12l6 6L21 6', list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
    episodes:'M2 8h16v12H2z M6 4h16v12',
    full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6', shrink:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
    theater:'M2 5h20v14H2z', pip:'M2 18V4h20v4m-11 3h11v9H11z',
    sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 4q7 8 0 16',
    mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
    cc:'M10 10a3 3 0 1 0 0 4m9-4a3 3 0 1 0 0 4M2 4h20v16H2z',
    adjust:'M3 7h5m4 0h9M3 17h10m4 0h4M9 4v6m7 4v6',
    heart:'M12 21C8 18 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-6 10-10 13Z',
    more:'<path stroke-width="3.7" d="M4 12h.01m8 0h.01m8 0h.01"/>',
    replay:'M4 4v6h6m-6 0a9 9 0 1 1 1 7',
    rewind:'<path d="M7 6h6a8 8 0 1 1-8 11M10 2 6 6l4 4"/><text x="12" y="17" text-anchor="middle" stroke="none" fill="currentColor" font-size="8" font-weight="700">10</text>',
    forward:'<path d="M17 6h-6a8 8 0 1 0 8 11M14 2l4 4-4 4"/><text x="12" y="17" text-anchor="middle" stroke="none" fill="currentColor" font-size="8" font-weight="700">10</text>'
  };
  window.__nlIcon = name => {
    const path = shapes[name] || shapes.info;
    return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${path.startsWith('<') ? path : `<path d="${path}"/>`}</svg>`;
  };
})();

