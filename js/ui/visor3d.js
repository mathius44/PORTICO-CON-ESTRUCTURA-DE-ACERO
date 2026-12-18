(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;

  const GROSOR = { pilar: 1.35, viga: 1.25, amarre: 0.75, correa: 0.5, diag: 0.24, tensor: 0.2, hastial: 0.85 };
  const SEMAFORO = { ok: '#2f9e6a', aviso: '#e3a21a', mal: '#d8352b', neutro: '#9aa6b5' };

  function esperarTHREE() {
    return new Promise(function (ok, mal) {
      if (root.__threeListo) return ok();
      if (root.__threeError) return mal();
      root.addEventListener('three-listo', function () { ok(); }, { once: true });
      root.addEventListener('three-error', function () { mal(); }, { once: true });
    });
  }

  function colorUtil(r) {
    if (typeof r !== 'number' || !isFinite(r)) return SEMAFORO.neutro;
    if (r <= 0.9) return SEMAFORO.ok;
    if (r <= 1.0) return SEMAFORO.aviso;
    return SEMAFORO.mal;
  }

  function coloresRol() {
    const tinta = U.colorVar('--tinta');
    const prim = U.colorVar('--primario');
    const ac = U.colorVar('--acento');
    const sec = U.colorVar('--secundario');
    return { tinta, prim, ac, sec };
  }

  class Visor {
    constructor(cont, op) {
      this.cont = cont;
      this.op = Object.assign({ autorotar: false, tooltip: false, zoom: true, factorCam: 0.82, rejilla: true, velocidad: 1.4, fallback: null, alClic: null }, op || {});
      this.listo = false;
      this.visible = false;
      this.raf = 0;
      this.pend = null;
      this.items = [];
      this.base = [];
      this.modo = 'rol';
      this.sel = -1;
      this.malla = null;
      this.rejilla = null;
      this.caja = null;
      this._bucle = this._bucle.bind(this);
      const self = this;
      esperarTHREE().then(function () { self._iniciar(); }).catch(function () { self._fallo(); });
    }

    _fallo(motivo) {
      if (this.op.fallback) {
        this.cont.appendChild(this.op.fallback());
      } else {
        this.cont.appendChild(U.el('div', { clase: 'visor-msj' },
          motivo || 'No se pudo cargar el visor 3D. Revisa tu conexión o prueba otro navegador.'));
      }
    }

    _iniciar() {
      const T = root.THREE;
      const movil = U.movil();
      let r;
      try {
        r = new T.WebGLRenderer({ antialias: !movil, alpha: true, powerPreference: 'high-performance' });
      } catch (e) {
        this._fallo('Tu navegador no tiene WebGL disponible, el visor 3D no se puede mostrar.');
        return;
      }
      this.T = T;
      this.renderer = r;
      r.setPixelRatio(Math.min(root.devicePixelRatio || 1, movil ? 1.25 : 1.75));
      r.setClearColor(0x000000, 0);
      this.cont.insertBefore(r.domElement, this.cont.firstChild);
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(32, 1, 0.1, 1000);
      this.scene.add(new T.HemisphereLight(0xffffff, 0xaab6c6, 1.15));
      const dir = new T.DirectionalLight(0xffffff, 1.35);
      dir.position.set(0.7, 1.4, 0.9);
      this.scene.add(dir);
      const dir2 = new T.DirectionalLight(0xffffff, 0.45);
      dir2.position.set(-1, 0.4, -0.8);
      this.scene.add(dir2);
      this.geo = new T.BoxGeometry(1, 1, 1);
      this.mat = new T.MeshLambertMaterial({ color: 0xffffff });

      const c = new root.OrbitControls(this.camera, r.domElement);
      c.enableDamping = false;
      c.enablePan = false;
      c.enableZoom = false;
      if (this.op.zoom) {
        this.cont.addEventListener('wheel', function (e) { c.enableZoom = e.ctrlKey || e.metaKey; }, { capture: true, passive: true });
      }
      c.maxPolarAngle = Math.PI * 0.495;
      c.autoRotate = this.op.autorotar && !U.reducido();
      c.autoRotateSpeed = this.op.velocidad;
      this.controls = c;
      r.domElement.style.touchAction = 'pan-y';
      const self = this;
      c.addEventListener('change', function () { self.pedir(); });

      if ('ResizeObserver' in root) {
        this._ro = new ResizeObserver(function () { self._tamano(); });
        this._ro.observe(this.cont);
      } else {
        root.addEventListener('resize', function () { self._tamano(); });
      }
      if ('IntersectionObserver' in root) {
        this._io = new IntersectionObserver(function (es) {
          self.visible = es[0].isIntersecting;
          if (self.visible) { self._tamano(); self.pedir(); }
        }, { threshold: 0 });
        this._io.observe(this.cont);
      } else {
        this.visible = true;
      }
      document.addEventListener('visibilitychange', function () { if (!document.hidden) self.pedir(); });

      if (this.op.tooltip || this.op.alClic) this._eventosPuntero();

      this.listo = true;
      this._tamano();
      if (this.pend) {
        const p = this.pend;
        this.pend = null;
        this.cargar(p[0], p[1]);
      }
    }

    _eventosPuntero() {
      const self = this;
      const cv = this.renderer.domElement;
      this.tip = U.el('div', { clase: 'visor-tip', hidden: true, role: 'tooltip' });
      this.cont.appendChild(this.tip);
      this._ray = new this.T.Raycaster();
      this._v2 = new this.T.Vector2();
      let programado = 0;
      let ultimo = null;
      function sondear() {
        programado = 0;
        if (!self.malla || !ultimo) return;
        const rc = cv.getBoundingClientRect();
        self._v2.set(((ultimo.x - rc.left) / rc.width) * 2 - 1, -((ultimo.y - rc.top) / rc.height) * 2 + 1);
        self._ray.setFromCamera(self._v2, self.camera);
        const hit = self._ray.intersectObject(self.malla, false)[0];
        if (hit && hit.instanceId != null) {
          self._mostrarTip(hit.instanceId, ultimo.x - rc.left, ultimo.y - rc.top, rc);
          ultimo.idx = hit.instanceId;
        } else {
          self.tip.hidden = true;
          ultimo.idx = -1;
        }
      }
      cv.addEventListener('pointermove', function (e) {
        if (e.buttons) { self.tip.hidden = true; return; }
        ultimo = { x: e.clientX, y: e.clientY, idx: -1 };
        if (!programado) programado = requestAnimationFrame(sondear);
      });
      cv.addEventListener('pointerleave', function () { self.tip.hidden = true; ultimo = null; });
      cv.addEventListener('click', function (e) {
        ultimo = { x: e.clientX, y: e.clientY, idx: -1 };
        sondear();
        if (self.op.alClic && ultimo && ultimo.idx >= 0) self.op.alClic(self.items[ultimo.idx]);
      });
    }

    _mostrarTip(i, x, y, rc) {
      const it = this.items[i];
      if (!it) return;
      const t = this.tip;
      t.textContent = '';
      t.appendChild(U.el('b', null, it.id));
      t.appendChild(document.createTextNode(' · ' + it.rol));
      t.appendChild(document.createElement('br'));
      t.appendChild(document.createTextNode(it.perfil));
      if (typeof it.ratio === 'number') {
        t.appendChild(document.createElement('br'));
        t.appendChild(document.createTextNode('U = '));
        t.appendChild(U.el('b', null, U.num(it.ratio, 3)));
      }
      t.hidden = false;
      const w = t.offsetWidth;
      const h = t.offsetHeight;
      let px = x + 14;
      let py = y - h - 10;
      if (px + w > rc.width) px = x - w - 14;
      if (py < 0) py = y + 16;
      t.style.left = Math.max(4, px) + 'px';
      t.style.top = py + 'px';
    }

    _tamano() {
      if (!this.listo) return;
      const w = this.cont.clientWidth;
      const h = this.cont.clientHeight;
      if (!w || !h) return;
      const cambio = w !== this._w || h !== this._h;
      this._w = w;
      this._h = h;
      this.renderer.setSize(w, h, false);
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (cambio && this._ajustarPendiente) {
        this._ajustarPendiente = false;
        this._ajustar();
      }
      this.pedir();
    }

    pedir() {
      if (this.raf || !this.listo || !this.visible || document.hidden) return;
      this.raf = requestAnimationFrame(this._bucle);
    }

    _bucle() {
      this.raf = 0;
      if (!this.listo || !this.visible || document.hidden) return;
      const auto = this.controls.autoRotate;
      if (auto) this.controls.update();
      this.renderer.render(this.scene, this.camera);
      if (auto) this.pedir();
    }

    _ajustar() {
      if (!this.caja) return;
      const T = this.T;
      const c = this.caja.getCenter(new T.Vector3());
      const s = this.caja.getSize(new T.Vector3());
      const r = Math.max(s.length() / 2, 1);
      const fov = (this.camera.fov * Math.PI) / 180;
      const asp = this.camera.aspect || 1;
      const dv = r / Math.sin(fov / 2);
      const dh = r / Math.sin(Math.atan(Math.tan(fov / 2) * asp));
      const d = Math.max(dv, dh) * this.op.factorCam;
      const dir = new T.Vector3(1, 0.6, 1.2).normalize();
      this.camera.position.copy(c).addScaledVector(dir, d);
      this.camera.near = Math.max(d / 200, 0.05);
      this.camera.far = d * 30;
      this.camera.updateProjectionMatrix();
      this.controls.target.copy(c);
      this.controls.minDistance = d * 0.25;
      this.controls.maxDistance = d * 3;
      this.controls.update();
    }

    _construirRejilla() {
      const T = this.T;
      if (this.rejilla) {
        this.scene.remove(this.rejilla);
        this.rejilla.geometry.dispose();
        this.rejilla.material.dispose();
        this.rejilla = null;
      }
      if (!this.op.rejilla || !this.caja) return;
      const s = this.caja.getSize(new T.Vector3());
      const c = this.caja.getCenter(new T.Vector3());
      const lado = Math.ceil((Math.max(s.x, s.z) * 1.9) / 2) * 2;
      const div = Math.min(60, Math.max(10, Math.round(lado / 2)));
      const col = new T.Color(U.colorVar('--tinta'));
      const g = new T.GridHelper(lado, div, col, col);
      g.material.transparent = true;
      g.material.opacity = 0.16;
      g.position.set(c.x, this.caja.min.y - 0.02, c.z);
      this.rejilla = g;
      this.scene.add(g);
    }

    cargar(modelo, barrasRes) {
      if (!this.listo) { this.pend = [modelo, barrasRes]; return; }
      const T = this.T;
      if (this.malla) {
        this.scene.remove(this.malla);
        this.malla.dispose();
        this.malla = null;
      }
      this.items = [];
      this.base = [];
      this.sel = -1;
      if (!modelo || !modelo.barras || !modelo.nudos || !modelo.barras.length) { this.pedir(); return; }

      const porId = {};
      modelo.nudos.forEach(function (n, i) { porId[n.id] = n; porId['#' + i] = n; });
      function nudo(ref) {
        if (porId[ref]) return porId[ref];
        return modelo.nudos[ref] || null;
      }
      const resPorId = {};
      if (barrasRes) barrasRes.forEach(function (b) { resPorId[b.id] = b; });

      const lista = [];
      const caja = new T.Box3();
      for (const b of modelo.barras) {
        const a = nudo(b.ni);
        const c = nudo(b.nj);
        if (!a || !c) continue;
        const pa = new T.Vector3(a.x, a.z, -a.y);
        const pc = new T.Vector3(c.x, c.z, -c.y);
        caja.expandByPoint(pa);
        caja.expandByPoint(pc);
        const r = resPorId[b.id];
        lista.push({ b, pa, pc, id: b.id, rol: b.rol, perfil: b.perfil, L: b.L, ratio: r ? r.ratio : undefined });
      }
      this.caja = caja;
      const dim = Math.max(caja.getSize(new T.Vector3()).length() / 1.7, 1);
      const u = dim * 0.0072;

      const malla = new T.InstancedMesh(this.geo, this.mat, lista.length);
      const m = new T.Matrix4();
      const q = new T.Quaternion();
      const arriba = new T.Vector3(0, 1, 0);
      const esc = new T.Vector3();
      const pos = new T.Vector3();
      const d = new T.Vector3();
      lista.forEach(function (it, i) {
        d.subVectors(it.pc, it.pa);
        const L = Math.max(d.length(), 1e-4);
        d.divideScalar(L);
        q.setFromUnitVectors(arriba, d);
        pos.addVectors(it.pa, it.pc).multiplyScalar(0.5);
        const g = u * (GROSOR[it.rol] || 0.6);
        esc.set(g, L, g);
        m.compose(pos, q, esc);
        malla.setMatrixAt(i, m);
      });
      malla.instanceMatrix.needsUpdate = true;
      malla.frustumCulled = false;
      this.items = lista;
      this.malla = malla;
      this.scene.add(malla);
      this._construirRejilla();
      this._pintar();
      if (this._w) this._ajustar();
      else this._ajustarPendiente = true;
      this._tamano();
      this.pedir();
    }

    colorear(modo) {
      this.modo = modo;
      this._pintar();
      this.pedir();
    }

    resaltar(id) {
      this.sel = id == null ? -1 : this.items.findIndex(function (it) { return it.id === id; });
      this._pintar();
      this.pedir();
    }

    refrescar() {
      if (!this.listo) return;
      this._construirRejilla();
      this._pintar();
      this.pedir();
    }

    _pintar() {
      if (!this.malla) return;
      const T = this.T;
      const pal = coloresRol();
      const tinta = new T.Color(pal.tinta);
      const prim = new T.Color(pal.prim);
      const ac = new T.Color(pal.ac);
      const sec = new T.Color(pal.sec).lerp(tinta, 0.18);
      const diag = new T.Color(pal.ac).lerp(new T.Color('#ffffff'), 0.25);
      const tens = new T.Color(pal.sec).lerp(tinta, 0.4);
      const hast = new T.Color(pal.tinta).lerp(ac, 0.35);
      const porRol = { pilar: tinta, viga: prim, amarre: ac, correa: sec, diag: diag, tensor: tens, hastial: hast };
      const fondo = new T.Color('#ffffff');
      const sel = this.sel;
      const modo = this.modo;
      const n = this.items.length;
      for (let i = 0; i < n; i++) {
        const it = this.items[i];
        const c = modo === 'util' ? new T.Color(colorUtil(it.ratio)) : (porRol[it.rol] || tinta).clone();
        if (sel >= 0 && i !== sel) c.lerp(fondo, 0.8);
        this.malla.setColorAt(i, c);
      }
      if (this.malla.instanceColor) this.malla.instanceColor.needsUpdate = true;
    }

    captura(ancho) {
      if (!this.listo || !this.malla) return null;
      const r = this.renderer;
      const prevAuto = this.controls.autoRotate;
      this.controls.autoRotate = false;
      r.setClearColor(0xffffff, 1);
      r.render(this.scene, this.camera);
      const url = r.domElement.toDataURL('image/png');
      r.setClearColor(0x000000, 0);
      this.controls.autoRotate = prevAuto;
      this.pedir();
      return { url, ancho: r.domElement.width, alto: r.domElement.height };
    }
  }

  function crear(cont, op) { return new Visor(cont, op); }

  UI.visor = { crear, colorUtil, SEMAFORO, esperar: esperarTHREE };
})(window);
