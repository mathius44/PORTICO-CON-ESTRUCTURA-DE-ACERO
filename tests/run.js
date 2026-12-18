const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
['datos', 'validar', 'geometria', 'matriz', 'analisis', 'diseno', 'calcular', 'exportar'].forEach(function (m) {
  require(path.join(raiz, 'js', 'engine', m + '.js'));
});
const P3D = globalThis.P3D;

let pasadas = 0;
let falladas = 0;
const fallos = [];

function verificar(nombre, condicion, detalle) {
  if (condicion) {
    pasadas += 1;
  } else {
    falladas += 1;
    fallos.push(nombre + (detalle ? ' -> ' + detalle : ''));
  }
}

function cerca(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

function sinEspacios(t) {
  return String(t).replace(/\s+/g, '');
}

function leerCsv(ruta) {
  const lineas = fs.readFileSync(ruta, 'utf8').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
  const cab = lineas[0].split(';');
  const filas = lineas.slice(1).map(function (l) {
    const c = l.split(';');
    const o = {};
    cab.forEach(function (k, i) { o[k] = c[i]; });
    o.linea = l;
    return o;
  });
  return { cabecera: lineas[0], filas: filas, lineas: lineas };
}

function pruebaCsvBarraPorBarra(res, esperado) {
  verificar('numero de barras = ' + esperado.filas.length, res.barras.length === esperado.filas.length,
    'obtenido ' + res.barras.length);
  verificar('numero de nudos = 182', res.resumen.nNudos === 182, 'obtenido ' + res.resumen.nNudos);
  const pesoCsv = esperado.filas.reduce(function (s, f) { return s + parseFloat(f.PESO_kg); }, 0);
  const pesoRes = res.barras.reduce(function (s, b) { return s + b.peso_kg; }, 0);
  verificar('peso total ' + pesoCsv.toFixed(1) + ' kg (0.5%)', cerca(pesoRes, pesoCsv, pesoCsv * 0.005),
    'obtenido ' + pesoRes.toFixed(1));
  verificar('peso total 16.952 t', cerca(res.resumen.peso_t, 16.952, 16.952 * 0.005), 'obtenido ' + res.resumen.peso_t);
  const porId = {};
  res.barras.forEach(function (b) { porId[b.id] = b; });
  let malas = 0;
  esperado.filas.forEach(function (f) {
    const b = porId[f.ID];
    let ok = !!b;
    if (ok) {
      ok = b.perfil === f.PERFIL &&
        b.tipo === f.TIPO &&
        cerca(b.L, parseFloat(f.LONGITUD_m), 0.0015) &&
        cerca(b.peso_kg, parseFloat(f.PESO_kg), Math.max(0.1, parseFloat(f.PESO_kg) * 0.005)) &&
        cerca(b.ratio, parseFloat(f.RELACION), 0.001) &&
        b.combinacion === f.COMBINACION &&
        b.estado === f.ESTADO;
    }
    if (!ok) {
      malas += 1;
      if (malas <= 5) fallos.push('barra ' + f.ID + ' no coincide: esperado ' + f.linea + ' obtenido ' +
        (b ? [b.id, b.tipo, b.perfil, b.L.toFixed(3), b.peso_kg.toFixed(1), b.ratio.toFixed(3), b.combinacion].join(';') : 'inexistente'));
    }
  });
  verificar('cada barra coincide con el CSV (perfil, longitud, peso, ratio, combinacion, estado)', malas === 0,
    malas + ' barras distintas');
}

function pruebaCsvTexto(res, esperado) {
  const obtenido = P3D.csv(res, P3D.datos.defectos).split('\n').filter(function (l) { return l.trim() !== ''; });
  verificar('CSV: mismo numero de lineas', obtenido.length === esperado.lineas.length,
    obtenido.length + ' contra ' + esperado.lineas.length);
  let distintas = 0;
  esperado.lineas.forEach(function (l, i) {
    if (sinEspacios(l) !== sinEspacios(obtenido[i])) {
      distintas += 1;
      if (distintas <= 5) fallos.push('CSV fila ' + (i + 1) + ': esperado "' + l + '" obtenido "' + obtenido[i] + '"');
    }
  });
  verificar('CSV: todas las filas identicas', distintas === 0, distintas + ' filas distintas');
}

function pruebaValoresManuales(res) {
  const m = {};
  res.barras.forEach(function (b) { m[b.id] = b; });
  const casos = [['C001', 0.847], ['H001', 0.349], ['T001', 0.079], ['DT001', 0.252], ['DP001', 0.205],
    ['A001', 0.187], ['K001', 0.151]];
  casos.forEach(function (c) {
    verificar('valor manual ' + c[0] + ' = ' + c[1], m[c[0]] && cerca(m[c[0]].ratio, c[1], 0.001),
      m[c[0]] ? 'obtenido ' + m[c[0]].ratio.toFixed(4) : 'inexistente');
  });
  verificar('cortante basal 21.239 kN', cerca(res.sismo.V, 21.239, 0.001), 'obtenido ' + res.sismo.V);
  verificar('flecha de cumbrera 90.2692 mm', cerca(res.servicio.flecha_mm, 90.2692, 0.01), 'obtenido ' + res.servicio.flecha_mm);
  verificar('deriva 0.0147', cerca(res.servicio.deriva, 0.0147, 0.00005), 'obtenido ' + res.servicio.deriva);
  verificar('servicio no cumple y se avisa',
    !res.servicio.cumpleFlecha && !res.servicio.cumpleDeriva &&
    res.avisos.filter(function (a) { return a.indexOf('NO CUMPLE') === 0; }).length === 2);
  verificar('memoria TXT marca la flecha y la deriva',
    (P3D.memoriaTexto(res).match(/NO CUMPLE/g) || []).length === 2);
}

function pruebaMemoriaTexto(res) {
  const ruta = path.join(raiz, 'examples', 'NAVE-3D-01_P3D_memoria.txt');
  const esperado = fs.readFileSync(ruta, 'utf8').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
  const obtenido = P3D.memoriaTexto(res).split('  ** NO CUMPLE **').join('').split('\n')
    .filter(function (l) { return l.trim() !== ''; });
  let distintas = 0;
  esperado.forEach(function (l, i) {
    if (sinEspacios(l) !== sinEspacios(obtenido[i] || '')) {
      distintas += 1;
      if (distintas <= 5) fallos.push('memoria linea ' + (i + 1) + ': esperado "' + l + '" obtenido "' + obtenido[i] + '"');
    }
  });
  verificar('memoria TXT igual a la del LSP (salvo marcas de no cumple)', distintas === 0 && esperado.length === obtenido.length,
    distintas + ' lineas distintas');
  const mem = P3D.memoria(res);
  verificar('memoria estructurada con secciones y tablas', mem.titulo && mem.secciones.length >= 5 &&
    mem.secciones.every(function (s) { return s.titulo && Array.isArray(s.parrafos) && Array.isArray(s.tablas); }));
}

function conCambios(cambios) {
  return Object.assign({}, P3D.datos.defectos, cambios);
}

function codigos(params) {
  return P3D.validar(params).errores.map(function (e) { return e.codigo; });
}

function pruebaValidacion() {
  verificar('defectos validos', P3D.validar(P3D.datos.defectos).errores.length === 0);
  const rechazos = [
    ['R-01', { nombre: '' }], ['R-01', { nombre: new Array(42).join('x') }],
    ['R-02', { pilar: 'IPE 400x' }], ['R-02', { diag: 'HEB 200' }], ['R-03', { acero: 9 }],
    ['R-04', { luces: '2' }], ['R-04', { luces: '41' }], ['R-04', { luces: '' }], ['R-05', { luces: '5*30' }],
    ['R-06', { npor: 1 }], ['R-06', { npor: 31 }], ['R-06', { npor: 2.5 }], ['R-07', { sep: 2 }], ['R-07', { sep: 13 }],
    ['R-08', { h: 2 }], ['R-08', { h: 21 }], ['R-09', { luces: '40', h: 3.5 }],
    ['R-10', { pend: -1 }], ['R-10', { pend: 31 }], ['R-11', { alero: 3.5 }], ['R-11', { alero: 1.5, luces: '4' }],
    ['R-12', { sepc: 0.5 }], ['R-12', { sepc: 3.5 }], ['R-13', { sh: 2 }], ['R-15', { hped: 2 }],
    ['R-16', { cm: 0.01 }], ['R-16', { cm: 13 }], ['R-17', { cv: -1 }], ['R-18', { viento: 4 }],
    ['R-19', { lb: 0.1 }], ['R-19', { lb: 25 }], ['R-20', { k: 0.2 }], ['R-20', { k: 3 }], ['R-21', { apoyo: 'X' }],
    ['R-14', { tipo: 1, vanosy: '2,6' }], ['R-14', { tipo: 1, npis: 13 }], ['R-14', { tipo: 1, hpis: 7 }]
  ];
  rechazos.forEach(function (r) {
    const c = codigos(conCambios(r[1]));
    verificar('validar rechaza ' + r[0] + ' ' + JSON.stringify(r[1]), c.indexOf(r[0]) >= 0, 'codigos ' + c.join(','));
  });
  verificar('aviso R-10a con pendiente 3 %', P3D.validar(conCambios({ pend: 3 })).avisos.some(function (a) { return a.codigo === 'R-10a'; }));
  verificar('aviso R-20a con K 0.8 sin arriostrar', P3D.validar(conCambios({ k: 0.8, arr: 3 })).avisos.some(function (a) { return a.codigo === 'R-20a'; }));
  let lanzo = false;
  try { P3D.calcular(conCambios({ luces: '1' })); } catch (e) { lanzo = Array.isArray(e.errores); }
  verificar('calcular lanza error con datos invalidos', lanzo);
}

function pruebaGaussSingular() {
  let mensaje = '';
  try { P3D.mat.gauss([[0, 0], [0, 0]], [1, 1]); } catch (e) { mensaje = e.message; }
  verificar('gauss singular produce error claro', /singular/i.test(mensaje));
  const x = P3D.mat.gauss([[2, 1], [1, 3]], [5, 10]);
  verificar('gauss resuelve un sistema 2x2', cerca(x[0], 1, 1e-12) && cerca(x[1], 3, 1e-12));
}

function pruebaEdificio() {
  const res = P3D.calcular(conCambios({ tipo: 1, luces: '2*6', vanosy: '6,6', h: 4, npis: 3, hpis: 3.3 }));
  verificar('edificio: tipo y predimensionamiento', res.tipo === 'edificio' && res.predimensionamiento === true);
  verificar('edificio: sin servicio ni sismo ni portico', res.servicio === null && res.sismo === null && res.portico === null);
  verificar('edificio: barras y ratios finitos', res.barras.length > 0 && res.barras.every(function (b) { return isFinite(b.ratio) && isFinite(b.L); }));
  verificar('edificio: peso positivo', res.resumen.peso_t > 0);
  verificar('edificio: avisos de predimensionamiento', res.avisos.some(function (a) { return /predimensionamiento/i.test(a); }));
  const csv = P3D.csv(res);
  verificar('edificio: CSV con cabecera', csv.indexOf('ID;TIPO;PERFIL') === 0);
}

function pruebaAutodimensionado() {
  const r = P3D.autodimensionar(P3D.datos.defectos);
  verificar('autodimensionar: devuelve cambios e iteraciones', Array.isArray(r.cambios) && r.cambios.length > 0 &&
    r.iteraciones >= 1 && r.iteraciones <= 8);
  verificar('autodimensionar: params y resultado coherentes', r.params.auto === true && r.resultado.barras.length > 0);
  verificar('autodimensionar: sube la viga por flecha', r.cambios.some(function (c) { return c.rol === 'viga' && c.motivo === 'servicio'; }));
  verificar('autodimensionar: resistencia final cumple', r.resultado.resumen.cumpleResistencia === true,
    'U max ' + r.resultado.resumen.ratioMax);
  verificar('autodimensionar: cambios en memoria TXT', P3D.memoriaTexto(r.resultado).indexOf('CAMBIOS DE PERFIL') >= 0);
  const peor = P3D.calcular(conCambios({ pilar: 'HEB 160', viga: 'IPE 300', cv: 1.5, auto: true }));
  verificar('calcular con auto aplica cambios', peor.cambios.length > 0);
}

function pruebaVariantes() {
  const casos = [
    { apoyo: 'A' }, { luces: '2*12', npor: 3 }, { ntens: 2, arr: 2, arrtipo: 1 }, { alero: 0, hast: false, cumb: false, amar: false },
    { zona: 0, suelo: 0, uso: 0, sist: 4 }, { pend: 0 }, { ntens: 0, arr: 3 }
  ];
  casos.forEach(function (c) {
    let ok = true;
    let detalle = '';
    try {
      const r = P3D.calcular(conCambios(c));
      ok = r.barras.every(function (b) { return isFinite(b.ratio) && isFinite(b.L) && b.L > 0; }) && r.modelo.nudos.length > 0;
    } catch (e) {
      ok = false;
      detalle = e.message;
    }
    verificar('variante ' + JSON.stringify(c), ok, detalle);
  });
}

function pruebaApi(res) {
  const claves = ['tipo', 'predimensionamiento', 'modelo', 'barras', 'portico', 'servicio', 'sismo', 'metrado', 'resumen', 'avisos'];
  verificar('resultado con todas las claves del contrato', claves.every(function (k) { return k in res; }));
  verificar('modelo con nudos y barras', res.modelo.nudos.length === 182 && res.modelo.barras.length === 134 &&
    res.modelo.barras.every(function (b) { return b.id && b.rol && b.capa && b.ni && b.nj && b.perfil && b.L > 0; }));
  verificar('portico con envolvente de 11 estaciones', res.portico.envolvente.length === res.portico.barras.length &&
    res.portico.envolvente.every(function (e) { return e.estaciones.length === 11; }));
  verificar('portico con 6 combinaciones', res.portico.combinaciones.length === 6);
  verificar('sismo con las claves del contrato', ['Z', 'U', 'C', 'S', 'R', 'PD', 'PL', 'P', 'V', 'coef'].every(function (k) { return k in res.sismo; }));
  verificar('datos.opciones y defectos', P3D.datos.opciones.zona.length === 4 && P3D.datos.defectos.luces === '18' &&
    P3D.datos.perfiles.length === 44 && P3D.datos.roles.diag.length === 10);
  verificar('limitaciones disponibles', Array.isArray(P3D.limitaciones) && P3D.limitaciones.length > 0);
}

function principal() {
  const esperado = leerCsv(path.join(raiz, 'examples', 'NAVE-3D-01_P3D.csv'));
  const res = P3D.calcular(P3D.datos.defectos);
  pruebaCsvBarraPorBarra(res, esperado);
  pruebaCsvTexto(res, esperado);
  pruebaValoresManuales(res);
  pruebaMemoriaTexto(res);
  pruebaApi(res);
  pruebaValidacion();
  pruebaGaussSingular();
  pruebaEdificio();
  pruebaAutodimensionado();
  pruebaVariantes();
  fallos.forEach(function (f) { console.log('FAIL  ' + f); });
  console.log('');
  console.log((falladas === 0 ? 'PASS' : 'FAIL') + '  ' + pasadas + ' verificaciones correctas, ' + falladas + ' fallidas');
  process.exit(falladas === 0 ? 0 : 1);
}

principal();
