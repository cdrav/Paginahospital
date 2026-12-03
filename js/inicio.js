// js/inicio.js - Banner de servicios del inicio (index.html)
//
// El avance automático lo marca la barra de progreso de la ficha activa (animación CSS de 4 s, --hero-duracion en css/site.css):
// cuando la barra se llena, pasa al siguiente servicio. Así, pausar la animación pausa el banner
// y los dos nunca se desincronizan.
//
// Se detiene:
// - con el botón de pausa (queda pausado hasta que la persona lo reanude),
// - mientras el puntero está encima del banner o el foco del teclado está dentro,
// - desde el inicio si el sistema pide reducir el movimiento (prefers-reduced-motion).

(function () {
  const seccion = document.getElementById('nuestros-servicios');
  const carrusel = document.getElementById('heroServicios');
  if (!seccion || !carrusel || typeof bootstrap === 'undefined') return;

  const fichas = [...seccion.querySelectorAll('.hero-ficha')];
  const listaFichas = seccion.querySelector('.hero-fichas');
  const botonPausa = seccion.querySelector('.hero-pausa');
  const instancia = bootstrap.Carousel.getOrCreateInstance(carrusel, {
    interval: false, ride: false, pause: false, touch: true, keyboard: true
  });

  const estado = {
    usuario: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    puntero: false,
    foco: false
  };

  function actualizarPausa() {
    const pausado = estado.usuario || estado.puntero || estado.foco;
    seccion.classList.toggle('en-pausa', pausado);
    botonPausa.setAttribute('aria-label', estado.usuario
      ? 'Reproducir el carrusel de servicios' : 'Pausar el carrusel de servicios');
    botonPausa.querySelector('i').className = 'bi ' + (estado.usuario ? 'bi-play-fill' : 'bi-pause-fill');
  }

  // Lleva la ficha activa a la vista dentro de su fila (en celular la fila se desplaza de lado)
  // sin mover la página.
  function mostrarFicha(ficha) {
    const izq = ficha.offsetLeft - listaFichas.offsetLeft;
    const fin = izq + ficha.offsetWidth;
    if (izq < listaFichas.scrollLeft || fin > listaFichas.scrollLeft + listaFichas.clientWidth) {
      listaFichas.scrollTo({ left: izq - 16, behavior: 'smooth' });
    }
  }

  function activarFicha(indice) {
    fichas.forEach((ficha, i) => {
      const activa = i === indice;
      ficha.classList.remove('activa');
      if (activa) {
        void ficha.offsetWidth; // reinicia la animación de la barra
        ficha.classList.add('activa');
        ficha.setAttribute('aria-current', 'true');
      } else {
        ficha.removeAttribute('aria-current');
      }
    });
    mostrarFicha(fichas[indice]);
  }

  carrusel.addEventListener('slide.bs.carousel', e => activarFicha(e.to));

  fichas.forEach((ficha, i) => {
    ficha.addEventListener('click', () => instancia.to(i));
    ficha.querySelector('.hero-ficha-progreso').addEventListener('animationend', () => instancia.next());
  });

  botonPausa.addEventListener('click', () => {
    estado.usuario = !estado.usuario;
    actualizarPausa();
  });

  // Solo el mouse: en pantallas táctiles un toque dispara "enter" y nunca "leave"
  seccion.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse') { estado.puntero = true; actualizarPausa(); }
  });
  seccion.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse') { estado.puntero = false; actualizarPausa(); }
  });
  // Solo el foco del teclado (un clic también enfoca el botón, pero no debe dejarlo pausado).
  // El botón de pausa no cuenta: si no, al pulsar reproducir seguiría pausado.
  seccion.addEventListener('focusin', e => {
    estado.foco = e.target !== botonPausa && e.target.matches(':focus-visible');
    actualizarPausa();
  });
  seccion.addEventListener('focusout', e => {
    if (!seccion.contains(e.relatedTarget)) { estado.foco = false; actualizarPausa(); }
  });

  actualizarPausa();
})();

// Fotos de "Quiénes somos": fundido y acercamiento lento (css/site.css). Avanzan cada 6 s solo
// mientras están a la vista; se detienen con el botón de pausa, con el mouse encima o el foco
// del teclado dentro, y no avanzan solas si el sistema pide reducir el movimiento.
(function () {
  const carrusel = document.getElementById('historiaCarousel');
  if (!carrusel || typeof bootstrap === 'undefined') return;

  const INTERVALO = 6000;
  const boton = carrusel.querySelector('.quienes-foto-pausa');
  const instancia = bootstrap.Carousel.getOrCreateInstance(carrusel, {
    interval: false, ride: false, pause: false, touch: true, keyboard: true
  });
  const estado = {
    usuario: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    puntero: false, foco: false, visible: false
  };
  let temporizador = 0;

  function programar() {
    clearTimeout(temporizador);
    const quieto = estado.usuario || estado.puntero || estado.foco || !estado.visible || document.hidden;
    carrusel.classList.toggle('en-pausa', quieto);
    if (!quieto) temporizador = setTimeout(() => instancia.next(), INTERVALO);
  }

  function rotular() {
    boton.setAttribute('aria-label', estado.usuario ? 'Reproducir las fotos' : 'Pausar las fotos');
    boton.querySelector('i').className = 'bi ' + (estado.usuario ? 'bi-play-fill' : 'bi-pause-fill');
  }

  // Cada cambio (automático, con flechas, puntos o deslizando) reinicia la cuenta
  carrusel.addEventListener('slid.bs.carousel', programar);

  boton.addEventListener('click', () => {
    estado.usuario = !estado.usuario;
    rotular();
    programar();
  });

  carrusel.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { estado.puntero = true; programar(); } });
  carrusel.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { estado.puntero = false; programar(); } });
  carrusel.addEventListener('focusin', e => {
    estado.foco = e.target !== boton && e.target.matches(':focus-visible');
    programar();
  });
  carrusel.addEventListener('focusout', e => {
    if (!carrusel.contains(e.relatedTarget)) { estado.foco = false; programar(); }
  });
  document.addEventListener('visibilitychange', programar);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entradas => {
      estado.visible = entradas[0].isIntersecting;
      programar();
    }, { threshold: 0.4 }).observe(carrusel);
  } else {
    estado.visible = true;
  }

  rotular();
  programar();
})();
