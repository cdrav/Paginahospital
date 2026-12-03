// js/cabecera.js — Encabezado: marca la página activa en el menú y abre/cierra el buscador de
// escritorio (la lupa). En local el encabezado llega después por fetch (layout.js), por eso se
// espera a que exista.
(function () {
  'use strict';

  // "/", "/index.html" y "/carpeta/" se comparan igual
  function normalizar(ruta) {
    let r = decodeURIComponent(ruta).toLowerCase().replace(/\/index\.html$/, '/');
    if (r.length > 1) r = r.replace(/\/$/, '');
    return r || '/';
  }

  function marcarActiva(nav) {
    const actual = normalizar(location.pathname);
    // Las páginas de participa/ cuelgan de "Participa"
    const equivalente = actual.startsWith('/participa/') ? '/participa.html' : actual;
    nav.querySelectorAll('.nav-link[href], .dropdown-item[href]').forEach(enlace => {
      const destino = enlace.getAttribute('href');
      if (!destino || destino === '#') return;
      const coincide = normalizar(new URL(destino, location.origin).pathname) === equivalente;
      enlace.classList.toggle('active', coincide);
      if (coincide) {
        enlace.setAttribute('aria-current', 'page');
        enlace.closest('.dropdown')?.querySelector('.dropdown-toggle')?.classList.add('active');
      } else {
        enlace.removeAttribute('aria-current');
      }
    });
  }

  function iniciarBuscador(nav) {
    const lupa = nav.querySelector('.cabecera-lupa');
    const panel = nav.querySelector('#cabecera-busqueda');
    if (!lupa || !panel) return;
    const alternar = abrir => {
      panel.hidden = !abrir;
      lupa.setAttribute('aria-expanded', String(abrir));
      lupa.setAttribute('aria-label', abrir ? 'Cerrar el buscador' : 'Abrir el buscador');
      lupa.querySelector('i').className = 'bi ' + (abrir ? 'bi-x-lg' : 'bi-search');
      if (abrir) panel.querySelector('input')?.focus();
    };
    lupa.addEventListener('click', () => alternar(panel.hidden));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !panel.hidden) { alternar(false); lupa.focus(); }
    });
    document.addEventListener('click', e => {
      if (!panel.hidden && !e.target.closest('#cabecera-busqueda, .cabecera-lupa')) alternar(false);
    });
  }

  function iniciar() {
    const nav = document.querySelector('nav.cabecera');
    if (!nav || nav.dataset.listo) return !!nav;
    nav.dataset.listo = '1';
    marcarActiva(nav);
    iniciarBuscador(nav);
    // Sombra un poco más marcada al bajar por la página
    const sombra = () => nav.classList.toggle('scrolled', window.scrollY > 8);
    window.addEventListener('scroll', sombra, { passive: true });
    sombra();
    return true;
  }

  if (!iniciar()) document.addEventListener('partialsLoaded', iniciar);
  document.addEventListener('DOMContentLoaded', iniciar);
})();
