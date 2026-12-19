const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DN = { 2: 'Thứ 2', 3: 'Thứ 3', 4: 'Thứ 4', 5: 'Thứ 5', 6: 'Thứ 6', 7: 'Thứ 7', 8: 'CN' };
const dmap = { hai: 2, ba: 3, 'tư': 4, 'năm': 5, 'sáu': 6, 'bảy': 7, 'chủ nhật': 8, cn: 8 };
const hue = n => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

let SH = {}, G = [], code = '', sel = {}, on = new Set(), W = '', dl = null;

function toast(t) {
  const e = $('#toast');
  e.textContent = t;
  e.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (e.hidden = true), 4200);
}

function say(t) {
  $('#feed').insertAdjacentHTML('afterbegin', `<div class="msg me">${esc(t)}</div>`);
}

const split = s => new Set(String(s).split(',').map(x => x.trim()).filter(Boolean));

function dayOf(v) {
  const s = String(v).toLowerCase().replace('thứ', '').trim();
  if (dmap[s]) return dmap[s];
  const m = s.match(/[2-8]/);
  return m ? +m[0] : null;
}

// rows: [mh,lhp,name,tc,codes(Set),thu,tiet,room,weeks,nganh]
function build(rows) {
  const m = new Map();
  for (const r of rows) {
    const d = dayOf(r[5]), t = String(r[6]).match(/(\d+)\s*-\s*(\d+)/);
    if (!r[1] || !d || !t) continue;
    let g = m.get(r[1]);
    if (!g) {
      g = { id: r[1], mh: r[0], name: r[2], tc: r[3], codes: r[4], s: [] };
      m.set(r[1], g);
    }
    g.s.push({
      d,
      a: +t[1],
      b: +t[2],
      room: r[7],
      wk: new Set(String(r[8]).split(',').map(x => +x.trim()).filter(Boolean))
    });
  }
  return [...m.values()];
}

const cs0 = DATA.cls.map(split);
for (const n in DATA.sheets) {
  SH[n] = build(DATA.sheets[n].map(r => [r[0], r[1], r[2], r[3], cs0[r[4]], r[5], r[6], r[7], r[8], r[9]]));
}

const wo = (a, b) => { for (const x of a) if (b.has(x)) return true; return false; };
const sc = (p, q) => p.d === q.d && p.a <= q.b && q.a <= p.b && wo(p.wk, q.wk);
const gc = (g, h) => g.s.some(p => h.s.some(q => sc(p, q)));

const TM = [
  ['07:00', '07:45'], ['07:50', '08:35'], ['08:40', '09:25'], ['09:35', '10:20'],
  ['10:25', '11:10'], ['11:15', '12:00'], ['13:00', '13:45'], ['13:50', '14:35'],
  ['14:40', '15:25'], ['15:35', '16:20'], ['16:25', '17:10'], ['17:15', '18:00'],
  ['18:05', '18:50'], ['18:50', '19:35'], ['19:50', '20:20'], ['20:25', '21:10']
];

const tm = (a, b) => TM[Math.min(Math.max(a, 1), 16) - 1][0] + '–' + TM[Math.min(Math.max(b, 1), 16) - 1][1];
const num = g => g.id.split('_').pop();
const lab = g => g.s.map(p => `${DN[p.d]} T${p.a}-${p.b} (${tm(p.a, p.b)})`).join(', ');
const wkt = g => {
  const w = [...new Set(g.s.flatMap(p => [...p.wk]))].sort((a, b) => a - b);
  return w.length ? `tuần ${w[0]}–${w[w.length - 1]}` : '';
};
const opts = m => G.filter(g => g.mh === m && g.codes.has(code));
const chosen = () => [...on].map(m => G.find(g => g.id === sel[m])).filter(Boolean);

function courses() {
  const m = new Map();
  G.forEach(g => {
    if (!g.codes.has(code)) return;
    if (!m.has(g.mh)) m.set(g.mh, { mh: g.mh, name: g.name, tc: g.tc });
  });
  return [...m.values()];
}

const R = { lim: 0, m: true, a: true, e: true, off: 0, offs: new Set(), mode: 'compact' };
const PER = [[1, 6, 'm'], [7, 12, 'a'], [13, 16, 'e']];

function viol(ch) {
  let conf = 0, pd = 0, tt = 0, off = 0;
  for (let i = 0; i < ch.length; i++) {
    for (let j = i + 1; j < ch.length; j++) if (gc(ch[i], ch[j])) conf++;
  }
  ch.forEach(g => g.s.forEach(p => {
    if (R.offs.has(p.d)) off++;
    PER.forEach(([lo, hi, k]) => {
      if (!R[k] && p.a <= hi && p.b >= lo) tt++;
    });
  }));
  if (R.lim) {
    const cnt = {}, mx = {};
    ch.forEach(g => {
      const seen = new Set();
      g.s.forEach(p => p.wk.forEach(w => {
        const k = p.d + '_' + w;
        if (!seen.has(k)) {
          seen.add(k);
          cnt[k] = (cnt[k] || 0) + 1;
        }
      }));
    });
    for (const k in cnt) {
      const d = k.split('_')[0];
      mx[d] = Math.max(mx[d] || 0, cnt[k]);
    }
    for (const d in mx) if (mx[d] > R.lim) pd += mx[d] - R.lim;
  }
  return { conf, pd, tm: tt, off, pr: pairV(ch) };
}

function cost(ch) {
  const v = viol(ch);
  let c = v.conf * 1000 + (v.pd + v.tm + v.off + v.pr) * 500;
  const days = new Set();
  ch.forEach(g => g.s.forEach(p => {
    days.add(p.d);
    if (p.a === 1) c += 1;
    if (p.b >= 13) c += 1;
  }));
  ch.forEach(g => { c += (PEN[g.id] || 0); });
  c += hits(ch) * 3;
  return c + (R.mode === 'spread' ? -days.size * 10 : days.size * 10);
}

const shuf = a => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const planSig = s => Object.keys(s).sort().map(m => m + '=' + s[m]).join('|');

// Thử đổi cùng lúc 2 môn để thoát khỏi các "ngõ cụt" mà đổi từng môn một không gỡ được.
function pairSwap(ms, pd, cur) {
  const c0 = cost(cur());
  for (let i = 0; i < ms.length; i++) {
    for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i], b = ms[j], oa = pd[a], ob = pd[b];
      for (const ga of opts(a)) {
        for (const gb of opts(b)) {
          if (ga === oa && gb === ob) continue;
          pd[a] = ga;
          pd[b] = gb;
          if (cost(cur()) < c0) return true;
        }
      }
      pd[a] = oa;
      pd[b] = ob;
    }
  }
  return false;
}

