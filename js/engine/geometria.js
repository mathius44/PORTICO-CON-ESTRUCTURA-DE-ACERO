(function (root) {
  const P3D = root.P3D = root.P3D || {};
  const U = P3D.util;

  function cotaCubierta(x, W, h, i) {
    return h + i * Math.min(x, W - x);
  }

  function posicion(x, lista) {
    const exacta = lista.indexOf(x);
    if (exacta >= 0) return exacta;
    let mejor = 0;
    lista.forEach(function (v, k) {
      if (Math.abs(v - x) < Math.abs(lista[mejor] - x)) mejor = k;
    });
    return mejor;
  }

  function portico2D(p) {
    const luces = U.luces(p.luces);
    const W = U.suma(luces);
    const i = p.pend / 100.0;
    const h = p.h;
    const a = p.alero;
    const xs = U.acumular(luces);
    const fijacion = p.apoyo === 'E' ? 2 : 1;
    let ch = xs.concat([W / 2.0]);
    if (a > 1e-6) ch = [-a, W + a].concat(ch);
    ch = U.unicos(ch);
    const nCol = xs.length;
    const nodos = [];
    const miembros = [];
    xs.forEach(function (x) { nodos.push({ x: x, z: 0.0, fix: fijacion }); });
    ch.forEach(function (x) { nodos.push({ x: x, z: cotaCubierta(x, W, h, i), fix: 0 }); });
    xs.forEach(function (x, k) {
      miembros.push({ tipo: 'PILAR', ni: k, nj: nCol + posicion(x, ch) });
    });
    for (let k = 0; k < ch.length - 1; k++) {
      const voladizo = ch[k] < -1e-6 || ch[k + 1] > W + 1e-6;
      miembros.push({ tipo: voladizo ? 'VOLADO' : 'VIGA', ni: nCol + k, nj: nCol + k + 1 });
    }
    return { nodos: nodos, miembros: miembros };
  }

  function crujiasArriostradas(p, nb) {
    let r = [];
    if (nb < 1) return r;
    if (p.arr === 0) {
      r = nb > 1 ? [0, nb - 1] : [0];
    } else if (p.arr === 1) {
      for (let j = 0; j < nb; j++) r.push(j);
    } else if (p.arr === 2) {
      for (let j = 0; j < nb; j++) if (j % 2 === 0) r.push(j);
      if (r.indexOf(nb - 1) < 0) r.push(nb - 1);
    }
    return U.unicos(r);
  }

  function agregar(lista, p, tipo, p1, p2, vref, ref) {
    if (U.distancia(p1, p2) > 1e-4) {
      lista.push({ id: null, tipo: tipo, perfil: p[P3D.datos.rolPorTipo[tipo]], p1: p1, p2: p2, vref: vref, ref: ref });
    }
  }

  function agregarDiagonales(lista, p, pa, pb, pc, pd, tipo, vref) {
    agregar(lista, p, tipo, pa, pd, vref, null);
    if (p.arrtipo === 0) agregar(lista, p, tipo, pb, pc, vref, null);
  }

  function peraltes(p) {
    return {
      dv: peralte(p, 'viga'),
      dc: peralte(p, 'correa'),
      da: peralte(p, 'amarre')
    };
  }

  function peralte(p, rol) {
    const rec = U.perfilDeRol(p, rol);
    return rec ? rec.d / 1000.0 : 0.2;
  }

  function ejesY(n, s) {
    const ys = [];
    for (let j = 0; j < n; j++) ys.push(j * s);
    return ys;
  }

  function naveAporticos(lista, p, fr, ys) {
    const n = ys.length;
    ys.forEach(function (y, j) {
      const ft = j === 0 || j === n - 1 ? 'E' : 'I';
      fr.miembros.forEach(function (m, k) {
        const n1 = fr.nodos[m.ni];
        const n2 = fr.nodos[m.nj];
        const vref = m.tipo === 'PILAR' ? [1.0, 0.0, 0.0] : [0.0, 0.0, 1.0];
        agregar(lista, p, m.tipo, [n1.x, y, n1.z], [n2.x, y, n2.z], vref, { ft: ft, k: k });
      });
    });
  }

  function posicionesCorreas(lado, W, a, i, sepc) {
    const lh = (W / 2.0 + a) - 0.15;
    const ls = lh * Math.sqrt(1.0 + i * i);
    const npos = Math.max(1, U.techo(ls / sepc));
    const xs = [];
    for (let k = 0; k <= npos; k++) {
      const x = -a + k * (lh / npos);
      xs.push(lado === -1 ? x : W - x);
    }
    return xs;
  }

  function naveCorreasYTensores(lista, p, ys, W, dims) {
    const i = p.pend / 100.0;
    const h = p.h;
    const a = p.alero;
    const s = p.sep;
    const n = ys.length;
    const off = dims.dv / 2.0 + dims.dc / 2.0;
    [-1, 1].forEach(function (lado) {
      const nl = U.unitario([lado * i, 0.0, 1.0]);
      const posiciones = posicionesCorreas(lado, W, a, i, p.sepc);
      posiciones.slice().reverse().forEach(function (x) {
        const z = cotaCubierta(x, W, h, i);
        for (let j = 0; j < n - 1; j++) {
          agregar(lista, p, 'CORREA',
            U.sumaV([x, ys[j], z], U.escalaV(nl, off)),
            U.sumaV([x, ys[j + 1], z], U.escalaV(nl, off)), nl, null);
        }
      });
      if (p.ntens > 0) {
        const fracciones = p.ntens === 1 ? [0.5] : [0.3333333, 0.6666667];
        const xa = posiciones[0];
        const xb = posiciones[posiciones.length - 1];
        for (let j = 0; j < n - 1; j++) {
          fracciones.forEach(function (f) {
            const yt = ys[j] + f * s;
            agregar(lista, p, 'TENSOR',
              U.sumaV([xa, yt, cotaCubierta(xa, W, h, i)], U.escalaV(nl, off)),
              U.sumaV([xb, yt, cotaCubierta(xb, W, h, i)], U.escalaV(nl, off)), [0.0, 1.0, 0.0], null);
          });
        }
      }
    });
  }

  function naveAmarresYCumbrera(lista, p, ys, W, dims) {
    const i = p.pend / 100.0;
    const n = ys.length;
    for (let j = 0; j < n - 1; j++) {
      if (p.amar) {
        [0.0, W].forEach(function (x) {
          const z = p.h - dims.dv / 2.0 - dims.da / 2.0;
          agregar(lista, p, 'AMARRE', [x, ys[j], z], [x, ys[j + 1], z], [0.0, 0.0, 1.0], null);
        });
      }
      if (p.cumb) {
        const z = cotaCubierta(W / 2.0, W, p.h, i) - dims.dv / 2.0 - dims.da / 2.0;
        agregar(lista, p, 'CUMBRERA', [W / 2.0, ys[j], z], [W / 2.0, ys[j + 1], z], [0.0, 0.0, 1.0], null);
      }
    }
  }

  function naveArriostres(lista, p, ys, xs, W, dims) {
    const i = p.pend / 100.0;
    const h = p.h;
    const n = ys.length;
    const claves = U.unicos(xs.concat([W / 2.0]));
    crujiasArriostradas(p, n - 1).forEach(function (jb) {
      for (let k = 0; k < claves.length - 1; k++) {
        const xa = claves[k];
        const xb = claves[k + 1];
        const za = cotaCubierta(xa, W, h, i) + dims.dv / 2.0;
        const zb = cotaCubierta(xb, W, h, i) + dims.dv / 2.0;
        const nl = U.unitario([(xa + xb) / 2.0 < W / 2.0 ? -i : i, 0.0, 1.0]);
        agregarDiagonales(lista, p, [xa, ys[jb], za], [xb, ys[jb], zb],
          [xa, ys[jb + 1], za], [xb, ys[jb + 1], zb], 'ARR-TECHO', nl);
      }
      [0.0, W].forEach(function (x) {
        agregarDiagonales(lista, p, [x, ys[jb], 0.30], [x, ys[jb], h - dims.dv / 2.0],
          [x, ys[jb + 1], 0.30], [x, ys[jb + 1], h - dims.dv / 2.0], 'ARR-PARED', [1.0, 0.0, 0.0]);
      });
    });
  }

  function naveHastiales(lista, p, ys, xs, W, dims) {
    const i = p.pend / 100.0;
    const sh = p.sh;
    [ys[0], ys[ys.length - 1]].forEach(function (y) {
      for (let k = 0; k < xs.length - 1; k++) {
        const L = xs[k + 1] - xs[k];
        const nps = U.techo(L / sh) - 1;
        for (let m = 1; m <= Math.max(nps, 0); m++) {
          const x = xs[k] + m * (L / (1 + nps));
          agregar(lista, p, 'HASTIAL', [x, y, 0.0],
            [x, y, cotaCubierta(x, W, p.h, i) - dims.dv / 2.0], [0.0, 1.0, 0.0], null);
        }
      }
    });
  }

  function geometriaNave(p) {
    const fr = portico2D(p);
    const luces = U.luces(p.luces);
    const W = U.suma(luces);
    const xs = U.acumular(luces);
    const dims = peraltes(p);
    const ys = ejesY(p.npor, p.sep);
    const lista = [];
    naveAporticos(lista, p, fr, ys);
    naveCorreasYTensores(lista, p, ys, W, dims);
    naveAmarresYCumbrera(lista, p, ys, W, dims);
    naveArriostres(lista, p, ys, xs, W, dims);
    if (p.hast) naveHastiales(lista, p, ys, xs, W, dims);
    return lista;
  }

  function niveles(p) {
    const zs = [0.0];
    for (let lv = 1; lv <= p.npis; lv++) zs.push(p.h + (lv - 1) * p.hpis);
    return zs;
  }

  function edificioNivel(lista, p, xs, ys, z0, z1, dims) {
    xs.forEach(function (x) {
      ys.forEach(function (y) {
        agregar(lista, p, 'PILAR', [x, y, z0], [x, y, z1], [1.0, 0.0, 0.0], null);
      });
    });
    ys.forEach(function (y) {
      for (let k = 0; k < xs.length - 1; k++) {
        agregar(lista, p, 'VIGA', [xs[k], y, z1], [xs[k + 1], y, z1], [0.0, 0.0, 1.0], null);
      }
    });
    xs.forEach(function (x) {
      for (let j = 0; j < ys.length - 1; j++) {
        agregar(lista, p, 'VIGA-SEC', [x, ys[j], z1], [x, ys[j + 1], z1], [0.0, 0.0, 1.0], null);
      }
    });
    edificioViguetas(lista, p, xs, ys, z1 + (dims.dv - dims.dc) / 2.0);
    edificioArriostres(lista, p, xs, ys, z0, z1, dims);
  }

  function edificioViguetas(lista, p, xs, ys, zj) {
    for (let k = 0; k < xs.length - 1; k++) {
      const L = xs[k + 1] - xs[k];
      const nps = U.techo(L / p.sepc) - 1;
      for (let m = 1; m <= Math.max(nps, 0); m++) {
        const x = xs[k] + m * (L / (1 + nps));
        for (let j = 0; j < ys.length - 1; j++) {
          agregar(lista, p, 'VIGUETA', [x, ys[j], zj], [x, ys[j + 1], zj], [0.0, 0.0, 1.0], null);
        }
      }
    }
  }

  function edificioArriostres(lista, p, xs, ys, z0, z1, dims) {
    const zt = z1 - dims.dv / 2.0;
    crujiasArriostradas(p, ys.length - 1).forEach(function (jb) {
      [xs[0], xs[xs.length - 1]].forEach(function (x) {
        agregarDiagonales(lista, p, [x, ys[jb], z0], [x, ys[jb], zt],
          [x, ys[jb + 1], z0], [x, ys[jb + 1], zt], 'ARR-PARED', [1.0, 0.0, 0.0]);
      });
    });
    crujiasArriostradas(p, xs.length - 1).forEach(function (kb) {
      [ys[0], ys[ys.length - 1]].forEach(function (y) {
        agregarDiagonales(lista, p, [xs[kb], y, z0], [xs[kb], y, zt],
          [xs[kb + 1], y, z0], [xs[kb + 1], y, zt], 'ARR-PARED', [0.0, 1.0, 0.0]);
      });
    });
  }

  function geometriaEdificio(p) {
    const xs = U.acumular(U.luces(p.luces));
    const ys = U.acumular(U.luces(p.vanosy));
    const dims = peraltes(p);
    const zs = niveles(p);
    const lista = [];
    for (let lv = 1; lv <= p.npis; lv++) {
      edificioNivel(lista, p, xs, ys, zs[lv - 1], zs[lv], dims);
    }
    return lista;
  }

  function numerar(lista) {
    const cuenta = {};
    lista.forEach(function (b) {
      const pf = P3D.datos.prefijos[b.tipo];
      cuenta[pf] = (cuenta[pf] || 0) + 1;
      b.id = pf + U.rellenar(cuenta[pf], 3);
    });
    return lista;
  }

  function geometria(params) {
    const p = P3D.normalizar(params);
    return numerar(U.esNave(p) ? geometriaNave(p) : geometriaEdificio(p));
  }

  function longitud(b) {
    return U.distancia(b.p1, b.p2);
  }

  function pesoBarra(b) {
    const rec = U.perfil(b.perfil);
    return rec ? longitud(b) * rec.masa : 0.0;
  }

  function claveNudo(pt) {
    return U.rtos(pt[0], 3) + ',' + U.rtos(pt[1], 3) + ',' + U.rtos(pt[2], 3);
  }

  function nudosUnicos(barras) {
    const tabla = {};
    const lista = [];
    barras.forEach(function (b) {
      [b.p1, b.p2].forEach(function (pt) {
        const clave = claveNudo(pt);
        if (!tabla[clave]) {
          const id = 'N' + U.rellenar(lista.length + 1, 3);
          tabla[clave] = id;
          lista.push({ id: id, x: pt[0], y: pt[1], z: pt[2] });
        }
      });
    });
    return { lista: lista, tabla: tabla };
  }

  function construirModelo(barras) {
    const n = nudosUnicos(barras);
    return {
      nudos: n.lista,
      barras: barras.map(function (b) {
        return {
          id: b.id,
          tipo: b.tipo,
          rol: P3D.datos.rolPorTipo[b.tipo],
          capa: P3D.datos.capas[b.tipo].capa,
          ni: n.tabla[claveNudo(b.p1)],
          nj: n.tabla[claveNudo(b.p2)],
          perfil: b.perfil,
          L: longitud(b),
          peso_kg: pesoBarra(b)
        };
      })
    };
  }

  function metrado(barras) {
    const orden = [];
    const tabla = {};
    barras.forEach(function (b) {
      if (!tabla[b.tipo]) {
        tabla[b.tipo] = { tipo: b.tipo, rol: P3D.datos.rolPorTipo[b.tipo], perfil: b.perfil, n: 0, L_total: 0.0, peso_kg: 0.0 };
        orden.push(tabla[b.tipo]);
      }
      const it = tabla[b.tipo];
      it.n += 1;
      it.L_total += longitud(b);
      it.peso_kg += pesoBarra(b);
    });
    return orden;
  }

  P3D.geom = {
    cotaCubierta: cotaCubierta,
    portico2D: portico2D,
    crujiasArriostradas: crujiasArriostradas,
    longitud: longitud,
    pesoBarra: pesoBarra,
    nudosUnicos: nudosUnicos,
    construirModelo: construirModelo,
    metrado: metrado
  };
  P3D.geometria = geometria;
})(typeof window !== 'undefined' ? window : globalThis);
