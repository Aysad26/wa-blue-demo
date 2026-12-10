(() => {
  if (!('IntersectionObserver' in window)) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const allowed = () => !reduce.matches && !connection?.saveData;
  const prefix = '/wa-blue-demo/assets/project-preview/';

  for (const card of document.querySelectorAll('[data-project-preview]')) {
    const video = card.querySelector('video[data-src]');
    const toggle = card.querySelector('.wa-preview-toggle');
    if (!video || !toggle) continue;
    const title = card.dataset.previewName || 'ЦНИИМФ';
    let visible = false, paused = false, failed = false, fallbackTried = false;
    let awaitingGesture = false;

    function label() {
      const stopped = paused || awaitingGesture;
      toggle.toggleAttribute('data-paused',stopped);
      toggle.setAttribute('aria-label',`${stopped ? 'Воспроизвести' : 'Приостановить'} видео ${title}`);
    }
    function fail() {
      const fallback = video.dataset.fallback;
      if (fallback && !fallbackTried && allowed()) {
        fallbackTried = true;
        video.src = fallback;
        sync();
      } else {
        failed = true;
        sync();
      }
    }
    function sync() {
      if (!allowed() || failed) {
        video.pause();
        card.removeAttribute('data-video-ready');
        card.removeAttribute('data-preview-moving');
        toggle.hidden = true;
        return;
      }
      if (!visible || document.hidden || paused || awaitingGesture) {
        video.pause();
        card.removeAttribute('data-preview-moving');
        return;
      }
      if (!video.hasAttribute('src')) {
        video.muted = true;
        if (video.dataset.fallback && !video.canPlayType('video/webm; codecs="vp9"')) {
          fallbackTried = true;
          video.src = video.dataset.fallback;
        } else video.src = video.dataset.src;
      }
      if (video.paused) video.play().catch(error => {
        if (error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') {
          awaitingGesture = true;
          label();
          toggle.hidden = false;
        } else if (error.name === 'NotSupportedError') {
          if (!video.error) fail();
        }
      });
    }

    video.addEventListener('playing', () => {
      if (failed || !allowed() || !visible || document.hidden || paused) return;
      card.setAttribute('data-video-ready','');
      card.setAttribute('data-preview-moving','');
      toggle.hidden = false;
    });
    video.addEventListener('pause', () => card.removeAttribute('data-preview-moving'));
    video.addEventListener('error', fail);
    toggle.addEventListener('click', () => {
      if (awaitingGesture) awaitingGesture = false;
      else paused = !paused;
      label(); sync();
    });
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .4;
      sync();
    },{threshold:.4}).observe(video.parentElement);
    document.addEventListener('visibilitychange',sync);
    reduce.addEventListener?.('change',sync);
    connection?.addEventListener?.('change',sync);
  }

  const water = [...document.querySelectorAll('[data-preview-orbit]')];
  if (!water.length) return;
  const near = new Set();
  const decoded = new WeakSet();
  const angles = new WeakMap();
  let raf = 0;
  let previousFrame;
  function sample(now) {
    raf = 0;
    if (!allowed() || document.hidden) {
      previousFrame = undefined;
      return;
    }

    const height = document.documentElement.clientHeight;
    const elapsed = previousFrame === undefined ? 1000 / 60 : Math.min(50, now - previousFrame);
    const response = 1 - Math.exp(-elapsed / 78);
    const readings = [];
    let settling = false;
    for (const visual of near) {
      if (!decoded.has(visual)) continue;
      const bounds = visual.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (height - bounds.top) / (height + bounds.height)));
      const eased = progress * progress * (3 - 2 * progress);
      const target = -76 + 156 * eased;
      const current = angles.get(visual) ?? target;
      const angle = Math.abs(target - current) < .1 ? target : current + (target - current) * response;
      angles.set(visual, angle);
      settling ||= angle !== target;
      const perspective = .96 + .018 * Math.sin(angle * Math.PI / 180);
      readings.push([visual, angle, perspective]);
    }

    for (const [visual, angle, perspective] of readings) {
      visual.style.setProperty('--water-angle', angle.toFixed(2) + 'deg');
      visual.style.setProperty('--water-perspective', perspective.toFixed(4));
      if (!visual.hasAttribute('data-orbit-ready')) visual.setAttribute('data-orbit-ready', '');
    }
    previousFrame = settling ? now : undefined;
    if (settling) queue();
  }
  function queue() {
    if (!raf && near.size && allowed() && !document.hidden) raf = requestAnimationFrame(sample);
  }
  const ready = new WeakMap();
  async function prepare(visual) {
    if (ready.has(visual)) return ready.get(visual);
    const promise = (async () => {
      try {
        const items = [...visual.querySelectorAll('[data-water-layer]')];
        await Promise.all(items.map(img => {
          if (!img.getAttribute('src')) img.src = prefix + 'voda/' + img.dataset.waterLayer;
          if (img.decode) return img.decode();
          return new Promise((resolve,reject) => {
            if (img.complete) return img.naturalWidth ? resolve() : reject();
            img.addEventListener('load',resolve,{once:true});
            img.addEventListener('error',reject,{once:true});
          });
        }));
        return items.length === 2 && items.every(img => img.naturalWidth > 0);
      } catch { return false; }
    })();
    ready.set(visual,promise);
    return promise;
  }
  async function visualSync(visual) {
    if (!allowed()) {
      visual.removeAttribute('data-orbit-ready');
      angles.delete(visual);
      return;
    }
    if (near.has(visual) && await prepare(visual) && near.has(visual) && allowed()) {
      decoded.add(visual);
      queue();
    }
  }
  const observe = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        near.add(entry.target);
        visualSync(entry.target);
      } else {
        near.delete(entry.target);
        angles.delete(entry.target);
      }
    }
    queue();
  },{rootMargin:'140px 0px'});
  for (const visual of water) observe.observe(visual);
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue,{passive:true});
  document.addEventListener('visibilitychange',queue);
  const syncWater = () => { for (const visual of water) visualSync(visual); };
  reduce.addEventListener?.('change',syncWater);
  connection?.addEventListener?.('change',syncWater);
})();