// Tìm phương án chi phí thấp nhất.
// Thứ tự thử nhóm được xáo ngẫu nhiên, nên khi hai nhóm bằng điểm thì không nghiêng về nhóm
// (hay đợt học) nằm trước trong dữ liệu. `seed` là lịch đang dùng: nếu không có phương án nào
// thật sự tốt hơn thì giữ nguyên, tránh việc đổi quy tắc là cả lịch bị xáo trộn.
function optimize(ms, restarts, seed) {
  let best = null, bc = Infinity;
  const runs = [];
  if (seed) runs.push({ ord: ms, from: seed });
  runs.push({ ord: ms }, { ord: [...ms].reverse() });
  for (let i = 0; i < restarts; i++) runs.push({ ord: shuf(ms) });
  for (const { ord, from } of runs) {
    const pd = {}, cur = () => ms.filter(m => pd[m]).map(m => pd[m]);
    if (from) {
      ms.forEach(m => {
        const g = from[m] && G.find(x => x.id === from[m]);
        if (g) pd[m] = g;
      });
    }
    ord.forEach(m => {
      if (pd[m]) return;
      let b = null, c0 = Infinity;
      for (const g of shuf(opts(m))) {
        pd[m] = g;
        const c = cost(cur());
        if (c < c0) { c0 = c; b = g; }
      }
      pd[m] = b;
    });
    for (let it = 0; it < 8; it++) {
      let ch = false;
      for (const m of shuf(ord)) {
        let c0 = cost(cur());
        for (const g of shuf(opts(m))) {
          const old = pd[m];
          if (old === g) continue;
          pd[m] = g;
          const c = cost(cur());
          if (c < c0) { c0 = c; ch = true; } else pd[m] = old;
        }
      }
      if (!ch && ms.length > 1 && cost(cur()) >= 500) ch = pairSwap(ms, pd, cur);
      if (!ch) break;
    }
    const c = cost(cur());
    if (c < bc) { bc = c; best = { ...pd }; }
  }
  return best;
}

function auto() {
  const ms = [...on];
  if (!ms.length) return;
  PEN = {};
  const seed = ms.every(m => sel[m]) ? sel : null;
  const best = optimize(ms, 4, seed) || {};
  sel = {};
  ms.forEach(m => { if (best[m]) sel[m] = best[m].id; });
  computeBK();
  render();
  checkWarn();
}

function ruleMsg(ch) {
  if (!(R.lim || R.offs.size || PAIRS.length || !R.m || !R.a || !R.e)) return '';
  const v = viol(ch), n = v.pd + v.tm + v.off + v.pr;
  return n
    ? ` Chưa đáp ứng hết quy tắc: ${[
        v.pd ? `vượt giới hạn môn mỗi ngày (${v.pd})` : '',
        v.tm ? `${v.tm} buổi ngoài khung giờ cho phép` : '',
        v.off ? `${v.off} buổi vào ngày muốn nghỉ` : '',
        v.pr ? `${v.pr} yêu cầu về cặp môn chưa đạt` : ''
      ].filter(Boolean).join(', ')}.`
    : ' Đã đáp ứng mọi quy tắc bạn đặt.';
}

function drawGrid(ch, bad) {
  if (!ch.length) return;
  const dys = [2, 3, 4, 5, 6, 7];
  if (ch.some(g => g.s.some(p => p.d === 8))) dys.push(8);
  const first = {};
  ch.forEach(g => { first[g.id] = Math.min(999, ...g.s.flatMap(p => [...p.wk])); });
  const ph = [...new Set(Object.values(first))].sort((a, b) => a - b);
  const op = r => Math.max(0.45, 1 - r * 0.28);
  const cols = {}, body = {};
  let idx = 0;
  dys.forEach(d => {
    const it = ch
      .flatMap(x => x.s.filter(p => p.d === d && (!W || p.wk.has(+W)) && !(W && holAt(+W, d))).map(p => ({ x, p, r: ph.indexOf(first[x.id]) })))
      .sort((u, v) => u.r - v.r || u.p.a - v.p.a);
    const lanes = [];
    it.forEach(o => {
      let l = 0;
      while (lanes[l] && lanes[l].some(q => q.p.a <= o.p.b && o.p.a <= q.p.b)) l++;
      (lanes[l] = lanes[l] || []).push(o);
      o.l = l;
    });
    it.forEach(o => {
      o.n = 1 + Math.max(...it.filter(q => q.p.a <= o.p.b && o.p.a <= q.p.b).map(q => q.l));
    });
    cols[d] = Math.max(1, lanes.length);
    body[d] = it.map(o => {
      const { x, p } = o;
      const delay = Math.min(idx++ * 18, 220);
      return `<div class='blk${bad.has(x.id) ? ' bad' : ''}${o.r ? ' late' : ''}' data-g='${esc(x.id)}' data-s='${x.s.indexOf(p)}' tabindex='0' role='button' title='${esc(x.name + ' · ' + x.id + ' · T' + p.a + '–' + p.b + ' (' + tm(p.a, p.b) + ') · ' + p.room + ' · ' + wkt(x))}' style='top:${(p.a - 1) * 40}px;height:${(p.b - p.a + 1) * 40 - 2}px;left:calc(${o.l * 100 / o.n}% + 3px);right:auto;width:calc(${100 / o.n}% - 6px);--h:${hue(x.name)};--o:${op(o.r)};animation-delay:${delay}ms'><b>${esc(x.name)}</b><span class='lhp'>${esc(x.id)}</span><span class='sm'>T${p.a}–${p.b} · ${tm(p.a, p.b)} · ${esc(p.room)}</span><span class='sm'>${ph.length > 1 ? 'Đợt ' + (o.r + 1) + ' · ' : ''}${wkt(x)}</span></div>`;
    }).join('');
  });
  const tpl = dys.map(d => `minmax(${132 * cols[d]}px,${cols[d]}fr)`).join(' ');
  const lg = ph.length > 1
    ? `<div class='legend'>Các đợt học: ${ph.map((w, i) => `<span class='lg' style='opacity:${op(i)}'>Đợt ${i + 1}: từ tuần ${w}</span>`).join('')}</div>`
    : '';
  $('#grid').innerHTML = lg + `<div class='tt' style='grid-template-columns:58px ${tpl};min-width:${58 + dys.reduce((s, d) => s + 132 * cols[d], 0)}px'><div class='hd'></div>${dys.map(d => `<div class='hd'>${DN[d]}${W && HD ? `<br><small>${dm(dateOf(+W, d))}</small>` : ''}</div>`).join('')}<div class='hrs'>${Array.from({ length: 16 }, (_, i) => `<span style='top:${i * 40 + 20}px'>T${i + 1}<br>${TM[i][0]}</span>`).join('')}</div>${dys.map(d => `<div class='col${W && holAt(+W, d) ? ' hol' : ''}'>${W && holAt(+W, d) ? `<div class='holl'>Nghỉ lễ<br>${esc(holAt(+W, d))}</div>` : ''}${body[d]}</div>`).join('')}</div>`;
}

