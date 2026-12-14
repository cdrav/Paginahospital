// js/noticias.js - Muestra las noticias a partir de data/noticias.json
//
// - Inicio (index.html): las marcadas con "inicio": true, de la más reciente a la más antigua
//   (máximo data-limite). La primera sale grande (portada) y las demás en una lista al lado;
//   cada una abre su noticia en noticias.html.
//   Las demás solo aparecen en noticias.html.
// - noticias.html: noticia destacada, todas las demás con filtros por categoría y paginación.
//
// Para publicar una noticia basta con agregarla en data/noticias.json (ver data/LEEME-noticias.md).

(function () {
  const URL_DATOS = '/data/noticias.json';
  const POR_PAGINA = 9;

  const CATEGORIAS = {
    convocatoria: { texto: 'Convocatoria', clase: 'news-tag-convocatoria', icono: 'bi-megaphone-fill' },
    evento: { texto: 'Evento', clase: 'news-tag-evento', icono: 'bi-calendar-event' },
    comunicado: { texto: 'Comunicado', clase: 'news-tag-comunicado', icono: 'bi-info-circle' },
    video: { texto: 'Video', clase: 'news-tag-video', icono: 'bi-play-btn-fill' }
  };

  let noticiasPorId = {};

  function esc(texto) {
    return String(texto ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatearFecha(iso) {
    const [a, m, d] = String(iso).split('-').map(Number);
    if (!a || !m || !d) return '';
    return new Date(a, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function esExterno(url) {
    return /^https?:\/\//i.test(url) || /\.pdf$/i.test(url);
  }

  // Solo http(s), rutas del sitio o anclas: bloquea javascript:, data:, vbscript:, etc.
  function urlSegura(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u) || u.startsWith('/') && !u.startsWith('//') || u.startsWith('#')) return u;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) return u; // ruta relativa sin esquema (documentos/x.pdf)
    return '';
  }

  // Las imágenes solo pueden venir del propio sitio o de i.ytimg.com (evita trackers externos)
  const RE_IMAGEN = /^(\/(?!\/)|https:\/\/i\.ytimg\.com\/)/i;
  function urlImagen(src) {
    const s = String(src || '').trim();
    return RE_IMAGEN.test(s) ? s : '';
  }

  async function cargarNoticias() {
    const res = await fetch(URL_DATOS, { cache: 'no-cache' });
    if (!res.ok) throw new Error('No se pudo cargar ' + URL_DATOS);
    const lista = await res.json();
    lista.sort((x, y) => String(y.fecha).localeCompare(String(x.fecha)));
    noticiasPorId = {};
    lista.forEach(n => { noticiasPorId[n.id] = n; });
    return lista;
  }

  // ---------- Plantillas ----------

  function badge(n, claro) {
    const cat = CATEGORIAS[n.categoria] || CATEGORIAS.comunicado;
    const clase = claro ? 'bg-light text-dark' : cat.clase;
    return `<span class="badge ${clase} news-tag">${esc(n.etiqueta || cat.texto)}</span>`;
  }

  function fecha(n, claseExtra) {
    return n.fecha ? `<time class="small ${claseExtra}" datetime="${esc(n.fecha)}">${esc(formatearFecha(n.fecha))}</time>` : '';
  }

  function acciones(n, claseBoton) {
    const botones = (n.enlaces || []).map(e => {
      const url = urlSegura(e.url);
      if (!url) return '';
      const destino = esExterno(url) ? ' target="_blank" rel="noopener"' : '';
      const icono = e.icono ? `<i class="bi ${esc(e.icono)} me-1"></i>` : '';
      return `<a href="${esc(url)}"${destino} class="btn ${claseBoton} btn-sm rounded-pill px-3">${icono}${esc(e.texto)}</a>`;
    }).filter(Boolean);
    if (n.galeria && n.galeria.length) {
      botones.push(`<button type="button" class="btn ${claseBoton} btn-sm rounded-pill px-3" data-noticia-galeria="${esc(n.id)}"><i class="bi bi-images me-1"></i>Ver galería</button>`);
    }
    if (n.detalle) {
      botones.push(`<button type="button" class="btn ${claseBoton} btn-sm rounded-pill px-3" data-noticia-detalle="${esc(n.id)}"><i class="bi bi-file-earmark-text me-1"></i>Ver detalles</button>`);
    }
    return botones.length ? `<div class="d-flex flex-wrap gap-2 mt-auto">${botones.join('')}</div>` : '';
  }

  // Al publicar, scripts/preparar-publicacion.js agrega "imagenTarjeta" (960 px) y "miniatura"
  // (240 px) a cada noticia con imagen. En local, sin ese paso, se usa la imagen original.
  const imgTarjeta = n => n.imagenTarjeta || n.imagen;
  const imgMini = n => n.miniatura || n.imagen;

  // "imagenCompleta": true en el JSON = pieza gráfica con texto (afiche, volante): se muestra
  // entera, sin recortar, sobre un fondo de color
  function completa(n) {
    return n.imagenCompleta ? ' noticia-img-completa' : '';
  }

  function media(n) {
    if (n.video) {
      return `<button type="button" class="noticia-video" data-youtube-id="${esc(n.video)}" aria-label="Reproducir video: ${esc(n.titulo)}">
          <img src="https://i.ytimg.com/vi/${esc(n.video)}/hqdefault.jpg" alt="" loading="lazy">
          <i class="bi bi-play-circle-fill" aria-hidden="true"></i>
        </button>`;
    }
    if (n.imagen) {
      return `<img src="${esc(urlImagen(imgTarjeta(n)))}" class="card-img-top${completa(n)}" alt="${esc(n.titulo)}" loading="lazy" decoding="async">`;
    }
    const cat = CATEGORIAS[n.categoria] || CATEGORIAS.comunicado;
    return `<div class="noticia-icono" aria-hidden="true"><i class="bi ${esc(n.icono || cat.icono)}"></i></div>`;
  }

  function tarjeta(n) {
    return `<div class="col-md-6 col-lg-4">
      <article class="card news-card h-100 shadow-sm border-0" id="noticia-${esc(n.id)}">
        ${media(n)}
        <div class="card-body d-flex flex-column">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            ${badge(n)}
            ${fecha(n, 'text-muted')}
          </div>
          <h3 class="h6 card-title fw-bold">${esc(n.titulo)}</h3>
          <p class="card-text text-muted small flex-grow-1">${esc(n.resumen)}</p>
          ${acciones(n, 'btn-outline-primary')}
        </div>
      </article>
    </div>`;
  }

  // Tarjeta horizontal para el inicio cuando hay pocas noticias marcadas
  function tarjetaAncha(n) {
    const imagen = n.imagen && !n.video
      ? `<img src="${esc(urlImagen(imgTarjeta(n)))}" class="noticia-ancha-img${completa(n)}" alt="${esc(n.titulo)}" loading="lazy" decoding="async">`
      : media(n);
    return `<div class="col-12">
      <article class="card news-card news-card-ancha shadow-sm border-0 overflow-hidden" id="noticia-${esc(n.id)}">
        <div class="row g-0 align-items-stretch">
          <div class="col-md-5">${imagen}</div>
          <div class="col-md-7">
            <div class="card-body d-flex flex-column h-100 p-4 p-lg-5">
              <div class="d-flex flex-wrap align-items-center gap-2 mb-2">${badge(n)} ${fecha(n, 'text-muted')}</div>
              <h3 class="h4 card-title fw-bold">${esc(n.titulo)}</h3>
              <p class="card-text text-muted mb-4">${esc(n.resumen)}</p>
              ${acciones(n, 'btn-outline-primary')}
            </div>
          </div>
        </div>
      </article>
    </div>`;
  }

  // Inicio: cada noticia abre su ficha en noticias.html (ahí están la galería, los detalles y los botones).
  // Si la noticia trae "leerCompleta" (p. ej. la publicación en Facebook), se lee allá.
  function enlaceNoticia(n) {
    return urlSegura(n.leerCompleta) || 'noticias.html#noticia-' + encodeURIComponent(n.id);
  }
  function destinoEnlace(n) {
    const lc = urlSegura(n.leerCompleta);
    return lc && esExterno(lc) ? ' target="_blank" rel="noopener"' : '';
  }
  const esFacebook = n => /facebook\.com|fb\.watch/i.test(n.leerCompleta || '');
  const esInstagram = n => /instagram\.com/i.test(n.leerCompleta || '');

  // Inicio: carrusel con las noticias destacadas (foto a un lado, texto en un panel de color).
  // Se cruzan con un fundido cada 6 s; se detiene con el puntero encima y si se pide reducir el movimiento.
  function carruselDestacadas(lista) {
    const id = 'noticiasDestacadas';
    const items = lista.map((n, i) => {
      const fotoSrc = urlImagen(n.imagenDestacada || imgTarjeta(n));
      const foto = fotoSrc
        ? `<img src="${esc(fotoSrc)}" alt=""${n.imagenCompleta ? ' class="noticia-img-completa"' : ''} decoding="async">` // sin lazy: en un carrusel oculto no cargaría hasta mostrarse
        : '';
      const fb = esFacebook(n), ig = esInstagram(n);
      const textoBoton = fb ? '<i class="bi bi-facebook" aria-hidden="true"></i> Leer la noticia completa en Facebook'
        : ig ? '<i class="bi bi-instagram" aria-hidden="true"></i> Ver la publicación en Instagram'
        : 'Leer la noticia completa <i class="bi bi-arrow-right" aria-hidden="true"></i>';
      const avisoNueva = destinoEnlace(n) ? '<span class="visually-hidden"> (abre en una pestaña nueva)</span>' : '';
      return `<article class="carousel-item${i === 0 ? ' active' : ''}" id="noticia-${esc(n.id)}" role="group" aria-roledescription="diapositiva" aria-label="${i + 1} de ${lista.length}">
          <div class="noticia-slide">
            <div class="noticia-slide-media">${foto}</div>
            <div class="noticia-slide-texto">
              <p class="noticia-slide-rotulo mb-2"><i class="bi bi-star-fill me-1" aria-hidden="true"></i>Destacada</p>
              <div class="d-flex flex-wrap align-items-center gap-2 mb-2">${badge(n, true)} ${fecha(n, 'text-white')}</div>
              <h3 class="noticia-slide-titulo">${esc(n.titulo)}</h3>
              <p class="noticia-slide-resumen">${esc(n.resumen)}</p>
              <a href="${esc(enlaceNoticia(n))}"${destinoEnlace(n)} class="noticia-slide-btn${fb ? ' es-facebook' : ig ? ' es-instagram' : ''}">${textoBoton}${avisoNueva}</a>
            </div>
          </div>
        </article>`;
    }).join('');
    const controles = lista.length > 1 ? `
        <div class="carousel-indicators">${lista.map((n, i) => `<button type="button" data-bs-target="#${id}" data-bs-slide-to="${i}"${i === 0 ? ' class="active" aria-current="true"' : ''} aria-label="Noticia ${i + 1}: ${esc(n.titulo)}"></button>`).join('')}</div>
        <button class="carousel-control-prev" type="button" data-bs-target="#${id}" data-bs-slide="prev"><span class="carousel-control-prev-icon" aria-hidden="true"></span><span class="visually-hidden">Noticia anterior</span></button>
        <button class="carousel-control-next" type="button" data-bs-target="#${id}" data-bs-slide="next"><span class="carousel-control-next-icon" aria-hidden="true"></span><span class="visually-hidden">Noticia siguiente</span></button>` : '';
    return `<div class="col-12">
        <div id="${id}" class="carousel slide carousel-fade noticias-carrusel" role="region" aria-roledescription="carrusel" aria-label="Noticias destacadas">
          <div class="carousel-inner">${items}</div>${controles}
        </div>
      </div>`;
  }

  // Inicio: la noticia más reciente, grande y de alto fijo, con la foto de fondo y el texto encima
  // sobre un degradado oscuro. Toda la tarjeta es un enlace (stretched-link en el título).
  function portada(n) {
    const fotos = fotosPortada(n);
    let fondo;
    if (fotos.length > 1) {
      // Varias fotos: se apilan y van pasando (ver rotarPortada). Solo la primera se carga de entrada.
      fondo = fotos.map((src, i) => {
        const seguro = urlImagen(src);
        return i === 0
          ? `<img src="${esc(seguro)}" class="noticia-portada-img activa" alt="" decoding="async">`
          : `<img data-src="${esc(seguro)}" class="noticia-portada-img" alt="" decoding="async">`;
      }).join('') +
        `<div class="noticia-portada-puntos" aria-hidden="true">${fotos.map((_, i) => `<span${i === 0 ? ' class="activo"' : ''}></span>`).join('')}</div>`;
    } else {
      const fotoPortada = urlImagen(imgTarjeta(n));
      fondo = n.imagen && fotoPortada
        ? `<img src="${esc(fotoPortada)}" class="noticia-portada-img${completa(n)}" alt="" decoding="async">`
        : `<div class="noticia-portada-img noticia-portada-sin-foto" aria-hidden="true"></div>`;
    }
    return `<article class="noticia-portada shadow${fotos.length > 1 ? ' noticia-portada-rotativa' : ''}" id="noticia-${esc(n.id)}">
        ${fondo}
        <div class="noticia-portada-texto">
          <div class="d-flex flex-wrap align-items-center gap-2 mb-2">${badge(n, true)} ${fecha(n, 'text-white')}</div>
          <h3 class="noticia-portada-titulo"><a href="${esc(enlaceNoticia(n))}" class="stretched-link">${esc(n.titulo)}</a></h3>
          <p class="noticia-portada-resumen">${esc(n.resumen)}</p>
          <span class="noticia-portada-mas" aria-hidden="true">Leer más <i class="bi bi-arrow-right"></i></span>
        </div>
      </article>`;
  }

  // Fotos de la portada: si la noticia tiene galería, todas sus fotos (versión de tarjeta que arma
  // scripts/preparar-publicacion.js; en local, las originales). Las piezas con texto no rotan.
  function fotosPortada(n) {
    if (n.video || n.imagenCompleta || !Array.isArray(n.galeria) || n.galeria.length < 2) return [];
    return Array.isArray(n.galeriaTarjeta) && n.galeriaTarjeta.length === n.galeria.length ? n.galeriaTarjeta : n.galeria;
  }

  // Cambia la foto de la portada cada 4 segundos (como el banner de servicios). Se detiene con el
  // puntero encima, con la pestaña oculta y si la persona pidió reducir el movimiento.
  function rotarPortada(articulo) {
    const imgs = articulo.querySelectorAll('.noticia-portada-img');
    const puntos = articulo.querySelectorAll('.noticia-portada-puntos span');
    if (imgs.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let actual = 0, encima = false;
    const cargar = img => { if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); } };
    cargar(imgs[1]); // la siguiente ya queda lista
    articulo.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') encima = true; });
    articulo.addEventListener('pointerleave', () => { encima = false; });
    setInterval(() => {
      if (encima || document.hidden) return;
      const siguiente = (actual + 1) % imgs.length;
      if (!imgs[siguiente].complete) return; // aún cargando: espera al próximo turno
      imgs[actual].classList.remove('activa'); puntos[actual]?.classList.remove('activo');
      imgs[siguiente].classList.add('activa'); puntos[siguiente]?.classList.add('activo');
      actual = siguiente;
      cargar(imgs[(actual + 1) % imgs.length]);
    }, 4000);
  }

  // Inicio: las siguientes noticias, como filas de una lista (miniatura, etiqueta, fecha y título).
  // Toda la fila es un enlace.
  function compacta(n) {
    const cat = CATEGORIAS[n.categoria] || CATEGORIAS.comunicado;
    const mini = n.imagen
      ? `<img src="${esc(urlImagen(imgMini(n)))}" class="noticia-fila-img${completa(n)}" alt="" loading="lazy" decoding="async">`
      : `<span class="noticia-fila-img noticia-fila-icono" aria-hidden="true"><i class="bi ${esc(n.icono || cat.icono)}"></i></span>`;
    return `<li class="noticia-fila" id="noticia-${esc(n.id)}">
        ${mini}
        <div class="min-w-0">
          <div class="d-flex flex-wrap align-items-center gap-2 mb-1">${badge(n)} ${fecha(n, 'text-muted')}</div>
          <h3 class="noticia-fila-titulo"><a href="${esc(enlaceNoticia(n))}"${destinoEnlace(n)} class="stretched-link">${esc(n.titulo)}</a></h3>
        </div>
      </li>`;
  }

  // Foto a un lado y texto en un panel de color: se lee bien con cualquier foto
  function destacada(n) {
    return `<article class="card noticia-destacada shadow-lg border-0 overflow-hidden" id="noticia-${esc(n.id)}">
        <div class="row g-0">
          <div class="col-lg-7 noticia-destacada-media">
            <img src="${esc(urlImagen(imgTarjeta(n)))}" class="noticia-destacada-img" alt="${esc(n.titulo)}">
          </div>
          <div class="col-lg-5">
            <div class="noticia-destacada-texto">
              <span class="small text-uppercase fw-bold mb-3 noticia-destacada-rotulo"><i class="bi bi-star-fill me-1"></i>Noticia destacada</span>
              <div class="d-flex flex-wrap align-items-center gap-2 mb-3">${badge(n, true)} ${fecha(n, 'text-white')}</div>
              <h2 class="h3 fw-bold mb-3">${esc(n.titulo)}</h2>
              <p class="mb-4">${esc(n.resumen)}</p>
              ${acciones(n, 'btn-light')}
            </div>
          </div>
        </div>
      </article>`;
  }

  function mensajeError(contenedor) {
    contenedor.innerHTML = `<div class="col-12"><div class="alert alert-warning text-center mb-0">
      No fue posible cargar las noticias en este momento. Intenta recargar la página.</div></div>`;
  }

  // ---------- Modal compartido (galería y detalles) ----------

  function obtenerModal() {
    let modal = document.getElementById('noticiaModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'modal fade';
      modal.id = 'noticiaModal';
      modal.tabIndex = -1;
      modal.setAttribute('aria-labelledby', 'noticiaModalLabel');
      modal.setAttribute('aria-hidden', 'true');
      modal.innerHTML = `<div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title" id="noticiaModalLabel"></h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body"></div>
          </div>
        </div>`;
      document.body.appendChild(modal);
      // Al cerrar, se detiene el carrusel y se vacía el contenido
      modal.addEventListener('hidden.bs.modal', function () {
        const carrusel = modal.querySelector('.carousel');
        if (carrusel) bootstrap.Carousel.getInstance(carrusel)?.dispose();
        modal.querySelector('.modal-body').innerHTML = '';
      });
    }
    return modal;
  }

  function abrirModal(titulo, cuerpoHtml, sinRelleno) {
    const modal = obtenerModal();
    modal.querySelector('.modal-title').textContent = titulo;
    const cuerpo = modal.querySelector('.modal-body');
    cuerpo.classList.toggle('p-0', !!sinRelleno);
    cuerpo.innerHTML = cuerpoHtml;
    bootstrap.Modal.getOrCreateInstance(modal).show();
  }

  function abrirGaleria(n) {
    const items = n.galeria.map((src, i) => `<div class="carousel-item${i === 0 ? ' active' : ''}">
        <img src="${esc(urlImagen(src))}" class="d-block w-100 noticia-galeria-img" alt="${esc(n.titulo)} – foto ${i + 1} de ${n.galeria.length}">
      </div>`).join('');
    abrirModal('Galería: ' + n.titulo, `<div id="noticiaGaleria" class="carousel slide">
        <div class="carousel-inner">${items}</div>
        <button class="carousel-control-prev" type="button" data-bs-target="#noticiaGaleria" data-bs-slide="prev"><span class="carousel-control-prev-icon" aria-hidden="true"></span><span class="visually-hidden">Anterior</span></button>
        <button class="carousel-control-next" type="button" data-bs-target="#noticiaGaleria" data-bs-slide="next"><span class="carousel-control-next-icon" aria-hidden="true"></span><span class="visually-hidden">Siguiente</span></button>
      </div>`, true);
    // El carrusel se crea después de cargar la página, así que el avance automático se activa aquí
    bootstrap.Carousel.getOrCreateInstance(document.getElementById('noticiaGaleria'), {
      interval: 4000,
      ride: 'carousel',
      pause: 'hover'
    }).cycle();
  }

  function abrirDetalle(n) {
    const imagenes = (n.detalle.imagenes || []).map(src =>
      `<img src="${esc(urlImagen(src))}" class="img-fluid rounded shadow mb-3 mh-500" alt="${esc(n.titulo)}">`).join('');
    // detalle.texto es HTML escrito por el equipo del hospital en data/noticias.json
    abrirModal(n.titulo, `${imagenes ? `<div class="text-center">${imagenes}</div>` : ''}
      <div class="px-2">${n.detalle.texto || ''}</div>`);
  }

  function reproducirVideo(boton) {
    const id = encodeURIComponent(boton.dataset.youtubeId);
    const marco = document.createElement('div');
    marco.className = 'ratio ratio-16x9';
    marco.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1" title="${esc(boton.getAttribute('aria-label'))}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    boton.replaceWith(marco);
  }

  document.addEventListener('click', function (e) {
    const galeria = e.target.closest('[data-noticia-galeria]');
    if (galeria) return abrirGaleria(noticiasPorId[galeria.dataset.noticiaGaleria]);
    const detalle = e.target.closest('[data-noticia-detalle]');
    if (detalle) return abrirDetalle(noticiasPorId[detalle.dataset.noticiaDetalle]);
    const video = e.target.closest('.noticia-video');
    if (video) reproducirVideo(video);
  });

  // ---------- Inicio: noticias marcadas con "inicio": true ----------

  async function iniciarRecientes(contenedor) {
    try {
      const limite = parseInt(contenedor.dataset.limite, 10) || 4;
      // Arriba, en carrusel, las destacadas; debajo, las demás (de la más reciente a la más antigua)
      const marcadas = (await cargarNoticias()).filter(n => n.inicio);
      const destacadas = marcadas.filter(n => n.destacada);
      const resto = marcadas.filter(n => !n.destacada).slice(0, limite);
      if (!marcadas.length) {
        contenedor.remove();
        return;
      }
      if (!destacadas.length) {
        // Sin destacadas: la más reciente grande y las demás en la franja
        contenedor.innerHTML = `<div class="col-12">${portada(resto[0])}</div>` +
          (resto.length > 1 ? `<div class="col-12"><ul class="noticias-lista noticias-lista-franja list-unstyled mb-0">${resto.slice(1).map(compacta).join('')}</ul></div>` : '');
        contenedor.querySelectorAll('.noticia-portada-rotativa').forEach(rotarPortada);
        return;
      }
      contenedor.innerHTML = carruselDestacadas(destacadas) +
        (resto.length ? `<div class="col-12"><ul class="noticias-lista noticias-lista-franja list-unstyled mb-0">${resto.map(compacta).join('')}</ul></div>` : '');
      const carrusel = document.getElementById('noticiasDestacadas');
      if (carrusel && destacadas.length > 1) {
        const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const inst = bootstrap.Carousel.getOrCreateInstance(carrusel, { interval: quieto ? false : 6000, pause: 'hover', touch: true, ride: false });
        if (!quieto) inst.cycle();
      }
    } catch (err) {
      console.error(err);
      mensajeError(contenedor);
    }
  }

  // ---------- Página de noticias: destacada, filtros y paginación ----------

  async function iniciarArchivo(lista) {
    const zonaDestacada = document.getElementById('noticia-destacada');
    const paginacion = document.getElementById('noticias-paginacion');
    const botonesFiltro = document.querySelectorAll('.filter-btn-group [data-filter]');
    let todas;
    try {
      todas = await cargarNoticias();
    } catch (err) {
      console.error(err);
      mensajeError(lista);
      return;
    }

    const principal = todas.find(n => n.destacada && n.imagen);
    if (principal && zonaDestacada) {
      zonaDestacada.innerHTML = destacada(principal);
      todas = todas.filter(n => n !== principal);
    }

    let filtro = 'all';
    let pagina = 1;

    function mostrar(desplazar) {
      const filtradas = filtro === 'all' ? todas : todas.filter(n => n.categoria === filtro);
      const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
      pagina = Math.min(pagina, totalPaginas);
      const inicio = (pagina - 1) * POR_PAGINA;

      lista.innerHTML = filtradas.length
        ? filtradas.slice(inicio, inicio + POR_PAGINA).map(tarjeta).join('')
        : '<div class="col-12"><p class="text-center text-muted my-4">No hay noticias en esta categoría.</p></div>';

      if (paginacion) {
        if (totalPaginas <= 1) {
          paginacion.innerHTML = '';
        } else {
          const item = (num, texto, deshabilitado, activo) =>
            `<li class="page-item${deshabilitado ? ' disabled' : ''}${activo ? ' active' : ''}">
              <button type="button" class="page-link" data-pagina="${num}"${activo ? ' aria-current="page"' : ''}${deshabilitado ? ' disabled' : ''}>${texto}</button>
            </li>`;
          let html = item(pagina - 1, 'Anterior', pagina === 1, false);
          for (let i = 1; i <= totalPaginas; i++) html += item(i, i, false, i === pagina);
          html += item(pagina + 1, 'Siguiente', pagina === totalPaginas, false);
          paginacion.innerHTML = `<ul class="pagination shadow-sm">${html}</ul>`;
        }
      }

      if (desplazar) lista.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    botonesFiltro.forEach(boton => {
      boton.addEventListener('click', function () {
        botonesFiltro.forEach(b => {
          b.classList.remove('btn-primary');
          b.classList.add('btn-outline-primary');
          b.setAttribute('aria-pressed', 'false');
        });
        this.classList.remove('btn-outline-primary');
        this.classList.add('btn-primary');
        this.setAttribute('aria-pressed', 'true');
        filtro = this.dataset.filter;
        pagina = 1;
        mostrar(false);
      });
    });

    if (paginacion) {
      paginacion.addEventListener('click', function (e) {
        const boton = e.target.closest('[data-pagina]');
        if (!boton || boton.disabled) return;
        pagina = parseInt(boton.dataset.pagina, 10);
        mostrar(true);
      });
    }

    // Enlace directo a una noticia (p. ej. desde el buscador): noticias.html#noticia-<id>
    function irANoticia() {
      const m = location.hash.match(/^#noticia-(.+)$/);
      if (!m) return;
      const id = decodeURIComponent(m[1]);
      const indice = todas.findIndex(n => n.id === id);
      if (indice >= 0) {
        // Volver a "Todas" y abrir la página del listado donde está
        const botonTodas = document.querySelector('.filter-btn-group [data-filter="all"]');
        if (filtro !== 'all' && botonTodas) botonTodas.click();
        pagina = Math.floor(indice / POR_PAGINA) + 1;
        mostrar(false);
      }
      const tarjetaNoticia = document.getElementById('noticia-' + id);
      if (!tarjetaNoticia) return;
      document.querySelectorAll('.noticia-resaltada').forEach(t => t.classList.remove('noticia-resaltada'));
      tarjetaNoticia.classList.add('noticia-resaltada');
      tarjetaNoticia.setAttribute('tabindex', '-1');
      tarjetaNoticia.focus({ preventScroll: true });
      // El header (en local se carga aparte) y las fotos de arriba mueven la página: se desplaza
      // cuando ya están, y otra vez al terminar de cargar todo
      const desplazar = () => tarjetaNoticia.scrollIntoView({ block: 'center' });
      const header = document.getElementById('header-placeholder');
      if (header && !header.hasAttribute('data-parcial-incluido') && !header.children.length) {
        document.addEventListener('partialsLoaded', desplazar, { once: true });
      } else {
        desplazar();
      }
      if (document.readyState !== 'complete') window.addEventListener('load', desplazar, { once: true });
    }

    mostrar(false);
    irANoticia();
    window.addEventListener('hashchange', irANoticia);
  }

  document.addEventListener('DOMContentLoaded', function () {
    const recientes = document.getElementById('noticias-recientes');
    if (recientes) iniciarRecientes(recientes);
    const lista = document.getElementById('noticias-lista');
    if (lista) iniciarArchivo(lista);
  });
})();
