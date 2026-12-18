(function (root) {
  const UI = root.P3DUI;
  const U = UI.util;

  const paletas = [
    { id: 'oceano', nombre: 'Océano', colores: ['#1C1E3A', '#164B55', '#017A7B', '#45A994', '#FFFFD2'] },
    { id: 'acero', nombre: 'Acero', colores: ['#1C3A70', '#0F2B5B', '#9DC0D8', '#5481AF', '#E1EEF1'] },
    { id: 'magenta', nombre: 'Magenta', colores: ['#FF0055', '#D41B55', '#A72A65', '#761D4D', '#EEC4DB'] },
    { id: 'bosque', nombre: 'Bosque', colores: ['#002000', '#345500', '#77A80A', '#658C00', '#D5E4B6'] }
  ];

  function aplicar(id, emitir) {
    document.documentElement.setAttribute('data-paleta', id);
    document.querySelectorAll('.paleta-op').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.id === id ? 'true' : 'false');
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', U.colorVar('--primario') || '#1C3A70');
    if (emitir) U.bus.dispatchEvent(new CustomEvent('paleta', { detail: { id } }));
  }

  function init() {
    aplicar('oceano', false);
  }

  UI.paleta = { init, aplicar, paletas };
})(window);
