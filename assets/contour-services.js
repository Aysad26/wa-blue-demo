// Blue cards scatter on hover/touch; service heroes assemble on reveal only. Slider art stays static.
// Live square geometry: no raster crossfade, no decorative particle overlay.
const NS = 'http://www.w3.org/2000/svg';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sourceCache = new Map(), controllers = [];
let pageReady = !document.getElementById('preloader') || document.getElementById('preloader').dataset.state === 'done';
const fract = n => n - Math.floor(n);
const noise = n => fract(Math.sin(n * 12.9898 + 78.233) * 43758.5453);

function readSquares(url) {
  if (!sourceCache.has(url)) sourceCache.set(url, fetch(url).then(async response => {
    if (!response.ok) throw new Error('SVG ' + response.status);
    const xml = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
    if (xml.querySelector('parsererror')) throw new Error('Invalid SVG');
    const points = [...xml.querySelectorAll('rect')].map((node, i) => {
      const x = Number(node.getAttribute('x')), y = Number(node.getAttribute('y'));
      const w = Number(node.getAttribute('width')), h = Number(node.getAttribute('height'));
      const angle = Math.atan2(y - 300, x - 400) + (noise(i + 37) - .5) * 1.8;
      const distance = 95 + noise(i + 100) * 240;
      return {x, y, w, h, shape: 'h'+w+'v'+h+'h-'+w+'z', fill: node.getAttribute('fill') || '#355f84', opacity: Number(node.getAttribute('opacity') || 1),
        dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance * .8,
        delay: noise(i + 200) * .17, bend: (noise(i + 400) - .5) * 65};
    }).filter(p => [p.x,p.y,p.w,p.h].every(Number.isFinite) && p.w > 0 && p.w < 8);
    if (!points.length || points.length > 25000) throw new Error('Invalid particle count');
    return points;
  }));
  return sourceCache.get(url);
}

