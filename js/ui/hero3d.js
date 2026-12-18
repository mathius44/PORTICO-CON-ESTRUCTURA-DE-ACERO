(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;

  const SECCION = {
    pilar: { d: 0.38, b: 0.36, tf: 0.052, tw: 0.034, tipo: 'I' },
    viga: { d: 0.56, b: 0.24, tf: 0.036, tw: 0.024, tipo: 'I' },
    hastial: { d: 0.36, b: 0.18, tf: 0.03, tw: 0.021, tipo: 'I' },
    amarre: { d: 0.26, b: 0.26, tf: 0.032, tw: 0.022, tipo: 'I' },
    correa: { d: 0.24, b: 0.11, tf: 0.018, tw: 0.013, tipo: 'I' },
    diag: { d: 0.075, b: 0.075, tipo: 'B' },
    tensor: { d: 0.055, b: 0.055, tipo: 'B' }
  };

  const ETAPA = {
    pilar: { t0: 0.25, paso: 0.075, dur: 1.0 },
    viga: { t0: 1.35, paso: 0.05, dur: 0.95 },
    hastial: { t0: 2.3, paso: 0.08, dur: 0.7 },
    amarre: { t0: 2.4, paso: 0.045, dur: 0.7 },
    correa: { t0: 2.55, paso: 0.014, dur: 0.6 },
    diag: { t0: 3.0, paso: 0.05, dur: 0.6 },
    tensor: { t0: 3.1, paso: 0.05, dur: 0.6 }
  };

  function suave(k) { return 1 - Math.pow(1 - k, 3); }
  function acotar(k) { return k < 0 ? 0 : k > 1 ? 1 : k; }

  class Hero {
    constructor(cont, op) {
      this.cont = cont;
      this.op = op || {};
      this.listo = false;
      this.visible = false;
      this.raf = 0;
      this.pend = null;
      this.grupos = [];
      this.t = 0;
      this.previo = 0;
      this.montaje = 0;
      this.montado = false;
      this.mx = 0;
      this.my = 0;
      this.px = 0;
      this.py = 0;
      this.reducido = U.reducido();
      this._bucle = this._bucle.bind(this);
      const self = this;
      UI.visor.esperar().then(function () { self._iniciar(); }).catch(function () { self._fallo(); });
    }

    _fallo() {
      if (this.op.fallback) this.cont.appendChild(this.op.fallback());
    }

    _iniciar() {
      const T = root.THREE;
      const movil = U.movil();
      let r;
      try {
        r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch (e) {
        this._fallo();
        return;
      }
      this.T = T;
      this.renderer = r;
      r.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      r.setClearColor(0x000000, 0);
      r.shadowMap.enabled = true;
      r.shadowMap.type = T.PCFSoftShadowMap;
      r.toneMapping = T.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.0;
      this.cont.insertBefore(r.domElement, this.cont.firstChild);

      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(34, 1, 0.1, 600);
      this.scene.add(new T.HemisphereLight(0x9fb4d8, 0x1a1a24, 0.28));
      this.sol = new T.DirectionalLight(0xffd29a, 5.2);
      this.sol.castShadow = true;
      const mapa = movil ? 2048 : 4096;
      this.sol.shadow.mapSize.set(mapa, mapa);
      this.sol.shadow.bias = -0.0003;
      this.sol.shadow.normalBias = 0.025;
      this.sol.shadow.radius = 2.5;
      this.scene.add(this.sol);
      this.scene.add(this.sol.target);
      this.contorno = new T.DirectionalLight(0xffffff, 2.2);
      this.scene.add(this.contorno);
      const relleno = new T.DirectionalLight(0x6f86b8, 0.35);
      relleno.position.set(-10, 6, 30);
      this.scene.add(relleno);
      this.scene.environmentIntensity = 0.55;

      if (root.RoomEnvironment) {
        try {
          const pm = new T.PMREMGenerator(r);
          this.entorno = pm.fromScene(new root.RoomEnvironment(), 0.04).texture;
          this.scene.environment = this.entorno;
          pm.dispose();
        } catch (e) {
          this.entorno = null;
        }
      }

      this.giro = new T.Group();
      this.scene.add(this.giro);
      this.materiales = {};

      const self = this;
      if ('ResizeObserver' in root) {
        this._ro = new ResizeObserver(function () { self._tamano(); });
        this._ro.observe(this.cont);
      } else {
        root.addEventListener('resize', function () { self._tamano(); });
      }
      if ('IntersectionObserver' in root) {
        this._io = new IntersectionObserver(function (es) {
          self.visible = es[0].isIntersecting;
          if (self.visible) { self.previo = 0; self.pedir(); }
        }, { threshold: 0 });
        this._io.observe(this.cont);
      } else {
        this.visible = true;
      }
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) { self.previo = 0; self.pedir(); }
      });
      const zona = this.cont.parentNode || this.cont;
      if (!this.reducido && !movil) {
        zona.addEventListener('pointermove', function (e) {
          const rc = zona.getBoundingClientRect();
          self.mx = ((e.clientX - rc.left) / rc.width) * 2 - 1;
          self.my = ((e.clientY - rc.top) / rc.height) * 2 - 1;
        });
        zona.addEventListener('pointerleave', function () { self.mx = 0; self.my = 0; });
      }

      this.listo = true;
      this._tamano();
      if (this.pend) {
        const m = this.pend;
        this.pend = null;
        this.cargar(m);
      }
    }

    _colores() {
      const T = this.T;
      const tinta = new T.Color(U.colorVar('--tinta'));
      const prim = new T.Color(U.colorVar('--primario'));
      const ac = new T.Color(U.colorVar('--acento'));
      const sec = new T.Color(U.colorVar('--secundario'));
      const tinte = new T.Color(U.colorVar('--tinte'));
      const blanco = new T.Color('#ffffff');
      return {
        pilar: prim.clone().lerp(sec, 0.45),
        viga: ac.clone().lerp(blanco, 0.12),
        hastial: prim.clone().lerp(ac, 0.5),
        amarre: sec.clone().lerp(blanco, 0.2),
        correa: sec.clone().lerp(tinte, 0.35),
        diag: tinte.clone().lerp(ac, 0.2),
        tensor: tinte.clone().lerp(blanco, 0.4),
        suelo: prim.clone().lerp(tinta, 0.55),
        contorno: tinte.clone().lerp(sec, 0.35),
        fondo: tinta
      };
    }

    _material(rol) {
      const T = this.T;
      if (!this.materiales[rol]) {
        const fuerte = rol === 'pilar' || rol === 'viga';
        this.materiales[rol] = new T.MeshStandardMaterial({
          color: 0xffffff, metalness: fuerte ? 0.78 : 0.65, roughness: fuerte ? 0.34 : 0.4, envMapIntensity: this.entorno ? 1.2 : 0
        });
      }
      return this.materiales[rol];
    }

    _geometria(rol, k) {
      const T = this.T;
      const s = SECCION[rol];
      const d = s.d * k;
      const b = s.b * k;
      if (s.tipo === 'B') {
        const g = new T.BoxGeometry(b, d, 1);
        g.translate(0, 0, 0.5);
        return g;
      }
      const tf = s.tf * k;
      const tw = s.tw * k;
      const hb = b / 2;
      const hd = d / 2;
      const hw = tw / 2;
      const sh = new T.Shape();
      sh.moveTo(-hb, -hd);
      sh.lineTo(hb, -hd);
      sh.lineTo(hb, -hd + tf);
      sh.lineTo(hw, -hd + tf);
      sh.lineTo(hw, hd - tf);
      sh.lineTo(hb, hd - tf);
      sh.lineTo(hb, hd);
      sh.lineTo(-hb, hd);
      sh.lineTo(-hb, hd - tf);
      sh.lineTo(-hw, hd - tf);
      sh.lineTo(-hw, -hd + tf);
      sh.lineTo(-hb, -hd + tf);
      sh.closePath();
      return new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false });
    }

    _limpiar() {
      const self = this;
      this.grupos.forEach(function (g) {
        self.giro.remove(g.malla);
        g.malla.geometry.dispose();
        g.malla.dispose();
      });
      this.grupos = [];
      this._quitarSuelo();
    }

    _quitarSuelo() {
      if (!this.suelo) return;
      this.scene.remove(this.suelo);
      this.suelo.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
      this.suelo = null;
    }

    cargar(modelo) {
      if (!this.listo) { this.pend = modelo; return; }
      const T = this.T;
      this._limpiar();
      if (!modelo || !modelo.barras || !modelo.nudos || !modelo.barras.length) return;
      const porId = {};
      modelo.nudos.forEach(function (n) { porId[n.id] = n; });
      const caja = new T.Box3();
      const listas = {};
      modelo.barras.forEach(function (b) {
        const a = porId[b.ni];
        const c = porId[b.nj];
        if (!a || !c || !SECCION[b.rol]) return;
        let pa = new T.Vector3(a.x, a.z, -a.y);
        let pc = new T.Vector3(c.x, c.z, -c.y);
        if (pc.y < pa.y - 1e-6) { const t = pa; pa = pc; pc = t; }
        caja.expandByPoint(pa);
        caja.expandByPoint(pc);
        (listas[b.rol] = listas[b.rol] || []).push({ pa, pc });
      });
      const centro = caja.getCenter(new T.Vector3());
      const tam = caja.getSize(new T.Vector3());
      this.centro = centro;
      const radio = Math.max(Math.hypot(tam.x, tam.z) / 2, 1);
      const alto = Math.max(tam.y, 1);
      const k = Math.max(0.7, Math.min(2.2, radio / 14)) * 2.2;
      this.radio = radio;
      this.alto = alto;
      this.esquinas = [];
      for (let ix = -1; ix <= 1; ix += 2) for (let iy = 0; iy <= 1; iy++) for (let iz = -1; iz <= 1; iz += 2) this.esquinas.push(new T.Vector3(ix * tam.x / 2, iy * tam.y, iz * tam.z / 2));

      const q = new T.Quaternion();
      const m4 = new T.Matrix4();
      const ex = new T.Vector3();
      const ey = new T.Vector3();
      const ez = new T.Vector3();
      const arriba = new T.Vector3(0, 1, 0);
      const lateral = new T.Vector3(1, 0, 0);
      const self = this;
      const colores = this._colores();

      Object.keys(listas).forEach(function (rol) {
        const items = listas[rol];
        const malla = new T.InstancedMesh(self._geometria(rol, k), self._material(rol), items.length);
        malla.castShadow = true;
        malla.receiveShadow = true;
        malla.frustumCulled = false;
        const datos = items.map(function (it) {
          ez.subVectors(it.pc, it.pa);
          const L = Math.max(ez.length(), 1e-4);
          ez.divideScalar(L);
          const ref = Math.abs(ez.y) > 0.95 ? lateral : arriba;
          ey.copy(ref).addScaledVector(ez, -ref.dot(ez)).normalize();
          ex.crossVectors(ey, ez);
          m4.makeBasis(ex, ey, ez);
          const quat = new T.Quaternion().setFromRotationMatrix(m4);
          return { pos: it.pa.clone().sub(centro).setY(it.pa.y - caja.min.y), quat, L };
        });
        malla.setColorAt(0, colores[rol]);
        for (let i = 0; i < items.length; i++) malla.setColorAt(i, colores[rol]);
        malla.instanceColor.needsUpdate = true;
        self.giro.add(malla);
        self.grupos.push({ rol, malla, datos });
      });

      this.sol.target.position.set(0, alto * 0.2, 0);
      this.contorno.color.copy(this._colores().contorno);
      this._sol(0);
      const sc = this.sol.shadow.camera;
      const ext = radio * 2;
      sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
      sc.near = 0.5; sc.far = radio * 8;
      sc.updateProjectionMatrix();
      this.sol.shadow.needsUpdate = true;

      this.scene.fog = null;
      this._encuadre();
      this.montaje = 0;
      this.montado = false;
      this.t = 0;
      this.previo = 0;
      this._aplicarMontaje(this.reducido ? 99 : 0);
      this._tamano();
      this.pedir();
    }

    _sol(t) {
      const R = this.radio;
      const a = 1.15 + Math.sin(t * 0.1) * 0.12;
      const e = 0.5 + Math.sin(t * 0.08 + 1) * 0.04;
      this.sol.position.set(Math.sin(a) * Math.cos(e) * R * 3, Math.sin(e) * R * 3, Math.cos(a) * Math.cos(e) * R * 3);
      this.contorno.position.set(-R * 2, R * 1.4, -R * 2.2);
    }

    _aplicarMontaje(seg) {
      const T = this.T;
      const m = this._m4 || (this._m4 = new T.Matrix4());
      const esc = this._esc || (this._esc = new T.Vector3());
      let todo = true;
      this.grupos.forEach(function (g) {
        const e = ETAPA[g.rol];
        for (let i = 0; i < g.datos.length; i++) {
          const d = g.datos[i];
          const k = acotar((seg - (e.t0 + i * e.paso)) / e.dur);
          if (k < 1) todo = false;
          esc.set(1, 1, Math.max(d.L * suave(k), 1e-4));
          m.compose(d.pos, d.quat, esc);
          g.malla.setMatrixAt(i, m);
        }
        g.malla.instanceMatrix.needsUpdate = true;
      });
      this.montado = todo;
    }

    _tamano() {
      if (!this.listo) return;
      const w = this.cont.clientWidth;
      const h = this.cont.clientHeight;
      if (!w || !h) return;
      this._w = w;
      this._h = h;
      this.renderer.setSize(w, h, false);
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.camera.aspect = w / h;
      const movil = w < 760;
      this.camera.fov = movil ? 64 : 54;
      this.camera.updateProjectionMatrix();
      this._encuadre();
      this.pedir();
    }

    _posicion(az, dist) {
      const o = this.objetivo;
      const alt = Math.max(0.6, this.alto * 0.12);
      this.camera.position.set(o.x + dist * Math.sin(az), alt, o.z + dist * Math.cos(az));
      this.camera.lookAt(o);
    }

    _caja(az, dist) {
      this._posicion(az, dist);
      this.camera.updateMatrixWorld(true);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const v = this._v || (this._v = new this.T.Vector3());
      for (let i = 0; i < this.esquinas.length; i++) {
        v.copy(this.esquinas[i]).project(this.camera);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      return { x0, x1, y0, y1 };
    }

    _encuadre() {
      if (!this.radio || !this.esquinas) return;
      const w = this._w;
      const h = this._h;
      const movil = w < 760;
      this.objetivo = new this.T.Vector3(0, this.alto * 0.5, 0);
      this.camera.clearViewOffset();
      this.camera.updateProjectionMatrix();
      const maxW = movil ? 2.2 : 2.3;
      const maxH = movil ? 1.7 : 2.05;
      const azs = [0.1, 0.5, 0.9];
      const self = this;
      let dist = 0;
      let cx = 0;
      let cy = 0;
      azs.forEach(function (az) {
        let lo = self.radio * 0.6;
        let hi = self.radio * 14;
        for (let k = 0; k < 18; k++) {
          const m = (lo + hi) / 2;
          const b = self._caja(az, m);
          if (b.x1 - b.x0 > maxW || b.y1 - b.y0 > maxH) lo = m; else hi = m;
        }
        if (hi > dist) dist = hi;
      });
      const b = this._caja(0.5, dist);
      cx = (b.x0 + b.x1) / 2;
      cy = (b.y0 + b.y1) / 2;
      this.dist = dist;
      const ox = -(0 - cx) * w / 2;
      const oy = (-0.02 - cy) * h / 2;
      this.camera.setViewOffset(w, h, ox, oy, w, h);
      this.camera.updateProjectionMatrix();
    }

    pedir() {
      if (this.raf || !this.listo || !this.visible || document.hidden) return;
      this.raf = requestAnimationFrame(this._bucle);
    }

    _bucle(ts) {
      this.raf = 0;
      if (!this.listo || !this.visible || document.hidden) return;
      const dt = this.previo ? Math.min((ts - this.previo) / 1000, 0.05) : 0;
      this.previo = ts;
      if (!this.reducido) {
        this.t += dt;
        if (!this.montado) this._aplicarMontaje(this.t);
        this.px += (this.mx - this.px) * 0.06;
        this.py += (this.my - this.py) * 0.06;
      }
      this._dibujar();
      if (!this.reducido) this.pedir();
    }

    _dibujar() {
      if (!this.radio || !this.objetivo) { this.renderer.render(this.scene, this.camera); return; }
      const f = this.reducido ? 1 : suave(acotar(this.t / 5));
      const dist = this.dist * (1.1 - 0.1 * f);
      const az = 0.5 + Math.sin(this.t * 0.07) * 0.4 + this.px * 0.18;
      this._posicion(az, dist);
      this._sol(this.reducido ? 0 : this.t);
      this.renderer.render(this.scene, this.camera);
    }

    refrescar() {
      if (!this.listo) return;
      const colores = this._colores();
      if (this.contorno) this.contorno.color.copy(colores.contorno);
      this.grupos.forEach(function (g) {
        for (let i = 0; i < g.datos.length; i++) g.malla.setColorAt(i, colores[g.rol]);
        g.malla.instanceColor.needsUpdate = true;
      });
      this.previo = 0;
      this.pedir();
      if (this.reducido) this._dibujar();
    }
  }

  function crear(cont, op) { return new Hero(cont, op); }

  UI.hero = { crear };
})(window);
