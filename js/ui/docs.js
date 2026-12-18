(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;
  const el = U.el;
  const R = String.raw;

  const KATEX_CSS = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css';
  const KATEX_JS = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js';

  let hecho = false;

  function limitaciones() {
    const lista = (root.P3D && root.P3D.limitaciones) || [];
    return lista;
  }

  function contenido() {
    return [
      {
        id: 'flujo', t: 'Flujo del <em>programa</em>',
        b: [
          { p: 'PORTICO3D recibe los datos del proyecto, los valida, construye la geometría, calcula las cargas, analiza el pórtico con el método de rigidez directa y verifica cada barra contra AISC 360-22. Si se solicita, sube los perfiles que no cumplen hasta lograr resistencia y servicio.' },
          { flujo: true },
          { normas: ['AISC 360-22 LRFD', 'E.090', 'E.030', 'E.020'] },
          { p: 'El mismo cálculo corre en esta página y en el programa AutoLISP para AutoCAD, de modo que los pesos, las utilizaciones y los perfiles coinciden.' }
        ]
      },
      {
        id: 'geometria', t: '<em>Geometría</em>',
        b: [
          { p: 'La nave es un pórtico plano en el plano X-Z repetido a lo largo de Y. Con $W$ la suma de las luces, $i$ la pendiente en forma decimal, $h$ la altura del pilar y $a$ el alero, la cota de la cubierta en el eje $x$ es:' },
          { f: R`z_r(x) = h + i\,\min\left(x,\; W-x\right)`, c: 'Cota de cubierta con cumbrera en W/2' },
          { p: 'Las correas se reparten en cada faldón. La longitud horizontal de cada lado, su longitud inclinada y la cantidad de espacios son:' },
          { f: R`l_h = \frac{W}{2} + a - 0.15, \qquad l_s = l_h\sqrt{1+i^2}, \qquad n_{pos} = \max\left(1,\; \left\lceil \frac{l_s}{s_c} \right\rceil\right)`, c: 'Correas por faldón' },
          { p: 'Las columnas de hastial se colocan en los extremos del pórtico, en cada vano, con espaciamiento máximo $s_h$:' },
          { f: R`n_{ps} = \left\lceil \frac{L}{s_h} \right\rceil - 1`, c: 'Columnas de hastial por vano' },
          { p: 'En el edificio aporticado se genera una retícula ortogonal: pilares en cada cruce de ejes, vigas principales en X, vigas secundarias en Y y viguetas con separación máxima $s_c$. Las cotas de nivel son $z = [0,\\; h,\\; h+h_p,\\; h+2h_p,\\dots]$.' }
        ]
      },
      {
        id: 'cargas', t: 'Cargas y <em>combinaciones</em>',
        b: [
          { p: 'Se resuelven cuatro casos simples: carga permanente D, carga viva L, viento W y sismo E. Con $s$ la separación entre pórticos (la mitad en pórticos de extremo), la carga gravitacional por unidad de longitud sobre vigas y correas es:' },
          { f: R`q_D = (c_m + w_c)\,s + w_v, \qquad q_L = c_v\,s`, c: 'Gravedad sobre el dintel (kN/m)' },
          { p: 'El viento actúa con factores fijos sobre la presión $q$: $0.8\\,q\\,s$ en el pilar de barlovento, $0.5\\,q\\,s$ en el de sotavento y succión de $0.7\\,q\\,s$ en la cubierta. Las combinaciones LRFD evaluadas son:' },
          { f: R`\begin{aligned} & 1.4D \\ & 1.2D + 1.6L \\ & 1.2D + 1.0W + 0.5L \\ & 0.9D + 1.0W \\ & 1.2D + 1.0E + 0.5L \\ & 0.9D + 1.0E \end{aligned}`, c: 'Combinaciones' },
          { p: 'Las correas se verifican con la combinación gobernante de gravedad y de succión:' },
          { f: R`w_u = \max\left(1.4\,w_D,\; 1.2\,w_D + 1.6\,w_L\right), \qquad M_u = \frac{w_u\, c_a\, L_t^{2}}{8}`, c: 'Correa, gravedad' },
          { f: R`M_u = \frac{\left|\,0.9\,w_D - 0.7\,q\,s_s\,\right| L_t^{2}}{8}`, c: 'Correa, succión' },
          { p: 'Los tensores usan $w_u = 1.2\\,(c_m + 0.07) + 1.6\\,c_v$ y los arriostres toman la fuerza de viento sobre el hastial:' },
          { f: R`F_{roof} = \frac{0.8\,q\,A_{g}}{2}, \qquad A_g = W\,h + \frac{W^2\, i}{4}`, c: 'Viento sobre el hastial' }
        ]
      },
      {
        id: 'matricial', t: 'Análisis <em>matricial</em>',
        b: [
          { p: 'El pórtico plano se resuelve con rigidez directa: tres grados de libertad por nudo $(u_x,\\, u_z,\\, \\theta_y)$, barras de Euler-Bernoulli, comportamiento lineal elástico y sin efectos de segundo orden. Para cada barra de longitud $L$:' },
          { f: R`\mathbf{k}_l = \begin{bmatrix} a & 0 & 0 & -a & 0 & 0 \\ 0 & b & c & 0 & -b & c \\ 0 & c & d & 0 & -c & d/2 \\ -a & 0 & 0 & a & 0 & 0 \\ 0 & -b & -c & 0 & b & -c \\ 0 & c & d/2 & 0 & -c & d \end{bmatrix}`, c: 'Matriz de rigidez local' },
          { f: R`a = \frac{EA}{L}, \quad b = \frac{12\,EI}{L^3}, \quad c = \frac{6\,EI}{L^2}, \quad d = \frac{4\,EI}{L}`, c: 'Coeficientes' },
          { p: 'Con $c=\\cos\\alpha$ y $s=\\sin\\alpha$ la matriz de rotación $\\mathbf{T}$ lleva la rigidez al sistema global, donde se ensambla y se resuelve:' },
          { f: R`\mathbf{k}_g = \mathbf{T}^{\mathsf T}\,\mathbf{k}_l\,\mathbf{T}, \qquad \mathbf{K}\,\mathbf{u} = \mathbf{F}`, c: 'Ensamble y solución' },
          { p: 'Las cargas distribuidas con componentes axial $q_a$ y transversal $q_p$ se convierten en fuerzas de empotramiento perfecto, y las fuerzas de extremo se recuperan con:' },
          { f: R`\mathbf{f}_e = \left[-\tfrac{q_a L}{2},\; -\tfrac{q_p L}{2},\; -\tfrac{q_p L^2}{12},\; -\tfrac{q_a L}{2},\; -\tfrac{q_p L}{2},\; +\tfrac{q_p L^2}{12}\right]^{\mathsf T}, \qquad \mathbf{f} = \mathbf{k}_l\,\mathbf{T}\,\mathbf{u}_e + \mathbf{f}_e`, c: 'Empotramiento perfecto y fuerzas de extremo' },
          { p: 'Las bases se restringen en $u_x$ y $u_z$, y también en $\\theta_y$ si el apoyo es empotrado. Para cada barra se evalúan once estaciones y se conserva la envolvente de las seis combinaciones.' }
        ]
      },
      {
        id: 'aisc', t: 'Verificación <em>AISC 360-22</em>',
        b: [
          { normas: ['E3 compresión', 'F2 flexión', 'G2 cortante', 'H1-1 interacción'] },
          { h: 'Compresión, capítulo E3' },
          { f: R`\lambda = \max\left(\frac{K L_x}{r_x},\; \frac{K L_y}{r_y}\right), \qquad F_e = \frac{\pi^2 E}{\lambda^2}`, c: 'Esbeltez y tensión crítica elástica' },
          { f: R`F_{cr} = \begin{cases} 0.658^{F_y/F_e}\, F_y & \lambda \le 4.71\sqrt{E/F_y} \\ 0.877\, F_e & \lambda > 4.71\sqrt{E/F_y} \end{cases}, \qquad \phi P_n = 0.90\, F_{cr}\, A_g`, c: 'Resistencia de diseño a compresión' },
          { h: 'Flexión, capítulo F2' },
          { f: R`L_p = 1.76\, r_y\sqrt{\frac{E}{F_y}}, \qquad L_r = \pi\, r_{ts}\sqrt{\frac{E}{0.7\,F_y}}, \qquad M_p = F_y Z_x`, c: 'Longitudes límite' },
          { f: R`M_n = \begin{cases} M_p & L_b \le L_p \\ M_p - \left(M_p - 0.7F_yS_x\right)\dfrac{L_b - L_p}{L_r - L_p} & L_p < L_b \le L_r \\ \min\left(M_p,\; F_{cr}S_x\right) & L_b > L_r \end{cases}, \qquad \phi M_n = 0.90\,M_n`, c: 'Pandeo lateral-torsional con Cb = 1' },
          { h: 'Cortante y tracción' },
          { f: R`V_n = 0.6\, F_y\, d\, t_w, \qquad \phi P_t = 0.90\, F_y A_g`, c: 'Cortante del alma y fluencia en tracción' },
          { f: R`\phi P_t = 0.75 \cdot 0.75\, F_u\, A`, c: 'Rotura en barras redondas' },
          { h: 'Interacción, capítulo H1-1' },
          { f: R`\frac{P_r}{\phi P_c} \ge 0.2:\quad \frac{P_r}{\phi P_c} + \frac{8}{9}\,\frac{M_r}{\phi M_c} \le 1.0 \qquad\qquad \frac{P_r}{\phi P_c} < 0.2:\quad \frac{P_r}{2\,\phi P_c} + \frac{M_r}{\phi M_c} \le 1.0`, c: 'Ecuaciones H1-1a y H1-1b' },
          { p: 'La utilización de cada barra es el mayor valor entre la interacción y la relación de cortante. El estado es Conforme si $U \\le 0.90$, Conforme con observación si $U \\le 1.00$ y No conforme en otro caso.' }
        ]
      },
      {
        id: 'servicio', t: 'Estados límite de <em>servicio</em>',
        b: [
          { p: 'La flecha vertical de la cumbrera se calcula con cargas sin mayorar y se compara con la luz mayor dividida entre el límite elegido (180, 240 o 360):' },
          { f: R`\delta = \left|\,u_{z,D} + u_{z,L}\,\right| \le \frac{L_{max}}{\text{lim}}`, c: 'Flecha de cumbrera' },
          { p: 'La deriva lateral se obtiene del desplazamiento horizontal $u_x$ de las cabezas de pilar del pórtico interior bajo el sismo, amplificado por el factor de reducción:' },
          { f: R`\Delta = \frac{0.75\,R\,u_x}{h} \le 0.010`, c: 'Deriva inelástica E.030' }
        ]
      },
      {
        id: 'sismo', t: 'Sismo <em>E.030</em>',
        b: [
          { normas: ['E.030', 'Z, U, S, R'] },
          { p: 'El cortante basal se obtiene con el método estático, con $C = 2.5$ fijo y la carga sísmica $P = P_D + 0.25\\,P_L$ del pórtico:' },
          { f: R`V = \frac{Z\,U\,C\,S}{R}\,\left(P_D + 0.25\,P_L\right)`, c: 'Cortante basal' },
          { p: 'Z depende de la zona, U de la categoría de uso, S del suelo en esa zona y R es el coeficiente básico del sistema estructural (OMF 4, IMF 5, SMF 8, OCBF 4, SCBF 7). La fuerza se reparte por igual en la cabeza de los $n_{col}$ pilares:' },
          { f: R`F = \frac{V}{n_{col}}`, c: 'Fuerza horizontal por pilar' }
        ]
      },
      {
        id: 'auto', t: '<em>Autodimensionado</em>',
        b: [
          { p: 'Con el autodimensionado activo el programa repite hasta ocho iteraciones: genera la geometría, verifica todas las barras y obtiene la utilización máxima por rol. Si algún rol supera 1.00, pasa al siguiente perfil de la misma serie con mayor masa (por ejemplo HEB 200 a HEB 220).' },
          { ul: [
            'Si la deriva supera 0.010, sube el perfil del pilar.',
            'Si la flecha supera su límite, sube el perfil de la viga.',
            'Termina cuando no hay cambios o al llegar a ocho iteraciones.',
            'Cada cambio queda registrado con su motivo, para revisarlo en Resultados.'
          ] }
        ]
      },
      {
        id: 'limites', t: 'Limitaciones y <em>mejoras futuras</em>',
        b: [
          { p: 'Estas decisiones del modelo deben tenerse presentes al interpretar los resultados:' },
          { avisos: 'LIM' },
          { h: 'Mejoras futuras' },
          { ul: [
            'Análisis de segundo orden (P-Δ) e imperfecciones geométricas.',
            'Espectro de pseudoaceleraciones con C variable y verificación del mínimo ZUCS/R ≥ 0.125.',
            'Cálculo de Cb según el diagrama de momentos en lugar de Cb = 1.',
            'Análisis matricial espacial para edificios, hoy resueltos de forma heurística.',
            'Diseño de uniones, placas base y pernos con sus verificaciones.',
            'Viento según perfil de presiones de la norma en lugar de factores fijos.'
          ] }
        ]
      }
    ];
  }

  function textoConMates(txt, destinos) {
    const frag = document.createDocumentFragment();
    const partes = txt.split(/\$([^$]+)\$/g);
    partes.forEach(function (parte, i) {
      if (i % 2 === 0) frag.appendChild(document.createTextNode(parte));
      else {
        const s = el('span', { clase: 'mat' }, parte);
        destinos.push({ nodo: s, tex: parte, mostrar: false });
        frag.appendChild(s);
      }
    });
    return frag;
  }

  const PASOS_FLUJO = [
    ['Datos', 'Formulario web o diálogo DCL.'],
    ['Validación', 'Reglas R-01 a R-24 sobre cada dato.'],
    ['Geometría', 'Nudos, barras y cubierta.'],
    ['Cargas', 'D, L, viento y sismo en seis combinaciones.'],
    ['Análisis', 'Rigidez directa del pórtico plano.'],
    ['Verificación', 'Cada barra contra AISC 360-22.'],
    ['Salidas', 'PDF, CSV y dibujo en AutoCAD.']
  ];

  function flujoLinea() {
    const lista = el('ol', { clase: 'lf-lista' }, PASOS_FLUJO.map(function (p, i) {
      return el('li', { clase: 'lf-paso', style: '--k:' + i },
        el('span', { clase: 'lf-pt', 'aria-hidden': 'true' }),
        el('span', { clase: 'lf-n', 'aria-hidden': 'true' }, '0' + (i + 1)),
        el('h4', { clase: 'lf-t' }, p[0]),
        el('p', { clase: 'lf-d' }, p[1]));
    }));
    const svg = U.svg('svg', { clase: 'lf-svg', 'aria-hidden': 'true', focusable: 'false' });
    const lazo = el('div', { clase: 'lf-lazo', hidden: true }, el('b', null, 'Autodimensionado'), 'hasta 8 iteraciones');
    const cont = el('div', { clase: 'linea-flujo', role: 'group', 'aria-label': 'Flujo del programa en siete pasos. Si la verificación no cumple y el autodimensionado está activo, el programa vuelve al análisis hasta 8 veces.' }, svg, lista, lazo);
    const trazar = function () { trazarFlujo(cont, svg, lazo); };
    if ('ResizeObserver' in root) {
      let ancho = 0;
      const ro = new ResizeObserver(function () {
        if (!cont.clientWidth || cont.clientWidth === ancho) return;
        ancho = cont.clientWidth;
        trazar();
      });
      ro.observe(cont);
    } else {
      root.addEventListener('resize', trazar);
    }
    const dibujar = function () {
      trazar();
      cont.classList.add('dibujado');
    };
    if ('IntersectionObserver' in root && !U.reducido()) {
      const io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); dibujar(); }
      }, { threshold: 0.25 });
      io.observe(cont);
    } else {
      setTimeout(dibujar, 0);
    }
    return cont;
  }

  function trazarFlujo(cont, svg, lazo) {
    const W = cont.clientWidth;
    const H = cont.clientHeight;
    if (!W || !H) return;
    const o = cont.getBoundingClientRect();
    const pasos = Array.prototype.slice.call(cont.querySelectorAll('.lf-paso')).map(function (li) {
      const b = li.getBoundingClientRect();
      const n = li.querySelector('.lf-pt').getBoundingClientRect();
      return { l: b.left - o.left, r: b.right - o.left, t: b.top - o.top, b: b.bottom - o.top, cx: n.left - o.left + n.width / 2, cy: n.top - o.top + n.height / 2, nw: n.width };
    });
    svg.textContent = '';
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const rad = 12;
    const trazos = [];
    function trazo(d, k, extra) {
      svg.appendChild(U.svg('path', { d, pathLength: '1', clase: 'lf-trazo' + (extra ? ' ' + extra : ''), style: '--k:' + k }));
    }
    function punta(x, y, dir, k, extra) {
      const t = 5.5;
      const d = dir === 'der' ? 'M' + x + ' ' + y + 'l' + (-t * 1.6) + ' ' + (-t) + 'v' + (2 * t) + 'z'
        : dir === 'abajo' ? 'M' + x + ' ' + y + 'l' + (-t) + ' ' + (-t * 1.6) + 'h' + (2 * t) + 'z'
          : dir === 'arriba' ? 'M' + x + ' ' + y + 'l' + (-t) + ' ' + (t * 1.6) + 'h' + (2 * t) + 'z'
            : 'M' + x + ' ' + y + 'l' + (t * 1.6) + ' ' + (-t) + 'v' + (2 * t) + 'z';
      svg.appendChild(U.svg('path', { d, clase: 'lf-punta' + (extra ? ' ' + extra : ''), style: '--k:' + k }));
    }
    const unaColumna = pasos.every(function (p) { return Math.abs(p.cx - pasos[0].cx) < 2; });
    for (let i = 0; i < pasos.length - 1; i++) {
      const a = pasos[i];
      const c = pasos[i + 1];
      const hueco = a.nw / 2 + 5;
      if (unaColumna) {
        trazo('M' + a.cx + ' ' + (a.cy + hueco) + 'V' + (c.cy - hueco - 7), i);
        punta(c.cx, c.cy - hueco, 'abajo', i);
      } else if (Math.abs(a.cy - c.cy) < 4) {
        trazo('M' + (a.cx + hueco) + ' ' + a.cy + 'H' + (c.cx - hueco - 7), i);
        punta(c.cx - hueco, c.cy, 'der', i);
      } else {
        const fila = pasos.filter(function (p) { return Math.abs(p.cy - a.cy) < 4; });
        const fondo = Math.max.apply(null, fila.map(function (p) { return p.b; }));
        const ym = fondo + (c.t - fondo) / 2;
        const xr = W - 10;
        trazo('M' + (a.cx + hueco) + ' ' + a.cy + 'H' + (xr - rad) + 'Q' + xr + ' ' + a.cy + ' ' + xr + ' ' + (a.cy + rad) +
          'V' + (ym - rad) + 'Q' + xr + ' ' + ym + ' ' + (xr - rad) + ' ' + ym + 'H' + (c.cx + rad) + 'Q' + c.cx + ' ' + ym + ' ' + c.cx + ' ' + (ym + rad) +
          'V' + (c.cy - hueco - 7), i);
        punta(c.cx, c.cy - hueco, 'abajo', i);
      }
    }
    const v = pasos[5];
    const an = pasos[4];
    lazo.hidden = false;
    if (!unaColumna && Math.abs(v.cy - an.cy) < 4) {
      const fondo = Math.max(v.b, an.b);
      const yl = fondo + 38;
      const xv = v.cx;
      const xa = an.cx;
      trazo('M' + xv + ' ' + (v.b + 6) + 'V' + (yl - rad) + 'Q' + xv + ' ' + yl + ' ' + (xv - rad) + ' ' + yl +
        'H' + (xa + rad) + 'Q' + xa + ' ' + yl + ' ' + xa + ' ' + (yl - rad) + 'V' + (an.b + 14), 7, 'lazo');
      punta(xa, an.b + 6, 'arriba', 7, 'lazo');
      lazo.style.left = ((xv + xa) / 2) + 'px';
      lazo.style.top = yl + 'px';
    } else {
      const xr = W - 12;
      const yv = v.t + 6;
      const ya = an.t + 6;
      trazo('M' + (v.r - 24) + ' ' + yv + 'H' + (xr - rad) + 'Q' + xr + ' ' + yv + ' ' + xr + ' ' + (yv - rad) +
        'V' + (ya + rad) + 'Q' + xr + ' ' + ya + ' ' + (xr - rad) + ' ' + ya + 'H' + (an.r - 24 + 8), 7, 'lazo');
      punta(an.r - 24, ya, 'izq', 7, 'lazo');
      lazo.style.left = (v.l + 120) + 'px';
      lazo.style.top = ((v.t + an.b) / 2) + 'px';
    }
  }

  function construir() {
    const toc = document.getElementById('doc-toc');
    const art = document.getElementById('doc-contenido');
    art.textContent = '';
    toc.textContent = '';
    const mates = [];
    const secciones = contenido();

    secciones.forEach(function (sec, idx) {
      const num = (idx < 9 ? '0' : '') + (idx + 1);
      const s = el('section', { id: 'doc-' + sec.id });
      s.appendChild(el('h3', { html: '<span class="doc-n">' + num + '</span>' + sec.t }));
      sec.b.forEach(function (b) {
        if (b.p) { const p = el('p'); p.appendChild(textoConMates(b.p, mates)); s.appendChild(p); }
        else if (b.h) s.appendChild(el('h4', null, b.h));
        else if (b.f) {
          const d = el('div', { clase: 'formula' });
          if (b.c) d.appendChild(el('span', { clase: 'formula-cap' }, b.c));
          const cuerpo = el('div');
          d.appendChild(cuerpo);
          mates.push({ nodo: cuerpo, tex: b.f, mostrar: true });
          s.appendChild(d);
        } else if (b.normas) {
          const d = el('div');
          b.normas.forEach(function (n) { d.appendChild(el('span', { clase: 'norma' }, n)); });
          s.appendChild(d);
        } else if (b.flujo) s.appendChild(flujoLinea());
        else if (b.avisos) {
          s.appendChild(UI.avisos.construir(limitaciones().map(function (t) { return { texto: t, tipo: 'limite' }; }), { abrir: 'primero' }));
        } else if (b.ul) {
          const ul = el('ul');
          b.ul.forEach(function (t) { ul.appendChild(el('li', null, t)); });
          s.appendChild(ul);
        }
      });
      art.appendChild(s);
      toc.appendChild(el('a', {
        href: '#doc-' + sec.id, dataset: { id: sec.id }, html: '<i>' + num + '</i>' + sec.t.replace(/<\/?em>/g, ''),
        onclick: function (e) {
          e.preventDefault();
          document.getElementById('doc-' + sec.id).scrollIntoView({ behavior: U.reducido() ? 'auto' : 'smooth', block: 'start' });
        }
      }));
    });

    if ('IntersectionObserver' in root) {
      const enlaces = {};
      toc.querySelectorAll('a').forEach(function (a) { enlaces[a.dataset.id] = a; });
      const io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            Object.keys(enlaces).forEach(function (k) { enlaces[k].classList.remove('activa'); });
            const a = enlaces[e.target.id.replace('doc-', '')];
            if (a) a.classList.add('activa');
          }
        });
      }, { rootMargin: '-20% 0px -70% 0px' });
      art.querySelectorAll('section').forEach(function (s) { io.observe(s); });
    }

    Promise.all([U.cargarCss(KATEX_CSS), U.cargarScript(KATEX_JS)]).then(function () {
      mates.forEach(function (m) {
        try { root.katex.render(m.tex, m.nodo, { displayMode: m.mostrar, throwOnError: false }); } catch (e) {}
      });
    }).catch(function () {
      mates.forEach(function (m) { m.nodo.classList.add('mono'); m.nodo.textContent = m.tex; });
      U.toast('No se pudieron cargar las fórmulas (KaTeX). Se muestran en texto.', 'mal');
    });
  }

  function mostrar() {
    if (hecho) return;
    hecho = true;
    construir();
  }

  UI.docs = { mostrar };
})(window);
