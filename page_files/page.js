/* Pictures open over the page. Close: button, Esc, a click beside the picture, or "back" in the browser. Without JavaScript the links simply open the files. */
(() => {
  const box = document.querySelector('dialog'), stage = box.querySelector('.stage'), img = stage.querySelector('img');
  const $ = (s) => box.querySelector(s);
  let list = [], at = 0, from = null;
  const show = (i) => {
    at = (i + list.length) % list.length;
    const a = list[at], full = new Image();
    const small = a.querySelector('img'); img.src = small.currentSrc || small.src;               // the small one at once, the full file when it is here
    img.alt = a.dataset.cap; img.width = a.dataset.w; img.height = a.dataset.h;
    full.onload = () => { if (list[at] === a) img.src = full.src; };
    full.src = a.href;
    $('output').textContent = `${at + 1} / ${list.length}`;
    $('.cap').textContent = a.dataset.cap;
    $('.save').href = a.href;
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-cap]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    list = [...a.parentElement.closest('.shots,.arts,figure').querySelectorAll('a[data-cap]')]; from = a;
    show(list.indexOf(a)); $('.prev').hidden = $('.next').hidden = list.length < 2; box.showModal(); document.body.classList.add('locked');
    history.pushState({ picture: 1 }, '');
  });
  const leave = () => { document.body.classList.remove('locked'); if (box.open) box.close(); from?.focus({ preventScroll: true }); };
  const close = () => (history.state?.picture ? history.back() : leave());
  addEventListener('popstate', leave);
  if (history.state?.picture) history.replaceState(null, '');
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  $('.close').onclick = close;
  $('.prev').onclick = () => show(at - 1);
  $('.next').onclick = () => show(at + 1);
  stage.addEventListener('click', (e) => { if (!e.target.closest('button')) close(); });
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
  let x0 = null;
  stage.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  stage.addEventListener('touchend', (e) => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) show(at + (d < 0 ? 1 : -1)); });
})();

/* Pictures of the trailers are loaded shortly before they are seen. */
(() => {
  const near = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.poster = e.target.dataset.poster; near.unobserve(e.target); } }, { rootMargin: '600px' });
  document.querySelectorAll('video[data-poster]').forEach((v) => near.observe(v));
})();

/* The year in the footer: the page needs no new build on 1 January. */
document.querySelectorAll('[data-year]').forEach((e) => { e.textContent = Math.max(+e.textContent, new Date().getFullYear()); });

/* The sound of the strings: open strings of a real electric guitar, quiet. A browser allows sound only after the first click, tap or key on the page, and the files are loaded only then. */
const ring = (() => {
  const Ctx = window.AudioContext || window.webkitAudioContext, notes = {}, last = {}; let ctx;
  const wake = () => {
    if (!Ctx) return;
    if (!ctx) {
      ctx = new Ctx();
      for (const { dataset: { note } } of document.querySelectorAll('.string')) notes[note] = fetch(`page_files/string_${note}.mp3`).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).catch(() => null);
    }
    if (ctx.state !== 'running') ctx.resume();
  };
  for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
  return async (note, x, power) => {
    if (!ctx || [...document.querySelectorAll('video')].some((v) => !v.paused)) return;          // never into a trailer
    const asked = performance.now(), buffer = await notes[note];
    if (!buffer || performance.now() - asked > 600) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain(), t = ctx.currentTime;
    src.buffer = buffer; gain.gain.value = .02 * power;
    last[note]?.gain.setTargetAtTime(0, t, .02);                                                  // a string sounds once at a time
    last[note] = gain; src.connect(gain);
    if (ctx.createStereoPanner) { const pan = ctx.createStereoPanner(); pan.pan.value = (x - .5) * .6; gain.connect(pan).connect(ctx.destination); } else gain.connect(ctx.destination);
    src.start();
  };
})();

/* The strings above the sections: they swing when the pointer crosses them slowly, and once softly when they come into view. */
(() => {
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Only a slow pointer touches the strings: whoever just moves the mouse over the page hears and sees nothing. Speed of the last 80 ms, pixels per millisecond.
  const SLOW = .35; let trail = [];
  const speed = () => { const a = trail[0], b = trail.at(-1); return trail.length > 1 && b.t > a.t ? Math.hypot(b.x - a.x, b.y - a.y) / (b.t - a.t) : 0; };
  addEventListener('pointermove', (e) => { trail = [...trail.filter((p) => e.timeStamp - p.t < 80), { x: e.clientX, y: e.clientY, t: e.timeStamp }]; }, { capture: true, passive: true });
  for (const svg of document.querySelectorAll('.string svg')) {
    const box = svg.parentElement, paths = svg.querySelectorAll('path'), W = 1000, M = 28;
    const line = (d) => { for (const p of paths) p.setAttribute('d', d); };
    let amp = 0, where = .5, t0 = 0, run = 0, side = 0;
    const draw = (now) => {
      const t = (now - t0) / 1000, a = amp * Math.exp(-2.6 * t);
      let d = `M0 ${M}`;
      for (let i = 1; i <= 50; i++) {
        const x = i / 50; let y = 0;
        for (const n of [1, 2, 3]) y += Math.sin(n * Math.PI * x) * Math.sin(n * Math.PI * where) / (n * n) * Math.cos(t * 34 * n);
        d += `L${x * W} ${(M + a * y).toFixed(2)}`;
      }
      if (a < .25) { line(`M0 ${M}H${W}`); box.classList.remove('hit'); run = 0; return; }
      if (t > .25) box.classList.remove('hit');
      line(d); run = requestAnimationFrame(draw);
    };
    const pluck = (x, power, light = true) => { if (still) return; where = Math.min(.92, Math.max(.08, x)); amp = power; t0 = performance.now(); if (light) box.classList.add('hit'); if (!run) run = requestAnimationFrame(draw); };
    const hit = (x, power) => { pluck(x, power); ring(box.dataset.note, x, power); };
    svg.addEventListener('click', (e) => { const r = svg.getBoundingClientRect(); hit((e.clientX - r.left) / r.width, 14); });
    svg.addEventListener('pointerenter', () => { side = 0; });
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect(), now = Math.sign(e.clientY - r.top - r.height / 2);
      if (side && now && now !== side && speed() < SLOW) hit((e.clientX - r.left) / r.width, 11 + speed() * 20);
      if (now) side = now;
    });
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); pluck(.3, 5, false); } }, { rootMargin: '0px 0px -15% 0px' }).observe(svg);
  }
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.hash === '#' + e.target.id)); }, { rootMargin: '-30% 0px -60% 0px' });
  document.querySelectorAll('section[id]').forEach((s) => seen.observe(s));
})();
