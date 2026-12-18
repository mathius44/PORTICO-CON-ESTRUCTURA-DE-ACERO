(function (root) {
  const P3D = root.P3D = root.P3D || {};
  const U = P3D.util;

  const LINEA_DOBLE = '==================================================================';
  const LINEA_SIMPLE = '------------------------------------------------------------------';

  function parametrosDe(resultado, params) {
    return params ? P3D.normalizar(params) : resultado.parametros;
  }

  function filaCsv(b) {
    return [
      b.id, b.tipo, b.perfil,
      U.rtos(b.inicio[0], 3), U.rtos(b.inicio[1], 3), U.rtos(b.inicio[2], 3),
      U.rtos(b.fin[0], 3), U.rtos(b.fin[1], 3), U.rtos(b.fin[2], 3),
      U.rtos(b.L, 3), U.rtos(b.peso_kg, 1), U.rtos(b.ratio, 3), b.combinacion, b.estado
    ].join(';');
  }

  function csv(resultado) {
    const lineas = ['ID;TIPO;PERFIL;XI;YI;ZI;XJ;YJ;ZJ;LONGITUD_m;PESO_kg;RELACION;COMBINACION;ESTADO'];
    resultado.barras.forEach(function (b) { lineas.push(filaCsv(b)); });
    return lineas.join('\n') + '\n';
  }

  function lineasServicio(serv) {
    const items = [
      { nombre: 'Flecha vertical en cumbrera (D+L)', valor: serv.flecha_mm, lim: serv.flechaLim_mm, unidad: 'mm', cumple: serv.cumpleFlecha },
      { nombre: 'Deriva lateral inelastica (E.030)', valor: serv.deriva, lim: serv.derivaLim, unidad: '-', cumple: serv.cumpleDeriva },
      { nombre: 'Cortante basal del portico interior', valor: serv.cortanteBasal_kN, lim: 0.0, unidad: 'kN', cumple: true }
    ];
    return items.map(function (s) {
      const limite = s.lim > 0.0 ? '  <= ' + U.rtos(s.lim, 4) : '';
      const marca = s.cumple ? '' : '  ** NO CUMPLE **';
      return '   ' + U.rellenarDerecha(s.nombre, 40) + U.rtos(s.valor, 4) + limite + ' ' + s.unidad + marca;
    });
  }

  function cabecera(resultado, p) {
    const acero = U.acero(p);
    return [
      LINEA_DOBLE,
      ' PORTICO3D v' + P3D.version + '  -  MEMORIA DE CALCULO RESUMIDA',
      LINEA_DOBLE,
      ' Proyecto   : ' + p.nombre + '   Proyectista: ' + p.autor,
      ' Tipologia  : ' + P3D.datos.tipos[p.tipo],
      ' Normativa  : ' + P3D.datos.normas[p.norma],
      ' Acero      : ' + acero.nombre + '  Fy = ' + U.rtos(acero.fy, 0) + ' MPa',
      ' Apoyos     : ' + (p.apoyo === 'E' ? 'Empotrados (6 GDL restringidos)' : 'Articulados (3 traslaciones restringidas)'),
      ' Barras     : ' + resultado.resumen.nBarras + '   Nudos: ' + resultado.resumen.nNudos,
      ' Peso total : ' + U.rtos(resultado.resumen.peso_t, 2) + ' t'
    ];
  }

  function textoCambio(c) {
    return c.rol + ': ' + c.de + ' -> ' + c.a + (c.motivo === 'servicio' ? ' (servicio)' : '');
  }

  function memoriaTexto(resultado, params) {
    const p = parametrosDe(resultado, params);
    const l = cabecera(resultado, p);
    l.push(LINEA_SIMPLE);
    l.push(' MAXIMA RELACION DE UTILIZACION POR ROL');
    resultado.porRol.forEach(function (x) {
      l.push('   ' + U.rellenarDerecha(x.rol, 10) + U.rellenarDerecha(x.perfil, 14) + ' U = ' + U.rtos(x.ratio, 3) +
        '  (' + x.id + ')  ' + x.estado);
    });
    if (resultado.servicio) {
      l.push(LINEA_SIMPLE);
      l.push(' ESTADOS LIMITE DE SERVICIO Y SISMO');
      lineasServicio(resultado.servicio).forEach(function (t) { l.push(t); });
    }
    if (resultado.cambios.length > 0) {
      l.push(LINEA_SIMPLE);
      l.push(' CAMBIOS DE PERFIL APLICADOS POR EL AUTODIMENSIONADO');
      resultado.cambios.forEach(function (c) { l.push('   ' + textoCambio(c)); });
    }
    l.push(LINEA_SIMPLE);
    l.push(' Nota: verificacion de predimensionamiento. Requiere revision');
    l.push(' profesional independiente antes de su uso en obra.');
    return l.join('\n') + '\n';
  }

  function seccionDatos(resultado, p) {
    const acero = U.acero(p);
    return {
      titulo: 'Datos del proyecto',
      parrafos: [
        'Proyecto: ' + p.nombre + (p.autor ? '. Proyectista: ' + p.autor : ''),
        'Tipología: ' + P3D.datos.tipos[p.tipo] + '. Normativa: ' + P3D.datos.normas[p.norma],
        'Acero: ' + acero.nombre + ' (Fy = ' + U.rtos(acero.fy, 0) + ' MPa, Fu = ' + U.rtos(acero.fu, 0) + ' MPa)',
        'Apoyos: ' + (p.apoyo === 'E' ? 'empotrados' : 'articulados'),
        'Barras: ' + resultado.resumen.nBarras + '. Nudos: ' + resultado.resumen.nNudos +
          '. Peso total: ' + U.rtos(resultado.resumen.peso_t, 2) + ' t'
      ],
      tablas: [{
        columnas: ['Rol', 'Perfil'],
        filas: P3D.datos.nombresRol.map(function (rol) { return [rol, p[rol]]; })
      }]
    };
  }

  function seccionRoles(resultado) {
    return {
      titulo: 'Máxima relación de utilización por rol',
      parrafos: [],
      tablas: [{
        columnas: ['Rol', 'Perfil', 'U max', 'Barra', 'Combinación', 'Estado'],
        filas: resultado.porRol.map(function (x) {
          return [x.rol, x.perfil, U.rtos(x.ratio, 3), x.id, x.combinacion, x.estado];
        })
      }]
    };
  }

  function seccionServicio(resultado) {
    const s = resultado.servicio;
    const q = resultado.sismo;
    return {
      titulo: 'Estados límite de servicio y sismo',
      parrafos: [
        'Cortante basal V = (Z U C S / R) (PD + 0.25 PL) = ' + U.rtos(q.coef, 4) + ' x ' + U.rtos(q.P, 3) +
          ' = ' + U.rtos(q.V, 3) + ' kN.'
      ],
      tablas: [{
        columnas: ['Concepto', 'Valor', 'Límite', 'Estado'],
        filas: [
          ['Flecha vertical en cumbrera (D+L), mm', U.rtos(s.flecha_mm, 4), U.rtos(s.flechaLim_mm, 4), s.cumpleFlecha ? 'Cumple' : 'NO CUMPLE'],
          ['Deriva lateral inelástica (E.030)', U.rtos(s.deriva, 4), U.rtos(s.derivaLim, 4), s.cumpleDeriva ? 'Cumple' : 'NO CUMPLE'],
          ['Cortante basal del pórtico interior, kN', U.rtos(s.cortanteBasal_kN, 3), '-', 'Informativo']
        ]
      }, {
        columnas: ['Z', 'U', 'C', 'S', 'R', 'PD (kN)', 'PL (kN)', 'P (kN)', 'V (kN)'],
        filas: [[q.Z, q.U, q.C, q.S, q.R, U.rtos(q.PD, 3), U.rtos(q.PL, 3), U.rtos(q.P, 3), U.rtos(q.V, 3)].map(String)]
      }]
    };
  }

  function seccionMetrado(resultado) {
    return {
      titulo: 'Metrado de acero estructural',
      parrafos: [],
      tablas: [{
        columnas: ['Tipo', 'Perfil', 'Cantidad', 'Longitud total (m)', 'Peso (kg)'],
        filas: resultado.metrado.map(function (m) {
          return [m.tipo, m.perfil, String(m.n), U.rtos(m.L_total, 1), U.rtos(m.peso_kg, 0)];
        })
      }]
    };
  }

  function seccionCambios(resultado) {
    return {
      titulo: 'Cambios de perfil aplicados por el autodimensionado',
      parrafos: resultado.cambios.map(textoCambio),
      tablas: []
    };
  }

  function seccionBarras(resultado) {
    return {
      titulo: 'Verificación por barra',
      parrafos: [],
      tablas: [{
        columnas: ['ID', 'Tipo', 'Perfil', 'L (m)', 'Peso (kg)', 'U', 'Combinación', 'Estado'],
        filas: resultado.barras.map(function (b) {
          return [b.id, b.tipo, b.perfil, U.rtos(b.L, 3), U.rtos(b.peso_kg, 1), U.rtos(b.ratio, 3), b.combinacion, b.estado];
        })
      }]
    };
  }

  function seccionLimitaciones(resultado) {
    const t = P3D.limitaciones.slice();
    if (resultado.predimensionamiento) t.unshift('Resultados marcados como predimensionamiento.');
    return { titulo: 'Alcance y limitaciones', parrafos: t, tablas: [] };
  }

  function memoria(resultado, params) {
    const p = parametrosDe(resultado, params);
    const secciones = [seccionDatos(resultado, p), seccionRoles(resultado)];
    if (resultado.servicio) secciones.push(seccionServicio(resultado));
    secciones.push(seccionMetrado(resultado));
    if (resultado.cambios.length > 0) secciones.push(seccionCambios(resultado));
    secciones.push(seccionBarras(resultado));
    secciones.push(seccionLimitaciones(resultado));
    return { titulo: 'PORTICO3D v' + P3D.version + ' - Memoria de cálculo resumida', secciones: secciones };
  }

  P3D.csv = csv;
  P3D.memoria = memoria;
  P3D.memoriaTexto = memoriaTexto;
})(typeof window !== 'undefined' ? window : globalThis);
