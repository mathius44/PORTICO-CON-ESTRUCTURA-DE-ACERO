(function (root) {
  const P3D = root.P3D = root.P3D || {};

  const clavesPerfil = ['nombre', 'tipo', 'd', 'bf', 'tw', 'tf', 'A', 'Ix', 'Zx', 'rx', 'ry', 'masa', 'Iy', 'Sx'];

  const catalogo = [
    ['IPE 160', 'I', 160.0, 82.0, 5.0, 7.4, 20.1, 869.0, 123.9, 6.58, 1.84, 15.8, 68.3, 108.7],
    ['IPE 180', 'I', 180.0, 91.0, 5.3, 8.0, 23.9, 1317.0, 166.4, 7.42, 2.05, 18.8, 100.9, 146.3],
    ['IPE 200', 'I', 200.0, 100.0, 5.6, 8.5, 28.5, 1943.0, 220.6, 8.26, 2.24, 22.4, 142.4, 194.3],
    ['IPE 220', 'I', 220.0, 110.0, 5.9, 9.2, 33.4, 2772.0, 285.4, 9.11, 2.48, 26.2, 204.9, 252.0],
    ['IPE 240', 'I', 240.0, 120.0, 6.2, 9.8, 39.1, 3892.0, 366.6, 9.97, 2.69, 30.7, 283.6, 324.3],
    ['IPE 270', 'I', 270.0, 135.0, 6.6, 10.2, 45.9, 5790.0, 484.0, 11.23, 3.02, 36.1, 419.9, 428.9],
    ['IPE 300', 'I', 300.0, 150.0, 7.1, 10.7, 53.8, 8356.0, 628.4, 12.46, 3.35, 42.2, 603.8, 557.1],
    ['IPE 360', 'I', 360.0, 170.0, 8.0, 12.7, 72.7, 16270.0, 1019.0, 14.95, 3.79, 57.1, 1043.0, 903.6],
    ['IPE 400', 'I', 400.0, 180.0, 8.6, 13.5, 84.5, 23130.0, 1307.0, 16.55, 3.95, 66.3, 1318.0, 1156.0],
    ['IPE 450', 'I', 450.0, 190.0, 9.4, 14.6, 98.8, 33740.0, 1702.0, 18.48, 4.12, 77.6, 1676.0, 1500.0],
    ['IPE 500', 'I', 500.0, 200.0, 10.2, 16.0, 116.0, 48200.0, 2194.0, 20.43, 4.31, 90.7, 2142.0, 1928.0],
    ['IPE 550', 'I', 550.0, 210.0, 11.1, 17.2, 134.0, 67120.0, 2787.0, 22.35, 4.45, 106.0, 2668.0, 2441.0],
    ['IPE 600', 'I', 600.0, 220.0, 12.0, 19.0, 156.0, 92080.0, 3512.0, 24.30, 4.66, 122.0, 3387.0, 3069.0],
    ['HEA 140', 'I', 133.0, 140.0, 5.5, 8.5, 31.4, 1033.0, 173.5, 5.73, 3.52, 24.7, 389.3, 155.4],
    ['HEA 160', 'I', 152.0, 160.0, 6.0, 9.0, 38.8, 1673.0, 245.1, 6.57, 3.98, 30.4, 615.6, 220.1],
    ['HEA 180', 'I', 171.0, 180.0, 6.0, 9.5, 45.3, 2510.0, 324.9, 7.45, 4.52, 35.5, 924.6, 293.6],
    ['HEA 200', 'I', 190.0, 200.0, 6.5, 10.0, 53.8, 3692.0, 429.5, 8.28, 4.98, 42.3, 1336.0, 388.6],
    ['HEA 240', 'I', 230.0, 240.0, 7.5, 12.0, 76.8, 7763.0, 744.6, 10.05, 6.00, 60.3, 2769.0, 675.1],
    ['HEA 300', 'I', 290.0, 300.0, 8.5, 14.0, 112.5, 18260.0, 1383.0, 12.74, 7.49, 88.3, 6310.0, 1260.0],
    ['HEB 160', 'I', 160.0, 160.0, 8.0, 13.0, 54.3, 2492.0, 354.0, 6.78, 4.05, 42.6, 889.2, 311.5],
    ['HEB 180', 'I', 180.0, 180.0, 8.5, 14.0, 65.3, 3831.0, 481.4, 7.66, 4.57, 51.2, 1363.0, 425.7],
    ['HEB 200', 'I', 200.0, 200.0, 9.0, 15.0, 78.1, 5696.0, 642.5, 8.54, 5.07, 61.3, 2003.0, 569.6],
    ['HEB 220', 'I', 220.0, 220.0, 9.5, 16.0, 91.0, 8091.0, 827.0, 9.43, 5.59, 71.5, 2843.0, 735.5],
    ['HEB 240', 'I', 240.0, 240.0, 10.0, 17.0, 106.0, 11260.0, 1053.0, 10.31, 6.08, 83.2, 3923.0, 938.3],
    ['HEB 260', 'I', 260.0, 260.0, 10.0, 17.5, 118.4, 14920.0, 1283.0, 11.22, 6.58, 93.0, 5135.0, 1148.0],
    ['HEB 300', 'I', 300.0, 300.0, 11.0, 19.0, 149.1, 25170.0, 1869.0, 12.99, 7.58, 117.0, 8563.0, 1678.0],
    ['HEB 340', 'I', 340.0, 300.0, 12.0, 21.5, 170.9, 36660.0, 2408.0, 14.65, 7.53, 134.0, 9690.0, 2156.0],
    ['UPN 100', 'C', 100.0, 50.0, 6.0, 8.5, 13.5, 206.0, 49.0, 3.91, 1.47, 10.6, 29.3, 41.2],
    ['UPN 120', 'C', 120.0, 55.0, 7.0, 9.0, 17.0, 364.0, 72.6, 4.62, 1.59, 13.4, 43.2, 60.7],
    ['UPN 140', 'C', 140.0, 60.0, 7.0, 10.0, 20.4, 605.0, 103.0, 5.45, 1.75, 16.0, 62.7, 86.4],
    ['UPN 160', 'C', 160.0, 65.0, 7.5, 10.5, 24.0, 925.0, 138.0, 6.21, 1.89, 18.8, 85.3, 116.0],
    ['UPN 200', 'C', 200.0, 75.0, 8.5, 11.5, 32.2, 1910.0, 228.0, 7.70, 2.14, 25.3, 148.0, 191.0],
    ['C 150x50x3', 'C', 150.0, 50.0, 3.0, 3.0, 8.1, 255.0, 40.0, 5.61, 1.65, 6.4, 22.0, 34.0],
    ['C 200x50x3', 'C', 200.0, 50.0, 3.0, 3.0, 9.6, 498.0, 59.0, 7.20, 1.54, 7.5, 23.0, 49.8],
    ['L 50x50x5', 'L', 50.0, 50.0, 5.0, 5.0, 4.80, 11.0, 0.0, 1.51, 0.98, 3.77, 11.0, 0.0],
    ['L 60x60x6', 'L', 60.0, 60.0, 6.0, 6.0, 6.91, 22.8, 0.0, 1.82, 1.17, 5.42, 22.8, 0.0],
    ['L 70x70x7', 'L', 70.0, 70.0, 7.0, 7.0, 9.40, 42.4, 0.0, 2.12, 1.37, 7.38, 42.4, 0.0],
    ['L 80x80x8', 'L', 80.0, 80.0, 8.0, 8.0, 12.30, 72.2, 0.0, 2.42, 1.55, 9.63, 72.2, 0.0],
    ['L 90x90x8', 'L', 90.0, 90.0, 8.0, 8.0, 13.90, 104.0, 0.0, 2.74, 1.76, 10.90, 104.0, 0.0],
    ['L 100x100x10', 'L', 100.0, 100.0, 10.0, 10.0, 19.20, 177.0, 0.0, 3.04, 1.95, 15.10, 177.0, 0.0],
    ['BR 12', 'R', 12.0, 12.0, 0.0, 0.0, 1.131, 0.102, 0.0, 0.300, 0.300, 0.888, 0.102, 0.0],
    ['BR 16', 'R', 16.0, 16.0, 0.0, 0.0, 2.011, 0.322, 0.0, 0.400, 0.400, 1.580, 0.322, 0.0],
    ['BR 20', 'R', 20.0, 20.0, 0.0, 0.0, 3.142, 0.785, 0.0, 0.500, 0.500, 2.470, 0.785, 0.0],
    ['BR 25', 'R', 25.0, 25.0, 0.0, 0.0, 4.909, 1.917, 0.0, 0.625, 0.625, 3.850, 1.917, 0.0]
  ];

  const perfiles = catalogo.map(function (fila) {
    const perfil = {};
    clavesPerfil.forEach(function (clave, i) { perfil[clave] = fila[i]; });
    return perfil;
  });

  perfiles.unidades = {
    nombre: '', tipo: '', d: 'mm', bf: 'mm', tw: 'mm', tf: 'mm', A: 'cm2', Ix: 'cm4', Zx: 'cm3',
    rx: 'cm', ry: 'cm', masa: 'kg/m', Iy: 'cm4', Sx: 'cm3'
  };

  const aceros = [
    { nombre: 'ASTM A36', fy: 250.0, fu: 400.0 },
    { nombre: 'ASTM A572 Gr50', fy: 345.0, fu: 450.0 },
    { nombre: 'ASTM A992', fy: 345.0, fu: 450.0 },
    { nombre: 'EN S275', fy: 275.0, fu: 430.0 },
    { nombre: 'EN S355', fy: 355.0, fu: 490.0 }
  ];

  const zonas = [
    { nombre: 'Zona 1  (Z = 0.10)', Z: 0.10, S: [0.80, 1.00, 1.60, 2.00] },
    { nombre: 'Zona 2  (Z = 0.25)', Z: 0.25, S: [0.80, 1.00, 1.20, 1.40] },
    { nombre: 'Zona 3  (Z = 0.35)', Z: 0.35, S: [0.80, 1.00, 1.15, 1.20] },
    { nombre: 'Zona 4  (Z = 0.45)', Z: 0.45, S: [0.80, 1.00, 1.05, 1.10] }
  ];

  const suelos = ['S0  Roca dura', 'S1  Roca o suelo rígido', 'S2  Suelo intermedio', 'S3  Suelo blando'];

  const usos = [
    { nombre: 'A  Esencial (U = 1.5)', U: 1.5 },
    { nombre: 'B  Importante (U = 1.3)', U: 1.3 },
    { nombre: 'C  Común (U = 1.0)', U: 1.0 }
  ];

  const sistemas = [
    { nombre: 'Pórticos ordinarios OMF (R0 = 4)', R0: 4.0 },
    { nombre: 'Pórticos intermedios IMF (R0 = 5)', R0: 5.0 },
    { nombre: 'Pórticos especiales SMF (R0 = 8)', R0: 8.0 },
    { nombre: 'Arriostr. concéntricos OCBF (R0 = 4)', R0: 4.0 },
    { nombre: 'Arriostr. concéntricos SCBF (R0 = 7)', R0: 7.0 }
  ];

  const tipos = ['Nave industrial a dos aguas', 'Edificio aporticado multinivel'];
  const normas = ['E.090 + AISC 360-22 (LRFD)', 'AISC 360-22 (LRFD) + ASCE 7-22'];
  const unidades = [
    { nombre: 'Metros', factor: 1.0 },
    { nombre: 'Centímetros', factor: 100.0 },
    { nombre: 'Milímetros', factor: 1000.0 }
  ];
  const tensores = ['0 (sin tensores)', '1 (centro del vano)', '2 (tercios del vano)'];
  const pernos = [
    { nombre: '5/8 pulg', diametro: 15.9 },
    { nombre: '3/4 pulg', diametro: 19.1 },
    { nombre: '7/8 pulg', diametro: 22.2 },
    { nombre: '1 pulg', diametro: 25.4 }
  ];
  const arriostres = ['Crujías extremas', 'Todas las crujías', 'Crujías alternas', 'Sin arriostramiento'];
  const tiposArriostre = ['Cruz de San Andrés (X)', 'Diagonal simple'];
  const flechas = [
    { nombre: 'L / 180', lim: 180.0 },
    { nombre: 'L / 240', lim: 240.0 },
    { nombre: 'L / 360', lim: 360.0 }
  ];

  const combinaciones = [
    { nombre: '1.4D', f: [1.4, 0.0, 0.0, 0.0] },
    { nombre: '1.2D+1.6L', f: [1.2, 1.6, 0.0, 0.0] },
    { nombre: '1.2D+1.0W+0.5L', f: [1.2, 0.5, 1.0, 0.0] },
    { nombre: '0.9D+1.0W', f: [0.9, 0.0, 1.0, 0.0] },
    { nombre: '1.2D+1.0E+0.5L', f: [1.2, 0.5, 0.0, 1.0] },
    { nombre: '0.9D+1.0E', f: [0.9, 0.0, 0.0, 1.0] }
  ];

  const capas = {
    PILAR: { capa: 'P3D-PILARES', color: 4 },
    VIGA: { capa: 'P3D-VIGAS', color: 2 },
    VOLADO: { capa: 'P3D-VOLADOS', color: 40 },
    CORREA: { capa: 'P3D-CORREAS', color: 8 },
    AMARRE: { capa: 'P3D-AMARRES', color: 3 },
    CUMBRERA: { capa: 'P3D-CUMBRERA', color: 94 },
    'ARR-TECHO': { capa: 'P3D-ARRIOSTRE-TECHO', color: 1 },
    'ARR-PARED': { capa: 'P3D-ARRIOSTRE-PARED', color: 10 },
    TENSOR: { capa: 'P3D-TENSORES', color: 9 },
    HASTIAL: { capa: 'P3D-HASTIALES', color: 5 },
    'VIGA-SEC': { capa: 'P3D-VIGAS-SEC', color: 30 },
    VIGUETA: { capa: 'P3D-VIGUETAS', color: 8 }
  };

  const prefijos = {
    PILAR: 'P', VIGA: 'V', VOLADO: 'O', CORREA: 'C', AMARRE: 'A', CUMBRERA: 'K',
    'ARR-TECHO': 'DT', 'ARR-PARED': 'DP', TENSOR: 'T', HASTIAL: 'H', 'VIGA-SEC': 'S', VIGUETA: 'J'
  };

  const rolPorTipo = {
    PILAR: 'pilar', VIGA: 'viga', VOLADO: 'viga', CORREA: 'correa', VIGUETA: 'correa',
    AMARRE: 'amarre', CUMBRERA: 'amarre', 'VIGA-SEC': 'amarre', 'ARR-TECHO': 'diag',
    'ARR-PARED': 'diag', TENSOR: 'tensor', HASTIAL: 'hastial'
  };

  const familiasPorRol = {
    pilar: ['I'], viga: ['I'], amarre: ['I', 'C'], correa: ['C', 'I'],
    diag: ['L', 'R'], tensor: ['R'], hastial: ['I']
  };

  const nombresRol = ['pilar', 'viga', 'amarre', 'correa', 'diag', 'tensor', 'hastial'];

  const roles = {};
  nombresRol.forEach(function (rol) {
    roles[rol] = perfiles.filter(function (p) {
      return familiasPorRol[rol].indexOf(p.tipo) >= 0;
    }).map(function (p) { return p.nombre; });
  });

  const defectos = {
    nombre: 'NAVE-3D-01', autor: '', tipo: 0, norma: 0, unid: 0, acero: 4,
    pilar: 'HEB 200', viga: 'IPE 400', amarre: 'HEA 140', correa: 'C 150x50x3',
    diag: 'BR 20', tensor: 'BR 16', hastial: 'IPE 240',
    luces: '18', npor: 5, sep: 6.0, vanosy: '6,6', h: 7.0, pend: 10, alero: 1.5,
    npis: 3, hpis: 3.3, sepc: 1.5, ntens: 1, cumb: true, amar: true, hast: true,
    sh: 6.0, placa: true, ped: true, perno: 1, hped: 0.6,
    apoyo: 'E', cm: 0.30, cv: 0.60, viento: 0.90, zona: 2, suelo: 2, uso: 2, sist: 0,
    arr: 0, arrtipo: 0, lb: 1.5, k: 2.0, flecha: 1,
    auto: false, color: false, cotas: true, analit: true, rep: true, iso: true
  };

  function listaIndices(lista, etiqueta) {
    return lista.map(function (item, i) { return { valor: i, etiqueta: etiqueta(item) }; });
  }

  function listaNombres(lista) {
    return lista.map(function (n) { return { valor: n, etiqueta: n }; });
  }

  const opciones = {
    tipo: listaIndices(tipos, function (t) { return t; }),
    norma: listaIndices(normas, function (t) { return t; }),
    unid: listaIndices(unidades, function (u) { return u.nombre; }),
    acero: listaIndices(aceros, function (a) { return a.nombre; }),
    ntens: listaIndices(tensores, function (t) { return t; }),
    perno: listaIndices(pernos, function (p) { return p.nombre; }),
    zona: listaIndices(zonas, function (z) { return z.nombre; }),
    suelo: listaIndices(suelos, function (s) { return s; }),
    uso: listaIndices(usos, function (u) { return u.nombre; }),
    sist: listaIndices(sistemas, function (s) { return s.nombre; }),
    arr: listaIndices(arriostres, function (t) { return t; }),
    arrtipo: listaIndices(tiposArriostre, function (t) { return t; }),
    flecha: listaIndices(flechas, function (f) { return f.nombre; }),
    apoyo: [
      { valor: 'E', etiqueta: 'Empotrada (base rígida)' },
      { valor: 'A', etiqueta: 'Articulada (base rotulada)' }
    ]
  };
  nombresRol.forEach(function (rol) { opciones[rol] = listaNombres(roles[rol]); });

  function etq(etiqueta, unidad, min, max, ayuda, modulo, soloTipo) {
    return { etiqueta: etiqueta, unidad: unidad, min: min, max: max, ayuda: ayuda, modulo: modulo, soloTipo: soloTipo };
  }

  const etiquetas = {
    nombre: etq('Nombre del proyecto', '', 1, 40, 'De 1 a 40 caracteres.', 'proyecto', null),
    autor: etq('Proyectista', '', null, 40, 'Solo aparece en la memoria.', 'proyecto', null),
    tipo: etq('Tipología estructural', '', 0, 1, 'Nave industrial o edificio aporticado.', 'proyecto', null),
    norma: etq('Normativa de diseño', '', 0, 1, 'Solo etiqueta; no altera el cálculo.', 'proyecto', null),
    unid: etq('Unidad de dibujo', '', 0, 2, 'Solo escala el dibujo CAD.', 'proyecto', null),
    acero: etq('Grado del acero', '', 0, 4, 'Define Fy y Fu.', 'proyecto', null),
    pilar: etq('Pilar / columna', '', null, null, 'Perfil de pilares.', 'proyecto', null),
    viga: etq('Viga principal (dintel)', '', null, null, 'Perfil del dintel.', 'proyecto', null),
    amarre: etq('Viga de amarre / secundaria', '', null, null, 'Amarres, cumbrera y vigas secundarias.', 'proyecto', null),
    correa: etq('Correa / vigueta', '', null, null, 'Correas de cubierta o viguetas.', 'proyecto', null),
    diag: etq('Arriostre diagonal', '', null, null, 'Arriostres de cubierta y pared.', 'proyecto', null),
    tensor: etq('Tensor / templador', '', null, null, 'Tensores entre correas.', 'proyecto', 'nave'),
    hastial: etq('Columna de hastial', '', null, null, 'Columnas de las fachadas frontal y posterior.', 'proyecto', 'nave'),
    luces: etq('Luces en X', 'm', 3.0, 40.0, 'Lista separada por coma o punto y coma; admite n*L. Suma máxima 120 m.', 'geometria', null),
    npor: etq('Número de pórticos', '', 2, 30, 'Ejes en Y.', 'geometria', 'nave'),
    sep: etq('Separación entre pórticos', 'm', 3.0, 12.0, 'Distancia entre pórticos.', 'geometria', 'nave'),
    vanosy: etq('Vanos en Y', 'm', 3.0, 12.0, 'Lista de vanos del edificio.', 'geometria', 'edificio'),
    h: etq('Altura de pilar / 1er nivel', 'm', 2.5, 20.0, 'Al menos la décima parte de la luz mayor.', 'geometria', null),
    pend: etq('Pendiente de cubierta', '%', 0, 30, 'Habitual entre 5 y 15 %.', 'geometria', 'nave'),
    alero: etq('Alero volado', 'm', 0.0, 3.0, 'No mayor que la cuarta parte de la luz menor.', 'geometria', 'nave'),
    npis: etq('Número de niveles', '', 1, 12, 'Entero.', 'geometria', 'edificio'),
    hpis: etq('Altura de entrepiso', 'm', 2.4, 6.0, 'Niveles superiores.', 'geometria', 'edificio'),
    sepc: etq('Separación máxima de correas / viguetas', 'm', 0.6, 3.0, 'Separación máxima.', 'geometria', null),
    ntens: etq('Tensores por vano', '', 0, 2, '0 sin tensores, 1 al centro, 2 en tercios.', 'geometria', 'nave'),
    cumb: etq('Viga de cumbrera longitudinal', '', null, null, 'Viga a lo largo de la cumbrera.', 'geometria', 'nave'),
    amar: etq('Vigas de amarre en cabeza de pilares', '', null, null, 'Amarres longitudinales en los aleros.', 'geometria', 'nave'),
    hast: etq('Columnas de hastial en fachadas', '', null, null, 'Columnas intermedias en las fachadas.', 'geometria', 'nave'),
    sh: etq('Separación máxima de hastiales', 'm', 3.0, 12.0, 'Aplica si hay hastiales.', 'geometria', 'nave'),
    placa: etq('Placas base con pernos', '', null, null, 'Detalle de dibujo.', 'geometria', null),
    ped: etq('Pedestales de concreto', '', null, null, 'Detalle de dibujo.', 'geometria', null),
    perno: etq('Diámetro de pernos', '', 0, 3, 'Detalle de dibujo.', 'geometria', null),
    hped: etq('Altura del pedestal', 'm', 0.3, 1.5, 'Aplica si hay pedestales.', 'geometria', null),
    apoyo: etq('Condición de apoyo', '', null, null, 'Empotrada o articulada.', 'cargas', null),
    cm: etq('Carga permanente de techo', 'kN/m2', 0.05, 12.0, 'Sin incluir el peso propio.', 'cargas', null),
    cv: etq('Carga viva de techo / piso', 'kN/m2', 0.0, 10.0, 'Sobrecarga de uso.', 'cargas', null),
    viento: etq('Presión de viento', 'kN/m2', 0.0, 3.0, 'Presión de diseño.', 'cargas', null),
    zona: etq('Zona sísmica (E.030)', '', 0, 3, 'Define Z.', 'cargas', null),
    suelo: etq('Perfil de suelo', '', 0, 3, 'Define S.', 'cargas', null),
    uso: etq('Categoría de uso', '', 0, 2, 'Define U.', 'cargas', null),
    sist: etq('Sistema estructural', '', 0, 4, 'Define R0.', 'cargas', null),
    arr: etq('Crujías arriostradas', '', 0, 3, 'Distribución del arriostramiento.', 'cargas', null),
    arrtipo: etq('Tipo de arriostre', '', 0, 1, 'Cruz de San Andrés o diagonal simple.', 'cargas', null),
    lb: etq('Arriostre lateral Lb', 'm', 0.3, 20.0, 'Longitud sin arriostrar.', 'cargas', null),
    k: etq('Factor K en el plano (pilares)', '', 0.5, 2.5, 'Factor de longitud efectiva.', 'cargas', null),
    flecha: etq('Límite de flecha de vigas', '', 0, 2, 'L/180, L/240 o L/360.', 'cargas', null),
    auto: etq('Autodimensionar', '', null, null, 'Sube perfiles hasta cumplir.', 'cargas', null),
    color: etq('Colorear por utilizacion', '', null, null, 'Salida de dibujo.', 'cargas', null),
    cotas: etq('Ejes, cotas y cuadro', '', null, null, 'Salida de dibujo.', 'cargas', null),
    analit: etq('Modelo analítico', '', null, null, 'Salida de dibujo.', 'cargas', null),
    rep: etq('Reporte CSV y memoria', '', null, null, 'Salida de archivos.', 'cargas', null),
    iso: etq('Vista isométrica', '', null, null, 'Salida de dibujo.', 'cargas', null)
  };

  const claveIndice = ['tipo', 'norma', 'unid', 'acero', 'ntens', 'perno', 'zona', 'suelo', 'uso', 'sist', 'arr', 'arrtipo', 'flecha'];
  const claveTexto = ['nombre', 'autor', 'luces', 'vanosy', 'apoyo'].concat(nombresRol);

  function atof(v) {
    const n = parseFloat(String(v));
    return isNaN(n) ? 0 : n;
  }

  function atoi(v) {
    const n = parseInt(String(v), 10);
    return isNaN(n) ? 0 : n;
  }

  function aNumero(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (typeof v !== 'string') return NaN;
    if (!/^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?\s*$/.test(v)) return NaN;
    return parseFloat(v);
  }

  function aBooleano(v) {
    return v === true || v === 1 || v === '1' || v === 'true';
  }

  function aTexto(v) {
    if (Array.isArray(v)) return v.join(',');
    return String(v);
  }

  function convertir(clave, valor) {
    if (claveIndice.indexOf(clave) >= 0) return Math.trunc(atof(valor));
    if (claveTexto.indexOf(clave) >= 0) return aTexto(valor);
    if (typeof defectos[clave] === 'boolean') return aBooleano(valor);
    return aNumero(valor);
  }

  function normalizar(entrada) {
    const e = entrada || {};
    const r = {};
    Object.keys(defectos).forEach(function (clave) {
      const v = e[clave] === undefined || e[clave] === null ? defectos[clave] : e[clave];
      r[clave] = convertir(clave, v);
    });
    return r;
  }

  function dividir(texto) {
    const r = [];
    let tok = '';
    for (let i = 0; i < texto.length; i++) {
      const c = texto.charAt(i);
      if (c === ',' || c === ';') {
        r.push(tok);
        tok = '';
      } else if (c !== ' ') {
        tok += c;
      }
    }
    r.push(tok);
    return r;
  }

  function luces(texto) {
    const r = [];
    dividir(String(texto)).forEach(function (tok) {
      if (tok === '') return;
      const pos = tok.indexOf('*');
      if (pos >= 0) {
        const n = atoi(tok.substring(0, pos));
        const v = atof(tok.substring(pos + 1));
        for (let i = 0; i < Math.max(n, 0); i++) r.push(v);
      } else {
        r.push(atof(tok));
      }
    });
    return r;
  }

  function acumular(lista) {
    const r = [0.0];
    let s = 0.0;
    lista.forEach(function (x) { s += x; r.push(s); });
    return r;
  }

  function unicos(lista) {
    const r = [];
    lista.slice().sort(function (a, b) { return a - b; }).forEach(function (x) {
      if (r.length === 0 || Math.abs(x - r[r.length - 1]) > 1e-6) r.push(x);
    });
    return r;
  }

  function suma(lista) {
    let s = 0.0;
    lista.forEach(function (x) { s += x; });
    return s;
  }

  function maximo(lista) {
    return lista.length ? Math.max.apply(null, lista) : 0.0;
  }

  function techo(x) {
    return Math.abs(x - Math.trunc(x)) <= 1e-9 ? Math.trunc(x) : Math.trunc(x) + 1;
  }

  function rtos(x, n) {
    const factor = Math.pow(10, n);
    const escalado = parseFloat((Math.abs(x) * factor).toPrecision(14));
    const redondeado = Math.floor(escalado + 0.5) / factor;
    const t = parseFloat(redondeado.toFixed(n));
    return String(t === 0 ? 0 : (x < 0 ? -t : t));
  }

  function rellenar(n, ancho) {
    let s = String(n);
    while (s.length < ancho) s = '0' + s;
    return s;
  }

  function rellenarDerecha(texto, ancho) {
    let s = texto;
    while (s.length < ancho) s += ' ';
    return s;
  }

  function sumaV(a, b) { return a.map(function (x, i) { return x + b[i]; }); }
  function restaV(a, b) { return a.map(function (x, i) { return x - b[i]; }); }
  function escalaV(a, k) { return a.map(function (x) { return x * k; }); }
  function punto(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norma(a) { return Math.sqrt(punto(a, a)); }
  function distancia(a, b) { return norma(restaV(b, a)); }
  function unitario(a) {
    const n = norma(a);
    return n > 1e-12 ? escalaV(a, 1.0 / n) : a;
  }

  function indiceSeguro(i, lista, porDefecto) {
    return i >= 0 && i < lista.length ? lista[i] : porDefecto;
  }

  function perfil(nombre) {
    for (let i = 0; i < perfiles.length; i++) {
      if (perfiles[i].nombre === nombre) return perfiles[i];
    }
    return null;
  }

  function serie(nombre) {
    const p = nombre.indexOf(' ');
    return p >= 0 ? nombre.substring(0, p) : nombre;
  }

  function siguientePerfil(nombre) {
    const ser = serie(nombre);
    const actual = perfil(nombre);
    if (!actual) return null;
    let mejor = null;
    let mejorMasa = 1e9;
    perfiles.forEach(function (p) {
      if (serie(p.nombre) === ser && p.masa > actual.masa + 1e-6 && p.masa < mejorMasa) {
        mejor = p.nombre;
        mejorMasa = p.masa;
      }
    });
    return mejor;
  }

  function acero(p) {
    return indiceSeguro(p.acero, aceros, aceros[aceros.length - 1]);
  }

  function perfilDeRol(p, rol) {
    return perfil(p[rol]);
  }

  function esNave(p) {
    return p.tipo === 0;
  }

  P3D.version = '2.0';
  P3D.datos = {
    version: '2.0',
    aceros: aceros,
    zonas: zonas,
    suelos: suelos,
    usos: usos,
    sistemas: sistemas,
    perfiles: perfiles,
    unidadesPerfil: perfiles.unidades,
    roles: roles,
    defectos: defectos,
    opciones: opciones,
    etiquetas: etiquetas,
    tipos: tipos,
    normas: normas,
    unidades: unidades,
    tensores: tensores,
    pernos: pernos,
    arriostres: arriostres,
    tiposArriostre: tiposArriostre,
    flechas: flechas,
    combinaciones: combinaciones,
    capas: capas,
    prefijos: prefijos,
    rolPorTipo: rolPorTipo,
    familiasPorRol: familiasPorRol,
    nombresRol: nombresRol,
    constantes: { E: 2.0e8, g: 9.81, Cs: 2.5, fraccionSismicaL: 0.25 },
    perfil: perfil,
    siguientePerfil: siguientePerfil
  };

  P3D.normalizar = normalizar;

  P3D.util = {
    atof: atof,
    atoi: atoi,
    aNumero: aNumero,
    luces: luces,
    acumular: acumular,
    unicos: unicos,
    suma: suma,
    maximo: maximo,
    techo: techo,
    rtos: rtos,
    rellenar: rellenar,
    rellenarDerecha: rellenarDerecha,
    sumaV: sumaV,
    restaV: restaV,
    escalaV: escalaV,
    punto: punto,
    norma: norma,
    distancia: distancia,
    unitario: unitario,
    indiceSeguro: indiceSeguro,
    perfil: perfil,
    perfilDeRol: perfilDeRol,
    acero: acero,
    fy: function (p) { return 1000.0 * acero(p).fy; },
    fu: function (p) { return 1000.0 * acero(p).fu; },
    esNave: esNave
  };
})(typeof window !== 'undefined' ? window : globalThis);
