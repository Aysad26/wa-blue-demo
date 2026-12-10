// The normal image is the safe default. Finite SVG overlays imitate scatter/reveal.
const cards = [...document.querySelectorAll('.service-card--particles')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const controllers = [];
const preloader = document.getElementById('preloader');
let pageReady = !preloader || getComputedStyle(preloader).display === 'none';

function mount(card) {
  const image = card.querySelector('img.service-card_img');
  const viewport = card.querySelector('.particle-card-viewport');
  if (!image || !viewport) return;

  // Use untransformed card dimensions rather than container units or paint containment.
  function layout() {
    const width = card.clientWidth, height = card.clientHeight;
    const unit = Math.max(width, height);
    const style = getComputedStyle(card);
    const factor = parseFloat(style.getPropertyValue('--card-art-width')) || .90;
    const top = parseFloat(style.getPropertyValue('--card-art-top')) || -.84;
    const offset = parseFloat(style.getPropertyValue('--card-art-offset')) || 0;
    viewport.style.setProperty('--card-image-width', unit * factor + 'px');
    viewport.style.setProperty('--card-image-top', height + unit * top + 'px');
    viewport.style.setProperty('--card-image-left', width / 2 + unit * offset + 'px');
  }
  if (!card.classList.contains('service-card--raster')) {
    layout();
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(card);
    else window.addEventListener('resize', layout, {passive: true});
  }

  let loading, flights = [], ready = false, scattered = false, armed = false, hovered = false;
  let timer = 0, pointer = '', downX = 0, downY = 0, moved = false;
  let inView = false, revealed = false, revealAnimation, revealEpoch = 0;
  const animations = new Map();
  const title = card.querySelector('.service-card_title')?.textContent.trim() || '';
  const hint = document.createElement('span');
  hint.className = 'particle-card-hint';
  hint.textContent = 'Открыть услугу ↗';
  hint.hidden = true;
  hint.setAttribute('aria-hidden', 'true');
  card.append(hint);
  card.dataset.particleState = 'loading';

  function cancelReveal() {
    revealEpoch++;
    revealAnimation?.cancel();
    revealAnimation = null;
    if (card.dataset.particleState === 'assembling') card.dataset.particleState = 'assembled';
  }

  function animate(open, immediate = false, assembling = false) {
    if (!ready) return;
    scattered = open;
    card.dataset.particleState = open ? 'scattered' : 'assembled';
    const frames = flights.map(node => {
      const current = getComputedStyle(node);
      return {node, from: {transform: current.transform, opacity: current.opacity}};
    });
    for (const {node, from} of frames) {
      animations.get(node)?.cancel();
      const target = open
        ? {transform: 'translate(' + node.dataset.dx + 'px, ' + node.dataset.dy + 'px)', opacity: node.dataset.fade}
        : {transform: 'translate(0px, 0px)', opacity: '0'};
      node.style.transform = target.transform;
      node.style.opacity = target.opacity;
      if (immediate || reduced.matches) { animations.delete(node); continue; }
      const animation = node.animate([from, target], {
        duration: open ? 820 : assembling ? 2000 : 1200,
        delay: open ? Number(node.dataset.delay) : 0,
        easing: open ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.22,1,.36,1)',
        fill: 'backwards'
      });
      animations.set(node, animation);
      animation.onfinish = () => {
        if (animations.get(node) === animation) animations.delete(node);
        animation.cancel();
      };
    }
  }

  function reset(immediate = false) {
    clearTimeout(timer);
    pointer = '';
    cancelReveal();
    armed = false;
    hint.hidden = true;
    card.setAttribute('aria-label', title);
    if (scattered || immediate) animate(false, immediate);
  }

  async function load() {
    // Prepare actual pixels before the native lazy loader can defer a contained image.
    image.loading = 'eager';
    if (loading) return loading;
    loading = (async () => {
      const response = await fetch(card.dataset.burstSrc);
      if (!response.ok) throw new Error('Burst overlay loading failed');
      const parsed = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
      const source = parsed.documentElement;
      if (source.localName !== 'svg' || source.querySelector('parsererror')) throw new Error('Invalid burst overlay');
      source.querySelectorAll('script,foreignObject,image').forEach(node => node.remove());
      const svg = document.importNode(source, true);
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.setAttribute('class', 'particle-card-burst');
      viewport.append(svg);
      flights = [...svg.querySelectorAll('.particle-flight')];
      ready = true;
      card.dataset.particleState = 'assembled';
      card.dataset.particleCount = svg.dataset.particleCount;
    })().catch(error => {
      cancelReveal();
      card.dataset.particleState = 'fallback';
      console.warn('Card burst:', error);
    });
    return loading;
  }

  async function reveal() {
    if (revealed || !inView || !pageReady || hovered || armed || document.hidden || reduced.matches) return;
    const epoch = ++revealEpoch;
    await load();
    try { await image.decode(); } catch { return; }
    if (epoch !== revealEpoch || revealed || !inView || hovered || armed || document.hidden || reduced.matches || !ready) return;
    revealed = true;
    // Set the same outward positions as hover, then run the return into the object.
    animate(true, true);
    animate(false, false, true);
    card.dataset.particleState = 'assembling';
    revealAnimation = image.animate([
      {opacity: .08, transform: 'translateX(-50%) scale(1.025)', offset: 0},
      {opacity: .30, transform: 'translateX(-50%) scale(1.012)', offset: .40},
      {opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 1}
    ], {duration: 2100, easing: 'cubic-bezier(.4,0,.2,1)' });
    const current = revealAnimation;
    current.onfinish = () => {
      if (revealAnimation !== current) return;
      revealAnimation = null;
      current.cancel();
      card.dataset.particleState = 'assembled';
      card.dataset.revealCount = String(Number(card.dataset.revealCount || 0) + 1);
    };
  }

  function enter() {
    inView = true;
    reveal();
  }

  function leave() {
    inView = false;
    revealed = false;
    hovered = false;
    reset(true);
  }

  function scatterFromInteraction() {
    cancelReveal();
    revealed = true;
    load().then(() => { if (hovered && !reduced.matches) animate(true); });
  }

  card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || reduced.matches) return;
    hovered = true;
    scatterFromInteraction();
  });
  card.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch' && hovered) { hovered = false; reset(); }
  });
  card.addEventListener('focusin', () => {
    if (card.matches(':focus-visible') && !reduced.matches) {
      hovered = true;
      scatterFromInteraction();
    }
  });
  card.addEventListener('focusout', () => { hovered = false; reset(); });
  card.addEventListener('pointerdown', event => {
    pointer = event.pointerType;
    downX = event.clientX; downY = event.clientY; moved = false;
  }, {passive: true});
  card.addEventListener('pointermove', event => {
    if (pointer === 'touch' && Math.hypot(event.clientX - downX, event.clientY - downY) > 10) moved = true;
  }, {passive: true});
  card.addEventListener('pointercancel', () => reset());
  card.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.detail === 0) return;
    if (event.pointerType !== 'touch' && pointer !== 'touch') return;
    if (moved) { event.preventDefault(); return; }
    if (!ready || reduced.matches || armed) return;
    event.preventDefault();
    for (const controller of controllers) if (controller.card !== card) controller.dismiss();
    cancelReveal();
    revealed = true;
    armed = true;
    hint.hidden = false;
    card.setAttribute('aria-label', title + '. Нажмите ещё раз, чтобы открыть услугу.');
    animate(true);
    timer = setTimeout(() => reset(), 4200);
  });

  function dismiss() {
    if (armed || hovered) { hovered = false; reset(); }
  }
  const controller = {card, load, reset, reveal, enter, leave, dismiss};
  controllers.push(controller);
  return controller;
}

const preloadObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) controllers.find(item => item.card === entry.target)?.load();
  }
}, {rootMargin: '250px'}) : null;

const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    const controller = controllers.find(item => item.card === entry.target);
    if (!entry.isIntersecting) controller?.leave();
    else if (entry.intersectionRatio >= .45) controller?.enter();
  }
}, {threshold: [0, .45]}) : null;

for (const card of cards) {
  const controller = mount(card);
  if (!controller) continue;
  if (preloadObserver) preloadObserver.observe(card);
  else controller.load();
  revealObserver?.observe(card);
}

window.addEventListener('preloader:done', () => {
  pageReady = true;
  controllers.forEach(item => item.reveal());
}, {once: true});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.service-card--particles')) controllers.forEach(item => item.dismiss());
}, {passive: true});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) controllers.forEach(item => item.reset(true));
  else controllers.forEach(item => item.reveal());
});
reduced.addEventListener('change', () => {
  controllers.forEach(item => item.reset(true));
  if (!reduced.matches) controllers.forEach(item => item.reveal());
});