let HW = 1, HD = null, PEN = {}, BK = null;
const HC = new Map();
const HOL = [
  { d: '2027-01-01', n: 'Tết Dương lịch' },
  { d: '2027-02-04', n: 'Tết Nguyên đán' }, { d: '2027-02-05', n: 'Tết Nguyên đán' },
  { d: '2027-02-06', n: 'Tết Nguyên đán' }, { d: '2027-02-07', n: 'Tết Nguyên đán' },
  { d: '2027-02-08', n: 'Tết Nguyên đán' }, { d: '2027-02-09', n: 'Tết Nguyên đán' },
  { d: '2027-02-10', n: 'Tết Nguyên đán' },
  { d: '2027-04-16', n: 'Giỗ Tổ Hùng Vương' },
  { d: '2027-04-30', n: 'Giải phóng miền Nam' },
  { d: '2027-05-01', n: 'Quốc tế Lao động' },
  { d: '2027-05-03', n: 'Nghỉ bù 30/4–1/5' },
  { d: '2027-07-27', n: 'Ngày Thương binh, liệt sĩ' },
  { d: '2027-09-02', n: 'Quốc khánh' }, { d: '2027-09-03', n: 'Quốc khánh' },
  { d: '2027-11-24', n: 'Ngày Văn hóa Việt Nam' }
];

const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dm = x => String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0');
const fd = s => s.slice(8) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);

function dateOf(w, d) {
  if (!HD) return null;
  const x = new Date(HD.getTime());
  x.setDate(x.getDate() + (w - HW) * 7 + (d === 8 ? 6 : d - 2));
  return x;
}

function holAt(w, d) {
  if (!HD) return null;
  const k = w * 10 + d;
  if (HC.has(k)) return HC.get(k);
  const x = dateOf(w, d), k2 = iso(x);
  const h = HOL.find(h => h.d === k2) || CUS.find(r => k2 >= r.a && k2 <= r.b);
  const r = h ? h.n : null;
  HC.set(k, r);
  return r;
}

function hits(ch) {
  if (!HD) return 0;
  let n = 0;
  ch.forEach(g => g.s.forEach(p => p.wk.forEach(w => { if (holAt(w, p.d)) n++; })));
  return n;
}

function setWeeks() {
  const ws = [...new Set(G.flatMap(g => g.s.flatMap(p => [...p.wk])))].sort((a, b) => a - b);
  $('#h-w').innerHTML = ws.map(w => `<option>${w}</option>`).join('');
  HW = ws[0] || 1;
  HD = null;
  $('#h-d').value = '';
  HC.clear();
  holChips();
}

const CUS = [];
function holChips() {
  $('#h-list').innerHTML = CUS.map((r, i) => `<button type='button' class='chip' data-i='${i}' title='Bấm để xóa'>${fd(r.a)}${r.b !== r.a ? ' – ' + fd(r.b) : ''} · ${esc(r.n)} ✕</button>`).join('');
}

function holChanged() {
  HC.clear();
  holChips();
  rerun();
}

// Giải một lịch dự phòng. `avoid` là tập chữ ký của các lịch đã có: kết quả bắt buộc phải khác tất cả.
function solveBK(avoid) {
  const ms = [...on];
  const s = {};
  const best = optimize(ms, 2, null);
  if (best) ms.forEach(m => { if (best[m]) s[m] = best[m].id; });
  if (!avoid.has(planSig(s))) return s;

  // Trùng với lịch đã có: lấy phương án khác rẻ nhất, thử đổi 1 môn trước, rồi 2 môn.
  const byId = new Map(G.map(g => [g.id, g]));
  const costOf = t => cost(Object.values(t).map(id => byId.get(id)).filter(Boolean));
  let nb = null, nc = Infinity;
  const take = t => {
    if (avoid.has(planSig(t))) return;
    const c = costOf(t);
    if (c < nc) { nc = c; nb = t; }
  };
  for (const m of ms) for (const g of opts(m)) if (g.id !== s[m]) take({ ...s, [m]: g.id });
  if (nb) return nb;
  for (let i = 0; i < ms.length; i++) {
    for (let j = i + 1; j < ms.length; j++) {
      for (const ga of opts(ms[i])) for (const gb of opts(ms[j])) take({ ...s, [ms[i]]: ga.id, [ms[j]]: gb.id });
    }
  }
  return nb;
}

let PL = null;
const PN = ['Lịch chính thức', 'Lịch dự phòng 1', 'Lịch dự phòng 2'];

function mergeAll() {
  const m = new Map();
  Object.values(SH).forEach(gs => gs.forEach(g => {
    const o = m.get(g.id);
    if (!o) {
      m.set(g.id, { ...g, codes: new Set(g.codes), s: g.s.slice() });
      return;
    }
    g.codes.forEach(c => o.codes.add(c));
    const key = p => p.d + '|' + p.a + '|' + p.b + '|' + p.room + '|' + [...p.wk].join(',');
    g.s.forEach(p => { if (!o.s.some(q => key(q) === key(p))) o.s.push(p); });
  }));
  return [...m.values()];
}

// Tạo 2 lịch dự phòng luôn khác lịch chính thức và khác nhau.
// `fresh` = true (bấm "Tạo lại"): thử thêm tránh luôn 2 lịch dự phòng cũ để ra kết quả mới.
function computeBK(base, fresh) {
  if (!on.size) return;
  const main = { ...(base || sel) };
  const old = fresh && PL ? PL.list.slice(1).map(planSig) : [];
  const l = [main];
  for (let k = 0; k < 2; k++) {
    const used = {};
    l.forEach(s => Object.values(s).forEach(id => (used[id] = (used[id] || 0) + 1)));
    // Nhóm đã dùng ở lịch trước bị phạt thêm 60 mỗi lần; nhiễu 0–20 giúp mỗi lần tạo ra một kết quả khác.
    PEN = {};
    G.forEach(g => { if (on.has(g.mh)) PEN[g.id] = Math.random() * 20 + (used[g.id] || 0) * 60; });
    const avoid = new Set(l.map(planSig));
    const s = solveBK(new Set([...avoid, ...old])) || solveBK(avoid) || l[l.length - 1];
    l.push(s);
  }
  PEN = {};
  PL = { list: l, act: 0 };
  sel = { ...main };
}

