(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;
  const el = U.el;

  const GRUPOS = [
    { id: 'sismo', t: 'Sismo E.030' },
    { id: 'analisis', t: 'Análisis' },
    { id: 'aisc', t: 'Diseño AISC' },
    { id: 'alcance', t: 'Alcance del programa' }
  ];

  const RE_ALCANCE = /edificio|predimension|revision profesional|r-10a/;
  const RE_SISMO = /e\.030|sism|deriva|zucs/;
  const RE_AISC = /aisc|flexion|\bcb\b|pandeo|compresion|esbeltez|\bvn\b|no conformes|factor k|\bk <|r-20|utilizacion/;
  const RE_ANALISIS = /analisis|p-delta|primer orden|flecha|servicio|iteracion|autodimension|viento|matricial|imperfec|e\.020/;

  function plano(t) {
    return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function categoria(texto) {
    const t = plano(texto);
    if (RE_ALCANCE.test(t)) return 'alcance';
    if (RE_SISMO.test(t)) return 'sismo';
    if (RE_AISC.test(t)) return 'aisc';
    if (RE_ANALISIS.test(t)) return 'analisis';
    return 'alcance';
  }

  function agrupar(items) {
    const cubos = {};
    GRUPOS.forEach(function (g) { cubos[g.id] = []; });
    items.forEach(function (it) {
      cubos[categoria(it.texto)].push(it);
    });
    return GRUPOS.map(function (g) { return { id: g.id, t: g.t, items: cubos[g.id] }; }).filter(function (g) { return g.items.length; });
  }

  function dos(n) { return n < 10 ? '0' + n : String(n); }

  function construir(items, opc) {
    const o = Object.assign({ abrir: 'avisos', vacio: 'Sin avisos para este cálculo.' }, opc || {});
    if (!items.length) {
      return el('p', { clase: 'val-ok aviso-vacio' }, U.icono('check'), o.vacio);
    }
    const cont = el('div', { clase: 'avisos' });
    const grupos = agrupar(items);
    grupos.forEach(function (g, gi) {
      const nAvisos = g.items.filter(function (i) { return i.tipo === 'aviso'; }).length;
      const abierto = o.abrir === 'todos' || (o.abrir === 'primero' && gi === 0) || (o.abrir === 'avisos' && nAvisos > 0);
      const resumen = el('summary', null,
        el('span', { clase: 'ag-mas', 'aria-hidden': 'true' }),
        el('span', { clase: 'ag-t' }, g.t),
        el('span', { clase: 'ag-cuenta', 'aria-label': g.items.length + ' elementos' }, dos(g.items.length)),
        nAvisos ? el('span', { clase: 'ag-alerta' }, nAvisos + (nAvisos === 1 ? ' por revisar' : ' por revisar')) : null);
      const lista = el('ol', { clase: 'aviso-lista' }, g.items.map(function (it, i) {
        return el('li', { clase: it.tipo === 'aviso' ? 'es-aviso' : '' },
          el('span', { clase: 'n' }, dos(i + 1)),
          U.icono(it.tipo === 'aviso' ? 'aviso' : 'info'),
          el('span', null, U.tildes(it.texto)));
      }));
      const det = el('details', { clase: 'aviso-grupo' }, resumen, el('div', { clase: 'desp-cuerpo' }, lista));
      if (abierto) det.open = true;
      U.desplegable(det);
      cont.appendChild(det);
    });
    return cont;
  }

  UI.avisos = { construir, agrupar, categoria };
})(window);
