(function (root) {
  const P3D = root.P3D = root.P3D || {};
  const U = P3D.util;

  function enRango(valor, lo, hi) {
    return isFinite(valor) && valor >= lo && valor <= hi;
  }

  function esEntero(valor) {
    return isFinite(valor) && Math.abs(valor - Math.trunc(valor)) <= 1e-9;
  }

  function mensajeError(modulo, campo, texto) {
    return { codigo: texto.substring(0, 4), campo: campo, mensaje: texto, modulo: modulo };
  }

  function validarProyecto(p, e) {
    if (p.nombre === '' || p.nombre.length > 40) {
      e.push(mensajeError(1, 'nombre', 'R-01 Nombre del proyecto: 1 a 40 caracteres.'));
    }
    P3D.datos.nombresRol.forEach(function (rol) {
      if (P3D.datos.roles[rol].indexOf(p[rol]) < 0) {
        e.push(mensajeError(1, rol, "R-02 Perfil no válido para el rol '" + rol + "'."));
      }
    });
    if (!(p.acero >= 0 && p.acero < P3D.datos.aceros.length)) {
      e.push(mensajeError(1, 'acero', 'R-03 Grado de acero inexistente en la tabla de materiales.'));
    }
  }

  function validarLuces(p, luces, e) {
    const fuera = luces.some(function (x) { return x < 3.0 || x > 40.0; });
    if (luces.length === 0 || fuera) {
      e.push(mensajeError(2, 'luces', 'R-04 Cada luz debe estar entre 3.0 y 40.0 m.'));
    } else if (U.suma(luces) > 120.0) {
      e.push(mensajeError(2, 'luces', 'R-05 El ancho total no debe superar 120 m.'));
    }
  }

  function validarPlantaNave(p, e) {
    if (!(esEntero(p.npor) && enRango(p.npor, 2, 30))) {
      e.push(mensajeError(2, 'npor', 'R-06 Número de pórticos: entero entre 2 y 30.'));
    }
    if (!enRango(p.sep, 3.0, 12.0)) {
      e.push(mensajeError(2, 'sep', 'R-07 Separación entre pórticos: 3.0 a 12.0 m.'));
    }
  }

  function validarPlantaEdificio(p, e) {
    const vanos = U.luces(p.vanosy);
    if (vanos.some(function (x) { return x < 3.0 || x > 12.0; })) {
      e.push(mensajeError(2, 'vanosy', 'R-14 Vanos en Y del edificio: 3.0 a 12.0 m.'));
    }
  }

  function validarAltura(p, luces, e) {
    if (!enRango(p.h, 2.5, 20.0)) {
      e.push(mensajeError(2, 'h', 'R-08 Altura de pilar: 2.5 a 20.0 m.'));
    } else if (luces.length && p.h < U.maximo(luces) / 10.0) {
      e.push(mensajeError(2, 'h', 'R-09 La altura debe ser al menos un décimo de la luz mayor.'));
    }
  }

  function validarCubiertaNave(p, luces, e) {
    if (!enRango(p.pend, 0.0, 30.0)) {
      e.push(mensajeError(2, 'pend', 'R-10 Pendiente de cubierta: 0 a 30 %.'));
    }
    const aleroValido = enRango(p.alero, 0.0, 3.0) && luces.length > 0 &&
      p.alero <= 0.25 * Math.min.apply(null, luces);
    if (!aleroValido) {
      e.push(mensajeError(2, 'alero', 'R-11 Alero volado: 0 a 3 m y no mayor que L/4.'));
    }
    if (!enRango(p.sepc, 0.6, 3.0)) {
      e.push(mensajeError(2, 'sepc', 'R-12 Separación de correas: 0.6 a 3.0 m.'));
    }
    if (p.hast && !enRango(p.sh, 3.0, 12.0)) {
      e.push(mensajeError(2, 'sh', 'R-13 Separación de hastiales: 3.0 a 12.0 m.'));
    }
  }

  function validarNivelesEdificio(p, e) {
    if (!(esEntero(p.npis) && enRango(p.npis, 1, 12))) {
      e.push(mensajeError(2, 'npis', 'R-14 Número de niveles: entero entre 1 y 12.'));
    }
    if (!enRango(p.hpis, 2.4, 6.0)) {
      e.push(mensajeError(2, 'hpis', 'R-14 Altura de entrepiso: 2.4 a 6.0 m.'));
    }
    if (!enRango(p.sepc, 0.6, 3.0)) {
      e.push(mensajeError(2, 'sepc', 'R-12 Separación de viguetas: 0.6 a 3.0 m.'));
    }
  }

  function validarGeometria(p, e) {
    const nave = U.esNave(p);
    const luces = U.luces(p.luces);
    validarLuces(p, luces, e);
    if (nave) validarPlantaNave(p, e);
    else validarPlantaEdificio(p, e);
    validarAltura(p, luces, e);
    if (nave) validarCubiertaNave(p, luces, e);
    else validarNivelesEdificio(p, e);
    if (p.ped && !enRango(p.hped, 0.3, 1.5)) {
      e.push(mensajeError(2, 'hped', 'R-15 Altura de pedestal: 0.3 a 1.5 m.'));
    }
  }

  function validarCargas(p, e) {
    if (!enRango(p.cm, 0.05, 12.0)) e.push(mensajeError(3, 'cm', 'R-16 Carga permanente: 0.05 a 12 kN/m2.'));
    if (!enRango(p.cv, 0.0, 10.0)) e.push(mensajeError(3, 'cv', 'R-17 Carga viva: 0 a 10 kN/m2.'));
    if (!enRango(p.viento, 0.0, 3.0)) e.push(mensajeError(3, 'viento', 'R-18 Presión de viento: 0 a 3 kN/m2.'));
    if (!enRango(p.lb, 0.3, 20.0)) e.push(mensajeError(3, 'lb', 'R-19 Arriostre lateral Lb: 0.3 a 20 m.'));
    if (!enRango(p.k, 0.5, 2.5)) e.push(mensajeError(3, 'k', 'R-20 Factor K: 0.5 a 2.5.'));
    if (p.apoyo !== 'E' && p.apoyo !== 'A') {
      e.push(mensajeError(3, 'apoyo', 'R-21 Condición de apoyo no definida.'));
    }
  }

  function listarAvisos(p) {
    const w = [];
    if (U.esNave(p) && isFinite(p.pend) && (p.pend < 5.0 || p.pend > 15.0)) {
      w.push({ codigo: 'R-10a', campo: 'pend', mensaje: 'R-10a Pendiente fuera del rango habitual 5-15 % (se admite).', modulo: 2 });
    }
    if (isFinite(p.k) && p.k < 1.0 && p.arr === 3) {
      w.push({ codigo: 'R-20a', campo: 'k', mensaje: 'R-20a K < 1.0 en estructura sin arriostrar: revisar estabilidad.', modulo: 3 });
    }
    return w;
  }

  function validar(params) {
    const p = P3D.normalizar(params);
    const errores = [];
    validarProyecto(p, errores);
    validarGeometria(p, errores);
    validarCargas(p, errores);
    return { errores: errores, avisos: listarAvisos(p) };
  }

  P3D.validar = validar;
})(typeof window !== 'undefined' ? window : globalThis);