function renderPlans(ch) {
  const e = $('#plans');
  if (!ch.length) { e.innerHTML = ''; return; }
  const gen = `<button type='button' class='chip' data-pl='gen' title='Tạo lại 2 lịch dự phòng từ Lịch chính thức'>${PL ? '↻ Tạo lại dự phòng' : 'Tạo lịch dự phòng'}</button>`;
  if (!PL) { e.innerHTML = gen; return; }
  const base = PL.list[0];
  e.innerHTML = PL.list.map((s, i) => {
    const sg = Object.values(s).map(id => G.find(x => x.id === id)).filter(g => g && on.has(g.mh));
    const c = viol(sg).conf;
    const df = i ? sg.filter(g => base[g.mh] !== g.id).length : 0;
    return `<button type='button' class='chip' data-pl='${i}' aria-pressed='${i === PL.act}'>${PN[i]}${i ? ` · khác ${df} môn` : ''}${c ? ' ⚠' : ''}</button>`;
  }).join('') + gen;
}

function warnHtml(cs, ch) {
  if (!R.offs.size) return '';
  const v = viol(ch), left = 6 - R.offs.size;
  const forced = cs.filter(c => on.has(c.mh) && opts(c.mh).length && opts(c.mh).every(g => g.s.some(p => R.offs.has(p.d)))).map(c => c.name);
  if (!v.off && !forced.length && left > 1) return '';
  return `<div class='card'><span class='tag'>Cảnh báo ngày nghỉ</span><h3>Chỉ còn ${Math.max(left, 0)} ngày để đi học</h3><p>Bạn đang chọn nghỉ ${[...R.offs].sort().map(d => DN[d]).join(', ')}.${forced.length ? ` Các học phần buộc phải học vào ngày nghỉ vì mọi nhóm đều có buổi vào những ngày đó: <b>${forced.map(esc).join(', ')}</b>.` : ''}${v.off ? ` Lịch hiện tại còn ${v.off} buổi vào ngày nghỉ.` : ''} Hãy bớt ngày nghỉ hoặc bỏ tick các học phần này.</p></div>`;
}

function holHtml(ch) {
  if (!HD) return '';
  const hit = {};
  ch.forEach(g => g.s.forEach(p => p.wk.forEach(w => {
    const n = holAt(w, p.d);
    if (n) {
      const x = dateOf(w, p.d), k = iso(x);
      (hit[k] = hit[k] || { x, n, l: [] }).l.push(`${g.name} (T${p.a}–${p.b})`);
    }
  })));
  const ks = Object.keys(hit).sort();
  if (!ks.length) return '';
  return `<div class='card t'><span class='tag t'>Ngày nghỉ lễ</span><h3>${ks.reduce((s, k) => s + hit[k].l.length, 0)} buổi học rơi vào ngày nghỉ</h3><p>Các buổi này được để trống trong lịch từng tuần. Hãy hỏi giảng viên về lịch học bù:<br>${ks.slice(0, 8).map(k => { const o = hit[k]; return `<b>${DN[o.x.getDay() === 0 ? 8 : o.x.getDay() + 1]} ${dm(o.x)}</b> (${esc(o.n)}): ${o.l.map(esc).join('; ')}`; }).join('<br>')}${ks.length > 8 ? '<br>…' : ''}</p></div>`;
}

function bkHtml(ch) {
  const nm = g => 'nhóm ' + esc(num(g));
  const fb = ch.map(g => {
    const o = ch.filter(x => x.mh !== g.mh);
    const al = opts(g.mh).filter(h => h.id !== g.id).map(h => ({ h, bad: o.some(x => gc(h, x)), c: cost([...o, h]) })).sort((a, b) => a.c - b.c).slice(0, 2);
    return `<b>${esc(g.name)}</b> (đang ${nm(g)}): ${al.length ? al.map(a => `${nm(a.h)} (${esc(a.h.id)}) – ${esc(lab(a.h))}${a.bad ? ' ⚠ trùng' : ''}`).join(' | ') : 'không còn nhóm khác'}`;
  });
  return `<div class='card f'><span class='tag f'>Khi hết chỗ</span><h3>Nhóm thay thế cho từng môn</h3><details><summary>Xem nhóm thay thế</summary><p>${fb.join('<br>')}</p></details><p class='note'>Muốn dùng lịch dự phòng, bấm tên lịch phía trên thời khóa biểu rồi chỉnh trực tiếp trên lịch đó.</p></div>`;
}

let PAIRS = [];
let OK = null;
const rng = g => { const w = g.s.flatMap(p => [...p.wk]); return [Math.min(...w), Math.max(...w)]; };

function pairChk(ch) {
  const out = [], L = { day: 'không cùng ngày', par: 'không học song song', same: 'học cùng đợt', sday: 'học cùng ngày (khác đợt cũng được)', ppar: 'học song song' };
  for (const [a, b, t = 'day'] of PAIRS) {
    const ga = ch.find(g => g.mh === a), gb = ch.find(g => g.mh === b);
    if (!ga || !gb) continue;
    const head = `${ga.name} – ${gb.name} (${L[t]})`, ra = rng(ga), rb = rng(gb), ov = ra[0] <= rb[1] && rb[0] <= ra[1];
    if (t === 'day') {
      const ds = new Set();
      ga.s.forEach(p => gb.s.forEach(q => { if (p.d === q.d && wo(p.wk, q.wk)) ds.add(p.d); }));
      ds.forEach(d => out.push(`${head}: cùng học vào ${DN[d]}`));
    } else if (t === 'par') {
      if (ov) out.push(`${head}: đang học song song (tuần ${ra[0]}–${ra[1]} và tuần ${rb[0]}–${rb[1]})`);
    } else if (t === 'same') {
      if (ra[0] !== rb[0]) out.push(`${head}: bắt đầu lệch nhau (tuần ${ra[0]} và tuần ${rb[0]})`);
    } else if (t === 'sday') {
      // Chỉ so các thứ trong tuần, hai môn có thể học ở hai đợt khác nhau.
      const da = new Set(ga.s.map(p => p.d)), db = new Set(gb.s.map(p => p.d));
      new Set([...da, ...db]).forEach(d => {
        if (da.has(d) !== db.has(d)) out.push(`${head}: ${DN[d]} chỉ học ${da.has(d) ? ga.name : gb.name}`);
      });
    } else if (!ov) {
      out.push(`${head}: hai môn ở hai đợt khác nhau (tuần ${ra[0]}–${ra[1]} và tuần ${rb[0]}–${rb[1]})`);
    }
  }
  return out;
}

function pairV(ch) { return pairChk(ch).length; }

