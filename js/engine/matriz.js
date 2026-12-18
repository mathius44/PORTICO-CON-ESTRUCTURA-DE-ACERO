(function (root) {
  const P3D = root.P3D = root.P3D || {};

  function ceros(n) {
    const r = new Array(n);
    for (let i = 0; i < n; i++) r[i] = 0.0;
    return r;
  }

  function matrizCeros(n) {
    const r = new Array(n);
    for (let i = 0; i < n; i++) r[i] = ceros(n);
    return r;
  }

  function transpuesta(M) {
    return M[0].map(function (_, j) {
      return M.map(function (fila) { return fila[j]; });
    });
  }

  function matrizPorVector(M, v) {
    return M.map(function (fila) {
      let s = 0.0;
      for (let k = 0; k < fila.length; k++) s += fila[k] * v[k];
      return s;
    });
  }

  function matrizPorMatriz(A, B) {
    const Bt = transpuesta(B);
    return A.map(function (fila) {
      return Bt.map(function (col) {
        let s = 0.0;
        for (let k = 0; k < fila.length; k++) s += fila[k] * col[k];
        return s;
      });
    });
  }

  function gauss(A, b) {
    const n = b.length;
    const M = A.map(function (fila, i) { return fila.concat([b[i]]); });
    for (let k = 0; k < n; k++) {
      let p = k;
      let mejor = Math.abs(M[k][k]);
      for (let i = k + 1; i < n; i++) {
        if (Math.abs(M[i][k]) > mejor) {
          p = i;
          mejor = Math.abs(M[i][k]);
        }
      }
      if (mejor < 1e-12) {
        throw new Error('Sistema de rigidez singular: el modelo es inestable (mecanismo) o tiene un apoyo insuficiente. Revise la condicion de apoyo y los perfiles.');
      }
      if (p !== k) {
        const t = M[k];
        M[k] = M[p];
        M[p] = t;
      }
      for (let i = k + 1; i < n; i++) {
        const f = M[i][k] / M[k][k];
        if (f !== 0.0) {
          for (let c = k; c <= n; c++) M[i][c] -= f * M[k][c];
        }
      }
    }
    const x = ceros(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = M[i][n];
      for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = s / M[i][i];
    }
    return x;
  }

  function rigidezLocal(EA, EI, L) {
    const a = EA / L;
    const b = (12.0 * EI) / Math.pow(L, 3);
    const c = (6.0 * EI) / (L * L);
    const d = (4.0 * EI) / L;
    return [
      [a, 0.0, 0.0, -a, 0.0, 0.0],
      [0.0, b, c, 0.0, -b, c],
      [0.0, c, d, 0.0, -c, d / 2.0],
      [-a, 0.0, 0.0, a, 0.0, 0.0],
      [0.0, -b, -c, 0.0, b, -c],
      [0.0, c, d / 2.0, 0.0, -c, d]
    ];
  }

  function rotacion(c, s) {
    return [
      [c, s, 0.0, 0.0, 0.0, 0.0],
      [-s, c, 0.0, 0.0, 0.0, 0.0],
      [0.0, 0.0, 1.0, 0.0, 0.0, 0.0],
      [0.0, 0.0, 0.0, c, s, 0.0],
      [0.0, 0.0, 0.0, -s, c, 0.0],
      [0.0, 0.0, 0.0, 0.0, 0.0, 1.0]
    ];
  }

  function empotramientoPerfecto(qa, qp, L) {
    return [
      -0.5 * qa * L,
      -0.5 * qp * L,
      (-1.0 * qp * L * L) / 12.0,
      -0.5 * qa * L,
      -0.5 * qp * L,
      (qp * L * L) / 12.0
    ];
  }

  P3D.mat = {
    ceros: ceros,
    matrizCeros: matrizCeros,
    transpuesta: transpuesta,
    matrizPorVector: matrizPorVector,
    matrizPorMatriz: matrizPorMatriz,
    gauss: gauss,
    rigidezLocal: rigidezLocal,
    rotacion: rotacion,
    empotramientoPerfecto: empotramientoPerfecto
  };
})(typeof window !== 'undefined' ? window : globalThis);
