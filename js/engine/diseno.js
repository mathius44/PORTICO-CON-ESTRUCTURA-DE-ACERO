(function (root) {
  const P3D = root.P3D = root.P3D || {};
  const U = P3D.util;

  const E_ACERO = 2.0e8;
  const G = 9.81;

  function compresion(p, rec, KLx, KLy) {
    const Fy = U.fy(p);
    const A = rec.A * 1e-4;
    const rx = rec.rx * 0.01;
    const ry = rec.ry * 0.01;
    const sl = Math.max(KLx / rx, KLy / ry, 1.0);
    const Fe = (Math.PI * Math.PI * E_ACERO) / (sl * sl);
    const Fcr = sl <= 4.71 * Math.sqrt(E_ACERO / Fy)
      ? Math.pow(0.658, Fy / Fe) * Fy
      : 0.877 * Fe;
    return [0.9 * Fcr * A, sl];
  }

  function flexion(p, rec, Lb) {
    const Fy = U.fy(p);
    const Z = rec.Zx * 1e-6;
    const Sx = rec.Sx * 1e-6;
    const Mp = Fy * Z;
    const ry = rec.ry * 0.01;
    if (Z <= 0.0 || rec.tf <= 0.0) return 1e-6;
    const rts = 0.001 * (rec.bf / Math.sqrt(12.0 * (1.0 + (rec.d * rec.tw) / (6.0 * rec.bf * rec.tf))));
    const Lp = 1.76 * ry * Math.sqrt(E_ACERO / Fy);
    const Lr = Math.PI * rts * Math.sqrt(E_ACERO / (0.7 * Fy));
    let Mn;
    if (Lb <= Lp) {
      Mn = Mp;
    } else if (Lb <= Lr) {
      Mn = Mp - (Mp - 0.7 * Fy * Sx) * ((Lb - Lp) / (Lr - Lp));
    } else {
      const Fcr = (Math.PI * Math.PI * E_ACERO) / Math.pow(Lb / rts, 2);
      Mn = Math.min(Mp, Fcr * Sx);
    }
    return 0.9 * Mn;
  }

  function cortante(p, rec) {
    return 0.6 * U.fy(p) * (1e-6 * rec.d * Math.max(rec.tw, 1e-3));
  }

  function traccion(p, rec) {
    return 0.9 * U.fy(p) * (rec.A * 1e-4);
  }

  function traccionBarra(p, rec) {
    return 0.75 * 0.75 * U.fu(p) * (rec.A * 1e-4);
  }

  function interaccion(Pr, Pc, Mr, Mc) {
    const a = Pc > 0.0 ? Pr / Pc : 0.0;
    return a >= 0.2 ? a + (8.0 / 9.0) * (Mr / Mc) : a / 2.0 + Mr / Mc;
  }

  function estado(r) {
    if (r <= 0.90) return 'Conforme';
    if (r <= 1.00) return 'Conforme con observacion';
    return 'No conforme';
  }

  function colorUtilizacion(r) {
    if (r <= 0.90) return 3;
    if (r <= 1.00) return 2;
    return 1;
  }

  function combinar6(fes, fac) {
    const r = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0];
    fes.forEach(function (f, k) {
      for (let i = 0; i < 6; i++) r[i] += fac[k] * f[i];
    });
    return r;
  }

  function combinar2(qs, fac) {
    const r = [0.0, 0.0];
    qs.forEach(function (q, k) {
      r[0] += fac[k] * q[0];
      r[1] += fac[k] * q[1];
    });
    return r;
  }

  function envolventeBarra(p, vb, rec, KLx, KLy, Lb) {
    const L = vb.L;
    const Pc = compresion(p, rec, KLx, KLy)[0];
    const Mc = flexion(p, rec, Lb);
    const Vc = cortante(p, rec);
    let mejor = { ratio: -1.0, combo: '', Pu: 0.0, Mu: 0.0, Vu: 0.0 };
    P3D.datos.combinaciones.forEach(function (cb) {
      const f = combinar6(vb.fe, cb.f);
      const q = combinar2(vb.q, cb.f);
      let Mx = 0.0;
      for (let k = 0; k <= 10; k++) {
        const x = L * (k / 10.0);
        Mx = Math.max(Mx, Math.abs(-f[2] + f[1] * x + 0.5 * q[1] * x * x));
      }
      const Nc = Math.max(f[0], f[0] + q[0] * L, 0.0);
      const Vm = Math.max(Math.abs(f[1]), Math.abs(f[1] + q[1] * L));
      const r = Math.max(interaccion(Nc, Pc, Mx, Mc), Vm / Vc);
      if (r > mejor.ratio) mejor = { ratio: r, combo: cb.nombre, Pu: Nc, Mu: Mx, Vu: Vm };
    });
    mejor.detalle = { Pc: Pc, Mc: Mc, Vc: Vc, KLx: KLx, KLy: KLy, Lb: Lb };
    return mejor;
  }

  function envolventePortico(p, an) {
    const luces = U.luces(p.luces);
    const i = p.pend / 100.0;
    const pil = U.perfilDeRol(p, 'pilar');
    const vig = U.perfilDeRol(p, 'viga');
    return an.barras.map(function (vb) {
      if (vb.tipo === 'PILAR') {
        return envolventeBarra(p, vb, pil, p.k * vb.L, Math.min(p.lb, vb.L), Math.min(p.lb, vb.L));
      }
      return envolventeBarra(p, vb, vig, (U.suma(luces) / 2.0) * Math.sqrt(1.0 + i * i), p.lb, p.lb);
    });
  }

  function contextoNave(p) {
    const luces = U.luces(p.luces);
    const W = U.suma(luces);
    const i = p.pend / 100.0;
    const s = p.sep;
    const fr = P3D.geom.portico2D(p);
    const anI = P3D.analisis.analizarPortico(p, fr, s);
    const anE = P3D.analisis.analizarPortico(p, fr, s / 2.0);
    const ca = 1.0 / Math.sqrt(1.0 + i * i);
    const gable = W * p.h + (W * W * i) / 4.0;
    const Froof = (0.8 * p.viento * gable) / 2.0;
    const nbb = Math.max(1, P3D.geom.crujiasArriostradas(p, p.npor - 1).length);
    return {
      s: s, n: p.npor, fr: fr, anI: anI, anE: anE, ca: ca, sa: i * ca,
      servicio: P3D.analisis.servicioPortico(p, fr, anI),
      env: { I: envolventePortico(p, anI), E: envolventePortico(p, anE) },
      gable: gable, Froof: Froof, nbb: nbb
    };
  }

  function resultadoSimple(ratio, combo, Pu, Mu, Vu, detalle) {
    return { ratio: ratio, combo: combo, Pu: Pu, Mu: Mu, Vu: Vu, detalle: detalle };
  }

  function verificarCorrea(p, ctx, rec, Lt) {
    const nave = ctx !== null;
    const ss = p.sepc;
    const wD = p.cm * ss + (rec.masa * G) / 1000.0;
    const wL = p.cv * ss;
    const wu = Math.max(1.4 * wD, 1.2 * wD + 1.6 * wL);
    const Mu = (wu * (nave ? ctx.ca : 1.0) * Lt * Lt) / 8.0;
    const capacidad = 0.9 * U.fy(p) * (rec.Sx * 1e-6);
    let mejor = resultadoSimple(Mu / capacidad, '1.2D+1.6L', 0.0, Mu, 0.0, { wD: wD, wL: wL, wu: wu, capacidad: capacidad });
    if (nave) {
      const Mus = (Math.abs(0.9 * wD - 0.7 * p.viento * ss) * Lt * Lt) / 8.0;
      let cap;
      if (rec.tipo === 'C' && rec.tf <= 4.0) {
        cap = 0.9 * (rec.d <= 165.0 ? 0.40 : 0.50) * U.fy(p) * (rec.Sx * 1e-6);
      } else {
        cap = flexion(p, rec, Lt / (1 + p.ntens));
      }
      const r = Mus / cap;
      if (r > mejor.ratio) mejor = resultadoSimple(r, '0.9D+1.0W', 0.0, Mus, 0.0, { wD: wD, succion: true, capacidad: cap });
    }
    return mejor;
  }

  function verificarTensor(p, ctx, rec, Lt) {
    const wu = 1.2 * (p.cm + 0.07) + 1.6 * p.cv;
    const P = wu * ctx.sa * (ctx.s / (1 + p.ntens)) * (Lt / ctx.ca);
    const cap = traccionBarra(p, rec);
    return resultadoSimple(P / cap, '1.2D+1.6L', P, 0.0, 0.0, { wu: wu, capacidad: cap });
  }

  function verificarArriostre(p, ctx, b, rec, Lt) {
    const luces = U.luces(p.luces);
    let V;
    let Nd;
    if (ctx) {
      V = ctx.Froof / 2.0 / ctx.nbb;
      Nd = V * (Lt / ctx.s);
    } else {
      V = 0.10 * p.cm * U.suma(luces) * U.suma(U.luces(p.vanosy));
      Nd = (V * Lt) / Math.max(3.0, Math.abs(b.p2[1] - b.p1[1]));
    }
    let r;
    let cap;
    if (p.arrtipo === 0) {
      cap = rec.tipo === 'R' ? traccionBarra(p, rec) : traccion(p, rec);
    } else {
      cap = compresion(p, rec, Lt, Lt)[0];
    }
    r = Nd / cap;
    const esbeltez = Lt / (0.01 * rec.ry);
    if (rec.tipo !== 'R') r = Math.max(r, esbeltez / 300.0);
    return resultadoSimple(r, '1.2D+1.0W+0.5L', Nd, 0.0, V, { capacidad: cap, esbeltez: esbeltez });
  }

  function verificarAmarre(p, ctx, b, rec, Lt) {
    const nave = ctx !== null;
    let P = 5.0;
    if (nave) P = b.tipo === 'CUMBRERA' ? ctx.Froof / 4.0 : ctx.Froof / 2.0;
    const Pc = compresion(p, rec, Lt, Lt)[0];
    let Mu = (1.2 * ((rec.masa * G) / 1000.0) * Lt * Lt) / 8.0;
    if (!nave) Mu += (((1.2 * p.cm + 1.6 * p.cv) * (p.sepc / 2.0) * Lt * Lt) / 10.0);
    const Mc = flexion(p, rec, nave ? Lt : p.sepc);
    return resultadoSimple(interaccion(P, Pc, Mu, Mc), '1.2D+1.0W+0.5L', P, Mu, 0.0, { Pc: Pc, Mc: Mc });
  }

  function verificarHastial(p, ctx, rec, Lt) {
    const hs = p.sh;
    const Mu = (p.viento * hs * Lt * Lt) / 8.0;
    const P = 1.2 * p.cm * hs * (ctx.s / 2.0);
    const Pc = compresion(p, rec, Lt, p.lb)[0];
    const Mc = flexion(p, rec, p.lb);
    return resultadoSimple(interaccion(P, Pc, Mu, Mc), '0.9D+1.0W', P, Mu, 0.0, { Pc: Pc, Mc: Mc });
  }

  function tributario1D(ps, v) {
    let r = 0.0;
    ps.forEach(function (pos, k) {
      if (Math.abs(pos - v) <= 1e-6) {
        r = (k > 0 ? (pos - ps[k - 1]) / 2.0 : 0.0) +
          (k < ps.length - 1 ? (ps[k + 1] - pos) / 2.0 : 0.0);
      }
    });
    return r;
  }

  function axialEdificio(p, b) {
    const xs = U.acumular(U.luces(p.luces));
    const ys = U.acumular(U.luces(p.vanosy));
    const z0 = b.p1[2];
    const tx = tributario1D(xs, b.p1[0]);
    const ty = tributario1D(ys, b.p1[1]);
    const lvl = p.npis - (z0 < 1e-6 ? 0 : 1 + Math.trunc((z0 - p.h) / p.hpis + 1e-6));
    const wu = 1.2 * (p.cm + 0.5) + 1.6 * p.cv;
    return wu * tx * ty * Math.max(lvl, 1);
  }

  function verificarVigaEdificio(p, b, rec, Lt) {
    const ss = tributario1D(U.acumular(U.luces(p.vanosy)), b.p1[1]);
    const wu = 1.2 * (p.cm * ss + (rec.masa * G) / 1000.0) + 1.6 * p.cv * ss;
    const Mu = (wu * Lt * Lt) / 10.0;
    const Vu = 0.5 * wu * Lt;
    const r = Math.max(Mu / flexion(p, rec, p.sepc), Vu / cortante(p, rec));
    return resultadoSimple(r, '1.2D+1.6L', 0.0, Mu, Vu, { wu: wu, tributario: ss });
  }

  function verificarPilarEdificio(p, b, rec, Lt) {
    const P = axialEdificio(p, b);
    const Mu = 0.05 * P;
    const Pc = compresion(p, rec, p.k * Lt, Math.min(p.lb, Lt))[0];
    const Mc = flexion(p, rec, Math.min(p.lb, Lt));
    return resultadoSimple(interaccion(P, Pc, Mu, Mc), '1.2D+1.6L', P, Mu, 0.0, { Pc: Pc, Mc: Mc });
  }

  function verificarBarra(p, ctx, b) {
    const rec = U.perfil(b.perfil);
    const Lt = P3D.geom.longitud(b);
    const nave = ctx !== null;
    if (nave && b.ref) {
      const e = ctx.env[b.ref.ft][b.ref.k];
      return { ratio: e.ratio, combo: e.combo, Pu: e.Pu, Mu: e.Mu, Vu: e.Vu, detalle: e.detalle };
    }
    if (b.tipo === 'CORREA' || b.tipo === 'VIGUETA') return verificarCorrea(p, ctx, rec, Lt);
    if (b.tipo === 'TENSOR') return verificarTensor(p, ctx, rec, Lt);
    if (b.tipo === 'ARR-TECHO' || b.tipo === 'ARR-PARED') return verificarArriostre(p, ctx, b, rec, Lt);
    if (b.tipo === 'AMARRE' || b.tipo === 'CUMBRERA' || b.tipo === 'VIGA-SEC') return verificarAmarre(p, ctx, b, rec, Lt);
    if (b.tipo === 'HASTIAL') return verificarHastial(p, ctx, rec, Lt);
    if (!nave && b.tipo === 'VIGA') return verificarVigaEdificio(p, b, rec, Lt);
    if (!nave && b.tipo === 'PILAR') return verificarPilarEdificio(p, b, rec, Lt);
    return resultadoSimple(0.0, '-', 0.0, 0.0, 0.0, {});
  }

  function verificar(p, barras) {
    const ctx = U.esNave(p) ? contextoNave(p) : null;
    const porId = {};
    const lista = barras.map(function (b) {
      const v = verificarBarra(p, ctx, b);
      porId[b.id] = v;
      return v;
    });
    return { lista: lista, porId: porId, ctx: ctx, servicio: ctx ? ctx.servicio : null };
  }

  function maximoPorRol(barras, ver) {
    const orden = [];
    const tabla = {};
    barras.forEach(function (b) {
      const rol = P3D.datos.rolPorTipo[b.tipo];
      const x = ver.porId[b.id].ratio;
      if (!tabla[rol]) {
        tabla[rol] = { rol: rol, ratio: x, id: b.id };
        orden.push(tabla[rol]);
      } else if (x > tabla[rol].ratio) {
        tabla[rol].ratio = x;
        tabla[rol].id = b.id;
      }
    });
    return orden.reverse();
  }

  function pasoServicio(p, ver, hist) {
    let cambios = false;
    const s = ver.servicio;
    if (!p.auto || !s) return cambios;
    const pares = [[s.deriva, s.derivaLim, 'pilar'], [s.flecha_mm, s.flechaLim_mm, 'viga']];
    pares.forEach(function (par) {
      const sig = P3D.datos.siguientePerfil(p[par[2]]);
      if (par[0] > par[1] && sig) {
        hist.push({ rol: par[2], de: p[par[2]], a: sig, motivo: 'servicio' });
        p[par[2]] = sig;
        cambios = true;
      }
    });
    return cambios;
  }

  function pasoResistencia(p, mx, hist) {
    let cambios = false;
    if (!p.auto) return cambios;
    mx.forEach(function (x) {
      const sig = x.ratio > 1.0 ? P3D.datos.siguientePerfil(p[x.rol]) : null;
      if (sig) {
        hist.push({ rol: x.rol, de: p[x.rol], a: sig, motivo: 'resistencia' });
        p[x.rol] = sig;
        cambios = true;
      }
    });
    return cambios;
  }

  function dimensionar(entrada) {
    const p = P3D.normalizar(entrada);
    const hist = [];
    let it = 0;
    let fin = false;
    let barras;
    let ver;
    let mx;
    let pendiente = false;
    while (!fin) {
      barras = P3D.geometria(p);
      ver = verificar(p, barras);
      mx = maximoPorRol(barras, ver);
      const porResistencia = pasoResistencia(p, mx, hist);
      const porServicio = pasoServicio(p, ver, hist);
      const cambios = porResistencia || porServicio;
      it += 1;
      pendiente = cambios && it >= 8;
      if (!cambios || it >= 8) fin = true;
    }
    return { params: p, barras: barras, ver: ver, mx: mx, hist: hist, iteraciones: it, pendiente: pendiente };
  }

  P3D.diseno = {
    compresion: compresion,
    flexion: flexion,
    cortante: cortante,
    traccion: traccion,
    traccionBarra: traccionBarra,
    interaccion: interaccion,
    estado: estado,
    colorUtilizacion: colorUtilizacion,
    combinar6: combinar6,
    combinar2: combinar2,
    verificar: verificar,
    maximoPorRol: maximoPorRol,
    dimensionar: dimensionar
  };
})(typeof window !== 'undefined' ? window : globalThis);