function fillPair(cs) {
  const o = cs.map(c => `<option value='${esc(c.mh)}'>${esc(c.name)}</option>`).join('');
  ['p-a', 'p-b'].forEach(id => {
    const s = $('#' + id), v = s.value;
    s.innerHTML = o;
    if (v && cs.some(c => c.mh === v)) s.value = v;
    else if (id === 'p-b' && cs.length > 1) s.selectedIndex = 1;
  });
  const nm = m => { const c = cs.find(x => x.mh === m); return c ? c.name : m; };
  const T = { day: 'không cùng ngày', par: 'không song song', same: 'cùng đợt', sday: 'cùng ngày (khác đợt được)', ppar: 'học song song' };
  $('#p-list').innerHTML = PAIRS.map((p, i) => `<button type='button' class='chip' data-pi='${i}' title='Bấm để xóa'>${esc(nm(p[0]))} – ${esc(nm(p[1]))}: ${T[p[2] || 'day']} ✕</button>`).join('');
}

function snap(sig) {
  return {
    sig,
    R: { lim: R.lim, m: R.m, a: R.a, e: R.e, mode: R.mode, offs: [...R.offs] },
    P: JSON.stringify(PAIRS),
    C: JSON.stringify(CUS),
    HW,
    HD: HD ? HD.getTime() : null,
    code,
    sel: { ...sel },
    on: [...on],
    PL: PL ? { list: PL.list.map(x => ({ ...x })), act: PL.act } : null
  };
}

function syncUI() {
  $('#r-lim').value = R.lim;
  $('#r-mode').value = R.mode;
  [['r-m', 'm'], ['r-a', 'a'], ['r-e', 'e']].forEach(([i, k]) => ($('#' + i).checked = R[k]));
  document.querySelectorAll('#r-offs .chip').forEach(b => b.setAttribute('aria-pressed', R.offs.has(+b.dataset.d)));
  $('#h-w').value = HW;
  $('#h-d').value = HD ? iso(HD) : '';
  HC.clear();
  holChips();
}

function restore(s) {
  R.lim = s.R.lim; R.m = s.R.m; R.a = s.R.a; R.e = s.R.e; R.mode = s.R.mode;
  R.offs = new Set(s.R.offs);
  PAIRS = JSON.parse(s.P);
  CUS.length = 0;
  CUS.push(...JSON.parse(s.C));
  HW = s.HW;
  HD = s.HD ? new Date(s.HD) : null;
  code = s.code;
  on = new Set(s.on);
  sel = { ...s.sel };
  PL = s.PL ? { list: s.PL.list.map(x => ({ ...x })), act: s.PL.act } : null;
  $('#code').value = code;
  syncUI();
  render();
}

function warnItems(ch) {
  const it = [];
  for (let i = 0; i < ch.length; i++) {
    for (let j = i + 1; j < ch.length; j++) if (gc(ch[i], ch[j])) it.push(`Trùng lịch: ${ch[i].name} và ${ch[j].name}`);
  }
  pairChk(ch).forEach(t => it.push(t));
  const v = viol(ch);
  if (v.off) it.push(`${v.off} buổi học rơi vào ngày bạn muốn nghỉ`);
  if (v.tm) it.push(`${v.tm} buổi học nằm ngoài khung giờ cho phép`);
  if (v.pd) it.push(`Vượt giới hạn ${R.lim} môn mỗi ngày`);
  return it;
}

function closeWarn() {
  $('#warn').hidden = true;
  $('#warn').innerHTML = '';
}

function checkWarn() {
  const ch = chosen();
  if (!ch.length) return;
  const it = warnItems(ch), sig = it.join('|');
  if (!it.length || (OK && OK.sig === sig)) {
    OK = snap(sig);
    return;
  }
  $('#warn').innerHTML = `<div class='dlg' role='dialog' aria-modal='true' aria-labelledby='wt'><h2 id='wt'>⚠ Chưa thể đáp ứng hết yêu cầu</h2><p>Đây là phương án vi phạm ít nhất mà trợ lý tìm được. Các điểm sau vẫn chưa đạt:</p><ul>${it.slice(0, 10).map(t => `<li>${esc(t)}</li>`).join('')}${it.length > 10 ? `<li>… và ${it.length - 10} điểm khác</li>` : ''}</ul><p class='mu'>Chọn <b>Tiếp tục</b> nếu bạn chấp nhận lịch này. Chọn <b>Hủy</b> để quay lại thiết lập trước đó, rồi nới bớt quy tắc hoặc đổi cách xếp.</p><div class='bt'><button id='w-ok' class='pri'>Tiếp tục với lịch này</button><button id='w-no'>Hủy, quay lại thiết lập trước</button></div></div>`;
  $('#warn').hidden = false;
  $('#w-no').focus();
}

function setCode(v) {
  code = v.trim();
  PL = null;
  PAIRS = [];
  const cs = code ? courses() : [];
  sel = {};
  on = new Set(cs.map(c => c.mh));
  W = '';
  if (code && !cs.length) {
    say('Không có học phần nào dành cho mã lớp “' + code + '”. Hãy chọn từ danh sách gợi ý.');
  } else if (cs.length) {
    auto();
  } else {
    render();
  }
}

