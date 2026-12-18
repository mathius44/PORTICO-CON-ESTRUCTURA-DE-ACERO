# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [1.0.0] - 2026-12-17

### Añadido
- Aplicación web estática para el diseño de naves y pórticos de acero, sin dependencias de servidor.
- Motor de cálculo en JavaScript equivalente al programa `PORTICO3D.lsp` de AutoCAD: validación, geometría, análisis matricial de pórtico plano, verificación AISC 360-22 (LRFD), servicio, sismo estático E.030 y autodimensionado.
- Visor 3D con Three.js, tabla de barras, metrado por perfil y diagramas de momento, cortante y axial con envolvente.
- Exportación a CSV, memoria TXT y PDF con el mismo formato del programa de AutoCAD.
- Portada con render 3D en contrapicado, cuatro paletas de color y página de documentación con las fórmulas implementadas.
- Suite de 90 pruebas (`npm test`) que reproduce los resultados del caso NAVE-3D-01.
- Programa de AutoCAD (`autocad/PORTICO3D.lsp` y `PORTICO3D.dcl`) incluido en el repositorio.
