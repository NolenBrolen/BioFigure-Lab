
const NS = 'http://www.w3.org/2000/svg';
const GEOM = 'path,circle,ellipse,rect,line,polyline,polygon';
const SKIP = 'defs,clipPath,mask,linearGradient,radialGradient,pattern,symbol';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
const f = (n) => Math.round(n * 100) / 100;
const g1 = (n) => Math.round(n * 10) / 10;
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const lum = (c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const darken = (c, k) => c.map((v) => v * (1 - k));
const WHITE = [255, 255, 255];

function parseColor(s) {
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) return m[1].split(',').slice(0, 3).map(Number);
  if (s[0] === '#') {
    const h = s.length === 4 ? s.slice(1).split('').map((x) => x + x).join('') : s.slice(1, 7);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  return null;
}

function paint(v, svg) {
  if (!v || v === 'none') return null;
  const u = v.match(/url\("?#([^")]+)"?\)/);
  if (u) {
    const g = svg.querySelector('#' + CSS.escape(u[1]));
    const stops = g ? [...g.querySelectorAll('stop')] : [];
    if (!stops.length) return null;
    const s = stops[Math.floor(stops.length / 2)];
    return parseColor(s.getAttribute('stop-color') || getComputedStyle(s).stopColor);
  }
  return parseColor(v);
}

function sampleGeom(g, m, sc, closed) {
  const L = g.getTotalLength();
  const n = Math.max(6, Math.ceil((L * sc) / 0.7));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const p = g.getPointAtLength((L * i) / n);
    pts.push([m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]);
  }
  const first = pts[0], last = pts[pts.length - 1];
  if (closed) pts.pop();
  else if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.5) { pts.pop(); closed = true; }
  return { pts, closed };
}

export function flattenD(d, m, sc) {
  if (/[aA]/.test(d)) return null;
  const tok = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) || [];
  const T = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  const subs = [];
  let cur = null, x = 0, y = 0, sx = 0, sy = 0, cmd = '', lc = null, i = 0;
  const num = () => +tok[i++];
  const add = (px, py) => cur.pts.push(T(px, py));
  const curve = (pts, fn) => {
    let L = 0;
    for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    const n = Math.max(2, Math.ceil((L * sc) / 0.8));
    for (let k = 1; k <= n; k++) { const p = fn(k / n); add(p[0], p[1]); }
  };
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'Z') {
      if (cur) cur.closed = true;
      x = sx; y = sy; lc = null; cur = null;
      continue;
    }
    if (!cur && C !== 'M') { cur = { pts: [T(x, y)], closed: false }; subs.push(cur); }
    if (C === 'M') {
      x = ox + num(); y = oy + num(); sx = x; sy = y;
      cur = { pts: [T(x, y)], closed: false }; subs.push(cur);
      cmd = rel ? 'l' : 'L'; lc = null;
    } else if (C === 'L' || C === 'H' || C === 'V') {
      const nx = C === 'V' ? x : ox + num(), ny = C === 'H' ? y : oy + num();
      const L = Math.hypot(nx - x, ny - y), n = Math.max(1, Math.ceil((L * sc) / 0.8));
      for (let k = 1; k <= n; k++) add(x + ((nx - x) * k) / n, y + ((ny - y) * k) / n);
      x = nx; y = ny; lc = null;
    } else if (C === 'C' || C === 'S') {
      let c1;
      if (C === 'S') c1 = lc && lc.c ? [2 * x - lc.p[0], 2 * y - lc.p[1]] : [x, y];
      else c1 = [ox + num(), oy + num()];
      const c2 = [ox + num(), oy + num()], p = [ox + num(), oy + num()], p0 = [x, y];
      curve([p0, c1, c2, p], (t) => { const u = 1 - t; return [0, 1].map((a) => u * u * u * p0[a] + 3 * u * u * t * c1[a] + 3 * u * t * t * c2[a] + t * t * t * p[a]); });
      x = p[0]; y = p[1]; lc = { c: true, p: c2 };
    } else if (C === 'Q' || C === 'T') {
      let c;
      if (C === 'T') c = lc && lc.q ? [2 * x - lc.p[0], 2 * y - lc.p[1]] : [x, y];
      else c = [ox + num(), oy + num()];
      const p = [ox + num(), oy + num()], p0 = [x, y];
      curve([p0, c, p], (t) => { const u = 1 - t; return [0, 1].map((a) => u * u * p0[a] + 2 * u * t * c[a] + t * t * p[a]); });
      x = p[0]; y = p[1]; lc = { q: true, p: c };
    } else return null;
  }
  return subs.map((s) => {
    const p = s.pts;
    let closed = s.closed;
    if (p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.5) { p.pop(); closed = true; }
    return { pts: p, closed };
  });
}

function sampleEl(el, m, sc, tmp) {
  const out = [];
  if (el.tagName === 'path') {
    const d = el.getAttribute('d') || '';
    const fast = flattenD(d, m, sc);
    if (fast) return fast.filter((s) => s.pts.length > 1);
    const parts = /m/.test(d.slice(1)) ? [d] : d.split(/(?=M)/).filter((p) => p.trim());
    for (const p of parts) {
      tmp.setAttribute('d', p);
      out.push(sampleGeom(tmp, m, sc, /z\s*$/i.test(p.trim())));
    }
  } else {
    out.push(sampleGeom(el, m, sc, !['line', 'polyline'].includes(el.tagName)));
  }
  return out.filter((s) => s.pts.length > 1);
}

