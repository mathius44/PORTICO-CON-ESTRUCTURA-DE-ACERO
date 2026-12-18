(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;
  const el = U.el;

  const COLUMNAS = [
    { k: 'id', t: 'ID', n: false },
    { k: 'rol', t: 'Rol', n: false },
    { k: 'perfil', t: 'Perfil', n: false },
    { k: 'L', t: 'L (m)', n: true, d: 2 },
    { k: 'peso_kg', t: 'Peso (kg)', n: true, d: 1 },
    { k: 'Pu', t: 'Pu (kN)', n: true, d: 1 },
    { k: 'Mu', t: 'Mu (kN·m)', n: true, d: 1 },
    { k: 'Vu', t: 'Vu (kN)', n: true, d: 1 },
    { k: 'ratio', t: 'U', n: true, d: 3 },
    { k: 'estado', t: 'Estado', n: false }
  ];

  const T = {
    est: null,
    cb: null,
    firma: null,
    visor: null,
    visorEl: null,
    modo: 'util',
    filtro: 'todos',
    orden: { k: 'ratio', dir: -1 },
    visibles: 120,
    sel: null,
    diag: 'M',
    diagModo: 'env',
    nodos: {}
  };

  function estadoDe(r) {
    if (typeof r !== 'number') return { t: '—', c: 'aviso' };
    if (r <= 0.9) return { t: 'Conforme', c: 'ok' };
    if (r <= 1.0) return { t: 'Con observación', c: 'aviso' };
    return { t: 'No conforme', c: 'mal' };
  }

  function claseUtil(r) {
    if (r <= 0.9) return 'ok';
    if (r <= 1.0) return 'aviso';
    return 'mal';
  }

  function criticaTxt(res) {
    const b = res.resumen.barraCritica;
    if (!b) return '—';
    if (typeof b === 'object') return (b.id || '') + (b.perfil ? ' · ' + b.perfil : '');
    const barra = (res.barras || []).find(function (x) { return x.id === b; });
    return b + (barra ? ' · ' + barra.perfil : '');
  }

  function cab(idx, titulo, sub) {
    return el('div', null,
      el('div', { clase: 'tarjeta-cab' }, el('span', { clase: 'idx' }, idx), el('h3', null, titulo)),
      sub ? el('p', { clase: 'tarjeta-sub' }, sub) : null);
  }

  function metrica(titulo, valor, unidad, sub, clase) {
    const v = valor && valor.n !== undefined ? U.cuenta(valor.n, valor.d, null, 'm-v-n') : valor;
    return el('div', { clase: 'metrica rev' + (clase ? ' ' + clase : '') },
      el('p', { clase: 'm-t' }, titulo),
      el('p', { clase: 'm-v' }, v, unidad ? el('small', null, unidad) : null),
      sub ? el('p', { clase: 'm-s' }, sub) : null);
  }

  function seccionResumen(res) {
    const r = res.resumen;
    const clU = claseUtil(r.ratioMax);
    const servicioAplica = !!res.servicio;
    return el('div', { clase: 'resumen-grid' },
      metrica('Peso total', { n: r.peso_t, d: 2 }, 't', 'Acero estructural'),
      metrica('Barras', { n: r.nBarras, d: 0 }, null, 'Elementos modelados'),
      metrica('Nudos', { n: r.nNudos, d: 0 }, null, 'Puntos únicos'),
      metrica('U máxima', { n: r.ratioMax, d: 3 }, null, 'Crítica: ' + criticaTxt(res), clU),
      metrica('Resistencia', r.cumpleResistencia ? 'Cumple' : 'No cumple', null, 'AISC 360-22 LRFD', r.cumpleResistencia ? 'ok' : 'mal'),
      metrica('Servicio', servicioAplica ? (r.cumpleServicio ? 'Cumple' : 'No cumple') : 'No evaluado', null, servicioAplica ? 'Flecha y deriva' : 'Solo en naves', servicioAplica ? (r.cumpleServicio ? 'ok' : 'mal') : ''));
  }

  function leyenda() {
    const sem = UI.visor.SEMAFORO;
    return el('div', { clase: 'leyenda', id: 'res-leyenda' },
      el('span', null, el('i', { style: 'background:' + sem.ok }), 'U ≤ 0.90'),
      el('span', null, el('i', { style: 'background:' + sem.aviso }), '0.90 < U ≤ 1.00'),
      el('span', null, el('i', { style: 'background:' + sem.mal }), 'U > 1.00'));
  }

  function leyendaRol() {
    const items = [['pilar', '--tinta'], ['viga', '--primario'], ['amarre', '--acento'], ['correa', '--secundario']];
    return el('div', { clase: 'leyenda', id: 'res-leyenda' }, items.map(function (i) {
      return el('span', null, el('i', { style: 'background:var(' + i[1] + ')' }), i[0]);
    }), el('span', null, 'y demás roles'));
  }

  function seccionVisor(res) {
    if (!T.visorEl) {
      T.visorEl = el('div', { clase: 'visor', 'aria-label': 'Modelo 3D coloreado por utilización' });
      T.visor = UI.visor.crear(T.visorEl, {
        tooltip: true,
        alClic: function (it) { seleccionar(it.id, true); }
      });
    }
    const btns = [['util', 'Utilización'], ['rol', 'Rol']].map(function (m) {
      return el('button', {
        type: 'button', 'aria-pressed': T.modo === m[0] ? 'true' : 'false',
        onclick: function (e) {
          T.modo = m[0];
          T.visor.colorear(m[0]);
          e.currentTarget.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
          e.currentTarget.setAttribute('aria-pressed', 'true');
          const lg = document.getElementById('res-leyenda');
          if (lg) lg.replaceWith(m[0] === 'util' ? leyenda() : leyendaRol());
        }
      }, m[1]);
    });
    const etq = el('div', { clase: 'visor-etiqueta' });
    if (res.predimensionamiento) etq.appendChild(el('span', { clase: 'chip chip-pre' }, 'Predimensionamiento'));
    etq.appendChild(el('span', { clase: 'chip mono' }, U.num(res.resumen.nBarras, 0) + ' barras'));
    const viejas = T.visorEl.querySelector('.visor-etiqueta');
    if (viejas) viejas.remove();
    T.visorEl.appendChild(etq);
    T.visor.cargar(res.modelo, res.barras);
    T.visor.colorear(T.modo);
    return el('div', { clase: 'tarjeta visor-card res-visor reg rev' },
      T.visorEl,
      el('div', { clase: 'visor-pie' }, T.modo === 'util' ? leyenda() : leyendaRol(), el('span', { clase: 'modo-sel' }, btns)));
  }

  function medidor(titulo, valor, limite, unidad, dec, cumple, notaLim) {
    const max = limite * 1.5;
    const pct = Math.max(2, Math.min(100, (valor / max) * 100));
    return el('div', { clase: 'medidor' },
      el('div', { clase: 'medidor-cab' }, el('b', null, titulo),
        el('span', { clase: 'mono' }, U.num(valor, dec) + ' ' + unidad),
        el('span', { clase: 'estado ' + (cumple ? 'ok' : 'mal') }, cumple ? 'Cumple' : 'No cumple')),
      el('div', { clase: 'medidor-pista' },
        el('div', { clase: 'medidor-barra' + (cumple ? '' : ' mal'), style: 'width:' + pct + '%' }),
        el('div', { clase: 'medidor-lim', style: 'left:' + (100 / 1.5) + '%' })),
      el('div', { clase: 'medidor-pie' }, el('span', null, '0'), el('span', null, notaLim + ' ' + U.num(limite, dec) + ' ' + unidad)));
  }

  function seccionServicio(res) {
    const s = res.servicio;
    const cuerpo = el('div', { clase: 'panel-lista' });
    if (!s) {
      cuerpo.appendChild(el('p', { clase: 'tarjeta-sub' }, 'Servicio no evaluado: la flecha y la deriva se verifican solo en naves.'));
    } else {
      cuerpo.appendChild(medidor('Flecha de cumbrera (D + L)', s.flecha_mm, s.flechaLim_mm, 'mm', 1, s.cumpleFlecha, 'Límite'));
      cuerpo.appendChild(medidor('Deriva lateral E.030', s.deriva, s.derivaLim, '', 4, s.cumpleDeriva, 'Límite'));
    }
    return el('div', { clase: 'tarjeta rev' }, cab('01', 'Servicio', 'Flecha vertical y deriva inelástica contra su límite.'), cuerpo);
  }

  function seccionSismo(res) {
    const s = res.sismo;
    if (!s) {
      return el('div', { clase: 'tarjeta rev' }, cab('02', 'Sismo E.030', 'No se calculó cortante basal para este tipo de estructura.'));
    }
    const c = el('div', { clase: 'tarjeta rev' }, cab('02', 'Sismo E.030', 'V = (Z · U · C · S / R) · P, con P = PD + 0.25 PL.'));
    const campos = [['Z', s.Z, 2], ['U', s.U, 2], ['C', s.C, 2], ['S', s.S, 2], ['R', s.R, 1], ['PD (kN)', s.PD, 2], ['PL (kN)', s.PL, 2], ['P (kN)', s.P, 2], ['V (kN)', s.V, 2], ['ZUCS/R', s.coef, 4]];
    const dl = el('dl', { clase: 'dl-cuad' });
    campos.forEach(function (f) {
      if (typeof f[1] !== 'number') return;
      dl.appendChild(el('div', null, el('dt', null, f[0]), el('dd', null, U.num(f[1], f[2]))));
    });
    c.appendChild(dl);
    return c;
  }

  function filas() {
    const res = T.est.resultado;
    let lista = (res.barras || []).slice();
    if (T.filtro !== 'todos') lista = lista.filter(function (b) { return b.rol === T.filtro; });
    const k = T.orden.k;
    const dir = T.orden.dir;
    if (k) {
      lista.sort(function (a, b) {
        const va = k === 'estado' ? a.ratio : a[k];
        const vb = k === 'estado' ? b.ratio : b[k];
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
        return String(va == null ? '' : va).localeCompare(String(vb == null ? '' : vb), 'es', { numeric: true }) * dir;
      });
    }
    return lista;
  }

  function celda(col, b) {
    if (col.k === 'estado') {
      const e = estadoDe(b.ratio);
      return el('td', null, el('span', { clase: 'estado ' + e.c }, e.t));
    }
    if (col.k === 'ratio') {
      const cl = claseUtil(b.ratio);
      const colr = UI.visor.SEMAFORO[cl];
      return el('td', { clase: 'n' }, U.num(b.ratio, 3),
        el('span', { clase: 'u-barra' }, el('i', { style: 'width:' + Math.min(100, (b.ratio || 0) * 100) + '%;background:' + colr })));
    }
    if (col.n) return el('td', { clase: 'n' }, U.num(b[col.k], col.d));
    return el('td', col.k === 'id' ? { clase: 'mono' } : null, b[col.k] == null ? '—' : String(b[col.k]));
  }

  function pintarTabla() {
    const cuerpo = document.getElementById('res-tbody');
    const info = document.getElementById('res-tabla-info');
    const mas = document.getElementById('res-mas');
    if (!cuerpo) return;
    const lista = filas();
    cuerpo.textContent = '';
    const frag = document.createDocumentFragment();
    lista.slice(0, T.visibles).forEach(function (b) {
      const tr = el('tr', { clase: 'clic' + (T.sel === b.id ? ' sel' : ''), dataset: { id: b.id }, tabindex: '0' });
      COLUMNAS.forEach(function (c) { tr.appendChild(celda(c, b)); });
      tr.addEventListener('click', function () { seleccionar(b.id, false); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seleccionar(b.id, false); } });
      frag.appendChild(tr);
    });
    cuerpo.appendChild(frag);
    info.textContent = 'Mostrando ' + Math.min(lista.length, T.visibles) + ' de ' + lista.length + ' barras';
    mas.hidden = lista.length <= T.visibles;
    document.querySelectorAll('#res-thead th').forEach(function (th) {
      const k = th.dataset.k;
      th.setAttribute('aria-sort', T.orden.k === k ? (T.orden.dir > 0 ? 'ascending' : 'descending') : 'none');
    });
  }

  function seleccionar(id, desdeVisor) {
    T.sel = T.sel === id && !desdeVisor ? null : id;
    if (T.visor) T.visor.resaltar(T.sel);
    pintarTabla();
    if (T.sel && desdeVisor) {
      const fila = document.querySelector('#res-tbody tr[data-id="' + T.sel + '"]');
      if (!fila) {
        T.filtro = 'todos';
        T.visibles = 100000;
        actualizarFiltros();
        pintarTabla();
      }
      const f2 = document.querySelector('#res-tbody tr[data-id="' + T.sel + '"]');
      if (f2) f2.scrollIntoView({ block: 'nearest' });
    }
  }

  function actualizarFiltros() {
    document.querySelectorAll('#res-filtros .filtro').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.rol === T.filtro ? 'true' : 'false');
    });
  }

  function seccionTabla(res) {
    const roles = [];
    (res.barras || []).forEach(function (b) { if (roles.indexOf(b.rol) < 0) roles.push(b.rol); });
    const filtros = el('div', { clase: 'filtros', id: 'res-filtros', role: 'group', 'aria-label': 'Filtrar por rol' },
      ['todos'].concat(roles).map(function (r) {
        return el('button', {
          type: 'button', clase: 'filtro', dataset: { rol: r }, 'aria-pressed': T.filtro === r ? 'true' : 'false',
          onclick: function () { T.filtro = r; T.visibles = 120; actualizarFiltros(); pintarTabla(); }
        }, r === 'todos' ? 'Todos' : r);
      }));
    const thead = el('tr', { id: 'res-thead' }, COLUMNAS.map(function (c) {
      const th = el('th', { scope: 'col', clase: c.n ? 'n' : '', dataset: { k: c.k }, 'aria-sort': 'none' },
        el('button', { type: 'button', onclick: function () {
          if (T.orden.k === c.k) T.orden.dir *= -1; else T.orden = { k: c.k, dir: c.n ? -1 : 1 };
          pintarTabla();
        } }, c.t));
      return th;
    }));
    return el('div', { clase: 'tarjeta rev' },
      cab('03', 'Tabla de barras', 'Haz clic en una fila o en una barra del modelo para resaltarla. Ordena con los encabezados.'),
      el('div', { clase: 'tabla-barra' }, filtros, el('span', { clase: 'rango', id: 'res-tabla-info' })),
      el('div', { clase: 'tabla-wrap' }, el('table', { clase: 'tabla' },
        el('caption', { style: 'position:absolute;left:-9999px' }, 'Barras del modelo con sus esfuerzos y utilización'),
        el('thead', null, thead), el('tbody', { id: 'res-tbody' }))),
      el('button', { type: 'button', clase: 'btn btn-claro btn-chico mas', id: 'res-mas', onclick: function () { T.visibles += 120; pintarTabla(); } }, 'Mostrar más barras'));
  }

  function pintarDiagrama() {
    const cont = document.getElementById('res-diag');
    if (!cont) return;
    const p = T.est.resultado.portico;
    cont.textContent = '';
    anchoDiag = cont.clientWidth;
    cont.appendChild(UI.graficos.diagrama(p, T.diag, T.diagModo, cont.clientWidth));
    const m = UI.graficos.maximos(p, T.diag);
    const nota = document.getElementById('res-diag-nota');
    if (nota) {
      nota.textContent = 'Envolvente de las seis combinaciones LRFD. Máximo: ' + U.num(m.max, 1) + ' ' + m.unidad + ' · mínimo: ' + U.num(m.min, 1) + ' ' + m.unidad + '. Azul: valores máximos. Naranja: valores mínimos. Pasa el cursor sobre el diagrama para leer cada valor.';
    }
  }

  let anchoDiag = 0;
  let tempDiag = 0;
  root.addEventListener('resize', function () {
    const c = document.getElementById('res-diag');
    if (!c || Math.abs(c.clientWidth - anchoDiag) < 8) return;
    clearTimeout(tempDiag);
    tempDiag = setTimeout(function () { if (document.getElementById('res-diag')) pintarDiagrama(); }, 150);
  });

  function seccionDiagramas(res) {
    if (!res.portico || !res.portico.barras) return null;
    const tabs = ['M', 'V', 'N'].map(function (k) {
      return el('button', {
        type: 'button', role: 'tab', 'aria-selected': T.diag === k ? 'true' : 'false',
        onclick: function (e) {
          T.diag = k;
          e.currentTarget.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', 'false'); });
          e.currentTarget.setAttribute('aria-selected', 'true');
          pintarDiagrama();
        }
      }, k);
    });
    const modos = [['env', 'Envolvente'], ['max', 'Máximos'], ['min', 'Mínimos']].map(function (m) {
      return el('button', {
        type: 'button', 'aria-pressed': T.diagModo === m[0] ? 'true' : 'false',
        onclick: function (e) {
          T.diagModo = m[0];
          e.currentTarget.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
          e.currentTarget.setAttribute('aria-pressed', 'true');
          pintarDiagrama();
        }
      }, m[1]);
    });
    return el('div', { clase: 'tarjeta rev' },
      cab('04', 'Diagramas del pórtico tipo', 'Momento flector (M), fuerza cortante (V) y fuerza axial (N) del pórtico plano analizado.'),
      el('div', { clase: 'diag-barra' },
        el('div', { clase: 'diag-tabs', role: 'tablist', 'aria-label': 'Tipo de diagrama' }, tabs),
        el('div', { clase: 'diag-tabs diag-modos', role: 'group', 'aria-label': 'Valores a mostrar' }, modos)),
      el('div', { clase: 'diag-lienzo', id: 'res-diag' }),
      el('p', { clase: 'diag-nota', id: 'res-diag-nota' }));
  }

  const COLORES_REPARTO = ['var(--tinta)', 'var(--primario)', 'var(--acento)', 'var(--secundario)', 'color-mix(in srgb, var(--primario) 55%, #fff)', 'color-mix(in srgb, var(--acento) 45%, #fff)', 'color-mix(in srgb, var(--tinta) 35%, #fff)'];

  function areaPlanta(res) {
    const p = T.est.paramsCalculados || T.est.params || {};
    const nudos = {};
    (res.modelo.nudos || []).forEach(function (n) { nudos[n.id] = n; });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    (res.modelo.barras || []).forEach(function (b) {
      if (b.rol !== 'pilar') return;
      [nudos[b.ni], nudos[b.nj]].forEach(function (n) {
        if (!n) return;
        x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x);
        y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y);
      });
    });
    const a = (x1 - x0) * (y1 - y0);
    if (!isFinite(a) || a <= 0) return null;
    const edificio = Number(p.tipo) === 1;
    const niveles = edificio ? Math.max(1, Number(p.npis) || 1) : 1;
    return { area: a * niveles, edificio };
  }

  function dona(segmentos, total, pesoT) {
    const r = 80;
    const c = 2 * Math.PI * r;
    let acum = 0;
    const svg = U.svg('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': 'Participación del peso por tipo de barra' });
    svg.appendChild(U.svg('circle', { clase: 'pista', cx: 100, cy: 100, r }));
    const circulos = segmentos.map(function (sg, i) {
      const frac = total ? sg.kg / total : 0;
      const largo = Math.max(frac * c - 2.2, 0.5);
      const ci = U.svg('circle', { clase: 'seg', cx: 100, cy: 100, r, transform: 'rotate(-90 100 100)' });
      ci.style.stroke = sg.color;
      ci.style.strokeDashoffset = String(-acum);
      ci.style.setProperty('--len', largo.toFixed(2));
      ci.style.setProperty('--rest', (c - largo).toFixed(2));
      ci.style.setProperty('--k', String(i));
      acum += frac * c;
      svg.appendChild(ci);
      return ci;
    });
    const centro = el('div', { clase: 'dona-centro' }, el('b', null, U.cuenta(pesoT, 2, 't')), el('span', null, 'Peso total'));
    const caja = el('div', { clase: 'dona' }, svg, centro);
    return { caja, circulos };
  }

  function seccionMetrado(res) {
    const m = res.metrado || [];
    const total = m.reduce(function (a, f) { return a + (f.peso_kg || 0); }, 0);
    const totalL = m.reduce(function (a, f) { return a + (f.L_total || 0); }, 0);
    const totalN = m.reduce(function (a, f) { return a + (f.n || 0); }, 0);
    const porRol = {};
    m.forEach(function (f) { const k = f.rol || f.tipo; porRol[k] = (porRol[k] || 0) + (f.peso_kg || 0); });
    const orden = Object.keys(porRol).sort(function (a, b) { return porRol[b] - porRol[a]; });
    const colorDe = {};
    const segmentos = orden.map(function (r, i) {
      colorDe[r] = COLORES_REPARTO[i % COLORES_REPARTO.length];
      return { rol: r, kg: porRol[r], color: colorDe[r] };
    });
    const pesoT = total / 1000;
    const ap = areaPlanta(res);

    const cifras = el('div', { clase: 'met-top' },
      el('div', { clase: 'met-n' }, el('b', null, U.cuenta(pesoT, 2, 't')), el('span', null, 'Peso total')),
      el('div', { clase: 'met-n' }, el('b', null, U.cuenta(totalL, 1, 'm')), el('span', null, 'Longitud total')),
      el('div', { clase: 'met-n' }, el('b', null, U.cuenta(totalN, 0)), el('span', null, 'Barras')),
      ap ? el('div', { clase: 'met-n' }, el('b', null, U.cuenta(total / ap.area, 1, 'kg/m²')), el('span', null, ap.edificio ? 'Cuantía sobre área construida' : 'Cuantía sobre planta'))
        : el('div', { clase: 'met-n' }, el('b', null, '—'), el('span', null, 'Cuantía no calculable')));

    const d = dona(segmentos, total, pesoT);
    const filasLey = segmentos.map(function (sg, i) {
      const li = el('li', { style: '--c:' + sg.color },
        el('span', { clase: 'sw' }), el('span', { clase: 'nom' }, sg.rol),
        el('span', { clase: 'kg' }, U.num(sg.kg, 0) + ' kg'),
        el('span', { clase: 'pc' }, U.num(total ? (sg.kg / total) * 100 : 0, 1) + '%'));
      li.addEventListener('mouseenter', function () {
        d.caja.classList.add('enfoque');
        d.circulos[i].classList.add('on');
      });
      li.addEventListener('mouseleave', function () {
        d.caja.classList.remove('enfoque');
        d.circulos[i].classList.remove('on');
      });
      return li;
    });
    const reparto = el('div', { clase: 'met-reparto' }, d.caja, el('ul', { clase: 'met-ley' }, filasLey));

    const maxPeso = m.reduce(function (a, f) { return Math.max(a, f.peso_kg || 0); }, 0) || 1;
    const filasTabla = m.map(function (f, i) {
      const pc = total ? ((f.peso_kg || 0) / total) * 100 : 0;
      const color = colorDe[f.rol || f.tipo] || COLORES_REPARTO[0];
      return el('tr', { style: '--c:' + color + ';--k:' + i },
        el('td', null, el('span', { clase: 'sw' }), f.tipo || f.rol),
        el('td', null, f.perfil),
        el('td', { clase: 'n' }, U.cuenta(f.n, 0)),
        el('td', { clase: 'n' }, U.cuenta(f.L_total, 1)),
        el('td', { clase: 'n' }, U.cuenta(f.peso_kg, 1)),
        el('td', { clase: 'n' }, el('span', { clase: 'pct', style: '--w:' + ((f.peso_kg || 0) / maxPeso).toFixed(4) },
          el('i'), el('b', null, U.cuenta(pc, 1, '%')))));
    });

    return el('div', { clase: 'tarjeta rev' },
      cab('05', 'Metrado por perfil', 'Cantidad, longitud, peso y participación por tipo de barra y perfil.'),
      cifras, reparto,
      el('div', { clase: 'tabla-wrap libre' }, el('table', { clase: 'tabla met-tabla' },
        el('thead', null, el('tr', null,
          el('th', null, 'Tipo'), el('th', null, 'Perfil'), el('th', { clase: 'n' }, 'N°'), el('th', { clase: 'n' }, 'L total (m)'),
          el('th', { clase: 'n' }, 'Peso (kg)'), el('th', { clase: 'n' }, '% del peso'))),
        el('tbody', null, filasTabla),
        el('tfoot', null, el('tr', null, el('td', { colspan: '2' }, 'Total'), el('td', { clase: 'n' }, U.num(totalN, 0)),
          el('td', { clase: 'n' }, U.num(totalL, 1)), el('td', { clase: 'n' }, U.num(total, 1)), el('td', { clase: 'n' }, U.num(100, 1) + '%'))))));
  }

  function seccionAvisos(res) {
    const lim = (root.P3D && root.P3D.limitaciones) || [];
    const conocidas = {};
    lim.forEach(function (t) { conocidas[t] = true; });
    const items = [];
    (res.avisos || []).forEach(function (a) {
      const t = typeof a === 'string' ? a : a.mensaje || String(a);
      if (!conocidas[t]) items.push({ texto: t, tipo: 'aviso' });
    });
    lim.forEach(function (t) { items.push({ texto: t, tipo: 'limite' }); });
    return el('div', { clase: 'tarjeta rev' },
      cab('06', 'Avisos y limitaciones', 'Lo que conviene revisar antes de usar estos resultados, agrupado por tema.'),
      UI.avisos.construir(items, { abrir: 'avisos' }));
  }

  function seccionCambios(est) {
    if (!est.cambios || !est.cambios.length) return null;
    return el('div', { clase: 'tarjeta rev' }, cab('—', 'Cambios de perfil por autodimensionado', 'El autodimensionado subió estos perfiles hasta que cumplieron resistencia y servicio.'),
      el('ul', { clase: 'cambios-lista' }, est.cambios.map(function (c) {
        return el('li', null, el('b', null, c.rol), el('span', { clase: 'mono' }, c.de), el('span', { clase: 'flecha' }, '→'), el('span', { clase: 'mono' }, c.a),
          c.motivo ? el('span', { clase: 'motivo' }, c.motivo) : null);
      })));
  }

  function avisos(est, res, sucio) {
    const cont = el('div');
    if (sucio) {
      cont.appendChild(el('div', { clase: 'aviso-barra' }, el('span', null, 'Cambiaste datos desde el último cálculo. Estos resultados ya no corresponden al formulario.'),
        el('button', { type: 'button', clase: 'btn btn-chico', onclick: function () { T.cb.recalcular(); } }, 'Recalcular ahora')));
    }
    if (res.predimensionamiento) {
      cont.appendChild(el('div', { clase: 'aviso-barra info' }, el('span', null, 'Predimensionamiento: en edificios las utilizaciones son heurísticas por áreas tributarias, sin análisis matricial. No sustituyen un diseño completo.')));
    }
    if (res.servicio && !res.resumen.cumpleServicio && !est.cambios.length) {
      cont.appendChild(el('div', { clase: 'aviso-barra' }, el('span', null, 'El servicio no cumple con los perfiles actuales. Prueba el autodimensionado para subir perfiles.'),
        el('button', { type: 'button', clase: 'btn btn-chico', onclick: function () { T.cb.autodimensionar(); } }, 'Autodimensionar')));
    }
    return cont;
  }

  function dibujar() {
    const est = T.est;
    const cont = document.getElementById('res-contenido');
    const res = est.resultado;
    cont.textContent = '';
    if (!res) {
      cont.appendChild(el('div', { clase: 'tarjeta res-vacio reg' }, el('h3', null, 'Aún no hay resultados'),
        el('p', { clase: 'tarjeta-sub' }, 'Completa los datos y pulsa Calcular.'),
        el('a', { clase: 'btn', href: '#/disenar' }, 'Ir a Diseñar')));
      return;
    }
    const sucio = JSON.stringify(est.paramsCalculados) !== JSON.stringify(est.params);
    cont.appendChild(avisos(est, res, sucio));
    cont.appendChild(seccionResumen(res));
    const cambios = seccionCambios(est);
    if (cambios) cont.appendChild(cambios);
    cont.appendChild(el('div', { clase: 'res-grid' }, seccionVisor(res), el('div', { clase: 'panel-lista' }, seccionServicio(res), seccionSismo(res))));
    cont.appendChild(seccionTabla(res));
    const diag = seccionDiagramas(res);
    if (diag) cont.appendChild(diag);
    cont.appendChild(seccionMetrado(res));
    cont.appendChild(seccionAvisos(res));
    pintarTabla();
    if (diag) pintarDiagrama();
    UI.router.observarRev(cont);
  }

  function mostrar() {
    const est = T.est;
    const sucio = est.resultado ? JSON.stringify(est.paramsCalculados) !== JSON.stringify(est.params) : false;
    const firma = est.version + '|' + sucio;
    if (T.firma === firma) {
      if (T.visor) T.visor.pedir();
      return;
    }
    T.firma = firma;
    T.sel = null;
    T.visibles = 120;
    dibujar();
  }

  function init(estado, cb) {
    T.est = estado;
    T.cb = cb;
    U.bus.addEventListener('paleta', function () {
      if (T.visor) T.visor.refrescar();
      if (T.est.resultado && T.est.resultado.portico && document.getElementById('res-diag')) pintarDiagrama();
      const lg = document.getElementById('res-leyenda');
      if (lg && T.modo === 'rol') lg.replaceWith(leyendaRol());
    });
  }

  function captura(res) {
    if (!T.visor || !T.est || T.est.resultado !== res) return null;
    return T.visor.captura();
  }

  UI.resultados = { init, mostrar, estadoDe, captura };
})(window);