function render() {
  if (PL) PL.list[PL.act] = { ...sel };
  const cc = $('#cur-code');
  if (cc) { cc.textContent = code || 'Chưa chọn mã lớp'; cc.classList.toggle('on', !!code); }
  const cs = code ? courses() : [], ch = chosen();
  $('#courses').innerHTML = cs.length
    ? cs.map(c => {
        const oth = ch.filter(x => x.mh !== c.mh);
        return `<div class="crs"><label><input type="checkbox" data-mh="${esc(c.mh)}" ${on.has(c.mh) ? 'checked' : ''}> <b>${esc(c.name)}</b> <span class="mu">${esc(c.tc)} TC</span></label><select data-sel="${esc(c.mh)}" ${on.has(c.mh) ? '' : 'disabled'}><option value="">— chưa chọn nhóm —</option>${opts(c.mh).map(g => `<option value="${esc(g.id)}" ${sel[c.mh] === g.id ? 'selected' : ''}>${oth.some(x => gc(g, x)) ? '⚠ ' : ''}Nhóm ${esc(num(g))} · ${esc(g.id)}: ${esc(lab(g))} (${wkt(g)})</option>`).join('')}</select></div>`;
      }).join('')
    : `<p class="note">${code ? 'Chưa có học phần.' : 'Chưa nhập mã lớp.'}</p>`;

  ['auto', 'xl', 'pdf'].forEach(k => ($('#' + k).disabled = (!ch.length && k !== 'auto') || (k === 'auto' && !cs.length)));

  // conflicts
  const bad = new Set(), pairs = [];
  for (let i = 0; i < ch.length; i++) {
    for (let j = i + 1; j < ch.length; j++) {
      if (gc(ch[i], ch[j])) {
        pairs.push([ch[i], ch[j]]);
        bad.add(ch[i].id);
        bad.add(ch[j].id);
      }
    }
  }

  // week select
  const ws = [...new Set(ch.flatMap(g => g.s.flatMap(p => [...p.wk])))].sort((a, b) => a - b);
  $('#wk').innerHTML = '<option value="">Tất cả các tuần</option>' + ws.map(w => `<option value="${w}" ${String(W) === String(w) ? 'selected' : ''}>Tuần ${w}${HD ? ` (${dm(dateOf(w, 2))}–${dm(dateOf(w, 7))})` : ''}</option>`).join('');

  // grid
  if (!ch.length) {
    $('#grid').innerHTML = `<div class="empty"><div class="empty-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div><div>${code ? 'Chưa có nhóm lớp nào được chọn.' : 'Nhập mã lớp của bạn ở cột bên trái để bắt đầu xếp thời khóa biểu.'}</div></div>`;
  } else {
    drawGrid(ch, bad);
  }

  renderPlans(ch);
  fillPair(cs);

  // feed
  const f = [];
  if (code && cs.length) {
    const days = new Set(ch.flatMap(g => g.s.map(p => p.d)));
    const tc = ch.reduce((x, g) => x + (+g.tc || 0), 0);
    f.push(`<div class="msg">Đã chọn <b>${ch.length}/${on.size}</b> học phần (${tc} tín chỉ), học <b>${days.size}</b> ngày/tuần. ${pairs.length ? `Còn <b>${pairs.length}</b> chỗ trùng tiết và tuần học.` : 'Không có trùng lịch nào. 🎉'}${ruleMsg(ch)}${ch.length < on.size ? ' Một số học phần chưa chọn nhóm.' : ''}</div>`);
    pairs.forEach(([a, b]) => {
      const alts = [];
      for (const x of [b, a]) {
        const o = ch.filter(y => y.mh !== x.mh);
        opts(x.mh).filter(h => h.id !== x.id && o.every(y => !gc(h, y))).slice(0, 2).forEach(h => alts.push([x, h]));
      }
      f.push(`<div class="card"><span class="tag">Trùng lịch</span><h3>${esc(a.name)} và ${esc(b.name)}</h3><p>${esc(a.name)} (${esc(lab(a))}) chồng lên ${esc(b.name)} (${esc(lab(b))}) trong cùng tuần học.</p><div class="opts">${alts.length ? alts.map(([x, h]) => `<button data-m="${esc(x.mh)}" data-g="${esc(h.id)}">Đổi “${esc(x.name)}” sang nhóm ${esc(num(h))}: ${esc(lab(h))} (${wkt(h)})</button>`).join('') : '<span>Không có nhóm nào còn lại khớp với các môn khác. Hãy thử đổi nhóm của môn thứ ba hoặc hoãn một môn.</span>'}</div></div>`);
    });
    const busy = {};
    ch.forEach(g => g.s.forEach(p => {
      busy[p.d] = busy[p.d] || new Set();
      for (let t = p.a; t <= p.b; t++) busy[p.d].add(t);
    }));
    const fr = [];
    for (const d of dys0(ch)) {
      let st = null;
      for (let t = 1; t <= 13; t++) {
        const fre = t <= 12 && !busy[d].has(t);
        if (fre && st == null) st = t;
        if (!fre && st != null) {
          if (t - st >= 3) fr.push({ d, a: st, b: t - 1 });
          st = null;
        }
      }
    }
    if (fr.length) {
      fr.sort((x, y) => (y.b - y.a) - (x.b - x.a));
      f.push(`<div class="card f"><span class="tag f">Giờ trống</span><h3>Gợi ý dùng thời gian rảnh</h3><p>${fr.slice(0, 4).map(x => `<b>${DN[x.d]} ${tm(x.a, x.b)}</b> (T${x.a}–${x.b}, ${x.b - x.a + 1} tiết): ${x.b - x.a >= 4 ? 'chia đôi giữa tự học và vận động (đi bộ, đạp xe, tập nhẹ).' : 'ôn bài ngắn rồi giãn cơ, đi bộ 15–20 phút.'}`).join('<br>')}</p></div>`);
    }
  }
  if (code && cs.length && ch.length) f.push(warnHtml(cs, ch), holHtml(ch), bkHtml(ch));
  $('#feed').innerHTML = f.join('');
}

function dys0(ch) {
  const s = new Set(ch.flatMap(g => g.s.map(p => p.d)));
  return [...s];
}

// Event Listeners
$('#feed').addEventListener('click', e => {
  const b = e.target.closest('button[data-m]');
  if (!b) return;
  sel[b.dataset.m] = b.dataset.g;
  render();
  toast('Đã đổi nhóm lớp.');
});

$('#courses').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.mh) {
    t.checked ? on.add(t.dataset.mh) : on.delete(t.dataset.mh);
    if (!t.checked) delete sel[t.dataset.mh];
    PL = null;
  } else if (t.dataset.sel) {
    if (t.value) sel[t.dataset.sel] = t.value;
    else delete sel[t.dataset.sel];
  }
  render();
});

const rerun = () => {
  if (code && on.size) {
    auto();
    toast('Đã xếp lại theo quy tắc mới.');
  }
};

$('#r-lim').onchange = e => { R.lim = +e.target.value; rerun(); };
$('#r-offs').onclick = e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  const d = +b.dataset.d;
  R.offs.has(d) ? R.offs.delete(d) : R.offs.add(d);
  b.setAttribute('aria-pressed', R.offs.has(d));
  rerun();
};
$('#r-mode').onchange = e => { R.mode = e.target.value; rerun(); };
[['r-m', 'm'], ['r-a', 'a'], ['r-e', 'e']].forEach(([i, k]) => ($('#' + i).onchange = e => { R[k] = e.target.checked; rerun(); }));

$('#h-w').onchange = e => { HW = +e.target.value; holChanged(); };
$('#h-d').onchange = e => {
  const m = String(e.target.value).match(/(\d+)-(\d+)-(\d+)/);
  if (!m) {
    HD = null;
  } else {
    const x = new Date(+m[1], +m[2] - 1, +m[3]), dw = x.getDay();
    x.setDate(x.getDate() - (dw === 0 ? 6 : dw - 1));
    HD = x;
    if (dw !== 1) toast('Ngày bạn chọn không phải Thứ 2, nên mình tính từ Thứ 2 của tuần đó: ' + dm(x) + '.');
  }
  holChanged();
};

$('#h-btn').onclick = () => {
  const a = $('#h-add').value, b = $('#h-add2').value || a;
  if (!a) { toast('Hãy chọn ngày bắt đầu kỳ nghỉ.'); return; }
  CUS.push({ a: a <= b ? a : b, b: a <= b ? b : a, n: $('#h-name').value.trim() || 'Ngày nghỉ riêng' });
  $('#h-add').value = '';
  $('#h-add2').value = '';
  $('#h-name').value = '';
  holChanged();
};

