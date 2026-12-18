<div align="center">

<img src="assets/capturas/portada.jpg" alt="PORTICO3D: render 3D de una nave de acero" width="100%">

# PORTICO3D Web

**Diseño de naves y pórticos de acero en el navegador.** Modela, verifica con AISC 360-22 y E.030, y exporta el resultado, sin instalar nada.

[![Demo](https://img.shields.io/badge/demo-GitHub%20Pages-1f6feb?logo=github)](https://mathius44.github.io/PORTICO-CON-ESTRUCTURA-DE-ACERO/)
[![Tests](https://github.com/mathius44/PORTICO-CON-ESTRUCTURA-DE-ACERO/actions/workflows/tests.yml/badge.svg)](https://github.com/mathius44/PORTICO-CON-ESTRUCTURA-DE-ACERO/actions/workflows/tests.yml)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-green.svg)](LICENSE)
[![AISC 360-22](https://img.shields.io/badge/AISC-360--22%20LRFD-5b6b8c)](docs/teoria.md)
[![E.030 / E.090](https://img.shields.io/badge/Norma%20peruana-E.030%20%C2%B7%20E.090-b5472f)](docs/teoria.md)

**[Abrir la demo](https://mathius44.github.io/PORTICO-CON-ESTRUCTURA-DE-ACERO/)**

</div>

---

## Qué es

PORTICO3D calcula, verifica y dibuja naves industriales a dos aguas hechas con perfiles de acero laminado. A partir de unos pocos datos (luces, número de pórticos, altura, pendiente, perfiles, cargas y zona sísmica) genera el modelo 3D completo, analiza el pórtico plano tipo por rigidez directa y comprueba cada barra contra AISC 360-22 (LRFD).

Es la versión web del programa `PORTICO3D.lsp` para AutoCAD. El motor de cálculo se reescribió en JavaScript y reproduce los resultados del programa original: la suite de pruebas compara 90 valores contra el caso de estudio NAVE-3D-01.

Es una aplicación estática. No hay servidor ni base de datos: todo el cálculo ocurre en el navegador.

## Características

- **Formulario con validación en vivo** de las reglas R-01 a R-24, con ayudas por campo y ejemplo cargado.
- **Visor 3D interactivo** (Three.js) con color por utilización, selección de barras y modelo que se actualiza mientras se escribe.
- **Análisis matricial** de pórtico plano con tres grados de libertad por nudo y envolvente de seis combinaciones LRFD.
- **Verificación AISC 360-22** por barra: tracción, compresión, flexión, cortante e interacción H1-1.
- **Servicio y sismo**: flecha de cumbrera, deriva lateral y cortante basal con la norma E.030.
- **Autodimensionado** que sube de perfil hasta cumplir resistencia y servicio (máximo 8 iteraciones).
- **Diagramas M, V y N** con envolvente máxima y mínima, etiquetas de valores clave y lectura por cursor.
- **Metrado por perfil** con cantidades, longitudes, pesos y reparto porcentual.
- **Exportación** a CSV, memoria TXT y PDF, en el mismo formato del programa de AutoCAD.
- **Cuatro paletas de color**, adaptable a móvil y con soporte de movimiento reducido.
- **Versión para AutoCAD** incluida en `autocad/`.

## Capturas

<table>
  <tr>
    <td width="50%"><img src="assets/capturas/disenar.jpg" alt="Formulario de diseño y visor 3D"><br><sub>Diseñar: formulario y visor 3D</sub></td>
    <td width="50%"><img src="assets/capturas/resultados-diagrama.jpg" alt="Diagrama de momento flector"><br><sub>Resultados: diagrama de momento flector</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="assets/capturas/como-calcula.jpg" alt="Página de documentación"><br><sub>¿Cómo calcula?: flujo y fórmulas implementadas</sub></td>
  </tr>
</table>

## Cómo usar

### En la web

1. Abre la [demo](https://mathius44.github.io/PORTICO-CON-ESTRUCTURA-DE-ACERO/) o sirve la carpeta localmente:

   ```bash
   python -m http.server 8080
   ```

   y entra a `http://localhost:8080`. Three.js se carga por CDN, así que hace falta conexión a internet.

2. En **Diseñar**, pulsa *Cargar ejemplo NAVE-3D-01* o escribe tus datos en las tres pestañas: proyecto y materiales, geometría, cargas y sismo.
3. Pulsa **Calcular**, o **Autodimensionar** para que el programa ajuste los perfiles.
4. Revisa **Resultados**: utilización por barra, servicio, sismo, diagramas y metrado.
5. En **Exportar** descarga el CSV, la memoria TXT o el PDF.

### En AutoCAD

El mismo cálculo está disponible como programa AutoLISP con interfaz DCL.

1. Copia `autocad/PORTICO3D.lsp` y `autocad/PORTICO3D.dcl` en una misma carpeta, por ejemplo `C:\PORTICO3D`.
2. Agrégala a la ruta de búsqueda de archivos de soporte y a las ubicaciones de confianza (`OPTIONS`).
3. Ejecuta `APPLOAD`, selecciona `PORTICO3D.lsp` y pulsa *Cargar*.
4. Escribe `PORTICO3D` para abrir la interfaz. Otros comandos: `P3DR`, `P3DINFO`, `P3DBORRAR`, `P3DDEMO`.

Más detalles en [`autocad/LEEME.txt`](autocad/LEEME.txt).

## Cómo calcula

Resumen del flujo:

1. Validación de datos de entrada (reglas R-01 a R-24).
2. Construcción de nudos, barras y cubierta (pilares, vigas, correas, amarres, arriostres, tensores y hastiales).
3. Cargas permanente D, viva L, viento W y sismo E sobre el pórtico plano tipo.
4. Análisis por rigidez directa, elástico lineal, con barras de Euler-Bernoulli.
5. Seis combinaciones LRFD y envolvente por barra en 11 estaciones.
6. Verificación AISC 360-22 y estados límite de servicio.
7. Autodimensionado opcional.

Las ecuaciones completas, con sus fuentes en el código, están en [`docs/teoria.md`](docs/teoria.md) y también en la pestaña *¿Cómo calcula?* de la aplicación.

## Verificación

El motor está en `js/engine/` y se prueba con 90 verificaciones que comparan el resultado web con el del programa de AutoCAD sobre el caso NAVE-3D-01 (134 barras, 182 nudos): geometría, pesos, utilizaciones por rol, flechas, deriva, cortante basal y formato de los archivos exportados.

```bash
npm test
```

```
PASS  90 verificaciones correctas, 0 fallidas
```

La prueba corre también en cada push mediante GitHub Actions. Solo requiere Node.js 20.

## Estructura del repositorio

```
portico3d/
├── index.html              Aplicación de una sola página con rutas por hash
├── css/                    Paletas, estilos base y estilos de cada vista
├── js/
│   ├── engine/             Motor de cálculo (datos, validación, geometría, matriz, análisis, diseño, exportación)
│   └── ui/                 Interfaz (router, formulario, visores 3D, gráficos, resultados, exportar, docs)
├── autocad/                Programa original: PORTICO3D.lsp, PORTICO3D.dcl y LEEME.txt
├── examples/               Caso NAVE-3D-01: CSV y memoria generados por AutoCAD
├── docs/teoria.md          Fundamento teórico y fórmulas
├── tests/run.js            90 pruebas del motor
├── assets/                 Iconos y capturas
└── .github/                Flujo de pruebas y plantillas de issues
```

## Limitaciones

Es una herramienta de predimensionamiento. Sus resultados requieren revisión profesional independiente antes de usarse en obra.

- E.030: el factor de amplificación C es fijo (2.5); no se calcula con el periodo, no se verifica el mínimo ZUCS/R, ni hay factores de irregularidad ni Rx y Ry distintos.
- El peso sísmico es D + 0.25 L fijo.
- Flexión con Cb = 1.0 y cortante sin factor de reducción.
- Análisis lineal de primer orden: sin P-Delta, B1/B2 ni imperfecciones.
- El factor K de los pilares es un dato de entrada.
- Viento con coeficientes fijos (0.8, 0.5 y 0.7), sin la tabla de E.020.
- Edificio multinivel: utilizaciones heurísticas por áreas tributarias, sin análisis matricial, sin sismo y sin servicio.

## Créditos académicos

Proyecto desarrollado por **Mathius Nicolás Barrionuevo Ubillus** para el curso de **Programación Aplicada** de la **Universidad Nacional del Santa**, bajo la guía del docente **Carlos Alfredo Mendoza Corpus**.

## Licencia

Distribuido bajo licencia MIT. Consulta el archivo [LICENSE](LICENSE).
