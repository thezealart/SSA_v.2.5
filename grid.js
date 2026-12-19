// Nền lưới phản ứng với con trỏ: các đường lưới cong nhẹ và sáng lên quanh con trỏ.
// Chỉ vẽ khi cần (con trỏ đang di chuyển), tự tắt khi người dùng bật "giảm chuyển động".
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const root = document.documentElement;
  const NB = 5;

  // Màu lưới của trang lấy từ biến CSS nên tự đổi theo giao diện sáng/tối
  const pageColor = () => {
    const s = getComputedStyle(root), n = k => parseFloat(s.getPropertyValue(k));
    const rgb = (s.getPropertyValue('--grid-rgb') || '').split(',').map(parseFloat);
    return {
      rgb: rgb.length === 3 && rgb.every(v => !isNaN(v)) ? rgb : [0, 217, 255],
      base: n('--grid-a') || 0.06, peak: n('--grid-peak') || 0.4, glow: n('--grid-glow') || 0.1
    };
  };

  function makeGrid(cv, conf) {
    if (!cv) return;
    const ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) return;
    const gap = conf.gap, step = gap / 2, R = conf.radius, PULL = conf.pull;
    const lines = Array.from({ length: NB }, () => []), dots = Array.from({ length: NB }, () => []);
    let W = 0, H = 0, px = 0, py = 0, tx = 0, ty = 0, lastMove = -1e9, raf = 0, running = false, visible = true, last = 0, ready = false;
    let col = conf.color();
    let ox = 0, oy = 0, oe = 0;

    function size() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!ready) { px = tx = W * 0.5; py = ty = H * 0.42; ready = true; }
    }
    // Độ lệch và độ sáng của một điểm lưới theo khoảng cách tới con trỏ
    function pt(x, y) {
      const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
      if (d2 >= R * R) { ox = 0; oy = 0; oe = 0; return; }
      const d = Math.sqrt(d2) || 1, f = 1 - d / R, e = f * f * (3 - 2 * f);
      const k = e * PULL / (d + 28); ox = dx * k; oy = dy * k; oe = e;
    }
    const bk = e => Math.min(NB - 1, Math.floor(e * NB));

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const [r, g, b] = col.rgb;
      // Quầng sáng mềm quanh con trỏ (nhiều điểm dừng để không bị vệt)
      const gr = ctx.createRadialGradient(px, py, 0, px, py, R * 1.4);
      for (let i = 0; i <= 10; i++) { const t = i / 10, s = 1 - (3 * t * t - 2 * t * t * t); gr.addColorStop(t, `rgba(${r},${g},${b},${(col.glow * s).toFixed(4)})`); }
      ctx.fillStyle = gr;
      ctx.fillRect(px - R * 1.5, py - R * 1.5, R * 3, R * 3);

      lines.forEach(a => { a.length = 0; }); dots.forEach(a => { a.length = 0; });
      const cols = Math.ceil(W / gap) + 1, rows = Math.ceil(H / gap) + 1;
      for (let i = 0; i <= cols; i++) {
        const x = i * gap; let X = 0, Y = 0, E = 0;
        for (let y = 0, k = 0; y <= H + gap; y += step, k++) {
          pt(x, y); const nx = x + ox, ny = y + oy;
          if (k > 0) lines[bk((E + oe) / 2)].push(X, Y, nx, ny);
          X = nx; Y = ny; E = oe;
        }
      }
      for (let j = 0; j <= rows; j++) {
        const y = j * gap; let X = 0, Y = 0, E = 0;
        for (let x = 0, k = 0; x <= W + gap; x += step, k++) {
          pt(x, y); const nx = x + ox, ny = y + oy;
          if (k > 0) lines[bk((E + oe) / 2)].push(X, Y, nx, ny);
          X = nx; Y = ny; E = oe;
        }
      }
      for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
        pt(i * gap, j * gap); dots[bk(oe)].push(i * gap + ox, j * gap + oy);
      }
      for (let k = 0; k < NB; k++) {
        const q = k / (NB - 1), a = col.base + (col.peak - col.base) * Math.pow(q, 1.2);
        const L = lines[k];
        if (L.length) {
          ctx.beginPath();
          for (let m = 0; m < L.length; m += 4) { ctx.moveTo(L[m], L[m + 1]); ctx.lineTo(L[m + 2], L[m + 3]); }
          ctx.strokeStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`; ctx.lineWidth = 1 + 0.7 * q; ctx.stroke();
        }
        const D = dots[k];
        if (D.length) {
          ctx.beginPath(); const rad = 1.1 + 1.3 * q;
          for (let m = 0; m < D.length; m += 2) { ctx.moveTo(D[m] + rad, D[m + 1]); ctx.arc(D[m], D[m + 1], rad, 0, 6.2832); }
          ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, a * 1.7).toFixed(3)})`; ctx.fill();
        }
      }
    }

    function frame(t) {
      if (!running) return;
      const ambient = (coarse || conf.ambient) && t - lastMove > conf.idle;
      if (ambient) { tx = W * (0.5 + 0.34 * Math.sin(t * 0.00021)); ty = H * (0.45 + 0.3 * Math.sin(t * 0.00029 + 1.3)); }
      px += (tx - px) * 0.12; py += (ty - py) * 0.12;
      const moving = Math.abs(tx - px) > 0.4 || Math.abs(ty - py) > 0.4;
      if (moving || ambient) {
        if (!ambient || t - last >= 33) { draw(); last = t; }
        raf = requestAnimationFrame(frame);
      } else { running = false; draw(); }
    }
    function kick() {
      if (running || !visible || document.hidden) return;
      running = true; raf = requestAnimationFrame(frame);
    }
    function refresh() { col = conf.color(); draw(); kick(); }

    size(); draw();
    if ('ResizeObserver' in window) new ResizeObserver(() => { size(); draw(); }).observe(cv);
    else window.addEventListener('resize', () => { size(); draw(); });
    new MutationObserver(refresh).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    if (reduce) return; // chỉ vẽ tĩnh một lần

    window.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top; lastMove = performance.now(); kick();
    }, { passive: true });
    if (conf.watch && 'IntersectionObserver' in window) {
      new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible) kick(); else { running = false; cancelAnimationFrame(raf); } }), { threshold: 0.02 }).observe(cv);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } else kick(); });
    if (coarse || conf.ambient) kick();
  }

  const small = window.innerWidth < 640;
  makeGrid(document.getElementById('bg-grid'), { color: pageColor, gap: small ? 40 : 52, radius: small ? 150 : 230, pull: 17, idle: 4500, ambient: false, watch: false });
  makeGrid(document.getElementById('hero-grid'), {
    color: () => ({ rgb: [0, 217, 255], base: 0.10, peak: 0.62, glow: 0.17 }),
    gap: small ? 36 : 44, radius: small ? 150 : 210, pull: 19, idle: 2500, ambient: true, watch: true
  });
})();