function clipFor(el, svg, tmp, cache) {
  const ref = el.closest('[clip-path]');
  if (!ref || !svg.contains(ref)) return null;
  if (cache.has(ref)) return cache.get(ref);
  const id = (ref.getAttribute('clip-path').match(/#([^)"]+)/) || [])[1];
  const cp = id && svg.querySelector('#' + CSS.escape(id));
  let rings = null;
  if (cp) {
    const m = ref.getCTM();
    const sc = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    rings = [...cp.querySelectorAll(GEOM)].flatMap((c) => sampleEl(c, m, sc, tmp).map((s) => s.pts));
  }
  cache.set(ref, rings);
  return rings;
}

function band(sub, r, round, joinStart, joinEnd) {
  const { rings, left, right, capS, capE } = bandParts(sub, r, round);
  if (sub.closed) return { rings, edges: rings.map((p) => ({ pts: p, closed: true })) };
  const rRev = [...right].reverse();
  let edges;
  if (!joinStart && !joinEnd) edges = [{ pts: rings[0], closed: true }];
  else if (joinStart && joinEnd) edges = [{ pts: left, closed: false }, { pts: rRev, closed: false }];
  else if (joinEnd) edges = [{ pts: [...rRev, ...capS, ...left], closed: false }];
  else edges = [{ pts: [...left, ...capE, ...rRev], closed: false }];
  return { rings, edges };
}

function bandParts({ pts, closed }, r, round) {
  const n = pts.length;
  const k = Math.max(2, Math.ceil(r / 0.7));
  const nor = pts.map((_, i) => {
    const a = pts[closed ? (i - k + n) % n : Math.max(0, i - k)];
    const b = pts[closed ? (i + k) % n : Math.min(n - 1, i + k)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  });
  const left = pts.map((p, i) => [p[0] + nor[i][0] * r, p[1] + nor[i][1] * r]);
  const right = pts.map((p, i) => [p[0] - nor[i][0] * r, p[1] - nor[i][1] * r]);
  if (closed) return { rings: [left, right], left, right, capS: [], capE: [] };
  const cap = (c, a0) => {
    const arr = [];
    if (!round) return arr;
    for (let j = 1; j < 10; j++) {
      const a = a0 - (Math.PI * j) / 10;
      arr.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
    }
    return arr;
  };
  const aEnd = Math.atan2(nor[n - 1][1], nor[n - 1][0]);
  const aStart = Math.atan2(nor[0][1], nor[0][0]) + Math.PI;
  const capE = cap(pts[n - 1], aEnd), capS = cap(pts[0], aStart);
  return { rings: [[...left, ...capE, ...[...right].reverse(), ...capS]], left, right, capS, capE };
}

const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.8;
const isWhite = (c) => c.every((v) => v >= 250);

export function collectDom(svgText, host) {
  host.innerHTML = svgText;
  const svg = host.querySelector('svg');
  svg.setAttribute('width', '128');
  svg.setAttribute('height', '128');
  const tmp = document.createElementNS(NS, 'path');
  svg.appendChild(tmp);
  const els = [];
  const clipCache = new Map();
  for (const el of svg.querySelectorAll(GEOM)) {
    if (el === tmp || el.closest(SKIP)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    let op = 1;
    for (let n = el; n && n !== svg; n = n.parentNode) op *= +(n.getAttribute('opacity') ?? 1);
    const m = el.getCTM();
    const sc = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    els.push({
      subs: sampleEl(el, m, sc, tmp),
      fill: paint(cs.fill, svg),
      stroke: paint(cs.stroke, svg),
      fo: op * +cs.fillOpacity,
      so: op * +cs.strokeOpacity,
      sw: parseFloat(cs.strokeWidth) * sc,
      rule: cs.fillRule,
      round: cs.strokeLinecap === 'round',
      clip: clipFor(el, svg, tmp, clipCache),
    });
  }
  host.innerHTML = '';
  return els;
}

export function analyze(svgText, host, opts = {}) {
  return buildItems(collectDom(svgText, host), opts);
}

export function buildItems(els, opts = {}) {
  const items = [];
  els.forEach(({ subs, fill, stroke, fo, so, sw, rule, round, clip }, src) => {
    const strokeOn = stroke && so > 0.05 && sw > 0;
    if (fill && fo > 0.05) {
      const rings = subs.map((s) => s.pts);
      const eraser = isWhite(fill) && !strokeOn;
      items.push({ kind: 'shape', src, rings, edges: rings.map((p) => ({ pts: p, closed: true })), rule, color: mix(fill, WHITE, 1 - Math.min(1, fo)), alpha: fo, stroke: strokeOn ? stroke : null, sw, clip, eraser });
    } else if (strokeOn) {
      const color = mix(stroke, WHITE, 1 - Math.min(1, so));
      for (const s of subs) items.push({ kind: 'stroke', sub: s, color, sw, clip, round, eraser: isWhite(stroke) });
    }
  });
  const strokes = items.filter((it) => it.kind === 'stroke' && !it.sub.closed);
  const touches = (it, p) => strokes.some((o) => o !== it && o.eraser === it.eraser && Math.abs(o.sw - it.sw) < 0.2 && hex(o.color) === hex(it.color) && (near(o.sub.pts[0], p) || near(o.sub.pts[o.sub.pts.length - 1], p)));
  const out = items.map((it) => {
    if (it.kind !== 'stroke') return it;
    const s = it.sub;
    if (it.sw <= 4) return { kind: 'line', pts: s.pts, closed: s.closed, color: it.color, sw: it.sw, clip: it.clip };
    const js = !s.closed && touches(it, s.pts[0]);
    const je = !s.closed && touches(it, s.pts[s.pts.length - 1]);
    const { rings, edges } = band(s, it.sw / 2, it.round, js, je);
    return { kind: 'shape', rings, edges, rule: s.closed ? 'evenodd' : 'nonzero', color: it.color, stroke: null, sw: 0, clip: it.clip, band: true, eraser: it.eraser };
  });
  if (opts.silhouette) {
    const pieces = out.filter((it) => it.kind === 'shape' && !it.eraser);
    const sat = (c) => (Math.max(...c) - Math.min(...c)) / 255;
    let wsum = 0, ssum = 0, lsum = 0;
    for (const it of pieces) { const a = area(it.rings); wsum += a; ssum += sat(it.color) * a; lsum += lum(it.color) * a; }
    const coatSat = ssum / (wsum || 1), coatLum = lsum / (wsum || 1);
    const eyeLum = opts.raster ? Math.min(0.32, coatLum * 0.6) : 0.18;
    const hue = (c) => { const [r, g, b] = c, mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); if (!d) return 0; const h = mx === r ? (g - b) / d : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return ((h * 60) + 360) % 360; };
    let hx = 0, hy = 0;
    for (const it of pieces) { const w = area(it.rings) * sat(it.color), h = hue(it.color) * Math.PI / 180; hx += Math.cos(h) * w; hy += Math.sin(h) * w; }
    const coatHue = (Math.atan2(hy, hx) * 180 / Math.PI + 360) % 360;
    const hueGap = (c) => { const d = Math.abs(hue(c) - coatHue) % 360; return Math.min(d, 360 - d); };
    const furShade = (c) => opts.inner?.furShade && hueGap(c) < 12;
    for (const it of pieces) {
      const feature = (sat(it.color) - coatSat > 0.12 && !furShade(it.color)) || lum(it.color) < 0.18 || (lum(it.color) < eyeLum && area(it.rings) < 20);
      it.shade = opts.inner?.shade ?? 1;
      if (!feature) it.patch = true;
      else it.feature = true;
    }
    const rings = opts.silhouette;
    out.unshift({ kind: 'shape', rings, edges: rings.map((p) => ({ pts: p, closed: true })), rule: 'evenodd', color: [255, 255, 255], stroke: null, sw: 0, clip: null, silhouette: true });
    if (opts.raster) {
      const o = { ...INNER, ...opts.inner };
      const add = new Set(o.add ?? []), remove = new Set(o.remove ?? []);
      const auto = pieces.filter((it) => it.patch && !add.has(it.src) && !remove.has(it.src));
      const areas = o.areas ?? [];
      const inBox = (p, b) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];
      const owner = (p) => { for (let i = areas.length - 1; i >= 0; i--) if (inBox(p, areas[i].box)) return i; return -1; };
      const runs = contrastEdges(auto, opts.raster, o, (p) => owner(p) === -1);
      areas.forEach((a, i) => runs.push(...contrastEdges(auto, opts.raster, { ...o, ...a }, (p) => owner(p) === i)));
      const picked = pieces.filter((it) => add.has(it.src));
      if (picked.length) {
        runs.push(...contrastEdges(picked, opts.raster, { ...o, contrast: o.contrast * 0.4, minArea: 0 }, (p) => owner(p) === -1));
        areas.forEach((a, i) => runs.push(...contrastEdges(picked, opts.raster, { ...o, ...a, contrast: (a.contrast ?? o.contrast) * 0.4, minArea: 0 }, (p) => owner(p) === i)));
      }
      if (runs.length) out.push({ kind: 'inner-lines', edges: runs.map((pts) => ({ pts, closed: false })) });
    }
    out.push({ kind: 'outline-only', edges: rings.map((p) => ({ pts: p, closed: true })) });
  } else if (opts.patches) markPatches(out);
  if (opts.join) joinOverlaps(out);
  return out;
}

function lab(c) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = c.map(lin);
  const fx = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = fx((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = fx(0.2126 * r + 0.7152 * g + 0.0722 * b), z = fx((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const INNER = { minArea: 1.5, contrast: 11, visible: 12, probe: 0.7, minRun: 3.2, shade: 1 };

function contrastEdges(pieces, { N, rgb }, o = INNER, where = () => true) {
  const k = N / 128;
  const at = (x, y) => {
    const px = Math.min(N - 1, Math.max(0, Math.floor(x * k))), py = Math.min(N - 1, Math.max(0, Math.floor(y * k)));
    const i = (py * N + px) * 3;
    return lab([rgb[i], rgb[i + 1], rgb[i + 2]]);
  };
  const runs = [];
  for (const it of pieces) {
    if (area(it.rings) < o.minArea || isThin(it.rings)) continue;
    const own = lab(it.color);
    for (const ring of it.rings) {
      const n = ring.length;
      if (n < 3) continue;
      const ok = ring.map((p, i) => {
        if (!where(p)) return false;
        const a = ring[(i - 1 + n) % n], b = ring[(i + 1) % n];
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const nx = (-dy / l) * o.probe, ny = (dx / l) * o.probe;
        const s1 = at(p[0] + nx, p[1] + ny), s2 = at(p[0] - nx, p[1] - ny);
        if ((dE(s1, own) < o.visible && dE(s2, s1) > o.contrast) || (dE(s2, own) < o.visible && dE(s1, s2) > o.contrast)) return true;
        if (!o.gapLines) return false;
        const ux = nx / o.probe, uy = ny / o.probe;
        let d = null;
        for (const t of [-0.35, 0, 0.35]) { const c = at(p[0] + ux * t, p[1] + uy * t); if (!d || c[0] < d[0]) d = c; }
        return d[0] < Math.min(s1[0], s2[0]) && dE(d, s1) > o.contrast && dE(d, s2) > o.contrast;
      });
      for (let i = 1; i < n - 1; i++) if (!ok[i] && ok[i - 1] && ok[i + 1]) ok[i] = true;
      const startAt = ok.indexOf(false);
      if (startAt < 0) { runs.push([...ring, ring[0]]); continue; }
      let cur = [];
      for (let j = 1; j <= n; j++) {
        const i = (startAt + j) % n;
        if (ok[i]) cur.push(ring[i]);
        else if (cur.length) { runs.push(cur); cur = []; }
      }
      if (cur.length) runs.push(cur);
    }
  }
  const length = (pts) => pts.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  return runs.filter((r) => r.length > 1 && length(r) >= o.minRun);
}

function joinOverlaps(items) {
  const shapes = items.filter((it) => it.kind === 'shape' && !it.eraser && !it.band && it.rings.length);
  const inside = (p, o) => o.rings.reduce((c, r) => (insideRing(p, r) ? !c : c), false);
  const like = (a, b) => Math.hypot(a.color[0] - b.color[0], a.color[1] - b.color[1], a.color[2] - b.color[2]) / 255 < 0.25;
  const cuts = new Map();
  for (const a of shapes) {
    const probe = a.rings[0].filter((_, k) => k % 3 === 0);
    for (const b of shapes) {
      if (a === b || !like(a, b)) continue;
      const share = probe.filter((p) => inside(p, b)).length / probe.length;
      if (share > 0.05 && share < 0.95) cuts.set(a, [...(cuts.get(a) ?? []), b]);
    }
  }
  for (const [a, others] of cuts) {
    const pieces = [];
    for (const e of a.edges) {
      const pts = e.pts;
      const keep = pts.map((p) => !others.some((o) => inside(p, o)));
      if (keep.every(Boolean)) { pieces.push(e); continue; }
      const s = e.closed ? keep.indexOf(false) : 0;
      let run = [];
      for (let k = 0; k < pts.length; k++) {
        const i = (s + k) % pts.length;
        if (keep[i]) run.push(pts[i]);
        else { if (run.length > 1) pieces.push({ pts: run, closed: false }); run = []; }
      }
      if (run.length > 1) pieces.push({ pts: run, closed: false });
    }
    a.edges = pieces;
  }
}

let TUNE;
const r1 = (n) => Math.round(n * 10) / 10 || 0.1;
const TUNES = [
  { tol: 1, straight: false, seg: 1, spacing: 1, single: false, dashPairs: 16, dashRound: f },
  { tol: 1, straight: false, seg: 1, spacing: 1, single: false, dashPairs: 16, dashRound: f },
  { tol: 2.5, straight: true, seg: 1, spacing: 1, single: false, dashPairs: 6, dashRound: r1 },
  { tol: 2.5, straight: true, seg: 1.8, spacing: 1.2, single: true, dashPairs: 6, dashRound: r1 },
];

const num = (v) => {
  let t = String(Math.round(v * 100) / 100);
  if (t.startsWith('0.')) t = t.slice(1);
  else if (t.startsWith('-0.')) t = '-' + t.slice(2);
  return t === '-0' ? '0' : t;
};
export function compactD(d) {
  const tok = d.match(/[MLQZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  let out = '', prev = '', cmd = '', x = 0, y = 0, sx = 0, sy = 0, i = 0, last = '';
  const put = (v) => {
    const t = num(v);
    if (prev && !t.startsWith('-') && !(t.startsWith('.') && prev.includes('.'))) out += ' ';
    out += t; prev = t;
  };
  const letter = (c) => { if (c !== last) { out += c; prev = ''; last = c; } };
  while (i < tok.length) {
    if (/[MLQZ]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'Z') { out += 'z'; prev = ''; last = 'z'; x = sx; y = sy; continue; }
    if (cmd === 'M') {
      const nx = +tok[i++], ny = +tok[i++];
      out += 'm'; prev = ''; last = 'l'; // numbers after m are implicit l
      put(nx - x); put(ny - y);
      x = sx = nx; y = sy = ny;
      cmd = 'L';
    } else if (cmd === 'L') {
      const nx = +tok[i++], ny = +tok[i++];
      letter('l'); put(nx - x); put(ny - y);
      x = nx; y = ny;
    } else if (cmd === 'Q') {
      const cx = +tok[i++], cy = +tok[i++], nx = +tok[i++], ny = +tok[i++];
      letter('q'); put(cx - x); put(cy - y); put(nx - x); put(ny - y);
      x = nx; y = ny;
    } else i++;
  }
  return out;
}
function compactSvg(svg) {
  return svg
    .replace(/ d="([^"]+)"/g, (_, d) => ` d="${compactD(d)}"`)
    .replace(/ fill="none"/g, '')
    .replace(/ stroke-linecap="round"/g, '')
    .replace(/ stroke-linejoin="round"/g, '')
    .replace(/([" ])0\./g, '$1.')
    .replace(/(<svg[^>]*>(?:<defs>.*?<\/defs>)?)(.*)<\/svg>$/s, '$1<g fill="none" stroke-linecap="round" stroke-linejoin="round">$2</g></svg>');
}

function simplify(pts, tol = 0.12) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const dd = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / l;
      if (dd > best) { best = dd; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const ringsD = (rings) => rings.map((r) => 'M' + simplify(r, 0.12 * TUNE.tol).map((p) => g1(p[0]) + ' ' + g1(p[1])).join('L') + 'Z').join('');

function dashes(R, w, [dMin, dMax]) {
  const a = [];
  for (let i = 0; i < 16; i++) {
    const dash = dMin + R() * (dMax - dMin), gap = w * (0.25 + R() * 0.6);
    if (i < TUNE.dashPairs) a.push(TUNE.dashRound(dash), TUNE.dashRound(gap));
  }
  return a.join(' ');
}

function pencilStroke(R, pts, closed, o) {
  const out = [];
  const n = pts.length;
  if (n < 2) return out;
  const len = [0];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[n - 1] + (closed ? Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) : 0);
  for (let pass = 0; pass < o.passes; pass++) {
    const shift = o.spread ? [(R() - 0.5) * o.spread, (R() - 0.5) * o.spread] : [0, 0];
    const across = o.offsets ? o.offsets[pass % o.offsets.length] : 0;
    const p1 = R() * 6.28, p2 = R() * 6.28, w1 = 30 + R() * 30, w2 = 9 + R() * 8;
    const start = closed ? Math.floor(R() * n) : 0;
    const count = closed ? Math.round(n * (1 + (o.loop ?? 0.06) * (0.5 + R()))) : n;
    const step = Math.max(1, Math.round(1.6 / Math.max(0.3, total / n)));
    const seq = [];
    for (let j = 0; j < count; j += step) seq.push((start + j) % n);
    if (!closed && seq[seq.length - 1] !== n - 1) seq.push(n - 1);
    const pp = seq.map((i, j) => {
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      const ia = closed || i > 0 ? a : pts[i], ib = closed || i < n - 1 ? b : pts[i];
      const dx = ib[0] - ia[0], dy = ib[1] - ia[1], l = Math.hypot(dx, dy) || 1;
      const s = len[i] + (closed && j * step >= n ? total : 0);
      const wob = o.wobble * (0.65 * Math.sin((6.28 * s) / w1 + p1) + 0.35 * Math.sin((6.28 * s) / w2 + p2)) + across;
      return [pts[i][0] - (dy / l) * wob + shift[0], pts[i][1] + (dx / l) * wob + shift[1]];
    });
    if (!closed && o.overshoot) {
      const ext = (a, b) => {
        const dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1, e = o.overshoot * (0.4 + R());
        return [a[0] + (dx / l) * e, a[1] + (dy / l) * e];
      };
      pp.unshift(ext(pp[0], pp[Math.min(2, pp.length - 1)]));
      pp.push(ext(pp[pp.length - 1], pp[Math.max(0, pp.length - 3)]));
    }
    const d = 'M' + simplify(pp, 0.06 * TUNE.tol).map((p) => g1(p[0]) + ' ' + g1(p[1])).join('L');
    const op = o.opacity * (0.8 + R() * 0.2);
    out.push(`<path d="${d}" fill="none" stroke="${o.color}" stroke-width="${f(o.width)}" stroke-opacity="${f(op)}" stroke-linecap="round" stroke-linejoin="round"${o.grain ? ` stroke-dasharray="${dashes(R, o.width, o.grain)}" stroke-dashoffset="${f(R() * 20)}"` : ''}/>`);
  }
  return out;
}

function hatchLines(rings, rule, angle, spacing, R, jit = 0.25) {
  const a = (angle * Math.PI) / 180;
  const u = [Math.cos(a), Math.sin(a)], v = [-Math.sin(a), Math.cos(a)];
  const proj = rings.map((r) => r.map((p) => [p[0] * u[0] + p[1] * u[1], p[0] * v[0] + p[1] * v[1]]));
  let wMin = Infinity, wMax = -Infinity;
  for (const r of proj) for (const p of r) { wMin = Math.min(wMin, p[1]); wMax = Math.max(wMax, p[1]); }
  const lines = [];
  for (let w = wMin + spacing * R(); w < wMax; w += spacing * (1 + (R() - 0.5) * 2 * jit)) {
    const hits = [];
    for (const r of proj) {
      for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[(i + 1) % r.length];
        if ((p[1] <= w) !== (q[1] <= w)) {
          const t = (w - p[1]) / (q[1] - p[1]);
          hits.push([p[0] + t * (q[0] - p[0]), q[1] > p[1] ? 1 : -1]);
        }
      }
    }
    hits.sort((x, y) => x[0] - y[0]);
    const spans = [];
    if (rule === 'evenodd') {
      for (let i = 0; i + 1 < hits.length; i += 2) spans.push([hits[i][0], hits[i + 1][0]]);
    } else {
      let wind = 0, s0 = 0;
      for (const [s, dir] of hits) {
        const was = wind;
        wind += dir;
        if (was === 0 && wind !== 0) s0 = s;
        else if (was !== 0 && wind === 0) spans.push([s0, s]);
      }
    }
    lines.push({ w, spans: spans.filter((sp) => sp[1] - sp[0] > 0.4) });
  }
  return { lines, u, v };
}

function hatch(R, it, o) {
  const { lines, u, v } = hatchLines(it.rings, it.rule, o.angle, o.spacing * (o.zigzag ? 1 : TUNE.spacing), R, o.jitter ?? 0.25);
  const at = (s, w) => [u[0] * s + v[0] * w, u[1] * s + v[1] * w];
  const parts = [];
  const pt = (p) => g1(p[0]) + ' ' + g1(p[1]);
  const edge = () => (o.inset ?? 0) * (R() * 1.6 - 0.3) * -1 + (o.overrun ?? 0) * R();
  if (o.zigzag) {
    let runs = [];
    const flush = (r) => { if (r.pts.length > 1) parts.push('M' + r.pts.map(pt).join('L')); };
    for (const ln of lines) {
      const next = [];
      const spans = [...ln.spans].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
      for (const sp of spans) {
        const i = runs.findIndex((r) => !(sp[0] > r.prev[1] || sp[1] < r.prev[0]));
        const r = i >= 0 ? runs.splice(i, 1)[0] : { pts: [], dir: 1 };
        r.prev = sp;
        const s0 = sp[0] - edge(), s1 = sp[1] + edge();
        const w = ln.w + (R() - 0.5) * 0.4;
        if (r.dir > 0) r.pts.push(at(s0, w), at(s1, w)); else r.pts.push(at(s1, w), at(s0, w));
        r.dir = -r.dir;
        next.push(r);
      }
      runs.forEach(flush);
      runs = next;
    }
    runs.forEach(flush);
  } else {
    for (const ln of lines) {
      for (const sp of ln.spans) {
        let s = sp[0] - edge();
        const end = sp[1] + edge();
        while (s < end - 0.3) {
          const L = o.seg ? (o.seg[0] + R() * (o.seg[1] - o.seg[0])) * TUNE.seg : end - s;
          const e = Math.min(end, s + L);
          const tilt = (R() - 0.5) * (o.tilt ?? 0.8);
          const w0 = ln.w + (R() - 0.5) * 0.3, w1 = w0 + tilt;
          const bow = (R() - 0.5) * 0.6;
          const mid = at((s + e) / 2, (w0 + w1) / 2 + bow);
          parts.push(TUNE.straight ? 'M' + pt(at(s, w0)) + 'L' + pt(at(e, w1)) : 'M' + pt(at(s, w0)) + 'Q' + pt(mid) + ' ' + pt(at(e, w1)));
          s = e - (o.seg ? R() * 1.2 : 0);
        }
      }
    }
  }
  if (!parts.length) return [];
  const groups = o.zigzag ? [parts] : [[], [], []];
  if (!o.zigzag) for (const p of parts) groups[Math.floor(R() * 3)].push(p);
  const press = o.zigzag ? [1] : [0.6, 0.85, 1.1];
  return groups.filter((g) => g.length).map((g, i) =>
    `<path d="${g.join('')}" fill="none" stroke="${o.color}" stroke-width="${f(o.width)}" stroke-opacity="${f(Math.min(1, o.opacity * press[i]))}" stroke-linecap="round" stroke-linejoin="round"${o.grain ? ` stroke-dasharray="${dashes(R, o.width, o.grain)}"` : ''}/>`);
}

const GRAPHITE = '#3b3b3d';

function graphiteShade(R, it, color, strength = 1) {
  const dark = (1 - lum(it.color)) * (it.shade ?? 1);
  if (dark < 0.07) return [];
  const sp = 1.35 + 4.4 * Math.pow(1 - dark, 1.5);
  const layers = dark < 0.38 ? 1 : dark < 0.68 ? 2 : 3;
  const angles = [42, -38, 8];
  const out = [];
  for (let l = 0; l < layers; l++) {
    out.push(...hatch(R, it, { angle: angles[l] + (R() - 0.5) * 8, spacing: sp * (l ? 1.3 : 1), color, width: 0.5, opacity: (0.45 + 0.35 * dark) * strength, seg: [8, 18], inset: 0.5, grain: [2, 7] }));
  }
  return out;
}

export const STYLES = [
  {
    id: 'graphite-line',
    name: 'A · Graphite outline',
    note: 'Gray pencil, outlines only, loose double lines.',
    fill: () => [],
    patch: (R, it) => graphiteShade(R, it, GRAPHITE, 0.55),
    thin: (it) => ({ color: GRAPHITE, opacity: 0.25 + 0.6 * (1 - lum(it.color)) }),
    outline: () => ({ color: GRAPHITE, width: 0.75, passes: 2, wobble: 0.55, spread: 0.5, opacity: 0.8, grain: [3, 10] }),
    line: () => ({ color: GRAPHITE, opacity: 0.8 }),
  },
  {
    id: 'graphite-shaded',
    name: 'B · Graphite shaded',
    note: 'Gray pencil with hatching; darker colors get denser cross-hatching.',
    fill: (R, it) => graphiteShade(R, it, GRAPHITE),
    patch: (R, it) => graphiteShade(R, it, GRAPHITE),
    thin: (it) => ({ color: GRAPHITE, opacity: 0.3 + 0.65 * (1 - lum(it.color)) }),
    outline: () => ({ color: '#2b2b2d', width: 0.8, passes: 2, wobble: 0.45, spread: 0.4, opacity: 0.85, grain: [4, 12] }),
    line: () => ({ color: '#2b2b2d', opacity: 0.85 }),
  },
  {
    id: 'color-scribble',
    name: 'D · Color scribble + graphite',
    note: 'Loose back-and-forth color that runs over the edges, with a dark pencil outline on top.',
    fill: (R, it) => hatch(R, it, { angle: 60 + (R() - 0.5) * 20, spacing: 1.9, color: hex(darken(it.color, 0.05)), width: 1.5, opacity: 0.6 * (it.shade ?? 1), zigzag: true, overrun: 1.4, jitter: 0.35, grain: [5, 14] }),
    patch: (R, it) => hatch(R, it, { angle: 60 + (R() - 0.5) * 20, spacing: 2.2, color: hex(darken(it.color, 0.1)), width: 1.3, opacity: 0.5 * (it.shade ?? 1), zigzag: true, overrun: 0.6, jitter: 0.35, grain: [5, 14] }),
    thin: (it) => ({ color: hex(mix(darken(it.color, 0.25), [38, 38, 40], 0.4)), opacity: 0.8 }),
    outline: () => ({ color: '#262628', width: 1, passes: 1, wobble: 0.5, spread: 0, opacity: 0.9, loop: 0.1, grain: [6, 16] }),
    line: () => ({ color: '#262628', opacity: 0.9 }),
  },
];

const perimeter = (rings) => rings.reduce((sum, r) => {
  let l = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; l += Math.hypot(q[0] - p[0], q[1] - p[1]); }
  return sum + l;
}, 0);
const isThin = (rings) => (2 * area(rings)) / (perimeter(rings) || 1) < 0.9 && area(rings) < 60;

const area = (rings) => rings.reduce((sum, r) => {
  let a = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return sum + Math.abs(a) / 2;
}, 0);

function insideRing(p, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  }
  return c;
}

export async function silhouette(svgText, N = 256) {
  const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const cx = cv.getContext('2d');
  cx.drawImage(img, 0, 0, N, N);
  URL.revokeObjectURL(url);
  const a = cx.getImageData(0, 0, N, N).data;
  return traceSilhouette((x, y) => a[(y * N + x) * 4 + 3] > 100, N);
}

export function traceSilhouette(isOn, N) {
  const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && isOn(x, y);
  const k = 128 / N;
  const segs = new Map();
  const key = (p) => p[0] + ',' + p[1];
  const addSeg = (p, q) => { (segs.get(key(p)) || segs.set(key(p), []).get(key(p))).push(q); };
  for (let y = -1; y < N; y++) {
    for (let x = -1; x < N; x++) {
      const c = (on(x, y) ? 8 : 0) | (on(x + 1, y) ? 4 : 0) | (on(x + 1, y + 1) ? 2 : 0) | (on(x, y + 1) ? 1 : 0);
      const T = [2 * x + 2, 2 * y + 1], Rr = [2 * x + 3, 2 * y + 2], B = [2 * x + 2, 2 * y + 3], L = [2 * x + 1, 2 * y + 2];
      const table = { 1: [[L, B]], 2: [[B, Rr]], 3: [[L, Rr]], 4: [[Rr, T]], 5: [[L, T], [Rr, B]], 6: [[B, T]], 7: [[L, T]], 8: [[T, L]], 9: [[T, B]], 10: [[T, Rr], [B, L]], 11: [[T, Rr]], 12: [[Rr, L]], 13: [[Rr, B]], 14: [[B, L]] };
      for (const [p, q] of table[c] || []) addSeg(p, q);
    }
  }
  const rings = [];
  for (const start of [...segs.keys()]) {
    while (segs.get(start)?.length) {
      const ring = [];
      let cur = start;
      for (let guard = 0; guard < 100000; guard++) {
        const list = segs.get(cur);
        if (!list || !list.length) break;
        const nx = list.pop();
        const [px, py] = cur.split(',').map(Number);
        ring.push([px * k / 2, py * k / 2]);
        cur = key(nx);
        if (cur === start) break;
      }
      if (ring.length > 12) rings.push(ring);
    }
  }
  return rings.map((r) => {
    let pts = r;
    for (let pass = 0; pass < 3; pass++) pts = pts.map((p, i) => { const a1 = pts[(i - 1 + pts.length) % pts.length], b1 = pts[(i + 1) % pts.length]; return [(a1[0] + 2 * p[0] + b1[0]) / 4, (a1[1] + 2 * p[1] + b1[1]) / 4]; });
    return pts;
  }).filter((r) => area([r]) > 4);
}

function markPatches(items) {
  const shapes = items.filter((it) => it.kind === 'shape' && !it.eraser);
  shapes.forEach((it, i) => {
    const a = area(it.rings);
    const ring = it.rings[0];
    const probe = Array.from({ length: 8 }, (_, k) => ring[Math.floor((k * ring.length) / 8)]);
    for (let j = i - 1; j >= 0; j--) {
      const o = shapes[j];
      if (area(o.rings) < 2.5 * a || Math.abs(lum(o.color) - lum(it.color)) > 0.45) continue;
      const outer = simplify(o.rings[0], 0.3);
      if (probe.filter((p) => insideRing(p, outer)).length >= 7) { it.patch = true; break; }
    }
  });
}

const isSmallMark = (pts) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return x1 - x0 < 7 && y1 - y0 < 7;
};

function handLetter(R, it, col) {
  let pts = it.pts;
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length;
  const rot = ((R() - 0.5) * 10 * Math.PI) / 180, sc = 0.95 + R() * 0.1;
  const cos = Math.cos(rot) * sc, sin = Math.sin(rot) * sc;
  const dx = (R() - 0.5) * 0.4, dy = (R() - 0.5) * 0.4;
  pts = pts.map(([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin + dx, cy + (x - cx) * sin + (y - cy) * cos + dy]);
  if (it.closed) {
    const n = pts.length, s0 = Math.floor(R() * n), extra = Math.round(n * (0.06 + R() * 0.08));
    pts = Array.from({ length: n + extra }, (_, i) => pts[(s0 + i) % n]);
  }
  const out = [];
  for (const [pass, op, w] of [[0, 0.92, 0.85], [1, 0.35, 0.6]]) {
    const ph = R() * 6.28, amp = pass ? 0.18 : 0.12;
    let L = 0;
    const q = pts.map((p, i) => {
      if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
      const wob = amp * Math.sin(L / 2.2 + ph);
      return [p[0] - (ty / l) * wob, p[1] + (tx / l) * wob];
    });
    if (!it.closed) {
      const run = (a, b) => { const ex = a[0] - b[0], ey = a[1] - b[1], l = Math.hypot(ex, ey) || 1, e = 0.15 + R() * 0.25; return [a[0] + (ex / l) * e, a[1] + (ey / l) * e]; };
      q.unshift(run(q[0], q[Math.min(2, q.length - 1)]));
      q.push(run(q[q.length - 1], q[Math.max(0, q.length - 3)]));
    }
    const d = 'M' + simplify(q, 0.04).map((p) => f(p[0]) + ' ' + f(p[1])).join('L');
    out.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${f(w)}" stroke-opacity="${op}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  return out;
}

export function render(items, style, seed, paper = '#ffffff', opts = {}) {
  TUNE = TUNES[opts.size ?? 2];
  const R = rng(seed);
  const RL = rng(seed ^ 0x5bd1e995);
  const body = [];
  const defs = [];
  let clipCount = 0;
  const idPrefix = opts.idPrefix ?? 'pcl';
  for (const it of items) {
    const g = [];
    if (it.kind === 'shape') {
      const d = ringsD(it.rings);
      if (!it.patch && !(it.alpha < 0.6)) g.push(`<path d="${d}" fill="${paper}" fill-rule="${it.rule}"/>`);
      if (it.silhouette) {
      } else if (it.patch) {
        g.push(...style.patch(R, it));
      } else if (!it.eraser && isThin(it.rings) && !it.feature) {
        const t = style.thin(it);
        g.push(`<path d="${d}" fill="${t.color}" fill-opacity="${f(t.opacity)}" fill-rule="${it.rule}"/>`);
      } else if (!it.eraser) {
        g.push(...style.fill(R, it));
        const oo = TUNE.single ? { ...style.outline(it), passes: 1 } : style.outline(it);
        if (area(it.rings) > (it.feature ? 1 : 5)) for (const e of it.edges) g.push(...pencilStroke(R, e.pts, e.closed, oo));
      }
    } else if (it.kind === 'inner-lines') {
      const base = style.outline({ color: [90, 90, 90] });
      const oo = { ...base, width: base.width * 0.8, passes: 1, opacity: base.opacity * 0.85, wobble: base.wobble * 0.6, overshoot: 0.4 };
      for (const e of it.edges) g.push(...pencilStroke(R, e.pts, false, oo));
    } else if (it.kind === 'outline-only') {
      const oo = TUNE.single ? { ...style.outline({ color: [90, 90, 90] }), passes: 1 } : style.outline({ color: [90, 90, 90] });
      for (const e of it.edges) g.push(...pencilStroke(R, e.pts, e.closed, oo));
    } else if (opts.crispMarks !== false && it.sw < 1.5 && isSmallMark(it.pts)) {
      const d = 'M' + simplify(it.pts, 0.05).map((p) => g1(p[0]) + ' ' + g1(p[1])).join('L') + (it.closed ? 'Z' : '');
      const col = style.line(it).color;
      g.push(`<path d="${d}" fill="none" stroke="${paper}" stroke-width="${f(it.sw + 1.6)}" stroke-linecap="round" stroke-linejoin="round"/>`);
      if ((opts.crispMarks ?? 'hand') === 'hand') g.push(...handLetter(RL, it, col));
      else g.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${f(Math.max(0.9, it.sw))}" stroke-linecap="round" stroke-linejoin="round"/>`);
    } else {
      const lo = style.line(it);
      const k = Math.max(1, Math.round(it.sw / 1.0));
      const w = Math.min(1.1, Math.max(0.6, it.sw / k + 0.15));
      const offsets = Array.from({ length: k }, (_, i) => (k === 1 ? 0 : -it.sw / 2 + w / 2 + (i * (it.sw - w)) / (k - 1)));
      g.push(...pencilStroke(R, it.pts, it.closed, { ...lo, width: w, passes: Math.max(2, k), offsets, wobble: 0.35, spread: 0.3, overshoot: 1.2, grain: [3, 10] }));
    }
    if (it.clip) {
      const id = `${idPrefix}-${clipCount++}`;
      defs.push(`<clipPath id="${id}"><path d="${ringsD(it.clip)}"/></clipPath>`);
      body.push(`<g clip-path="url(#${id})">${g.join('')}</g>`);
    } else body.push(...g);
  }
  const svg = `<svg xmlns="${NS}" viewBox="0 0 128 128">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${body.join('')}</svg>`;
  return (opts.size ?? 2) >= 1 ? compactSvg(svg) : svg;
}
