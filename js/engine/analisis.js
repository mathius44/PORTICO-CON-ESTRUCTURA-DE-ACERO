(function (root) {
  const P3D = root.P3D = root.P3D || {};
  const U = P3D.util;
  const M = P3D.mat;

  const E_ACERO = 2.0e8;
  const G = 9.81;

  function masaKNm(p, rol) {
    return (U.perfilDeRol(p, rol).masa * G) / 1000.0;
  }

  function cargasPortico(p, fr, trib) {
    const W = U.suma(U.luces(p.luces));
    const q = p.viento;
    const wv = masaKNm(p, 'viga');
    const wpc = masaKNm(p, 'pilar');
    const wc = masaKNm(p, 'correa') / p.sepc;
    return fr.miembros.map(function (m) {
      const x = fr.nodos[m.ni].x;
      if (m.tipo === 'PILAR') {
        let qx = 0.0;
        if (x < 1e-6) qx = 0.8 * q * trib;
        else if (x > W - 1e-6) qx = 0.5 * q * trib;
        return [[0.0, -wpc], [0.0, 0.0], [qx, 0.0], [0.0, 0.0]];
      }
      return [
        [0.0, -((p.cm + wc) * trib + wv)],
        [0.0, -(p.cv * trib)],
        [0.0, 0.7 * q * trib],
        [0.0, 0.0]
      ];
    });
  }

  function recDeMiembro(p, m) {
    return m.tipo === 'PILAR' ? U.perfilDeRol(p, 'pilar') : U.perfilDeRol(p, 'viga');
  }

  function gdlDeMiembro(m) {
    const a = 3 * m.ni;
    const b = 3 * m.nj;
    return [a, a + 1, a + 2, b, b + 1, b + 2];
  }

  function infoMiembros(p, fr) {
    return fr.miembros.map(function (m) {
      const rec = recDeMiembro(p, m);
      const EA = E_ACERO * (rec.A * 1.0e-4);
      const EI = E_ACERO * (rec.Ix * 1.0e-8);
      const p1 = fr.nodos[m.ni];
      const p2 = fr.nodos[m.nj];
      const L = Math.sqrt((p2.x - p1.x) * (p2.x - p1.x) + (p2.z - p1.z) * (p2.z - p1.z));
      const c = (p2.x - p1.x) / L;
      const s = (p2.z - p1.z) / L;
      const kl = M.rigidezLocal(EA, EI, L);
      const Tm = M.rotacion(c, s);
      return { L: L, c: c, s: s, kl: kl, Tm: Tm, gdl: gdlDeMiembro(m) };
    });
  }

  function ensamblarRigidez(info, ndof) {
    const K = M.matrizCeros(ndof);
    info.forEach(function (f) {
      const kg = M.matrizPorMatriz(M.transpuesta(f.Tm), M.matrizPorMatriz(f.kl, f.Tm));
      f.gdl.forEach(function (di, i) {
        f.gdl.forEach(function (dj, j) { K[di][dj] += kg[i][j]; });
      });
    });
    return K;
  }

  function gdlLibres(fr) {
    const libres = [];
    fr.nodos.forEach(function (nd, i) {
      if (nd.fix === 0) libres.push(3 * i, 3 * i + 1, 3 * i + 2);
      else if (nd.fix === 1) libres.push(3 * i + 2);
    });
    return libres;
  }

  function cortanteBasal(p, PD, PL) {
    const z = U.indiceSeguro(p.zona, P3D.datos.zonas, P3D.datos.zonas[2]);
    const Z = z.Z;
    const S = z.S[p.suelo] !== undefined ? z.S[p.suelo] : z.S[2];
    const Uso = U.indiceSeguro(p.uso, P3D.datos.usos, P3D.datos.usos[P3D.datos.usos.length - 1]).U;
    const R = U.indiceSeguro(p.sist, P3D.datos.sistemas, P3D.datos.sistemas[0]).R0;
    const Cs = 2.5;
    const coef = (Z * Uso * Cs * S) / R;
    const P = PD + 0.25 * PL;
    return { Z: Z, U: Uso, C: Cs, S: S, R: R, PD: PD, PL: PL, P: P, V: coef * P, coef: coef };
  }

  function resolverCaso(K, libres, info, cargas, caso, ndof, cabezas, V) {
    const F = M.ceros(ndof);
    info.forEach(function (f, i) {
      const ql = cargas[i][caso];
      const qa = ql[0] * f.c + ql[1] * f.s;
      const qp = -1.0 * ql[0] * f.s + ql[1] * f.c;
      const fe = M.empotramientoPerfecto(qa, qp, f.L);
      const feq = M.matrizPorVector(M.transpuesta(f.Tm), fe);
      f.gdl.forEach(function (d, j) { F[d] -= feq[j]; });
    });
    if (caso === 3) cabezas.forEach(function (t) { F[3 * t] += V / cabezas.length; });
    const Kff = libres.map(function (r) { return libres.map(function (c) { return K[r][c]; }); });
    const Ff = libres.map(function (d) { return F[d]; });
    const u = M.gauss(Kff, Ff);
    const completo = M.ceros(ndof);
    libres.forEach(function (d, j) { completo[d] = u[j]; });
    return completo;
  }

  function fuerzasDeExtremo(fr, info, cargas, res) {
    return fr.miembros.map(function (m, i) {
      const f = info[i];
      const fe = [];
      const qs = [];
      for (let caso = 0; caso < 4; caso++) {
        const ql = cargas[i][caso];
        const qa = ql[0] * f.c + ql[1] * f.s;
        const qp = -1.0 * ql[0] * f.s + ql[1] * f.c;
        const u = f.gdl.map(function (d) { return res[caso][d]; });
        const base = M.matrizPorVector(f.kl, M.matrizPorVector(f.Tm, u));
        const emp = M.empotramientoPerfecto(qa, qp, f.L);
        fe.push(base.map(function (v, k) { return v + emp[k]; }));
        qs.push([qa, qp]);
      }
      return { tipo: m.tipo, L: f.L, fe: fe, q: qs };
    });
  }

  function analizarPortico(p, fr, trib) {
    const ndof = 3 * fr.nodos.length;
    const cargas = cargasPortico(p, fr, trib);
    const info = infoMiembros(p, fr);
    const K = ensamblarRigidez(info, ndof);
    const libres = gdlLibres(fr);
    let PD = 0.0;
    let PL = 0.0;
    cargas.forEach(function (ci, i) {
      PD += info[i].L * Math.abs(ci[0][1]);
      PL += info[i].L * Math.abs(ci[1][1]);
    });
    const sismo = cortanteBasal(p, PD, PL);
    const cabezas = fr.miembros.filter(function (m) { return m.tipo === 'PILAR'; })
      .map(function (m) { return m.nj; });
    const res = [];
    for (let caso = 0; caso < 4; caso++) {
      res.push(resolverCaso(K, libres, info, cargas, caso, ndof, cabezas, sismo.V));
    }
    return { barras: fuerzasDeExtremo(fr, info, cargas, res), res: res, sismo: sismo, cabezas: cabezas };
  }

  function indiceCumbrera(fr, W) {
    let r = 0;
    fr.nodos.forEach(function (nd, k) {
      if (Math.abs(nd.x - W / 2.0) <= 1e-6 && nd.z > 0.0) r = k;
    });
    return r;
  }

  function servicioPortico(p, fr, an) {
    const luces = U.luces(p.luces);
    const W = U.suma(luces);
    const lim = U.indiceSeguro(p.flecha, P3D.datos.flechas, P3D.datos.flechas[1]).lim;
    const R = an.sismo.R;
    const ic = indiceCumbrera(fr, W);
    const dz = Math.abs(an.res[0][3 * ic + 1] + an.res[1][3 * ic + 1]);
    const ux = U.maximo(an.cabezas.map(function (t) { return Math.abs(an.res[3][3 * t]); }));
    const deriva = (0.75 * R * ux) / p.h;
    const flechaLim = 1000.0 * (U.maximo(luces) / lim);
    return {
      flecha_mm: 1000.0 * dz,
      flechaLim_mm: flechaLim,
      limiteFlecha: lim,
      cumpleFlecha: 1000.0 * dz <= flechaLim,
      deriva: deriva,
      derivaLim: 0.010,
      cumpleDeriva: deriva <= 0.010,
      cortanteBasal_kN: an.sismo.V
    };
  }

  function desplazamientos(fr, an) {
    const nombres = ['D', 'L', 'W', 'E'];
    const r = {};
    nombres.forEach(function (n, caso) {
      r[n] = fr.nodos.map(function (nd, i) {
        return { ux: an.res[caso][3 * i], uz: an.res[caso][3 * i + 1], giro: an.res[caso][3 * i + 2] };
      });
    });
    return r;
  }

  function envolventeEstaciones(an) {
    const combos = P3D.datos.combinaciones;
    return an.barras.map(function (vb, idx) {
      const estaciones = [];
      for (let k = 0; k <= 10; k++) {
        const x = vb.L * (k / 10.0);
        const e = { x: x, Nmax: -Infinity, Nmin: Infinity, Vmax: -Infinity, Vmin: Infinity, Mmax: -Infinity, Mmin: Infinity };
        combos.forEach(function (cb) {
          const f = P3D.diseno.combinar6(vb.fe, cb.f);
          const q = P3D.diseno.combinar2(vb.q, cb.f);
          const N = f[0] + q[0] * x;
          const V = f[1] + q[1] * x;
          const Mx = -f[2] + f[1] * x + 0.5 * q[1] * x * x;
          e.Nmax = Math.max(e.Nmax, N);
          e.Nmin = Math.min(e.Nmin, N);
          e.Vmax = Math.max(e.Vmax, V);
          e.Vmin = Math.min(e.Vmin, V);
          e.Mmax = Math.max(e.Mmax, Mx);
          e.Mmin = Math.min(e.Mmin, Mx);
        });
        estaciones.push(e);
      }
      return { barra: idx, estaciones: estaciones };
    });
  }

  P3D.analisis = {
    cargasPortico: cargasPortico,
    analizarPortico: analizarPortico,
    servicioPortico: servicioPortico,
    desplazamientos: desplazamientos,
    envolventeEstaciones: envolventeEstaciones,
    indiceCumbrera: indiceCumbrera,
    cortanteBasal: cortanteBasal
  };
})(typeof window !== 'undefined' ? window : globalThis);
