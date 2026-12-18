(function (root) {
  const P3D = root.P3D = root.P3D || {};
  const U = P3D.util;

  const limitaciones = [
    'E.030: el factor de amplificación C es fijo (2.5); no se calcula con el periodo de la estructura.',
    'E.030: no se verifica el mínimo ZUCS/R >= 0.125 ni se consideran factores de irregularidad ni Rx y Ry distintos.',
    'E.030: R0 de OCBF = 4 igual que OMF, tal como en el programa AutoCAD; verificar contra la norma vigente.',
    'Peso sísmico P = D + 0.25 L fijo, sin variar con la categoria de uso.',
    'Flexión con Cb = 1.0 fijo; cortante Vn = 0.6 Fy d tw sin factor de reduccion.',
    'Análisis lineal elástico de primer orden: sin P-Delta, sin B1/B2 y sin imperfecciones.',
    'El factor K de los pilares es un dato de entrada; no se calcula con nomogramas.',
    'Viento con coeficientes fijos (0.8 barlovento, 0.5 sotavento, 0.7 succión en cubierta); sin tabla de E.020.',
    'Edificio multinivel: relaciones de utilización heurísticas por áreas tributarias, sin análisis matricial, sin sismo y sin verificación de servicio.',
    'Resultados de predimensionamiento: requieren revisión profesional independiente antes de su uso en obra.'
  ];

  function formatear(x, n) {
    return U.rtos(x, n);
  }

  function resumenPorRol(d) {
    return d.mx.map(function (x) {
      const barra = d.barras.filter(function (b) { return b.id === x.id; })[0];
      return {
        rol: x.rol,
        perfil: barra.perfil,
        ratio: x.ratio,
        id: x.id,
        combinacion: d.ver.porId[x.id].combo,
        estado: P3D.diseno.estado(x.ratio)
      };
    });
  }

  function armarBarras(d) {
    return d.barras.map(function (b) {
      const v = d.ver.porId[b.id];
      const L = P3D.geom.longitud(b);
      return {
        id: b.id,
        tipo: b.tipo,
        rol: P3D.datos.rolPorTipo[b.tipo],
        perfil: b.perfil,
        L: L,
        peso_kg: P3D.geom.pesoBarra(b),
        Pu: v.Pu,
        Mu: v.Mu,
        Vu: v.Vu,
        ratio: v.ratio,
        combinacion: v.combo,
        estado: P3D.diseno.estado(v.ratio),
        detalle: v.detalle,
        cumple: v.ratio <= 1.0,
        sugerido: v.ratio > 1.0 ? P3D.datos.siguientePerfil(b.perfil) : null,
        inicio: b.p1.slice(),
        fin: b.p2.slice()
      };
    });
  }

  function armarPortico(d) {
    const ctx = d.ver.ctx;
    const an = ctx.anI;
    return {
      nudos: ctx.fr.nodos.map(function (n, i) { return { id: i, x: n.x, z: n.z, fijacion: n.fix }; }),
      barras: ctx.fr.miembros.map(function (m, i) {
        return { tipo: m.tipo, ni: m.ni, nj: m.nj, L: an.barras[i].L };
      }),
      combinaciones: P3D.datos.combinaciones.map(function (c) { return c.nombre; }),
      envolvente: P3D.analisis.envolventeEstaciones(an),
      desplazamientos: P3D.analisis.desplazamientos(ctx.fr, an)
    };
  }

  function armarSismo(d) {
    if (!d.ver.ctx) return null;
    const s = d.ver.ctx.anI.sismo;
    return { Z: s.Z, U: s.U, C: s.C, S: s.S, R: s.R, PD: s.PD, PL: s.PL, P: s.P, V: s.V, coef: s.coef };
  }

  function avisosServicio(serv) {
    const a = [];
    if (!serv) return a;
    if (!serv.cumpleFlecha) {
      a.push('NO CUMPLE flecha vertical en cumbrera: ' + formatear(serv.flecha_mm, 2) + ' mm supera el límite de ' +
        formatear(serv.flechaLim_mm, 2) + ' mm (L/' + formatear(serv.limiteFlecha, 0) + ').');
    }
    if (!serv.cumpleDeriva) {
      a.push('NO CUMPLE deriva lateral inelástica (E.030): ' + formatear(serv.deriva, 4) + ' supera el límite de ' +
        formatear(serv.derivaLim, 4) + '.');
    }
    return a;
  }

  function armarAvisos(d, avisosValidacion, resumen, serv) {
    const a = avisosValidacion.map(function (x) { return x.mensaje; });
    avisosServicio(serv).forEach(function (t) { a.push(t); });
    if (!d.params.auto && resumen.ratioMax > 1.0) {
      a.push('Hay barras No conformes (U max = ' + formatear(resumen.ratioMax, 2) + ' en ' + resumen.barraCritica +
        '). Active el autodimensionado para subir perfiles.');
    }
    if (d.pendiente) {
      a.push('El autodimensionado alcanzó 8 iteraciones con cambios pendientes; el último cambio de perfil no fue reverificado.');
    }
    if (!U.esNave(d.params)) {
      a.push('Edificio multinivel: resultados de predimensionamiento con criterios heurísticos.');
    }
    limitaciones.forEach(function (t) { a.push(t); });
    return a;
  }

  function armarResultado(d, avisosValidacion) {
    const p = d.params;
    const modelo = P3D.geom.construirModelo(d.barras);
    const barras = armarBarras(d);
    const metrado = P3D.geom.metrado(d.barras);
    let pesoTotal = 0.0;
    metrado.forEach(function (m) { pesoTotal += m.peso_kg; });
    const porRol = resumenPorRol(d);
    let critica = barras[0];
    barras.forEach(function (b) { if (b.ratio > critica.ratio) critica = b; });
    const servicio = d.ver.servicio;
    const nave = U.esNave(p);
    const resumen = {
      peso_t: pesoTotal / 1000.0,
      nBarras: barras.length,
      nNudos: modelo.nudos.length,
      ratioMax: critica.ratio,
      barraCritica: critica.id,
      cumpleResistencia: critica.ratio <= 1.0,
      cumpleServicio: servicio ? servicio.cumpleFlecha && servicio.cumpleDeriva : null
    };
    return {
      tipo: nave ? 'nave' : 'edificio',
      predimensionamiento: !nave,
      parametros: p,
      modelo: modelo,
      barras: barras,
      portico: nave ? armarPortico(d) : null,
      servicio: servicio,
      sismo: armarSismo(d),
      metrado: metrado,
      porRol: porRol,
      resumen: resumen,
      cambios: d.hist,
      iteraciones: d.iteraciones,
      avisos: armarAvisos(d, avisosValidacion, resumen, servicio)
    };
  }

  function validarOFallar(params) {
    const v = P3D.validar(params);
    if (v.errores.length > 0) {
      const err = new Error('Datos de entrada no validos: ' + v.errores.map(function (e) { return e.mensaje; }).join(' | '));
      err.errores = v.errores;
      throw err;
    }
    return v;
  }

  function calcular(params) {
    const v = validarOFallar(params);
    return armarResultado(P3D.diseno.dimensionar(params), v.avisos);
  }

  function autodimensionar(params) {
    const entrada = Object.assign({}, P3D.normalizar(params), { auto: true });
    const v = validarOFallar(entrada);
    const d = P3D.diseno.dimensionar(entrada);
    return {
      params: d.params,
      cambios: d.hist,
      iteraciones: d.iteraciones,
      resultado: armarResultado(d, v.avisos)
    };
  }

  P3D.limitaciones = limitaciones;
  P3D.calcular = calcular;
  P3D.autodimensionar = autodimensionar;
})(typeof window !== 'undefined' ? window : globalThis);
