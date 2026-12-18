(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;

  const PASOS = [
    { id: 'proyecto', n: '01', t: 'Proyecto y materiales' },
    { id: 'geometria', n: '02', t: 'Geometría' },
    { id: 'cargas', n: '03', t: 'Cargas y sismo' }
  ];

  const GRUPOS = {
    proyecto: [
      ['Identificación', ['nombre', 'autor', 'tipo', 'norma']],
      ['Material y perfiles', ['acero', 'pilar', 'viga', 'amarre', 'correa', 'diag', 'tensor', 'hastial']]
    ],
    geometria: [
      ['Planta y alturas', ['luces', 'npor', 'sep', 'vanosy', 'h', 'pend', 'alero', 'npis', 'hpis']],
      ['Cubierta y elementos secundarios', ['sepc', 'ntens', 'cumb', 'amar', 'hast', 'sh']],
      ['Base de los pilares', ['placa', 'ped', 'perno', 'hped']]
    ],
    cargas: [
      ['Apoyos y cargas', ['apoyo', 'cm', 'cv', 'viento']],
      ['Sismo E.030', ['zona', 'suelo', 'uso', 'sist']],
      ['Arriostramiento y criterios', ['arr', 'arrtipo', 'lb', 'k', 'flecha']]
    ]
  };

  const SOLO_CAD = ['unid', 'auto', 'color', 'cotas', 'analit', 'rep', 'iso'];
  const ANCHOS = ['nombre', 'autor', 'luces', 'vanosy', 'norma', 'tipo', 'apoyo', 'arr', 'arrtipo'];

  const S = {
    params: null,
    campos: {},
    paso: 0,
    alCambiar: null,
    ultima: { errores: [], avisos: [] },
    pasoDeClave: {}
  };

  function opcionesDe(clave) {
    const d = root.P3D.datos || {};
    let lista = d.opciones && d.opciones[clave];
    if (!lista && d.roles && d.roles[clave]) lista = d.roles[clave];
    if (!lista || !lista.length) return null;
    return lista.map(function (o) {
      if (o && typeof o === 'object') return { valor: o.valor, etiqueta: o.etiqueta != null ? o.etiqueta : String(o.valor) };
      return { valor: o, etiqueta: String(o) };
    });
  }

  function crearControl(clave, et, def) {
    const id = 'f-' + clave;
    const op = opcionesDe(clave);
    if (typeof def === 'boolean') {
      const inp = U.el('input', { type: 'checkbox', id, role: 'switch' });
      const rot = U.el('label', { clase: 'switch', for: id }, inp, U.el('span', { clase: 'pista' }), U.el('span', { clase: 'txt' }, et.etiqueta));
      inp.addEventListener('change', function () { cambio(clave, inp.checked); });
      return { nodo: rot, entrada: inp, tipo: 'switch', get: function () { return inp.checked; }, set: function (v) { inp.checked = !!v; } };
    }
    if (op && op.length <= 2) {
      const grupo = U.el('div', { clase: 'segmentos', role: 'radiogroup', 'aria-labelledby': 'l-' + clave });
      const radios = op.map(function (o, i) {
        const r = U.el('input', { type: 'radio', name: id, value: String(i) });
        r.addEventListener('change', function () { if (r.checked) cambio(clave, o.valor); });
        grupo.appendChild(U.el('label', null, r, U.el('span', null, o.etiqueta)));
        return r;
      });
      return {
        nodo: grupo, entrada: radios[0], tipo: 'segmentos',
        get: function () {
          const r = radios.find(function (x) { return x.checked; });
          return r ? op[Number(r.value)].valor : def;
        },
        set: function (v) {
          const i = op.findIndex(function (o) { return String(o.valor) === String(v); });
          radios.forEach(function (r, k) { r.checked = k === i; });
        }
      };
    }
    if (op) {
      const sel = U.el('select', { id, 'aria-labelledby': 'l-' + clave });
      op.forEach(function (o, i) { sel.appendChild(U.el('option', { value: String(i) }, o.etiqueta)); });
      sel.addEventListener('change', function () { cambio(clave, op[Number(sel.value)].valor); });
      return {
        nodo: sel, entrada: sel, tipo: 'select',
        get: function () { return op[Number(sel.value)].valor; },
        set: function (v) {
          const i = op.findIndex(function (o) { return String(o.valor) === String(v); });
          sel.value = String(i < 0 ? 0 : i);
        }
      };
    }
    const numerico = typeof def === 'number';
    const inp = U.el('input', {
      type: 'text', id, clase: 'entrada' + (numerico ? ' num-in' : ''), autocomplete: 'off', spellcheck: 'false',
      inputmode: numerico ? 'decimal' : 'text'
    });
    if (clave === 'nombre') inp.setAttribute('maxlength', '40');
    if (clave === 'autor') inp.setAttribute('maxlength', '40');
    inp.addEventListener('input', function () { cambio(clave, leerTexto(inp, numerico)); });
    return {
      nodo: inp, entrada: inp, tipo: 'texto',
      get: function () { return leerTexto(inp, numerico); },
      set: function (v) { inp.value = v == null ? '' : String(v); }
    };
  }

  function leerTexto(inp, numerico) {
    const t = inp.value;
    if (!numerico) return t;
    const s = t.trim().replace(',', '.');
    if (s === '') return NaN;
    const n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function crearCampo(clave) {
    const et = root.P3D.datos.etiquetas[clave];
    const def = root.P3D.datos.defectos[clave];
    const ctl = crearControl(clave, et, def);
    const esSwitch = ctl.tipo === 'switch';
    const campo = U.el('div', { clase: 'campo' + (ANCHOS.indexOf(clave) >= 0 ? ' ancho' : ''), dataset: { clave } });
    const msj = U.el('p', { clase: 'msj', id: 'm-' + clave, 'aria-live': 'polite' });
    ctl.entrada.setAttribute('aria-describedby', 'm-' + clave);

    if (!esSwitch) {
      const cab = U.el('div', { clase: 'campo-cab' });
      const rot = ctl.tipo === 'texto' || ctl.tipo === 'select'
        ? U.el('label', { clase: 'etq', id: 'l-' + clave, for: 'f-' + clave }, et.etiqueta)
        : U.el('span', { clase: 'etq', id: 'l-' + clave }, et.etiqueta);
      cab.appendChild(rot);
      if (et.ayuda) {
        const btn = U.el('button', {
          type: 'button', clase: 'ayuda-btn', 'aria-label': 'Ayuda: ' + et.etiqueta, 'aria-describedby': 'a-' + clave
        }, '?');
        cab.appendChild(btn);
        const tip = U.el('div', { clase: 'ayuda-txt', id: 'a-' + clave, role: 'tooltip' }, et.ayuda);
        campo.appendChild(tip);
        const abrir = function () { campo.classList.add('ayuda-abierta'); };
        const cerrar = function () { campo.classList.remove('ayuda-abierta'); };
        btn.addEventListener('mouseenter', abrir);
        btn.addEventListener('mouseleave', cerrar);
        btn.addEventListener('focus', abrir);
        btn.addEventListener('blur', cerrar);
        btn.addEventListener('click', function () { campo.classList.toggle('ayuda-abierta'); });
        btn.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
      }
      if (et.unidad && et.unidad !== '-') cab.appendChild(U.el('span', { clase: 'unidad' }, et.unidad));
      campo.appendChild(cab);
      campo.appendChild(ctl.nodo);
      if (et.min != null && et.max != null && typeof def === 'number' && ctl.tipo === 'texto') {
        campo.appendChild(U.el('span', { clase: 'rango' }, 'Rango ' + et.min + ' a ' + et.max + (et.unidad && et.unidad !== '-' ? ' ' + et.unidad : '')));
      }
    } else {
      campo.appendChild(ctl.nodo);
      if (et.ayuda) campo.appendChild(U.el('span', { clase: 'rango' }, et.ayuda));
    }
    campo.appendChild(msj);
    S.campos[clave] = { campo, ctl, msj, et };
    return campo;
  }

  function construir() {
    const et = root.P3D.datos.etiquetas;
    const def = root.P3D.datos.defectos;
    const cont = document.getElementById('paneles');
    const tabs = document.getElementById('pasos');
    cont.textContent = '';
    tabs.textContent = '';
    const usadas = {};

    PASOS.forEach(function (p, i) {
      const tab = U.el('button', {
        type: 'button', clase: 'paso-tab', role: 'tab', id: 'tab-' + p.id, 'aria-selected': i === 0 ? 'true' : 'false',
        'aria-controls': 'panel-' + p.id, tabindex: i === 0 ? '0' : '-1', dataset: { i: String(i) }
      }, U.el('span', { clase: 'n' }, 'PASO ' + p.n), U.el('span', { clase: 't' }, p.t), U.el('span', { clase: 'cuenta', hidden: true, id: 'cuenta-' + p.id }));
      tab.addEventListener('click', function () { irAPaso(i); });
      tab.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const j = (S.paso + (e.key === 'ArrowRight' ? 1 : PASOS.length - 1)) % PASOS.length;
          irAPaso(j);
          document.getElementById('tab-' + PASOS[j].id).focus();
        }
      });
      tabs.appendChild(tab);

      const panel = U.el('div', {
        clase: 'panel-paso' + (i === 0 ? ' activo' : ''), role: 'tabpanel', id: 'panel-' + p.id, 'aria-labelledby': 'tab-' + p.id
      });
      const campos = U.el('div', { clase: 'campos' });
      (GRUPOS[p.id] || []).forEach(function (g) {
        const claves = g[1].filter(function (k) { return et[k] && def[k] !== undefined && SOLO_CAD.indexOf(k) < 0; });
        if (!claves.length) return;
        campos.appendChild(U.el('div', { clase: 'grupo-tit' }, g[0]));
        claves.forEach(function (k) {
          usadas[k] = true;
          S.pasoDeClave[k] = i;
          campos.appendChild(crearCampo(k));
        });
      });
      const extra = Object.keys(et).filter(function (k) {
        return !usadas[k] && et[k].modulo === p.id && def[k] !== undefined && SOLO_CAD.indexOf(k) < 0;
      });
      if (extra.length) {
        campos.appendChild(U.el('div', { clase: 'grupo-tit' }, 'Otros datos'));
        extra.forEach(function (k) { usadas[k] = true; S.pasoDeClave[k] = i; campos.appendChild(crearCampo(k)); });
      }
      panel.appendChild(campos);
      cont.appendChild(panel);
    });
  }

  function irAPaso(i) {
    S.paso = Math.max(0, Math.min(PASOS.length - 1, i));
    PASOS.forEach(function (p, k) {
      const tab = document.getElementById('tab-' + p.id);
      const panel = document.getElementById('panel-' + p.id);
      const act = k === S.paso;
      tab.setAttribute('aria-selected', act ? 'true' : 'false');
      tab.tabIndex = act ? 0 : -1;
      panel.classList.toggle('activo', act);
    });
    document.getElementById('paso-ant').disabled = S.paso === 0;
    const sig = document.getElementById('paso-sig');
    sig.disabled = S.paso === PASOS.length - 1;
  }

  function visibilidad() {
    const tipo = Number(S.params.tipo) === 1 ? 'edificio' : 'nave';
    Object.keys(S.campos).forEach(function (k) {
      const c = S.campos[k];
      const st = c.et.soloTipo;
      c.campo.hidden = !!st && st !== tipo;
    });
  }

  function cambio(clave, valor) {
    S.params[clave] = valor;
    if (clave === 'tipo') visibilidad();
    validarDif();
    if (S.alCambiar) S.alCambiar(S.params, clave);
  }

  function chequeoLocal(p) {
    const errores = [];
    Object.keys(S.campos).forEach(function (k) {
      const c = S.campos[k];
      if (c.campo.hidden) return;
      const v = p[k];
      if (typeof root.P3D.datos.defectos[k] === 'number' && c.ctl.tipo === 'texto' && !(typeof v === 'number' && isFinite(v))) {
        errores.push({ codigo: 'UI', campo: k, mensaje: 'Escribe un número válido.' });
      }
    });
    return errores;
  }

  function validarAhora() {
    let res = { errores: [], avisos: [] };
    const local = chequeoLocal(S.params);
    if (!local.length) {
      try {
        const r = root.P3D.validar(root.P3D.normalizar ? root.P3D.normalizar(S.params) : S.params);
        if (r) res = { errores: r.errores || [], avisos: r.avisos || [] };
      } catch (e) {
        res.errores.push({ codigo: 'ERR', campo: null, mensaje: 'No se pudo validar los datos: ' + e.message });
      }
    } else {
      res.errores = local;
    }
    S.ultima = res;
    pintarValidacion(res);
    return res;
  }

  const validarDif = U.debounce(validarAhora, 160);

  function etiquetaDe(clave) {
    const e = root.P3D.datos.etiquetas[clave];
    return e ? e.etiqueta : clave;
  }

  function pintarValidacion(res) {
    const porCampo = {};
    res.errores.forEach(function (e) { if (e.campo) (porCampo[e.campo] = porCampo[e.campo] || { e: [], a: [] }).e.push(e); });
    res.avisos.forEach(function (a) { if (a.campo) (porCampo[a.campo] = porCampo[a.campo] || { e: [], a: [] }).a.push(a); });
    const cuentas = PASOS.map(function () { return 0; });

    Object.keys(S.campos).forEach(function (k) {
      const c = S.campos[k];
      const d = porCampo[k];
      c.campo.classList.toggle('error', !!(d && d.e.length));
      c.campo.classList.toggle('alerta', !!(d && !d.e.length && d.a.length));
      c.ctl.entrada.setAttribute('aria-invalid', d && d.e.length ? 'true' : 'false');
      c.msj.className = 'msj' + (d && d.e.length ? ' error' : d && d.a.length ? ' alerta' : '');
      c.msj.textContent = d ? (d.e.length ? d.e : d.a).map(function (x) { return (x.codigo ? x.codigo + ': ' : '') + x.mensaje; }).join(' ') : '';
      if (d && d.e.length && !c.campo.hidden) cuentas[S.pasoDeClave[k]] += 1;
    });
    PASOS.forEach(function (p, i) {
      const b = document.getElementById('cuenta-' + p.id);
      b.hidden = cuentas[i] === 0;
      b.textContent = String(cuentas[i]);
      b.setAttribute('aria-label', cuentas[i] + ' errores');
    });

    const zona = document.getElementById('val-resumen');
    zona.textContent = '';
    if (!res.errores.length && !res.avisos.length) {
      zona.appendChild(U.el('p', { clase: 'val-ok' }, U.icono('check'), 'Datos válidos. Puedes calcular.'));
    } else {
      res.errores.concat(res.avisos).forEach(function (x, idx) {
        const esError = idx < res.errores.length;
        const b = U.el('button', { type: 'button', clase: 'val-linea' + (esError ? '' : ' alerta') },
          U.el('span', { clase: 'mono' }, x.codigo || (esError ? 'Error' : 'Aviso')),
          U.el('span', null, (x.campo ? etiquetaDe(x.campo) + ': ' : '') + x.mensaje));
        b.addEventListener('click', function () { enfocar(x.campo); });
        zona.appendChild(b);
      });
    }
    const btnCalc = document.getElementById('btn-calcular');
    const btnAuto = document.getElementById('btn-auto');
    btnCalc.disabled = res.errores.length > 0;
    btnAuto.disabled = res.errores.length > 0;
  }

  function enfocar(clave) {
    const c = clave && S.campos[clave];
    if (!c || c.campo.hidden) return;
    irAPaso(S.pasoDeClave[clave]);
    setTimeout(function () {
      c.campo.scrollIntoView({ block: 'center', behavior: U.reducido() ? 'auto' : 'smooth' });
      c.ctl.entrada.focus({ preventScroll: true });
    }, 60);
  }

  function establecer(params) {
    Object.keys(params).forEach(function (k) { S.params[k] = params[k]; });
    Object.keys(S.campos).forEach(function (k) { S.campos[k].ctl.set(S.params[k]); });
    visibilidad();
    validarAhora();
    if (S.alCambiar) S.alCambiar(S.params, null);
  }

  function mostrarCambios(cambios) {
    const ul = document.getElementById('dis-cambios');
    ul.textContent = '';
    if (!cambios || !cambios.length) { ul.hidden = true; return; }
    ul.hidden = false;
    cambios.forEach(function (c) {
      ul.appendChild(U.el('li', null,
        U.el('b', null, c.rol),
        U.el('span', { clase: 'mono' }, c.de), U.el('span', { clase: 'flecha' }, '→'), U.el('span', { clase: 'mono' }, c.a),
        c.motivo ? U.el('span', { clase: 'motivo' }, c.motivo) : null));
    });
  }

  function init(op) {
    S.params = U.clonar(root.P3D.datos.defectos);
    S.alCambiar = op.alCambiar;
    construir();
    document.getElementById('paso-ant').addEventListener('click', function () { irAPaso(S.paso - 1); });
    document.getElementById('paso-sig').addEventListener('click', function () { irAPaso(S.paso + 1); });
    Object.keys(S.campos).forEach(function (k) { S.campos[k].ctl.set(S.params[k]); });
    irAPaso(0);
    if (op.params) {
      Object.keys(op.params).forEach(function (k) { S.params[k] = op.params[k]; });
      Object.keys(S.campos).forEach(function (k) { S.campos[k].ctl.set(S.params[k]); });
    }
    visibilidad();
    validarAhora();
  }

  UI.formulario = {
    init, establecer, validar: validarAhora, irAPaso, mostrarCambios, enfocar,
    obtener: function () { return S.params; },
    validacion: function () { return S.ultima; }
  };
})(window);
