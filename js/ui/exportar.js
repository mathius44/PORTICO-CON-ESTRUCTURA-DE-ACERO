(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;
  const el = U.el;

  const URL_JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
  const URL_AUTOTABLE = 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js';

  let cb = null;
  let construido = false;

  function rgb(hex) {
    const h = String(hex || '#000000').replace('#', '');
    const n = h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h;
    return [parseInt(n.slice(0, 2), 16) || 0, parseInt(n.slice(2, 4), 16) || 0, parseInt(n.slice(4, 6), 16) || 0];
  }

  function mezcla(a, b, t) {
    return a.map(function (v, i) { return Math.round(v * (1 - t) + b[i] * t); });
  }

  function limpio(t) {
    return String(t == null ? '' : t)
      .replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/→/g, '->').replace(/[—–]/g, '-')
      .replace(/Δ/g, 'D').replace(/φ/g, 'phi').replace(/λ/g, 'lambda').replace(/√/g, 'raiz')
      .replace(/[^\x00-\xFF]/g, '');
  }

  function textoSeguro(t) { return limpio(t); }

  async function generarPdf(res, params) {
    await U.cargarScript(URL_JSPDF);
    await U.cargarScript(URL_AUTOTABLE);
    const jsPDF = root.jspdf.jsPDF;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const memo = root.P3D.memoria(res, params);

    const tinta = rgb(U.colorVar('--tinta'));
    const prim = rgb(U.colorVar('--primario'));
    const acento = rgb(U.colorVar('--acento'));
    const tinte = rgb(U.colorVar('--tinte'));
    const claro = mezcla(tinte, [255, 255, 255], 0.7);
    const gris = mezcla(tinta, [255, 255, 255], 0.45);

    const PW = 210;
    const PH = 297;
    const M = 18;
    const ancho = PW - 2 * M;
    let y = 0;
    const nombre = limpio(params.nombre || 'Proyecto');
    const fecha = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });

    doc.setFillColor(prim[0], prim[1], prim[2]);
    doc.rect(0, 0, PW, 9, 'F');
    doc.setFillColor(acento[0], acento[1], acento[2]);
    doc.rect(0, 9, PW, 1.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(gris[0], gris[1], gris[2]);
    doc.text('MEMORIA DE CÁLCULO', M, 34);
    doc.setFontSize(46);
    doc.setTextColor(tinta[0], tinta[1], tinta[2]);
    doc.text('PORTICO', M, 56);
    const wP = doc.getTextWidth('PORTICO');
    doc.setTextColor(acento[0], acento[1], acento[2]);
    doc.text('3D', M + wP + 1, 56);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(18);
    doc.setTextColor(prim[0], prim[1], prim[2]);
    doc.text('diseño de naves y pórticos de acero', M, 67);

    doc.setDrawColor(tinta[0], tinta[1], tinta[2]);
    doc.setLineWidth(0.3);
    doc.line(M, 76, PW - M, 76);

    const tipoTxt = res.tipo === 'edificio' ? 'Edificio aporticado multinivel' : 'Nave industrial a dos aguas';
    const filasDatos = [
      ['Proyecto', nombre],
      ['Proyectista', limpio(params.autor || '-')],
      ['Tipología', tipoTxt + (res.predimensionamiento ? ' (predimensionamiento)' : '')],
      ['Fecha', fecha],
      ['Normas', 'AISC 360-22 LRFD, E.090, E.030']
    ];
    doc.autoTable({
      startY: 84, margin: { left: M, right: M }, theme: 'plain', body: filasDatos.map(function (f) { return f.map(textoSeguro); }),
      styles: { font: 'helvetica', fontSize: 10, cellPadding: { top: 2.2, bottom: 2.2, left: 0, right: 3 }, textColor: tinta },
      columnStyles: { 0: { cellWidth: 34, fontStyle: 'bold', textColor: gris }, 1: { fontStyle: 'normal' } },
      didDrawCell: function (d) {
        if (d.section === 'body' && d.column.index === 1) {
          doc.setDrawColor(230, 230, 230);
          doc.setLineWidth(0.1);
          doc.line(M, d.cell.y + d.cell.height, PW - M, d.cell.y + d.cell.height);
        }
      }
    });
    y = doc.lastAutoTable.finalY + 10;

    const r = res.resumen;
    const tarjetas = [
      ['PESO TOTAL', U.num(r.peso_t, 2) + ' t'],
      ['BARRAS', String(r.nBarras)],
      ['U MÁXIMA', U.num(r.ratioMax, 3)],
      ['RESISTENCIA', r.cumpleResistencia ? 'Cumple' : 'No cumple'],
      ['SERVICIO', r.cumpleServicio == null ? 'No evaluado' : r.cumpleServicio ? 'Cumple' : 'No cumple']
    ];
    const cw = (ancho - 4 * 3) / 5;
    tarjetas.forEach(function (t, i) {
      const x = M + i * (cw + 3);
      doc.setFillColor(claro[0], claro[1], claro[2]);
      doc.rect(x, y, cw, 22, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(gris[0], gris[1], gris[2]);
      doc.text(t[0], x + 3, y + 7);
      doc.setFontSize(12);
      const mal = t[1] === 'No cumple';
      doc.setTextColor(mal ? 201 : tinta[0], mal ? 47 : tinta[1], mal ? 40 : tinta[2]);
      doc.text(t[1], x + 3, y + 16);
    });
    y += 30;

    let captura = null;
    try { captura = UI.resultados.captura(res); } catch (e) { captura = null; }
    if (captura && captura.url) {
      const alto = Math.min(100, (ancho * captura.alto) / captura.ancho);
      const anch = (alto * captura.ancho) / captura.alto;
      try { doc.addImage(captura.url, 'PNG', M + (ancho - anch) / 2, y, anch, alto); } catch (e) {}
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(gris[0], gris[1], gris[2]);
    const aviso = doc.splitTextToSize('Resultados de predimensionamiento: requieren revisión profesional independiente antes de su uso en obra.', ancho);
    doc.text(aviso, M, PH - 22);
    doc.text('Universidad Nacional del Santa  |  Programación Aplicada', M, PH - 14);

    doc.addPage();
    y = M + 4;

    function salto(h) {
      if (y + h > PH - 20) { doc.addPage(); y = M + 4; }
    }

    memo.secciones.forEach(function (sec) {
      salto(22);
      doc.setFillColor(acento[0], acento[1], acento[2]);
      doc.rect(M, y - 4.5, 1.6, 6.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(tinta[0], tinta[1], tinta[2]);
      doc.text(textoSeguro(sec.titulo), M + 4.5, y);
      y += 7;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(60, 60, 70);
      (sec.parrafos || []).forEach(function (p) {
        const lineas = doc.splitTextToSize(textoSeguro(p), ancho);
        salto(lineas.length * 4.6 + 2);
        doc.text(lineas, M, y);
        y += lineas.length * 4.6 + 1.5;
      });
      (sec.tablas || []).forEach(function (t) {
        salto(24);
        doc.autoTable({
          startY: y, margin: { left: M, right: M, bottom: 20 }, theme: 'grid',
          head: [t.columnas.map(textoSeguro)],
          body: t.filas.map(function (f) { return f.map(function (c) { return textoSeguro(typeof c === 'number' ? U.num(c, 3) : c); }); }),
          styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, lineColor: [225, 225, 230], lineWidth: 0.1, textColor: [40, 40, 50] },
          headStyles: { fillColor: prim, textColor: [255, 255, 255], fontStyle: 'bold' },
          alternateRowStyles: { fillColor: claro }
        });
        y = doc.lastAutoTable.finalY + 6;
      });
      y += 4;
    });

    const total = doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(gris[0], gris[1], gris[2]);
      if (i > 1) {
        doc.setDrawColor(225, 225, 230);
        doc.setLineWidth(0.1);
        doc.line(M, PH - 14, PW - M, PH - 14);
        doc.text('PORTICO3D Web  |  ' + nombre, M, PH - 9);
        doc.text('Página ' + i + ' de ' + total, PW - M, PH - 9, { align: 'right' });
      }
    }
    return doc;
  }

  function accion(btn, fn) {
    btn.addEventListener('click', async function () {
      if (btn.disabled) return;
      const original = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = 'Preparando…';
      try { await fn(); } catch (e) {
        U.toast(e && e.message ? e.message : 'No se pudo completar la exportación.', 'mal');
      }
      btn.disabled = false;
      btn.innerHTML = original;
    });
  }

  function boton(texto, icono, claro) {
    return el('button', { type: 'button', clase: 'btn' + (claro ? ' btn-claro' : '') }, U.icono(icono), texto);
  }

  function enlace(texto, href, nombre) {
    return el('a', { clase: 'btn btn-claro btn-chico', href, download: nombre }, U.icono('descarga'), texto);
  }

  function construir() {
    const cont = document.getElementById('exp-contenido');
    cont.textContent = '';

    const bPdf = boton('Descargar PDF', 'pdf');
    accion(bPdf, async function () {
      const ctx = cb.contexto();
      if (!ctx) return;
      const doc = await generarPdf(ctx.resultado, ctx.params);
      doc.save(U.nombreArchivo(ctx.params.nombre) + '_memoria.pdf');
      U.toast('Memoria de cálculo generada.', 'ok');
    });

    const bCsv = boton('Descargar CSV', 'tabla');
    accion(bCsv, async function () {
      const ctx = cb.contexto();
      if (!ctx) return;
      U.descargar(U.nombreArchivo(ctx.params.nombre) + '_P3D.csv', root.P3D.csv(ctx.resultado, ctx.params), 'text/csv;charset=utf-8');
    });

    const bTxt = boton('Memoria en TXT', 'tabla', true);
    accion(bTxt, async function () {
      const ctx = cb.contexto();
      if (!ctx) return;
      U.descargar(U.nombreArchivo(ctx.params.nombre) + '_P3D_memoria.txt', root.P3D.memoriaTexto(ctx.resultado), 'text/plain;charset=utf-8');
    });

    const bGuardar = boton('Guardar proyecto', 'guardar');
    bGuardar.addEventListener('click', function () {
      const p = cb.params();
      const datos = { aplicacion: 'PORTICO3D Web', version: 1, fecha: new Date().toISOString(), params: p };
      U.descargar(U.nombreArchivo(p.nombre) + '.p3d.json', JSON.stringify(datos, null, 2), 'application/json');
    });

    const entrada = el('input', { type: 'file', accept: '.json,application/json', hidden: true, id: 'exp-archivo' });
    entrada.addEventListener('change', function () {
      const f = entrada.files && entrada.files[0];
      if (!f) return;
      const lector = new FileReader();
      lector.onload = function () {
        try {
          const obj = JSON.parse(lector.result);
          cb.cargarProyecto(obj);
        } catch (e) {
          U.toast('El archivo no es un proyecto válido de PORTICO3D.', 'mal');
        }
        entrada.value = '';
      };
      lector.readAsText(f);
    });
    const bCargar = boton('Cargar proyecto', 'subir', true);
    bCargar.addEventListener('click', function () { entrada.click(); });

    const tarjeta = function (tag, titulo, texto, botones, extra) {
      return el('div', { clase: 'tarjeta exp-card rev' + (extra ? ' ' + extra : '') },
        el('span', { clase: 'tag' }, tag), el('h3', null, titulo), el('p', null, texto),
        el('div', { clase: 'descargas' }, botones));
    };

    cont.appendChild(el('div', { clase: 'exp-grid' },
      tarjeta('PDF', 'Memoria de cálculo', 'Portada con los datos del proyecto, resumen, tablas por rol, servicio, sismo y avisos, con la paleta activa.', [bPdf]),
      tarjeta('CSV', 'Tabla de barras', 'Una fila por barra con coordenadas, longitud, peso, utilización, combinación y estado. Mismo formato que el programa de AutoCAD.', [bCsv, bTxt]),
      tarjeta('JSON', 'Proyecto', 'Guarda los datos de entrada en un archivo y vuelve a cargarlos cuando quieras seguir trabajando.', [bGuardar, bCargar, entrada]),
      el('div', { clase: 'tarjeta exp-card ancha rev' },
        el('span', { clase: 'tag' }, 'AUTOCAD'), el('h3', null, 'Dibujar en AutoCAD'),
        el('p', null, 'El programa original en AutoLISP genera la estructura en 3D con sólidos, capas, cotas y cuadro de metrado, con el mismo cálculo que esta web.'),
        el('div', { clase: 'descargas' },
          enlace('PORTICO3D.lsp', 'autocad/PORTICO3D.lsp', 'PORTICO3D.lsp'),
          enlace('PORTICO3D.dcl', 'autocad/PORTICO3D.dcl', 'PORTICO3D.dcl'),
          enlace('LEEME.txt', 'autocad/LEEME.txt', 'LEEME.txt')),
        el('ol', { clase: 'pasos-cad' },
          el('li', null, el('span', null, 'Guarda ', el('code', null, 'PORTICO3D.lsp'), ' y ', el('code', null, 'PORTICO3D.dcl'), ' juntos en una misma carpeta, por ejemplo ', el('code', null, 'C:\\PORTICO3D'), '.')),
          el('li', null, el('span', null, 'En AutoCAD agrega esa carpeta a las rutas de soporte y a las ubicaciones de confianza (', el('code', null, 'OPTIONS'), ').')),
          el('li', null, el('span', null, 'Escribe ', el('code', null, 'APPLOAD'), ', elige ', el('code', null, 'PORTICO3D.lsp'), ' y pulsa Cargar.')),
          el('li', null, el('span', null, 'Ejecuta el comando ', el('code', null, 'PORTICO3D'), ' e ingresa los mismos datos que en la web. ', el('code', null, 'P3DDEMO'), ' dibuja el caso de ejemplo.'))))));
    UI.router.observarRev(cont);
    construido = true;
  }

  function init(callbacks) { cb = callbacks; }

  function mostrar() {
    if (!construido) construir();
  }

  UI.exportar = { init, mostrar, generarPdf };
})(window);
