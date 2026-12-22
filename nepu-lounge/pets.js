// All art and movement stays in the browsing surface. The player receives no events.
window.__nfPets = function (ui) {
  const app = ui.querySelector('.app');
  const stage = document.createElement('div');
  stage.className = 'nf-pets';
  stage.hidden = true;
  const style = document.createElement('style');
  style.textContent = `
    .nf-pets { position:absolute; top:0; left:0; width:126px; height:72px; z-index:3;
      pointer-events:none; user-select:none; --shine:#fff8ad; }
    .nf-pets.gliding { transition:transform 5.5s cubic-bezier(.4,.05,.45,1); }
    .nf-pets * { transform-origin:center; transform-box:fill-box; }
    .nf-pets .nf-pal, .nf-pets .nf-orb { display:block; position:absolute; bottom:0;
      filter:drop-shadow(0 3px 3px #0b062e45); }
    .nf-pal { left:0; width:74px; height:74px; animation:nf-sway 3.4s infinite ease-in-out; }
    .nf-pets .nf-orb { right:0; width:50px; height:50px; outline-offset:2px; border-radius:50%;
      cursor:grab; touch-action:none; pointer-events:auto; animation:nf-sway 2.6s -.8s infinite ease-in-out; }
    .nf-pets .nf-orb:hover { scale:1.1; }
    .nf-pets .nf-orb:active { cursor:grabbing; }
    .nf-pets .nf-orb:focus-visible { outline:2px solid #8baaff; }
    .nf-pets svg { display:block; width:100%; height:100%; overflow:visible; pointer-events:none; }
    .nf-pets .nf-eyes { animation:nf-wink 5.8s infinite ease-in; }
    .nf-pets .nf-pal .nf-eyes { animation-delay:-2.1s; }
    .nf-pets .nf-jaw { transform-origin:50% 0; }
    .nf-pets .nf-sparks { position:absolute; inset:0; visibility:hidden; overflow:visible; }
    .nf-pets .nf-sparks>* { opacity:0; }
    .nf-pets[data-act=bite] .nf-pal { animation:nf-pounce 3.4s both; }
    .nf-pets[data-act=bite] .nf-jaw { animation:nf-chomp 3.4s both; }
    .nf-pets[data-act=bite] .nf-orb { animation:nf-tumble 3.4s both; }
    .nf-pets[data-act=bite] .nf-impact, .nf-pets[data-act=dance] .nf-notes,
    .nf-pets[data-act=spark] .nf-impact { visibility:visible; }
    .nf-pets[data-act=bite] .nf-impact>* { animation:nf-burst .7s 1.14s ease-out; }
    .nf-pets[data-act=dance] .nf-pal { animation:nf-jive .68s 8 ease-in-out; }
    .nf-pets[data-act=dance] .nf-orb { animation:nf-jive .68s .17s 8 ease-in-out reverse; }
    .nf-pets[data-act=dance] .nf-notes>* { animation:nf-float 1.32s 4 ease-out; }
    .nf-pets[data-act=dance] .nf-notes>:nth-child(2n) { animation-delay:.29s; }
    .nf-pets[data-act=dance] .nf-notes>:nth-child(3n) { animation-delay:.46s; }
    .nf-pets[data-act=spark] .nf-impact>* { opacity:1; }
    @keyframes nf-sway { 50% { transform:translateY(-5px) rotate(-4deg) } }
    @keyframes nf-wink { 0%,39%,43%,88%,92%,100% { transform:scaleY(1) } 41%,90% { transform:scaleY(.06) } }
    @keyframes nf-pounce {
      0%,100% { transform:none }
      9% { transform:translate(3px,4px) scale(1.08,.88) }
      18% { transform:translate(17px,-8px) rotate(11deg) }
      25% { transform:translate(-2px,1px) rotate(-15deg) }
      34% { transform:translate(26px,-14px) rotate(9deg) scale(1.15) }
      41% { transform:translate(35px,0) scale(1.22,.84) }
      46%,57% { transform:translate(29px,-3px) scale(1.15,1.04) rotate(-5deg) }
      63% { transform:translate(26px,3px) scale(1.2,.79) }
      70% { transform:translate(5px,-7px) scale(.93,1.08) rotate(-11deg) }
    }
    @keyframes nf-chomp {
      0%,24%,41%,59%,72%,100% { transform:scaleY(1) }
      34%,66% { transform:scale(1.08,1.55) }
      44%,54% { transform:scaleY(.5) }
    }
    @keyframes nf-tumble {
      0% { transform:none }
      9% { transform:translate(-24px,-9px) rotate(-31deg) }
      21% { transform:translate(3px,-4px) rotate(19deg) }
      32% { transform:translate(-12px,-15px) rotate(-40deg) }
      40%,62% { transform:translate(-31px,-7px) rotate(-145deg) scale(0) }
      72% { transform:translate(-9px,-34px) rotate(80deg) scale(1) }
      82% { transform:translateY(2px) rotate(180deg) scale(1.13,.84) }
      91% { transform:translateY(-10px) rotate(298deg) }
      100% { transform:rotate(360deg) }
    }
    @keyframes nf-jive {
      0%,50%,100% { transform:translateY(1px) scale(1.04,.95) }
      25% { transform:translate(4px,-13px) rotate(16deg) }
      75% { transform:translate(-4px,-10px) rotate(-16deg) }
    }
    @keyframes nf-burst { 0% { transform:scale(0) } 26% { opacity:1 } to { transform:translateY(-18px) scale(1.2); opacity:0 } }
    @keyframes nf-float { 0% { transform:scale(.4) } 28% { opacity:1 } to { transform:translate(5px,-29px) rotate(20deg); opacity:0 } }
    @media (prefers-reduced-motion:reduce) {
      .nf-pets,.nf-pets * { animation:none!important; transition:none!important; }
    }`;
  ui.append(style);
  app.append(stage);

  const ink = '#171326', ivory = '#fffef4';
  const vector = body => `<svg aria-hidden="true" viewBox="0 0 100 100" stroke="${ink}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" fill="${ivory}">${body}</svg>`;
  const eyes = `<g class="nf-eyes" fill="${ink}" stroke="none"><ellipse cx="37" cy="51" rx="4" ry="7"/><ellipse cx="65" cy="51" rx="4" ry="7"/></g>`;
  const smile = `<path class="nf-jaw" d="M40 65Q50 82 61 65Q49 69 40 65Z" fill="#ff8496"/>`;
  const blush = '<path d="M24 61l6 1m41 0 6-1" stroke-width="5" stroke="#ff9199"/>';
  const ghost = `
    <path fill="#8762dd" stroke="#e2d4ff" stroke-width="7" d="M20 42 15 10l25 16 3-10 8 8 8-12 2 12L89 9 78 39l12-3-7 13q8 17-3 27l2 14-17-5q-14 6-28 0L21 91l2-16q-12-16-3-33Z"/>
    <path fill="#8160d3" d="M20 42 15 10l25 16 3-10 8 8 8-12 2 12L89 9 78 39l12-3-7 13q8 17-3 27l2 14-17-5q-14 6-28 0L21 91l2-16q-12-16-3-33Z"/>
    <path fill="#553391" stroke="none" d="M21 42 18 16l8 20Q10 82 58 80q16 0 25-17l-6 12 3 12-16-5q-16 6-28 0l-13 6 2-13q-12-16-4-33Z"/>
    <path fill="#a88af6" stroke="none" d="m67 27 18-13-8 19Q61 25 42 33q7-6 25-6Z"/>
    <g class="nf-eyes" fill="#ff687e"><path d="M26 37 48 51Q27 59 26 37ZM80 36 58 50Q78 57 80 36Z"/><path d="M36 44v5m34-6v5" stroke-width="4"/></g>
    <g class="nf-jaw"><path d="M25 54Q51 65 81 52 57 96 25 54Z"/><path d="m39 59 4 10m10-9v12m14-14-4 12" stroke-width="2"/></g>
    <path fill="#9064de" d="M23 56Q8 54 6 73l6-4 2 6 5-6 3 4 5-7m54-10q12-4 15-14l-5 2-2-6-4 6-5-2-2 6"/>`;
  const art = {
    midnight:ghost,
    paper:`<path d="m31 38-15-18 14 2-2-13 19 16Q80 20 89 46l-8 9-7-7-8 10-8-8-8 9q4 12 15 14l6-7 4 7 7-6 6 17-15 4-19-2-3 8-14-2-6-7-7 5-10-4 4-12L5 61l13-2q-1-13 13-21Z"/><circle class="nf-eyes" cx="49" cy="38" r="6" fill="${ink}"/><path d="M22 59q8 5 7 12l8-6" fill="none"/><path d="M36 51h6" stroke="#ff9484" stroke-width="5"/>`,
    orbit:`<path fill="none" stroke="#90f979" stroke-width="5" d="m50 32-5-14q-2-8 11-9"/><circle cx="60" cy="10" r="7" fill="#baff60"/>
      <path fill="#92f570" d="M17 47 18 18l23 13q11-4 19 0l23-14-1 30q14 35-32 38Q6 83 17 47Z"/>
      <path d="m24 30 10 6-11 5m54-12-10 7 10 5" fill="#1bca74" stroke="none"/>
      <g class="nf-eyes" fill="${ink}"><path d="M26 44q17 0 16 18Q25 60 26 44Zm48 0q-17 0-16 18Q75 60 74 44Z"/><path d="M32 50h1m35 0h-1" stroke="#fff"/></g>
      <path d="m9 60 12 3-12 5m82-8-12 3 12 5m-47 0q3 7 8 0 4 7 8 0" fill="none"/>
      <path d="M16 58C-29 100 118 93 89 63" fill="none" stroke="#dcfe6e" stroke-width="6"/>`,
    flare:`<path d="M17 51Q11 21 42 11q-10 23 9 27L69 7q18 13 6 36l16-9q7 52-38 56Q6 89 7 38Z" fill="#ff4657" stroke="#ffbf83"/>
      <path fill="#ffb75b" stroke="none" d="M23 60Q47 54 61 30l3 18 15-3Q85 84 48 83 24 82 23 60Z"/>${eyes+smile}`,
    tide:`<path fill="none" d="M26 62q-8 29 9 21m12-12q-6 22 7 20m9-22q4 18 15 12" stroke="#90edf9" stroke-width="8"/>
      <path d="M10 60Q9 14 49 13q39 1 41 47-6 25-19 9-6 17-20 4-9 12-21-4Q15 83 10 60Z" fill="#77deff"/>
      <path d="M25 37q3-9 15-13" fill="none" stroke="white" stroke-width="6"/>${eyes+blush+smile}`,
    lilac:`<path d="M48 47q-20-35-39-27Q1 48 22 57q-12 35 26 21m4-31q20-35 39-27 8 28-13 37 12 35-26 21" fill="#cf90fc"/>
      <path d="m20 30 10 12m50-12-10 12M44 39Q40 16 29 14m26 25q5-23 16-25" stroke="#8342b4" fill="none"/>
      <circle cx="50" cy="57" r="26" fill="#ffe4fc"/>${eyes+blush+smile}`,
    classic:`<path d="M29 10 49 30 70 9M28 86v4m39-4v4" stroke="#ff5369" stroke-width="7"/>
      <rect x="7" y="27" width="86" height="59" rx="13" fill="#ff5369"/><rect x="16" y="36" width="68" height="41" rx="10"/>${eyes+smile}`
  };
  const surprises = [
    art.flare,
    `<path d="M12 47Q4 11 34 14q13 1 17 13Q67 5 85 20q23 25-35 70Q30 76 12 47Z" fill="#ff4862" stroke="#ffb4b4"/>
      <path d="M22 33q2-9 11-9" fill="none" stroke="white" stroke-width="5"/>${eyes+smile}`,
    `<path d="m46 32 8-9 3-12M33 24q5-8 17 3l-14 9Q16 37 9 28Z" fill="#a5ffac" stroke="#378351"/>
      <path d="M15 60Q17 27 50 32q39-6 37 32-6 33-39 24-29 5-33-28Z" fill="#ff4836" stroke="#ffb298"/>
      <path d="M23 53q2-11 12-13" fill="none" stroke="#ffedad" stroke-width="5"/>${eyes+smile}`
  ];
  let surprise = Math.floor(Math.random() * surprises.length);
  const orb = vector(`
    <path d="M10 47 22 7l24 10 28-7 8 14Q100 50 84 74 66 99 35 89 5 77 10 47Z" fill="#181620" stroke="${ivory}" stroke-width="4"/>
    <g class="nf-eyes"><ellipse cx="32" cy="35" rx="10" ry="14" transform="rotate(20 32 35)"/><ellipse cx="69" cy="32" rx="10" ry="14" transform="rotate(-20 69 32)"/>
      <path d="M35 32v5m30-7v5" stroke-width="6"/></g>
    <path d="M17 53Q45 36 83 47 79 82 51 83 28 84 17 53" fill="#d53c4b" stroke-width="2"/>
    <path d="m17 53 9 9 1-13 9 10 4-15 8 13 7-15 7 14 7-13 4 13 10-9q-31-11-66 6Z" stroke-width="2"/>
    <path d="m28 74 4-12 9 15 7-14 5 15 9-16 4 13 9-14 1 10Q55 96 28 74Z" stroke-width="2"/>`);
  const notes = `<svg class="nf-sparks nf-notes" viewBox="0 0 126 72" aria-hidden="true" stroke="${ink}" stroke-width="2" paint-order="stroke" fill="var(--shine)">
    <path d="M6 17a5 4 0 1 0 3 4V8l6 3V5L6 3Z"/><path d="M59 20a5 4 0 1 0 3 4V10l10-3v10a5 4 0 1 0 3 4V2L59 6Z" fill="#ff86b2"/>
    <path d="M108 11a5 4 0 1 0 3 4V4l6 3V1l-9-2Z" fill="#8dffd7"/><path d="m33 8 2 5 6 2-6 2-2 6-2-6-6-2 6-2Z"/></svg>
    <svg class="nf-sparks nf-impact" viewBox="0 0 126 72" aria-hidden="true" fill="var(--shine)" stroke="${ink}" stroke-width="1.6">
    <path d="m25 13 4 9 9 1-7 6 2 9-8-5-8 5 3-9-7-6 9-1Z"/><path d="m99 4 3 11 11 3-11 3-3 11-3-11-11-3 11-3Z"/>
    <path d="m65 0 3 7 9 1-7 5 2 9-7-5-7 5 2-9-7-5 9-1Z" fill="#ff86b2"/></svg>`;

  const root = document.documentElement, modal = ui.querySelector('.modal');
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let theme, enabled = false, timer, done, drag, pinned = false, suppress = false;
  let x = Infinity, y = Infinity;
  function place(left, top, glide = false) {
    x = Math.max(6, Math.min(innerWidth - 141, left));
    y = Math.max(115, Math.min(innerHeight - 92, top));
    stage.classList.toggle('gliding', glide);
    stage.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  }
  function schedule() {
    clearTimeout(timer);
    if (stage.hidden || calm?.matches || drag) return;
    timer = setTimeout(() => {
      const roll = Math.random();
      if (roll < .08) play('dance');
      else if (roll < .38 || pinned) play('bite');
      else {
        place(Math.random() < .36 ? 18 : Infinity, 130 + Math.random() * (innerHeight - 210), true);
        schedule();
      }
    }, 20000 + Math.random() * 24000);
  }
  function play(act) {
    if (stage.hidden || stage.dataset.act) return;
    clearTimeout(timer);
    stage.dataset.act = calm?.matches ? 'spark' : act;
    done = setTimeout(() => {
      delete stage.dataset.act;
      if (theme === 'flare' && !calm?.matches) {
        surprise = (surprise + 1 + Math.floor(Math.random() * (surprises.length - 1))) % surprises.length;
        stage.querySelector('.nf-pal').innerHTML = vector(surprises[surprise]);
      }
      schedule();
    }, calm?.matches ? 1000 : act === 'bite' ? 3420 : 5890);
  }
  function sync() {
    const hide = !enabled || document.hidden || !!document.fullscreenElement ||
      (!root.classList.contains('nl-app-active')&&!root.classList.contains('nl-watching')) ||
      !!(modal && !modal.hidden) || innerWidth < 280 || innerHeight < 230;
    if (stage.hidden === hide) return;
    stage.hidden = hide;
    if (hide) {
      clearTimeout(timer); clearTimeout(done); delete stage.dataset.act; drag = null;
    } else {
      place(x, y);
      schedule();
    }
  }
  document.addEventListener('playing',()=>{if(!stage.hidden&&!calm?.matches){place(12,120,true);play('spark')}},true);
  document.addEventListener('ended',()=>{if(!stage.hidden&&!calm?.matches)play('dance')},true);
  stage.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || !ev.isPrimary) return;
    const rect = stage.getBoundingClientRect();
    place(rect.left, rect.top);
    suppress = false;
    drag = {id:ev.pointerId, x:ev.clientX, y:ev.clientY, left:x, top:y};
    ev.target.setPointerCapture?.(ev.pointerId);
    clearTimeout(timer);
  });
  stage.addEventListener('pointermove', ev => {
    if (ev.pointerId !== drag?.id) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!suppress && Math.hypot(dx, dy) < 5) return;
    suppress = pinned = true;
    place(drag.left + dx, drag.top + dy);
  });
  stage.addEventListener('lostpointercapture', () => { drag = null; schedule(); });
  stage.addEventListener('click', ev => {
    ev.stopPropagation();
    if (!suppress || !ev.detail) play(ev.shiftKey ? 'dance' : 'bite');
    suppress = false;
  });
  window.addEventListener('resize', () => { sync(); if (!stage.hidden) place(x, y); });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('fullscreenchange', sync);
  calm?.addEventListener?.('change', schedule);
  const observer = new MutationObserver(sync);
  observer.observe(root, {attributes:true, attributeFilter:['class']});
  if (modal) observer.observe(modal, {attributes:true, attributeFilter:['hidden']});
  return (id = 'midnight', on = true) => {
    enabled = !!on;
    if (id !== theme) {
      theme = id;
      const pal = id === 'flare' ? surprises[surprise] : Object.hasOwn(art, id) ? art[id] : ghost;
      stage.innerHTML = `<div class="nf-pal">${vector(pal)}</div>
        <button type="button" class="nf-orb" aria-label="Play with pets" title="Click to play · Shift + click to dance · Drag to pin">${orb}</button>${notes}`;
    }
    sync();
  };
};
