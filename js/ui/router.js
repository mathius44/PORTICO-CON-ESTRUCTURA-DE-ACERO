(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;

  const rutas = {
    inicio: 'Inicio',
    disenar: 'Diseñar',
    resultados: 'Resultados',
    exportar: 'Exportar',
    documentacion: '¿Cómo calcula?'
  };
  const TITULO = 'PORTICO3D Web · Diseño de naves y pórticos de acero';
  let actual = null;
  let observador = null;

  function leerHash() {
    const h = location.hash.replace(/^#\/?/, '').split('/')[0];
    return rutas[h] ? h : 'inicio';
  }

  function observarRev(raiz) {
    const nodos = raiz.querySelectorAll('.rev:not(.visible)');
    const contadores = new Map();
    nodos.forEach(function (n) {
      if (n.style.getPropertyValue('--i')) return;
      const k = contadores.get(n.parentNode) || 0;
      n.style.setProperty('--i', Math.min(k, 6));
      contadores.set(n.parentNode, k + 1);
    });
    U.observarCuentas(raiz);
    if (!('IntersectionObserver' in window) || U.reducido()) {
      nodos.forEach(function (n) { n.classList.add('visible'); });
      return;
    }
    if (!observador) {
      observador = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('visible');
            observador.unobserve(e.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    }
    nodos.forEach(function (n) { observador.observe(n); });
  }

  function mostrar(ruta) {
    const nueva = document.getElementById('vista-' + ruta);
    if (!nueva) return;
    const previa = actual && actual !== ruta ? document.getElementById('vista-' + actual) : null;
    const primera = actual === null;
    actual = ruta;

    document.querySelectorAll('.nav a').forEach(function (a) {
      if (a.dataset.ruta === ruta) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = ruta === 'inicio' ? TITULO : rutas[ruta] + ' · PORTICO3D Web';

    const traza = document.getElementById('traza');
    if (traza && !primera && !U.reducido()) {
      traza.classList.remove('corre');
      void traza.offsetWidth;
      traza.classList.add('corre');
    }
    const nav = document.getElementById('nav');
    const btn = document.getElementById('menu-btn');
    if (nav) nav.classList.remove('abierto');
    if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Abrir menú'); }

    function entrar() {
      document.querySelectorAll('.vista').forEach(function (v) {
        if (v !== nueva) { v.hidden = true; v.classList.remove('entra', 'sale'); }
      });
      nueva.hidden = false;
      nueva.classList.remove('sale');
      nueva.classList.remove('entra');
      void nueva.offsetWidth;
      if (!U.reducido()) nueva.classList.add('entra');
      if (!primera) window.scrollTo(0, 0);
      observarRev(nueva);
      U.bus.dispatchEvent(new CustomEvent('vista', { detail: { ruta, previa: previa ? previa.dataset.vista : null } }));
      const main = document.getElementById('contenido');
      if (!primera && main) main.focus({ preventScroll: true });
    }

    if (previa && !U.reducido()) {
      previa.classList.add('sale');
      setTimeout(entrar, 150);
    } else {
      entrar();
    }
  }

  function ir(ruta) {
    if (location.hash === '#/' + ruta) mostrar(ruta);
    else location.hash = '#/' + ruta;
  }

  function init() {
    const btn = document.getElementById('menu-btn');
    const nav = document.getElementById('nav');
    if (btn && nav) {
      btn.addEventListener('click', function () {
        const abierto = nav.classList.toggle('abierto');
        btn.setAttribute('aria-expanded', abierto ? 'true' : 'false');
        btn.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
      });
    }
    window.addEventListener('hashchange', function () { mostrar(leerHash()); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav && nav.classList.contains('abierto')) {
        nav.classList.remove('abierto');
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
      }
    });
    mostrar(leerHash());
  }

  UI.router = { init, ir, actual: function () { return actual; }, observarRev };
})(window);
