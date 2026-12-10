import {createScanHero} from './particle-scene/scan.js?v=entry-1';

const target = document.getElementById('particle-hero');
if (target) {
  const stage = target.closest('.particle-stage');
  const scanTrigger = stage?.querySelector('.particle-scan-trigger');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const input = {x: 0, y: 0, active: false, dragging: false, pressed: false};
  let scene, raf = 0, last = 0, elapsed = 0, visible = true, running = false;
  let pointerId = null, startX = 0, startY = 0, releaseAfterFrame = false;
  const preloader = document.getElementById('preloader');
  let introReady = !preloader || getComputedStyle(preloader).display === 'none';
  const dimensions = () => {
    if (!scene) return;
    const box = target.getBoundingClientRect();
    if (box.width && box.height) scene.resize(box.width, box.height);
  };
  function tick(now) {
    if (!running || !scene) return;
    if (!target.dataset.introStartedAt) target.dataset.introStartedAt = String(Math.round(performance.now()));
    const dt = last ? Math.min((now - last) / 1000, .05) : 0;
    last = now;
    elapsed += dt;
    scene.frame(elapsed, dt, input);
    // Preserve a quick tap until the scene has processed at least one frame.
    if (releaseAfterFrame) {
      input.pressed = false;
      input.dragging = false;
      releaseAfterFrame = false;
    }
    if (media.matches || elapsed >= .37) stage?.classList.add('is-ready');
    if (!media.matches) raf = requestAnimationFrame(tick);
  }
  function sync() {
    const shouldRun = Boolean(scene) && introReady && visible && !document.hidden;
    if (!shouldRun) { running = false; cancelAnimationFrame(raf); last = 0; return; }
    if (!running) { running = true; last = 0; raf = requestAnimationFrame(tick); }
  }
  const move = event => {
    const box = target.getBoundingClientRect();
    input.x = Math.max(-1, Math.min(1, (event.clientX - box.left) / box.width * 2 - 1));
    input.y = Math.max(-1, Math.min(1, (event.clientY - box.top) / box.height * 2 - 1));
    input.active = true;
  };
  const exit = () => {
    pointerId = null;
    input.active = false;
    input.dragging = false;
    input.pressed = false;
    releaseAfterFrame = false;
  };
  target.addEventListener('pointermove', event => {
    move(event);
    if (event.pointerId === pointerId && input.pressed &&
        Math.hypot(event.clientX - startX, event.clientY - startY) > 6) {
      input.dragging = true;
    }
  }, {passive: true});
  target.addEventListener('pointerenter', move, {passive: true});
  target.addEventListener('pointerleave', () => { if (pointerId === null) input.active = false; }, {passive: true});
  target.addEventListener('pointerdown', event => {
    if (pointerId !== null) return;
    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    releaseAfterFrame = false;
    move(event);
    input.pressed = true;
    input.pressX = input.x;
    if (stage) stage.dataset.scanUsed = 'true';
    target.setPointerCapture?.(pointerId);
  }, {passive: true});
  target.addEventListener('pointerup', event => {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    releaseAfterFrame = true;
    if (event.pointerType === 'touch') input.active = false;
  }, {passive: true});
  target.addEventListener('pointercancel', exit, {passive: true});
  scanTrigger?.addEventListener('click', () => {
    if (media.matches) return;
    if (stage) stage.dataset.scanUsed = 'true';
    input.x = .68;
    input.y = 0;
    input.pressX = .68;
    input.active = false;
    input.pressed = true;
    releaseAfterFrame = true;
    sync();
  });
  const updateMotion = () => {
    cancelAnimationFrame(raf); running = false; last = 0; exit();
    if (media.matches) stage?.classList.remove('is-ready');
    scene?.setReduced(media.matches);
    if (!media.matches && scene) elapsed = Math.max(elapsed, 1.24);
    sync();
  };
  media.addEventListener?.('change', updateMotion);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('preloader:done', () => { introReady = true; sync(); }, {once: true});
  if (preloader && !introReady) {
    const observer = new MutationObserver(() => {
      if (getComputedStyle(preloader).display === 'none') { introReady = true; observer.disconnect(); sync(); }
    });
    observer.observe(preloader, {attributes: true, attributeFilter: ['style']});
  }
  createScanHero({el: target, reduced: media.matches, theme: 'dark'}).then(created => {
    scene = created;
    scene.setReduced(media.matches);
    dimensions();
    if ('ResizeObserver' in window) new ResizeObserver(dimensions).observe(target);
    else window.addEventListener('resize', dimensions, {passive: true});
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }, {rootMargin: '120px'}).observe(target);
    }
    sync();
    target.dataset.particleReady = 'true';
  }).catch(error => {
    target.dataset.particleError = 'true';
    console.error('Не удалось загрузить анимацию знака:', error);
  });
}
