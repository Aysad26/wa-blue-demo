// Keep the same perspective mesh visible when the browser cannot create WebGL.
export function initGridFallback(original) {
  const canvas = original.cloneNode(false);
  original.replaceWith(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.dataset.engine = 'canvas2d';
  const data = canvas.dataset, ink = data.lineColorStart || '#aeb6bd';
  const opacity = Number(data.lineOpacity) || .23;
  let width = 0, height = 0, ratio = 1, last = 0, phase = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function resize() {
    width = innerWidth; height = innerHeight; ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    paint();
  }
  function paint() {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = data.bgColorStart || '#f7f8f8'; ctx.fillRect(0, 0, width, height);
    const scroll = scrollY / Math.max(1, document.documentElement.scrollHeight - height);
    const f = height / (2 * Math.tan(Math.PI / 8)), length = Math.sqrt(260);
    const points = [];
    for (let j = 0; j <= 40; j++) {
      const row = [];
      for (let i = 0; i <= 40; i++) {
        const x = -25 + i * 1.25, z = -25 + j * 1.25 + scroll * 4;
        const y = Math.sin(Math.hypot(x, z) * .4 - phase) * .25;
        const depth = (260 - 8 * y - 14 * z) / length;
        row.push({x: width / 2 + x / depth * f, y: height / 2 - (14*y - 8*z) / length / depth * f, depth});
      }
      points.push(row);
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = Number(width <= 768 ? data.lineWidthMobile : data.lineWidth) || .44;
    function edge(a, b) {
      if (a.depth <= 1 || b.depth <= 1) return;
      ctx.globalAlpha = opacity * Math.max(0, Math.min(1, (40 - (a.depth + b.depth) / 2) / 20));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) {
      edge(points[j][i], points[j][i+1]); edge(points[j][i], points[j+1][i]); edge(points[j][i], points[j+1][i+1]);
    }
    ctx.globalAlpha = 1;
  }
  function tick(now) {
    if (!document.hidden && !reduced.matches && now - last >= 50) { phase = now / 1800; paint(); last = now; }
    requestAnimationFrame(tick);
  }
  addEventListener('resize', resize, {passive: true});
  addEventListener('scroll', () => { if (reduced.matches) paint(); }, {passive: true});
  reduced.addEventListener('change', paint);
  resize(); requestAnimationFrame(tick);
}