$('#h-list').onclick = e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  CUS.splice(+b.dataset.i, 1);
  holChanged();
};

document.addEventListener('click', e => {
  const b = e.target.closest('button[data-pl]');
  if (!b) return;
  const k = b.dataset.pl;
  if (k === 'gen') {
    const prev = PL ? PL.list.slice(1).map(planSig) : [];
    computeBK(PL ? PL.list[0] : null, true);
    render();
    const same = PL.list.slice(1).filter(x => prev.includes(planSig(x))).length;
    toast(same === 2 ? 'Không còn phương án dự phòng nào khác nữa với các quy tắc hiện tại.' : 'Đã tạo lại 2 lịch dự phòng. Đang dùng Lịch chính thức.');
    return;
  }
  if (!PL) return;
  PL.list[PL.act] = { ...sel };
  PL.act = +k;
  sel = { ...PL.list[PL.act] };
  render();
  toast('Đang dùng: ' + PN[PL.act] + '.');
});

$('#p-list').onclick = e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  PAIRS.splice(+b.dataset.pi, 1);
  rerun();
};

$('#p-btn').onclick = () => {
  const a = $('#p-a').value, b = $('#p-b').value, t = $('#p-t').value;
  if (!a || !b || a === b) { toast('Hãy chọn hai học phần khác nhau.'); return; }
  const OPP = { day: ['sday'], sday: ['day'], par: ['ppar', 'same'], ppar: ['par'], same: ['par'] };
  const same2 = p => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a);
  if (PAIRS.some(p => same2(p) && (p[2] || 'day') === t)) { toast('Quy tắc này đã có.'); return; }
  if (PAIRS.some(p => same2(p) && OPP[t].includes(p[2] || 'day'))) {
    toast('Quy tắc này mâu thuẫn với quy tắc đã có cho cùng cặp môn. Hãy xóa quy tắc cũ trước.');
    return;
  }
  PAIRS.push([a, b, t]);
  rerun();
};

$('#warn').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'w-ok') {
    OK = snap(warnItems(chosen()).join('|'));
    closeWarn();
    toast('Đã giữ lịch này.');
  } else if (b.id === 'w-no') {
    closeWarn();
    if (OK) {
      restore(OK);
      toast('Đã quay lại thiết lập trước.');
    } else {
      code = '';
      $('#code').value = '';
      setCode('');
    }
  }
};

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#warn').hidden) {
    const n = $('#w-no');
    if (n) n.click();
  }
});

$('#wk').onchange = e => { W = e.target.value; render(); };
$('#auto').onclick = () => { auto(); toast('Đã xếp lại theo phương án ít trùng và ít ngày đến trường nhất.'); };

function loadSheet() {
  G = mergeAll();
  const s = new Set();
  G.forEach(g => g.codes.forEach(c => s.add(c)));
  $('#codes').innerHTML = [...s].sort().map(c => `<option value="${esc(c)}">`).join('');
  $('#code').value = '';
  setWeeks();
  setCode('');
}

$('#sheet').innerHTML = Object.keys(SH).map(n => `<option>${esc(n)}</option>`).join('');
$('#sheet').onchange = e => loadSheet(e.target.value);
$('#code').onchange = e => setCode(e.target.value);
$('#pick').onclick = () => $('#file').click();

$('#go').onclick = () => {
  const v = $('#code').value.trim();
  if (!v) { toast('Hãy nhập mã lớp của bạn trước, ví dụ 71K32TKDH05.'); $('#code').focus(); return; }
  if (v !== code) setCode(v);
  $('#planner').scrollIntoView({ behavior: 'smooth', block: 'start' });
};
$('#code').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#go').click(); } });

(() => {
  const a = $('#announce'), x = $('#announce-x');
  if (!a || !x) return;
  try { if (sessionStorage.getItem('ssa-announce') === '1') a.hidden = true; } catch {}
  x.onclick = () => { a.hidden = true; try { sessionStorage.setItem('ssa-announce', '1'); } catch {} };
})();

$('#file').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    if (!window.XLSX) throw 0;
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
    const nsh = {};
    wb.SheetNames.forEach(n => {
      const rs = XLSX.utils.sheet_to_json(wb.Sheets[n], { defval: '' });
      const g = build(rs.map(r => [r['Mã MH'], r['Mã LHP'], r['Tên HP'], r['Số TC'], split(r['Mã Lớp']), r['Thứ'], r['Tiết Học'], r['Phòng'], r['TuanHoc2'], r['Tên Ngành']]));
      if (g.length) nsh[n] = g;
    });
    if (!Object.keys(nsh).length) throw 0;
    SH = nsh;
    $('#sheet').innerHTML = Object.keys(SH).map(n => `<option>${esc(n)}</option>`).join('');
    loadSheet(Object.keys(SH)[0]);
    toast('Đã đọc file ' + f.name);
  } catch (x) {
    say('Không đọc được file này. File cần có các cột: Mã MH, Mã LHP, Tên HP, Số TC, Mã Lớp, Thứ, Tiết Học, Phòng, TuanHoc2.');
  }
};

$('#xl').onclick = async () => {
  if (!window.XLSX) { toast('Chưa tải được thư viện Excel. Hãy kiểm tra file xlsx.full.min.js hoặc kết nối mạng rồi tải lại trang.'); return; }
  if (!chosen().length) { toast('Chưa có nhóm lớp nào để xuất.'); return; }
  const rows = [['Mã LHP', 'Tên học phần', 'Số TC', 'Thứ', 'Tiết', 'Giờ', 'Phòng', 'Tuần học']];
  chosen().forEach(g => g.s.forEach(p => rows.push([g.id, g.name, g.tc, DN[p.d], p.a + '-' + p.b, tm(p.a, p.b), p.room, [...p.wk].sort((a, b) => a - b).join(',')])));
  rows.splice(1, rows.length - 1, ...rows.slice(1).sort((a, b) => String(a[3]).localeCompare(String(b[3]), 'vi')));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Lịch đã chọn');
  const filename = 'SSA-lich-da-chon-' + code + '.xlsx';
  if (dl) {
    try {
      await dl.save({ filename, data: XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) });
      toast('Đã chuẩn bị file Excel.');
    } catch (x) {
      toast('Chưa lưu được file (bạn có thể đã từ chối).');
    }
  } else if (window.XLSX) {
    XLSX.writeFile(wb, filename);
    toast('Đã xuất file ' + filename);
  } else {
    toast('Môi trường này chưa hỗ trợ tải file trực tiếp.');
  }
};

