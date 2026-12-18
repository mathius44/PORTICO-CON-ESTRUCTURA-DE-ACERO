(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;
  const el = U.el;

  const estado = { params: null, resultado: null, paramsCalculados: null, cambios: [], version: 0 };
  let visorDis = null;
  let ejemplo = null;
  let heroVisor = null;
  let cache = { clave: null, res: null };

  function motorListo() {
    return !!(root.P3D && root.P3D.calcular && root.P3D.datos && root.P3D.validar);
  }

  function msjError(e) {
    if (e && e.errores && e.errores.length) return e.errores[0].mensaje || String(e.errores[0]);
    return e && e.message ? e.message : 'No se pudo calcular.';
  }

  function calcularConCache(params) {
    const clave = JSON.stringify(params);
    if (cache.clave === clave) return cache.res;
    const res = root.P3D.calcular(root.P3D.normalizar(params));
    cache = { clave, res };
    return res;
  }

  function guardarParams() {
    U.almacen.guardar('p3d.params', estado.params);
  }
  const guardarDif = U.debounce(guardarParams, 400);

  function calcular(ir) {
    const v = UI.formulario.validar();
    if (v.errores.length) {
      U.toast('Corrige los errores marcados antes de calcular.', 'mal');
      UI.formulario.enfocar(v.errores[0].campo);
      return false;
    }
    try {
      estado.resultado = calcularConCache(estado.params);
    } catch (e) {
      U.toast(msjError(e), 'mal');
      return false;
    }
    estado.paramsCalculados = U.clonar(estado.params);
    estado.cambios = [];
    UI.formulario.mostrarCambios([]);
    estado.version += 1;
    guardarParams();
    if (ir) UI.router.ir('resultados');
    return true;
  }

  function autodimensionar() {
    const v = UI.formulario.validar();
    if (v.errores.length) {
      U.toast('Corrige los errores marcados antes de autodimensionar.', 'mal');
      return;
    }
    let r;
    try {
      r = root.P3D.autodimensionar(root.P3D.normalizar(estado.params));
    } catch (e) {
      U.toast(msjError(e), 'mal');
      return;
    }
    UI.formulario.establecer(r.params);
    estado.resultado = r.resultado;
    estado.paramsCalculados = U.clonar(estado.params);
    estado.cambios = r.cambios || [];
    estado.version += 1;
    UI.formulario.mostrarCambios(estado.cambios);
    guardarParams();
    if (!estado.cambios.length) U.toast('Los perfiles actuales ya cumplen. No hubo cambios.', 'ok');
    else U.toast('Autodimensionado: ' + estado.cambios.length + ' cambio(s) de perfil en ' + r.iteraciones + ' iteración(es).', 'ok');
    UI.router.ir('resultados');
    if (UI.router.actual() === 'resultados') UI.resultados.mostrar();
  }

  function cargarEjemplo() {
    UI.formulario.establecer(U.clonar(root.P3D.datos.defectos));
    UI.formulario.mostrarCambios([]);
    U.toast('Ejemplo NAVE-3D-01 cargado. Con estos perfiles la flecha y la deriva no cumplen: prueba Autodimensionar.', 'ok');
  }

  function limpiarParams(obj) {
    const def = root.P3D.datos.defectos;
    const salida = {};
    Object.keys(def).forEach(function (k) {
      if (obj[k] === undefined) return;
      const t = typeof def[k];
      if (t === 'number') {
        const n = Number(obj[k]);
        if (isFinite(n)) salida[k] = n;
      } else if (t === 'boolean') salida[k] = !!obj[k];
      else salida[k] = String(obj[k]);
    });
    return salida;
  }

  function cargarProyecto(obj) {
    if (!obj || typeof obj !== 'object' || !obj.params || typeof obj.params !== 'object') {
      U.toast('El archivo no es un proyecto válido de PORTICO3D.', 'mal');
      return;
    }
    UI.formulario.establecer(limpiarParams(obj.params));
    UI.formulario.mostrarCambios([]);
    U.toast('Proyecto cargado.', 'ok');
    UI.router.ir('disenar');
  }

  function contexto() {
    const sucio = estado.resultado && JSON.stringify(estado.paramsCalculados) !== JSON.stringify(estado.params);
    if (!estado.resultado || sucio) {
      if (!calcular(false)) return null;
    }
    return { resultado: estado.resultado, params: estado.paramsCalculados || estado.params };
  }

  const actualizarPrevia = U.debounce(function () {
    if (!visorDis || !estado.params) return;
    const etq = document.getElementById('visor-diseno-etq');
    const pie = document.getElementById('visor-diseno-pie');
    const v = UI.formulario.validacion();
    if (v.errores.length) {
      pie.textContent = '';
      pie.appendChild(el('span', null, 'Corrige los errores para actualizar el modelo.'));
      return;
    }
    try {
      const r = calcularConCache(estado.params);
      visorDis.cargar(r.modelo, r.barras);
      visorDis.colorear('rol');
      etq.textContent = '';
      if (r.predimensionamiento) etq.appendChild(el('span', { clase: 'chip chip-pre' }, 'Predimensionamiento'));
      pie.textContent = '';
      pie.appendChild(el('span', null, 'Arrastra para girar. Ctrl + rueda para acercar.'));
      pie.appendChild(el('span', { clase: 'mono' }, U.num(r.resumen.nBarras, 0) + ' barras · ' + U.num(r.resumen.peso_t, 2) + ' t'));
    } catch (e) {
      pie.textContent = '';
      pie.appendChild(el('span', null, msjError(e)));
    }
  }, 320);

  function cambioParams(params) {
    estado.params = params;
    guardarDif();
    actualizarPrevia();
  }

  function fallbackHero() {
    const s = U.svg('svg', { viewBox: '0 0 400 220', style: 'width:100%;height:100%;position:absolute;inset:0', 'aria-hidden': 'true' });
    s.appendChild(U.svg('path', { d: 'M60 190V90L200 40l140 50v100M60 90h280M200 40v50', fill: 'none', stroke: 'var(--primario)', 'stroke-width': '4', 'stroke-linecap': 'square', 'stroke-linejoin': 'miter' }));
    return s;
  }

  function iniciarHero() {
    const cont = document.getElementById('hero-visor');
    heroVisor = UI.hero.crear(cont, { fallback: fallbackHero });
    U.bus.addEventListener('paleta', function () { heroVisor.refrescar(); });
    const hero = document.getElementById('hero');
    const cue = document.getElementById('desliza');
    if (cue) {
      cue.addEventListener('click', function () {
        const a = document.getElementById('acciones');
        if (a) a.scrollIntoView({ behavior: U.reducido() ? 'auto' : 'smooth', block: 'start' });
      });
    }
    if (hero) {
      const cab = document.querySelector('.cabecera');
      const marcar = function () {
        hero.classList.toggle('desplazado', window.scrollY > 40);
        if (cab) cab.classList.toggle('sobre-hero', hero.offsetParent !== null && window.scrollY < window.innerHeight * 0.5);
      };
      window.addEventListener('scroll', marcar, { passive: true });
      window.addEventListener('hashchange', function () { requestAnimationFrame(marcar); });
      window.addEventListener('resize', marcar);
      marcar();
    }
  }

  function cifras() {
    const r = ejemplo.resumen;
    const cont = document.getElementById('cifras');
    const poner = function (k, v, d, suf) {
      const n = cont.querySelector('[data-cifra="' + k + '"]');
      if (n) U.contar(n, v, d, suf);
    };
    const arrancar = function () {
      poner('peso', r.peso_t, 2, 't');
      poner('barras', r.nBarras, 0);
      poner('nudos', r.nNudos, 0);
      poner('umax', r.ratioMax, 3);
    };
    const crit = cont.querySelector('[data-cifra="critica"]');
    if (crit) {
      const b = (ejemplo.barras || []).find(function (x) { return x.id === r.barraCritica; });
      crit.textContent = 'Utilización máxima, barra ' + r.barraCritica + (b ? ' (' + b.perfil + ')' : '');
    }
    if ('IntersectionObserver' in root) {
      const io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); arrancar(); }
      }, { threshold: 0.4 });
      io.observe(cont);
    } else arrancar();
  }

  function calcularEjemplo() {
    try {
      ejemplo = root.P3D.calcular(root.P3D.normalizar(root.P3D.datos.defectos));
    } catch (e) {
      ejemplo = null;
    }
    if (!ejemplo) return;
    if (heroVisor) heroVisor.cargar(ejemplo.modelo);
    cifras();
  }

  function alVista(e) {
    const ruta = e.detail.ruta;
    if (ruta === 'disenar') {
      if (!visorDis) {
        visorDis = UI.visor.crear(document.getElementById('visor-diseno'), { zoom: true, factorCam: 0.82 });
        U.bus.addEventListener('paleta', function () { visorDis.refrescar(); });
      }
      actualizarPrevia();
      if (visorDis) visorDis.pedir();
    } else if (ruta === 'resultados') {
      if (!estado.resultado) calcular(false);
      UI.resultados.mostrar();
    } else if (ruta === 'exportar') {
      UI.exportar.mostrar();
    } else if (ruta === 'documentacion') {
      UI.docs.mostrar();
    }
  }

  function sinMotor() {
    const a = document.getElementById('aviso-motor');
    a.hidden = false;
    a.appendChild(el('div', { clase: 'aviso-barra' }, 'No se pudo cargar el motor de cálculo (js/engine). Revisa que los archivos estén junto a index.html.'));
  }

  function init() {
    UI.paleta.init();
    if (!motorListo()) {
      sinMotor();
      UI.router.init();
      return;
    }
    const guardados = U.almacen.leer('p3d.params', null);
    UI.formulario.init({ params: guardados ? limpiarParams(guardados) : null, alCambiar: cambioParams });
    estado.params = UI.formulario.obtener();
    UI.resultados.init(estado, { recalcular: function () { if (calcular(false)) UI.resultados.mostrar(); }, autodimensionar: autodimensionar });
    UI.exportar.init({ contexto: contexto, params: function () { return estado.params; }, cargarProyecto: cargarProyecto });

    document.getElementById('btn-calcular').addEventListener('click', function () { calcular(true); });
    document.getElementById('btn-auto').addEventListener('click', autodimensionar);
    document.getElementById('btn-ejemplo').addEventListener('click', cargarEjemplo);

    U.bus.addEventListener('vista', alVista);
    iniciarHero();
    UI.router.init();
    setTimeout(calcularEjemplo, 40);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
