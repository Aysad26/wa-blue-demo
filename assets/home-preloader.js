// Count only entry resources. The hero keeps its SVG while the particle scene loads.
export function initPagePreloader() {
  const preloader = document.getElementById('preloader');
  if (!preloader) return Promise.resolve();
  if (window.waPageReady) return window.waPageReady;
  const number = document.getElementById('preloader-num');
  const fill = document.getElementById('preloader-fill');
  const counter = preloader.querySelector('.preloader_counter');
  const percent = preloader.querySelector('.preloader_percent');
  const metrics = document.createElement('canvas').getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const started = performance.now();
  document.body.classList.add('no-scroll');
  preloader.dataset.state = 'loading';
  counter?.setAttribute('role', 'progressbar');
  counter?.setAttribute('aria-label', 'Загрузка страницы');
  counter?.setAttribute('aria-valuemin', '0');
  counter?.setAttribute('aria-valuemax', '100');

  const domReady = document.readyState === 'loading'
    ? new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, {once: true}))
    : Promise.resolve();

  async function decodeImage(image) {
    image.loading = 'eager';
    image.decoding = 'async';
    if (!image.complete) {
      await new Promise(resolve => {
        const done = () => {
          image.removeEventListener('load', done);
          image.removeEventListener('error', done);
          resolve();
        };
        image.addEventListener('load', done, {once: true});
        image.addEventListener('error', done, {once: true});
        if (image.complete) done();
      });
    }
    if (!image.naturalWidth) throw new Error('Image unavailable: ' + (image.currentSrc || image.src));
    if (image.decode) await image.decode();
  }

  async function run() {
    await domReady;
    const images = [...document.querySelectorAll('.header .logo img, .particle-fallback')];
    const fonts = document.fonts
      ? document.fonts.load('600 80px "Inter Home"', '0123456789%')
      : Promise.resolve();
    const tasks = [...images.map(decodeImage), fonts];
    let completed = 0, failures = 0;
    const total = tasks.length;
    preloader.dataset.total = String(total);
    preloader.dataset.images = String(images.length);
    const render = (value) => {
      if (number) number.textContent = String(value);
      if (fill) fill.style.transform = 'scaleX(' + value / 100 + ')';
      counter?.setAttribute('aria-valuenow', String(value));
      // Match visible glyph bottoms, not differently sized line boxes.
      if (metrics && number && percent) {
        const a = getComputedStyle(number), b = getComputedStyle(percent);
        metrics.font = a.fontWeight + ' ' + a.fontSize + ' ' + a.fontFamily;
        const digitBottom = metrics.measureText(String(value)).actualBoundingBoxDescent || 0;
        metrics.font = b.fontWeight + ' ' + b.fontSize + ' ' + b.fontFamily;
        const percentBottom = metrics.measureText('%').actualBoundingBoxDescent || 0;
        const offset = digitBottom - percentBottom;
        percent.style.transform = 'translateY(' + offset + 'px)';
        preloader.dataset.percentOffset = String(offset);
      }
    };
    render(0);
    const resizeObserver = 'ResizeObserver' in window && counter
      ? new ResizeObserver(() => render(Number(number?.textContent) || 0)) : null;
    resizeObserver?.observe(counter);
    let accepting = true;
    let deadline;
    const settled = Promise.all(tasks.map(task => Promise.resolve(task).catch(() => { failures++; }).finally(() => {
      if (!accepting) return;
      completed++;
      preloader.dataset.completed = String(completed);
      preloader.dataset.failures = String(failures);
      render(Math.min(99, Math.floor(completed / total * 100)));
    })));
    await Promise.race([settled, new Promise(resolve => { deadline = setTimeout(resolve, 960); })]);
    accepting = false;
    clearTimeout(deadline);
    // Two layout frames let decoded image sizes settle before ScrollTrigger is built.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    render(100);
    preloader.dataset.state = 'ready';
    preloader.dataset.readyAt = String(Math.round(performance.now()));
    const minHold = Math.max(0, 240 - (performance.now() - started));
    if (minHold) await new Promise(resolve => setTimeout(resolve, minHold));
    if (!reduced && preloader.animate) {
      const exit = preloader.animate(
        [{transform: 'translateY(0)'}, {transform: 'translateY(-101%)'}],
        {duration: 290, easing: 'cubic-bezier(.76,0,.24,1)', fill: 'forwards'}
      );
      await exit.finished.catch(() => {});
      preloader.style.display = 'none';
      exit.cancel();
    } else preloader.style.display = 'none';
    preloader.dataset.state = 'done';
    resizeObserver?.disconnect();
    preloader.dataset.revealedAt = String(Math.round(performance.now()));
    preloader.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    window.__waPreloaderDone = true;
    window.dispatchEvent(new Event('preloader:done'));
  }
  window.waPageReady = run();
  return window.waPageReady;
}
