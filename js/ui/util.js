(function (root) {
  const UI = root.P3DUI = root.P3DUI || {};
  const bus = new EventTarget();

  const iconos = {
    flecha: '<svg viewBox="0 0 24 24"><path d="M4 12h15M13 5.5 19.5 12 13 18.5"/></svg>',
    descarga: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
    subir: '<svg viewBox="0 0 24 24"><path d="M12 16V5M7 9l5-5 5 5M5 20h14"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19 7.5"/></svg>',
    aviso: '<svg viewBox="0 0 24 24"><path d="M12 4 3 20h18L12 4ZM12 10v4.5M12 17.2v.1"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/></svg>',
    pdf: '<svg viewBox="0 0 24 24"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M9.5 13h5M9.5 16.5h5"/></svg>',
    tabla: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M10 10v9"/></svg>',
    guardar: '<svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/></svg>',
    cad: '<svg viewBox="0 0 24 24"><path d="M4 20 12 4l8 16M7.5 14h9"/></svg>',
    lazo: '<svg viewBox="0 0 24 24"><path d="M5 8h11a4 4 0 0 1 0 8H8M8 4 4 8l4 4"/></svg>'
  };

  function icono(nombre, extra) {
    const s = document.createElement('span');
    s.className = 'ico' + (extra ? ' ' + extra : '');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = iconos[nombre] || '';
    return s;
  }

  function anexar(padre, hijos) {
    for (const h of hijos) {
      if (h == null || h === false) continue;
      if (Array.isArray(h)) anexar(padre, h);
      else padre.appendChild(h.nodeType ? h : document.createTextNode(String(h)));
    }
  }

  function el(tag, attrs, ...hijos) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'clase') e.className = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'texto') e.textContent = v;
        else if (k === 'dataset') Object.assign(e.dataset, v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    anexar(e, hijos);
    return e;
  }

  const SVGNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, ...hijos) {
    const e = document.createElementNS(SVGNS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k === 'clase' ? 'class' : k, attrs[k]);
    anexar(e, hijos);
    return e;
  }

  function num(n, d) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    const dd = d == null ? 2 : d;
    const P = window.P3D;
    const v = P && P3D.util && P3D.util.rtos ? parseFloat(P3D.util.rtos(n, dd)) : n;
    return v.toLocaleString('es-PE', { minimumFractionDigits: dd, maximumFractionDigits: dd });
  }

  function debounce(fn, ms) {
    let t = 0;
    const f = function () {
      const a = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(null, a); }, ms);
    };
    f.cancelar = function () { clearTimeout(t); };
    return f;
  }

  const almacen = {
    leer(k, def) {
      try {
        const v = localStorage.getItem(k);
        return v == null ? def : JSON.parse(v);
      } catch (e) { return def; }
    },
    guardar(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
    }
  };

  const cacheScripts = {};
  function cargarScript(url) {
    if (cacheScripts[url]) return cacheScripts[url];
    cacheScripts[url] = new Promise(function (ok, mal) {
      const s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = function () { ok(); };
      s.onerror = function () { delete cacheScripts[url]; mal(new Error('No se pudo cargar ' + url)); };
      document.head.appendChild(s);
    });
    return cacheScripts[url];
  }

  function cargarCss(url) {
    if (cacheScripts[url]) return cacheScripts[url];
    cacheScripts[url] = new Promise(function (ok, mal) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = url;
      l.onload = function () { ok(); };
      l.onerror = function () { delete cacheScripts[url]; mal(new Error('No se pudo cargar ' + url)); };
      document.head.appendChild(l);
    });
    return cacheScripts[url];
  }

  function toast(msg, tipo) {
    const zona = document.getElementById('avisos-flotantes');
    if (!zona) return;
    const t = el('div', { clase: 'toast' + (tipo ? ' ' + tipo : '') }, msg);
    zona.appendChild(t);
    setTimeout(function () {
      t.classList.add('sale');
      setTimeout(function () { t.remove(); }, 260);
    }, 4200);
  }

  function colorVar(nombre) {
    return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
  }

  function descargar(nombre, contenido, mime) {
    const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function nombreArchivo(txt) {
    return String(txt || 'proyecto').trim().replace(/[\s\\/:*?"<>|]+/g, '_') || 'proyecto';
  }

  function clonar(o) { return JSON.parse(JSON.stringify(o)); }

  function movil() {
    return window.matchMedia('(max-width: 760px)').matches || window.matchMedia('(pointer: coarse)').matches;
  }

  function reducido() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function contar(nodo, destino, dec, sufijo) {
    const poner = function (v) {
      nodo.textContent = num(v, dec);
      if (sufijo) nodo.appendChild(el('small', null, sufijo));
    };
    if (reducido() || !window.requestAnimationFrame) { poner(destino); return; }
    const t0 = performance.now();
    const dur = 1200;
    function paso(t) {
      const k = Math.min(1, (t - t0) / dur);
      poner(destino * (1 - Math.pow(1 - k, 4)));
      if (k < 1) requestAnimationFrame(paso);
    }
    requestAnimationFrame(paso);
  }

  function cuenta(valor, dec, sufijo, clase, tag) {
    const n = el(tag || 'span', { clase: clase || null, dataset: { cuenta: String(valor), dec: String(dec || 0), suf: sufijo || '' } });
    n.textContent = num(valor, dec || 0);
    if (sufijo) n.appendChild(el('small', null, sufijo));
    return n;
  }

  let ioCuentas = null;
  function observarCuentas(raiz) {
    const nodos = raiz.querySelectorAll('[data-cuenta]:not([data-hecho])');
    const lanzar = function (n) {
      n.setAttribute('data-hecho', '1');
      contar(n, parseFloat(n.dataset.cuenta), parseInt(n.dataset.dec || '0', 10), n.dataset.suf || '');
    };
    if (!('IntersectionObserver' in window) || reducido()) {
      nodos.forEach(function (n) { n.setAttribute('data-hecho', '1'); });
      return;
    }
    if (!ioCuentas) {
      ioCuentas = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { ioCuentas.unobserve(e.target); lanzar(e.target); }
        });
      }, { threshold: 0.6 });
    }
    nodos.forEach(function (n) { ioCuentas.observe(n); });
  }

  function desplegable(det) {
    const sum = det.querySelector('summary');
    const cuerpo = det.querySelector('.desp-cuerpo');
    if (!sum || !cuerpo) return;
    sum.addEventListener('click', function (e) {
      e.preventDefault();
      if (det._anim) { det._anim.cancel(); det._anim = null; }
      const abrir = !det.open;
      if (reducido() || !cuerpo.animate) { det.open = abrir; return; }
      const opc = { duration: 380, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' };
      if (abrir) {
        det.open = true;
        const h = cuerpo.offsetHeight;
        det._anim = cuerpo.animate({ height: ['0px', h + 'px'], opacity: [0, 1] }, opc);
        det._anim.onfinish = function () { det._anim = null; };
      } else {
        const h = cuerpo.offsetHeight;
        det._anim = cuerpo.animate({ height: [h + 'px', '0px'], opacity: [1, 0] }, opc);
        det._anim.onfinish = function () { det.open = false; det._anim = null; };
      }
    });
  }

  const TILDES = [
    [/\bcategoria\b/g, 'categoría'], [/\breduccion\b/g, 'reducción'], [/\bamplificacion\b/g, 'amplificación'],
    [/\bverificacion\b/g, 'verificación'], [/\bflexion\b/g, 'flexión'], [/\bcompresion\b/g, 'compresión'],
    [/\bpresion\b/g, 'presión'], [/\bsuccion\b/g, 'succión'], [/\bsismica\b/g, 'sísmica'], [/\bsismico\b/g, 'sísmico'],
    [/\banalisis\b/g, 'análisis']
  ];
  function tildes(t) {
    let s = String(t);
    TILDES.forEach(function (p) { s = s.replace(p[0], p[1]); });
    return s;
  }

  UI.util = {
    bus, el, svg, icono, num, debounce, almacen, cargarScript, cargarCss, toast, colorVar,
    descargar, nombreArchivo, clonar, movil, reducido, contar, cuenta, observarCuentas, desplegable, tildes
  };

  document.querySelectorAll('[data-ico]').forEach(function (n) {
    n.innerHTML = iconos[n.getAttribute('data-ico')] || '';
    n.setAttribute('aria-hidden', 'true');
  });
})(window);
