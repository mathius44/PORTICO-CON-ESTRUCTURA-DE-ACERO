(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;

  const SERIES = {
    M: { max: 'Mmax', min: 'Mmin', unidad: 'kN·m', nombre: 'Momento flector' },
    V: { max: 'Vmax', min: 'Vmin', unidad: 'kN', nombre: 'Fuerza cortante' },
    N: { max: 'Nmax', min: 'Nmin', unidad: 'kN', nombre: 'Fuerza axial' }
  };

  function coordenada(n) {
    return { x: n.x, z: n.z != null ? n.z : n.y };
  }

  function resolverNudo(portico, ref) {
    const ns = portico.nudos || [];
    let n = ns.find(function (q) { return q.id === ref; });
    if (!n && typeof ref === 'number') n = ns[ref];
    return n ? coordenada(n) : null;
  }

  function envolventeDe(portico, barra, indice) {
    const lista = portico.envolvente || [];
    let e = lista.find(function (q) { return q.barra === barra.id; });
    if (!e) e = lista.find(function (q) { return q.barra === indice; });
    return e && e.estaciones && e.estaciones.length ? e.estaciones : null;
  }

  function geometria(portico) {
    const barras = [];
    (portico.barras || []).forEach(function (b, i) {
      const a = resolverNudo(portico, b.ni);
      const c = resolverNudo(portico, b.nj);
      if (!a || !c) return;
      barras.push({ b, a, c, est: envolventeDe(portico, b, i), idx: i });
    });
    return barras;
  }

  const COL_MAX = '#2f7fe0';
  const COL_MIN = '#ef8a17';

  function nivel(v) {
    const e = Math.pow(10, Math.floor(Math.log10(v)));
    const m = v / e;
    return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * e;
  }

  function solapa(a, b, m) {
    return !(a.x1 + m < b.x0 || b.x1 + m < a.x0 || a.y1 + m < b.y0 || b.y1 + m < a.y0);
  }

  function diagrama(portico, clave, modo, ancho) {
    const cfg = SERIES[clave];
    const ver = modo || 'env';
    const geo = geometria(portico);
    const W = Math.max(ancho || 0, 300) || 980;
    const estrecho = W < 600;
    const H = estrecho ? Math.round(W * 1.05) : Math.max(420, Math.min(600, Math.round(W * 0.46)));
    const wrap = document.createElement('div');
    wrap.className = 'diag-wrap';
    const svg = U.svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Diagrama de ' + cfg.nombre.toLowerCase() + ' del pórtico tipo' });
    wrap.appendChild(svg);
    if (!geo.length) return wrap;

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    geo.forEach(function (g) {
      [g.a, g.c].forEach(function (p) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
      });
    });
    const w = Math.max(maxX - minX, 0.1);
    const h = Math.max(maxZ - minZ, 0.1);
    const frac = 0.3;
    const s = Math.min((W - (estrecho ? 70 : 150)) / (w + 2 * frac * h), (H - (estrecho ? 195 : 160)) / (h * (1 + frac)));
    const amp = frac * h * s;
    const ox = (W - w * s) / 2;
    const base = H - 88;
    function P(p) { return { x: ox + (p.x - minX) * s, y: base - (p.z - minZ) * s }; }

    let maxAbs = 0;
    geo.forEach(function (g) {
      if (!g.est) return;
      g.est.forEach(function (e) {
        if (ver !== 'min') maxAbs = Math.max(maxAbs, Math.abs(e[cfg.max] || 0));
        if (ver !== 'max') maxAbs = Math.max(maxAbs, Math.abs(e[cfg.min] || 0));
      });
    });
    const escala = maxAbs > 0 ? amp / maxAbs : 0;

    const cTinta = U.colorVar('--tinta');
    const cSuave = U.colorVar('--suave');
    const FUENTE = 'JetBrains Mono, monospace';

    const gFondo = U.svg('g');
    const gArea = U.svg('g');
    const gBarras = U.svg('g');
    const gCotas = U.svg('g');
    const gEtq = U.svg('g');
    const gHover = U.svg('g', { 'pointer-events': 'none' });
    [gFondo, gArea, gBarras, gCotas, gEtq, gHover].forEach(function (g) { svg.appendChild(g); });

    function texto(x, y, t, op) {
      const e = U.svg('text', Object.assign({ x, y, 'font-size': '12', 'font-family': FUENTE, fill: cSuave }, op || {}));
      e.textContent = t;
      return e;
    }

    gFondo.appendChild(U.svg('line', { x1: 24, x2: W - 24, y1: base + 8, y2: base + 8, stroke: cTinta, 'stroke-opacity': '0.35', 'stroke-width': '1.5' }));
    for (let k = 24; k < W - 24; k += 14) {
      gFondo.appendChild(U.svg('line', { x1: k + 10, y1: base + 8, x2: k, y2: base + 18, stroke: cTinta, 'stroke-opacity': '0.16', 'stroke-width': '1' }));
    }

    const titulo = texto(22, 30, estrecho ? clave + ' (' + cfg.unidad + ')' : cfg.nombre + ' (' + clave + ')  ·  ' + cfg.unidad, { 'font-weight': '700', 'font-size': '14', fill: cTinta });
    gFondo.appendChild(titulo);

    const leyenda = [];
    if (ver !== 'min') leyenda.push([COL_MAX, 'Máximo']);
    if (ver !== 'max') leyenda.push([COL_MIN, 'Mínimo']);
    const ly = estrecho ? 52 : 18;
    let lx = estrecho ? 22 : W - 22;
    (estrecho ? leyenda : leyenda.slice().reverse()).forEach(function (it) {
      const ancho = it[1].length * 7.4 + 26;
      if (!estrecho) lx -= ancho;
      gFondo.appendChild(U.svg('rect', { x: lx, y: ly, width: 14, height: 14, rx: 4, fill: it[0], 'fill-opacity': '0.3', stroke: it[0], 'stroke-width': '2' }));
      gFondo.appendChild(texto(lx + 20, ly + 12, it[1], { fill: cTinta }));
      lx += estrecho ? ancho + 8 : -8;
    });

    if (escala > 0) {
      const nv = nivel(maxAbs * 0.5);
      const len = nv * escala;
      const sx = 22;
      const sy = estrecho ? 84 : 56;
      gFondo.appendChild(U.svg('line', { x1: sx, y1: sy, x2: sx + len, y2: sy, stroke: cTinta, 'stroke-width': '2' }));
      gFondo.appendChild(U.svg('line', { x1: sx, y1: sy - 5, x2: sx, y2: sy + 5, stroke: cTinta, 'stroke-width': '2' }));
      gFondo.appendChild(U.svg('line', { x1: sx + len, y1: sy - 5, x2: sx + len, y2: sy + 5, stroke: cTinta, 'stroke-width': '2' }));
      gFondo.appendChild(texto(sx + len + 8, sy + 4, 'escala = ' + U.num(nv, nv < 1 ? 2 : 0) + ' ' + cfg.unidad));
    }

    const puntos = [];
    const candidatos = [];

    geo.forEach(function (g) {
      const A = P(g.a);
      const C = P(g.c);
      const dx = C.x - A.x;
      const dy = C.y - A.y;
      const Ls = Math.hypot(dx, dy) || 1;
      const tx = dx / Ls;
      const ty = dy / Ls;
      const nx = -ty;
      const ny = tx;
      g.geom = { A, C, tx, ty, nx, ny, Ls };

      if (!g.est || escala === 0) return;
      const xf = g.est[g.est.length - 1].x || 1;
      [['max', cfg.max, COL_MAX], ['min', cfg.min, COL_MIN]].forEach(function (par) {
        if (ver !== 'env' && ver !== par[0]) return;
        const k = par[1];
        const col = par[2];
        const pts = g.est.map(function (e) {
          const u = (e.x || 0) / xf;
          const v = e[k] || 0;
          return { px: A.x + tx * Ls * u + nx * v * escala, py: A.y + ty * Ls * u + ny * v * escala, bx: A.x + tx * Ls * u, by: A.y + ty * Ls * u, v, xm: e.x || 0 };
        });
        let d = 'M' + A.x.toFixed(1) + ' ' + A.y.toFixed(1);
        pts.forEach(function (p) { d += ' L' + p.px.toFixed(1) + ' ' + p.py.toFixed(1); });
        d += ' L' + C.x.toFixed(1) + ' ' + C.y.toFixed(1) + ' Z';
        gArea.appendChild(U.svg('path', { d, class: 'd-area', fill: col, 'fill-opacity': '0.24', stroke: col, 'stroke-width': '2', 'stroke-linejoin': 'round' }));
        pts.forEach(function (p) { puntos.push({ x: p.px, y: p.py, v: p.v, serie: par[0], k, col, barra: g.b.id != null ? g.b.id : (g.b.nombre != null ? g.b.nombre : g.idx + 1), xm: p.xm }); });
        let mejor = pts[0];
        pts.forEach(function (p) { if (Math.abs(p.v) > Math.abs(mejor.v)) mejor = p; });
        if (Math.abs(mejor.v) >= maxAbs * 0.22) {
          const sg = mejor.v >= 0 ? 1 : -1;
          candidatos.push({ p: mejor, col, dir: { x: nx * sg, y: ny * sg }, tan: { x: tx, y: ty } });
        }
      });
    });

    geo.forEach(function (g) {
      const q = g.geom;
      gBarras.appendChild(U.svg('line', { x1: q.A.x, y1: q.A.y, x2: q.C.x, y2: q.C.y, stroke: cTinta, 'stroke-width': '4', 'stroke-linecap': 'round' }));
    });
    geo.forEach(function (g) {
      [g.a, g.c].forEach(function (p) {
        if (Math.abs(p.z - minZ) < 1e-6) {
          const q = P(p);
          gBarras.appendChild(U.svg('path', { d: 'M' + (q.x - 11) + ' ' + (q.y + 9) + ' L' + q.x + ' ' + (q.y + 1) + ' L' + (q.x + 11) + ' ' + (q.y + 9) + ' Z', fill: '#fff', stroke: cTinta, 'stroke-width': '2', 'stroke-linejoin': 'round' }));
        }
      });
    });

    const dimY = base + 44;
    gCotas.appendChild(U.svg('line', { x1: ox, x2: ox + w * s, y1: dimY, y2: dimY, stroke: cSuave, 'stroke-width': '1' }));
    [ox, ox + w * s].forEach(function (x) {
      gCotas.appendChild(U.svg('line', { x1: x, x2: x, y1: dimY - 6, y2: dimY + 6, stroke: cSuave, 'stroke-width': '1' }));
    });
    gCotas.appendChild(texto(ox + (w * s) / 2, dimY + 20, 'L = ' + U.num(w, 2) + ' m   ·   h = ' + U.num(h, 2) + ' m', { 'text-anchor': 'middle' }));

    candidatos.sort(function (a, b) { return Math.abs(b.p.v) - Math.abs(a.p.v); });
    const ocupados = [];
    let n = 0;
    candidatos.forEach(function (c) {
      if (n >= 16) return;
      const txt = U.num(c.p.v, 1);
      const bw = txt.length * 7.4 + 14;
      const bh = 20;
      const intentos = [];
      [14, 30, 48].forEach(function (d) { [0, 1, -1].forEach(function (o) { intentos.push([d, o * (bw * 0.7 + 6)]); }); });
      for (let t = 0; t < intentos.length; t++) {
        const cx = c.p.px;
        const cy = c.p.py;
        const x = cx + c.dir.x * intentos[t][0] + c.tan.x * intentos[t][1];
        const y = cy + c.dir.y * intentos[t][0] + c.tan.y * intentos[t][1];
        const r = { x0: x - bw / 2, x1: x + bw / 2, y0: y - bh / 2, y1: y + bh / 2 };
        if (r.x0 < 4 || r.x1 > W - 4 || r.y0 < (estrecho ? 96 : 40) || r.y1 > H - 4) continue;
        if (ocupados.some(function (o) { return solapa(r, o, 4); })) continue;
        ocupados.push(r);
        n++;
        gEtq.appendChild(U.svg('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: c.col, 'stroke-width': '1' }));
        gEtq.appendChild(U.svg('circle', { cx, cy, r: 3.5, fill: c.col, stroke: '#fff', 'stroke-width': '1.5' }));
        gEtq.appendChild(U.svg('rect', { x: r.x0, y: r.y0, width: bw, height: bh, rx: 7, fill: '#fff', stroke: c.col, 'stroke-width': '1.5' }));
        gEtq.appendChild(texto(x, y + 4, txt, { 'text-anchor': 'middle', fill: cTinta, 'font-weight': '600' }));
        break;
      }
    });

    const tip = document.createElement('div');
    tip.className = 'diag-tip';
    wrap.appendChild(tip);
    const marca = U.svg('circle', { r: 6, fill: 'none', 'stroke-width': '2.5', visibility: 'hidden' });
    gHover.appendChild(marca);
    svg.addEventListener('pointermove', function (e) {
      const rc = svg.getBoundingClientRect();
      const f = W / rc.width;
      const mx = (e.clientX - rc.left) * f;
      const my = (e.clientY - rc.top) * f;
      let mejor = null;
      let dm = 30 * f;
      puntos.forEach(function (p) {
        const d = Math.hypot(p.x - mx, p.y - my);
        if (d < dm) { dm = d; mejor = p; }
      });
      if (!mejor) { tip.style.opacity = '0'; marca.setAttribute('visibility', 'hidden'); return; }
      marca.setAttribute('cx', mejor.x);
      marca.setAttribute('cy', mejor.y);
      marca.setAttribute('stroke', mejor.col);
      marca.setAttribute('visibility', 'visible');
      tip.textContent = '';
      const b = document.createElement('b');
      b.textContent = mejor.k + ' = ' + U.num(mejor.v, 2) + ' ' + cfg.unidad;
      b.style.color = mejor.col;
      const sp = document.createElement('span');
      sp.textContent = 'Barra ' + mejor.barra + ' · a ' + U.num(mejor.xm, 2) + ' m del nudo inicial';
      tip.appendChild(b);
      tip.appendChild(sp);
      tip.style.opacity = '1';
      const px = (mejor.x / f);
      const py = (mejor.y / f);
      tip.style.left = Math.min(Math.max(px, 90), rc.width - 90) + 'px';
      tip.style.top = (py - 12) + 'px';
    });
    svg.addEventListener('pointerleave', function () { tip.style.opacity = '0'; marca.setAttribute('visibility', 'hidden'); });

    return wrap;
  }

  function maximos(portico, clave) {
    const cfg = SERIES[clave];
    let mx = -Infinity;
    let mn = Infinity;
    (portico.envolvente || []).forEach(function (e) {
      (e.estaciones || []).forEach(function (s) {
        if (typeof s[cfg.max] === 'number') mx = Math.max(mx, s[cfg.max]);
        if (typeof s[cfg.min] === 'number') mn = Math.min(mn, s[cfg.min]);
      });
    });
    return { max: isFinite(mx) ? mx : null, min: isFinite(mn) ? mn : null, unidad: cfg.unidad };
  }

  UI.graficos = { diagrama, maximos, SERIES };
})(window);
