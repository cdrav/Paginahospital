// layout.js - Carga unificada de header y footer mediante contenedores por id
// Reemplaza el sistema antiguo basado en data-include/includes.js

(function () {
  "use strict";

  async function loadPartial(targetSelector, url) {
    const target = document.querySelector(targetSelector);
    if (!target) return Promise.resolve(); // Resuelve silenciosamente si el objetivo no existe
    // En el sitio publicado el parcial ya viene dentro del HTML (lo inserta
    // scripts/preparar-publicacion.js); en local se descarga como siempre.
    if (target.hasAttribute('data-parcial-incluido')) return Promise.resolve();
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${url}`);
      const html = await res.text();
      target.innerHTML = html;
      
      // Opcional: re-ejecutar scripts embebidos en el parcial, si existieran
      const scripts = target.querySelectorAll("script");
      scripts.forEach((oldScript) => {
        const s = document.createElement("script");
        // Copiar atributos (src, type, etc.)
        for (const attr of oldScript.attributes) {
          s.setAttribute(attr.name, attr.value);
        }
        // Si es inline
        if (!oldScript.src) {
          s.textContent = oldScript.textContent;
        }
        oldScript.replaceWith(s);
      });
    } catch (err) {
      console.error(`[layout] Error cargando parcial ${url}:`, err);
      // No rechazar la promesa, solo registrar el error
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    // Detección inteligente de la ruta base para evitar errores 404 en subdirectorios
    const getBasePath = () => {
      const path = window.location.pathname;
      if (path.includes('/Paginahospital/')) return '/Paginahospital/';
      return '/';
    };
    
    const basePath = getBasePath();
    const headerPromise = loadPartial("#header-placeholder", `${basePath}partials/header.html`);
    const footerPromise = loadPartial("#footer-placeholder", `${basePath}partials/footer.html`);

    // Esperar a que tanto el header como el footer se carguen
    await Promise.all([headerPromise, footerPromise]);

    // El acceso al Portal Institucional ya viene en partials/header.html (ícono junto a la lupa)

    // Despachar un evento personalizado para notificar a otros scripts que el layout está listo
    console.log('Parciales cargados, despachando evento.');
    document.dispatchEvent(new CustomEvent('partialsLoaded'));

    // Asistente virtual de preguntas frecuentes (js/asistente.js + data/faq.json).
    // No se muestra en el portal interno ni en las páginas de acceso de funcionarios.
    const pagina = window.location.pathname.split('/').pop() || 'index.html';
    const sinAsistente = /^(portal-|login-|estadisticas)/.test(pagina) || window.location.pathname.includes('/documentos/');
    if (!sinAsistente) {
      // Decoración de temporada (js/navidad.js decide si es época: 1 dic. – 6 ene.)
      const n = document.createElement('script');
      n.src = `${basePath}js/navidad.js?v=3`;
      n.defer = true;
      document.body.appendChild(n);

      const s = document.createElement('script');
      s.src = `${basePath}js/asistente.js?v=10`;
      s.defer = true;
      document.body.appendChild(s);
    }
  });
})();
