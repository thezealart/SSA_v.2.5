// Hiệu ứng hạt sáng ở hero: các nét ngắn xếp thành vành khuyên, xoay chậm, nghiêng theo con trỏ.
(() => {
  const cv = document.getElementById('fx');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = ['#006BFF', '#00D9FF', '#43FFD2', '#4F7BFF', '#9DB8FF'];
  const N = 1300;
  const P = Array.from({ length: N }, () => {
    const u = Math.random();
    return {
      a: Math.random() * Math.PI * 2,
      r: 0.62 + u * u * 0.62 + Math.random() * 0.06,
      z: (Math.random() - 0.5) * 0.55 * (0.4 + u),
      sp: 0.4 + Math.random() * 0.9,
      c: Math.floor(Math.random() * COL.length)
    };
  });

  let W = 0, H = 0, dpr = 1, t = 0, running = false, raf = 0;
  let tx = 0, ty = 0, mx = 0, my = 0;

  function size() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function proj(a, r, z, cx, cy, S, rx, ry) {
    const x0 = Math.cos(a) * r, y0 = Math.sin(a) * r;
    const y1 = y0 * Math.cos(rx) - z * Math.sin(rx);
    const z1 = y0 * Math.sin(rx) + z * Math.cos(rx);
    const x2 = x0 * Math.cos(ry) + z1 * Math.sin(ry);
    const z2 = -x0 * Math.sin(ry) + z1 * Math.cos(ry);
    const f = 1 / (1.5 - z2 * 0.5);
    return [cx + x2 * S * f, cy + y1 * S * f, z2];
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    tx += (mx - tx) * 0.05;
    ty += (my - ty) * 0.05;
    const cx = W * 0.5, cy = H * 0.52, S = Math.min(W, H * 1.25) * 0.5;
    const rx = 1.05 + ty * 0.22, ry = t * 0.18 + tx * 0.35;
    const buckets = Array.from({ length: COL.length * 2 }, () => []);
    for (const p of P) {
      const a = p.a + t * p.sp * 0.25;
      const A = proj(a, p.r, p.z, cx, cy, S, rx, ry);
      const B = proj(a + 0.014, p.r, p.z, cx, cy, S, rx, ry);
      buckets[p.c * 2 + (A[2] > 0 ? 1 : 0)].push(A[0], A[1], B[0], B[1]);
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    buckets.forEach((b, i) => {
      if (!b.length) return;
      ctx.strokeStyle = COL[i >> 1];
      ctx.globalAlpha = i & 1 ? 0.95 : 0.32;
      ctx.beginPath();
      for (let k = 0; k < b.length; k += 4) {
        ctx.moveTo(b[k], b[k + 1]);
        ctx.lineTo(b[k + 2], b[k + 3]);
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  function loop() {
    if (!running) return;
    draw();
    t += 0.0042;
    raf = requestAnimationFrame(loop);
  }

  function start() {
    if (running || reduce) return;
    running = true;
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  size();
  draw();
  if ('ResizeObserver' in window) new ResizeObserver(() => { size(); draw(); }).observe(cv);
  else window.addEventListener('resize', () => { size(); draw(); });

  if (!reduce) {
    const hero = cv.parentElement;
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? start() : stop())), { threshold: 0.02 }).observe(hero);
    } else {
      start();
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }
})();