$('#pdf').onclick = () => {
  if (window.claude) {
    toast('Để lưu PDF, dùng nút Export → PDF trên thanh công cụ của artifact.');
    return;
  }
  const ch = chosen();
  if (!ch.length) { toast('Chưa có nhóm lớp nào để xuất.'); return; }
  const planName = (typeof PL !== 'undefined' && PL) ? PN[PL.act] : 'Lịch chính thức';
  $('#print-head').innerHTML = `<h2>Thời khóa biểu · ${esc(code)}</h2><p>${esc(planName)}${W ? ' · Tuần ' + esc(W) : ''}</p>`;
  const rows = ch.flatMap(g => g.s.map(p => `<tr><td>${esc(g.id)}</td><td>${esc(g.name)}</td><td>${esc(DN[p.d])}</td><td>T${p.a}–${p.b} (${tm(p.a, p.b)})</td><td>${esc(p.room)}</td><td>${esc([...p.wk].sort((x, y) => x - y)[0] || '')}–${esc([...p.wk].sort((x, y) => y - x)[0] || '')}</td></tr>`));
  $('#print-list').innerHTML = `<table><thead><tr><th>Mã lớp học phần</th><th>Môn học</th><th>Thứ</th><th>Tiết (giờ)</th><th>Phòng</th><th>Tuần</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  toast('Trong hộp thoại in, chọn “Lưu thành PDF” ở mục Máy in.');
  setTimeout(() => window.print(), 250);
};

// Sidebar Tabs Navigation
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.setAttribute('aria-selected', b === btn ? 'true' : 'false'));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === target));
  });
});

// Theme Toggle (Light / Dark)
(() => {
  const btn = $('#theme-toggle');
  if (!btn) return;
  const root = document.documentElement;
  const saved = (() => { try { return localStorage.getItem('ssa-theme'); } catch { return null; } })();
  if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);

  const updateIcon = () => {
    const isDark = root.getAttribute('data-theme') !== 'light';
    btn.setAttribute('aria-label', isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối');
    btn.title = isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
    btn.innerHTML = isDark
      ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`
      : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  };
  updateIcon();
  btn.addEventListener('click', () => {
    const isDark = root.getAttribute('data-theme') !== 'light';
    const next = isDark ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('ssa-theme', next); } catch {}
    updateIcon();
  });
})();

(async () => { try { if (window.claude && claude.use) dl = await claude.use('downloads'); } catch (e) {} })();
loadSheet(Object.keys(SH)[0]);


// ---------- Chi tiết môn học: bấm vào một ô trên thời khóa biểu ----------
let infoFrom = null;
const rangeTxt = set => {
  const w = [...set].sort((a, b) => a - b), out = [];
  for (let i = 0; i < w.length; i++) {
    let k = i;
    while (k + 1 < w.length && w[k + 1] === w[k] + 1) k++;
    out.push(k > i ? `${w[i]}–${w[k]}` : `${w[i]}`);
    i = k;
  }
  return out.join(', ');
};
function showInfo(gid, si, from) {
  const ch = chosen();
  const g = ch.find(x => x.id === gid);
  if (!g) return;
  const cur = g.s[si] || g.s[0];
  const others = ch.filter(o => o.id !== g.id && gc(g, o));
  const allW = new Set(g.s.flatMap(p => [...p.wk]));
  const hol = [];
  if (HD) g.s.forEach(p => [...p.wk].sort((a, b) => a - b).forEach(w => {
    const n = holAt(w, p.d);
    if (n) hol.push(`${DN[p.d]} ${dm(dateOf(w, p.d))} (tuần ${w}): ${n}`);
  }));
  const rows = g.s.map(p => {
    const w = [...p.wk].sort((a, b) => a - b);
    const dates = HD && w.length ? `<span class="info-sub">Từ ${dm(dateOf(w[0], p.d))} đến ${dm(dateOf(w[w.length - 1], p.d))}</span>` : '';
    return `<li class="${p === cur ? 'now' : ''}"><b>${esc(DN[p.d])}</b> · Tiết ${p.a}–${p.b} (${tm(p.a, p.b)}) · Phòng <b>${esc(p.room)}</b><span class="info-sub">Tuần ${esc(rangeTxt(p.wk))}</span>${dates}</li>`;
  }).join('');
  $('#info').innerHTML = `<div class="dlg dlg-info" role="dialog" aria-modal="true" aria-labelledby="info-t">
    <button type="button" class="info-x" data-info="close" aria-label="Đóng">✕</button>
    <span class="info-kicker">Chi tiết học phần</span>
    <h2 id="info-t">${esc(g.name)}</h2>
    <div class="info-code"><code>${esc(g.id)}</code><button type="button" data-info="copy" data-code="${esc(g.id)}">Sao chép mã</button></div>
    <dl class="info-grid">
      <div><dt>Số tín chỉ</dt><dd>${esc(g.tc)}</dd></div>
      <div><dt>Nhóm</dt><dd>${esc(num(g))}</dd></div>
      <div><dt>Mã học phần</dt><dd>${esc(g.mh)}</dd></div>
      <div><dt>Thời gian học</dt><dd>${allW.size} tuần (${esc(rangeTxt(allW))})</dd></div>
    </dl>
    <h3>Lịch học</h3>
    <ul class="info-list">${rows}</ul>
    ${hol.length ? `<h3>Buổi rơi vào ngày nghỉ lễ</h3><ul class="info-hol">${hol.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${others.length ? `<div class="info-warn">Đang trùng lịch với: ${others.map(o => esc(o.name)).join(', ')}</div>` : ''}
    <div class="bt"><button type="button" class="pri" data-info="close">Đóng</button></div>
  </div>`;
  infoFrom = from || null;
  $('#info').hidden = false;
  const x = $('#info .info-x');
  if (x) x.focus();
}
function closeInfo() {
  $('#info').hidden = true;
  $('#info').innerHTML = '';
  if (infoFrom && document.contains(infoFrom)) infoFrom.focus();
  infoFrom = null;
}
function copyText(t) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).then(() => toast('Đã sao chép mã ' + t), () => copyFallback(t));
  } else copyFallback(t);
}
function copyFallback(t) {
  const a = document.createElement('textarea');
  a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
  document.body.appendChild(a); a.select();
  try { document.execCommand('copy'); toast('Đã sao chép mã ' + t); } catch (e) { toast('Không sao chép được, hãy chọn và sao chép thủ công.'); }
  a.remove();
}
$('#grid').addEventListener('click', e => {
  const b = e.target.closest('.blk');
  if (b) showInfo(b.dataset.g, +b.dataset.s, b);
});
$('#grid').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const b = e.target.closest('.blk');
  if (!b) return;
  e.preventDefault();
  showInfo(b.dataset.g, +b.dataset.s, b);
});
$('#info').addEventListener('click', e => {
  if (e.target === $('#info') || e.target.closest('[data-info="close"]')) closeInfo();
  else { const c = e.target.closest('[data-info="copy"]'); if (c) copyText(c.dataset.code); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#info').hidden) closeInfo(); });