function mount(host) {
  const viewport = host.querySelector('.contour-viewport') || host.querySelector('.particle-card-viewport');
  if (!viewport) return;
  const link = host.matches('a[href]');
  const introOnly = host.dataset.particleMode === 'intro';
  const quietIntro = host.dataset.introTempo === 'quiet';
  let points, groups, svg, loading, ready = false, visible = false, revealed = false;
  let progress = 0, tween = null, armed = false, hovered = false, down, timer;
  const hint = document.createElement('span');
  hint.className = 'contour-hint'; hint.hidden = true;
  hint.textContent = 'Открыть услугу'; hint.setAttribute('aria-hidden', 'true');
  if (link) host.append(hint);
  host.dataset.contourState = 'fallback';

  function paint(value) {
    const paintStart = performance.now();
    const t = Math.max(0, Math.min(1, value));
    const batch = groups.map(() => []);
    for (const p of points) {
      // Each square has its own displacement and phase, while paths batch paint work.
      const u = t === 0 || t === 1 ? t : Math.max(0, Math.min(1, (t - p.delay) / (1 - p.delay)));
      const bend = Math.sin(Math.PI * u) * p.bend;
      const x = p.x + p.dx * u + bend, y = p.y + p.dy * u - bend * .35;
      batch[p.group].push('M'+(Math.round(x*10)/10)+' '+(Math.round(y*10)/10)+p.shape);
    }
    groups.forEach((g, i) => g.node.setAttribute('d', batch[i].join('')));
    svg.style.opacity = String(1 - t * .54);
    host.dataset.contourProgress = t.toFixed(3);
    progress = t;
    host.dataset.contourPaintMs = (performance.now() - paintStart).toFixed(2);
  }

  async function load() {
    if (loading) return loading;
    host.querySelector('img')?.setAttribute('loading', 'eager');
    loading = readSquares(host.dataset.contourSrc).then(source => {
      points = source.map(p => ({...p})); groups = [];
      const index = new Map();
      svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 800 600'); svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false'); svg.setAttribute('class', 'contour-svg');
      for (const p of points) {
        const key = p.fill + ':' + p.opacity;
        if (!index.has(key)) {
          const node = document.createElementNS(NS, 'path');
          node.setAttribute('fill', p.fill); node.setAttribute('opacity', String(p.opacity));
          svg.append(node); index.set(key, groups.length); groups.push({node});
        }
        p.group = index.get(key);
      }
      paint(0); viewport.append(svg);
      ready = true; host.dataset.liveParticles = 'ready';
      host.dataset.contourCount = String(points.length);
      host.dataset.contourRenderer = 'svg-squares'; host.dataset.contourState = 'assembled';
      reveal();
    }).catch(error => {
      host.dataset.contourState = 'fallback';
      console.warn('Contour illustration:', error);
    });
    return loading;
  }

  function transition(to, duration = 1500, intro = false) {
    if (!ready) return;
    if (reduced.matches || !visible) {
      tween = null; paint(0); host.dataset.contourState = 'assembled'; active.delete(controller); return;
    }
    tween = {from: progress, to, start: null, duration, intro};
    host.dataset.contourState = intro ? 'assembling' : to ? 'scattering' : 'assembling';
    active.add(controller); schedule();
  }

  function reveal() {
    if (!ready || !visible || !pageReady || revealed || hovered || armed || reduced.matches || document.hidden) return;
    revealed = true;
    // In the entry hero, maintain the silhouette throughout the single reveal.
    paint(quietIntro ? .27 : 1);
    transition(0, quietIntro ? 740 : introOnly ? 1900 : 2150, true);
  }
  function reset(immediate = false) {
    clearTimeout(timer); armed = false; hint.hidden = true;
    if (!ready) return;
    if (immediate) { tween = null; active.delete(controller); paint(0); host.dataset.contourState = 'assembled'; }
    else transition(0, 1550);
  }
  function scatter() {
    if (reduced.matches) return;
    revealed = true;
    load().then(() => { if (visible && (hovered || armed)) transition(1, 900); });
  }
  const controller = {
    host, load, reveal,
    enter() { visible = true; load().then(reveal); },
    leave() { visible = false; if (!quietIntro) revealed = false; hovered = false; reset(true); },
    dismiss() { if (armed || hovered) {hovered = false; reset();} },
    reset,
    tick(now) {
      if (!tween || !visible || document.hidden) { active.delete(controller); return; }
      if (tween.start === null) tween.start = now;
      const t = Math.min(1, (now - tween.start) / tween.duration);
      const eased = tween.to ? 1 - Math.pow(1 - t, 3) : t*t*(3-2*t);
      paint(tween.from + (tween.to - tween.from) * eased);
      if (t === 1) {
        const isIntro = tween.intro, to = tween.to; tween = null; active.delete(controller);
        host.dataset.contourState = to ? 'scattered' : 'assembled';
        if (isIntro) host.dataset.contourReveals = String(Number(host.dataset.contourReveals || 0) + 1);
      }
    }
  };
  if (!introOnly) {
  host.addEventListener('pointerenter', event => {if (event.pointerType !== 'touch') {hovered = true; scatter();}});
  host.addEventListener('pointerleave', event => {if (event.pointerType !== 'touch') {hovered = false; reset();}});
  host.addEventListener('focusin', () => {if (host.matches(':focus-visible')) {hovered = true; scatter();}});
  host.addEventListener('focusout', () => {hovered = false; reset();});
  host.addEventListener('pointerdown', event => {down = {x:event.clientX,y:event.clientY,touch:event.pointerType === 'touch',moved:false};}, {passive:true});
  host.addEventListener('pointermove', event => {if (down && Math.hypot(event.clientX-down.x,event.clientY-down.y)>10) down.moved=true;}, {passive:true});
  host.addEventListener('pointercancel', () => {down = null; reset();});
  host.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || reduced.matches) return;
    if (down?.moved) {if (down.touch) event.preventDefault(); down=null; return;}
    const touch = event.pointerType === 'touch' || down?.touch;
    down=null;
    if (link && (!touch || armed || event.detail===0 || !ready)) return;
    if (!link || touch) {
      if (link) event.preventDefault();
      controllers.forEach(c => {if(c !== controller)c.dismiss();});
      armed = true; revealed = true; hint.hidden = !link;
      scatter(); clearTimeout(timer); timer = setTimeout(() => reset(), link ? 3400 : 2400);
    }
  });
  if (!link) host.addEventListener('keydown', event => {if (event.key==='Enter'||event.key===' ') {event.preventDefault();host.click();}});
  }
  controllers.push(controller); return controller;
}

const active = new Set();
let raf = 0, lastFrame = 0;
function schedule() { if (!raf) raf = requestAnimationFrame(tick); }
function tick(now) {
  raf = 0;
  // Idle illustrations cost no animation frames. Mobile/touch screens use 30 fps.
  const interval = 1000/30;
  if (now - lastFrame >= interval) { active.forEach(c => c.tick(now)); lastFrame = now; }
  if (active.size) schedule();
}
const preload = new IntersectionObserver(entries => {for (const e of entries)if(e.isIntersecting)controllers.find(c=>c.host===e.target)?.load();}, {rootMargin:'300px'});
const observer = new IntersectionObserver(entries => {
  for (const e of entries) {
    const c = controllers.find(c=>c.host===e.target);
    if (!e.isIntersecting) c?.leave(); else if(e.intersectionRatio>=.3)c?.enter();
  }
}, {threshold:[0,.3]});
for (const host of document.querySelectorAll('.contour-card[data-contour-src],.contour-art--hero[data-particle-mode="intro"]')) {
  const controller = mount(host);
  if(controller) {preload.observe(host);observer.observe(host);}
}
window.addEventListener('preloader:done', () => {pageReady=true;controllers.forEach(c=>c.reveal());}, {once:true});
document.addEventListener('pointerdown', event => {if(!event.target.closest('[data-contour-src]'))controllers.forEach(c=>c.dismiss());}, {passive:true});
document.addEventListener('visibilitychange', () => {
  if(document.hidden)controllers.forEach(c=>c.reset(true));else controllers.forEach(c=>c.reveal());
});
reduced.addEventListener('change', () => controllers.forEach(c=>c.reset(true)));
