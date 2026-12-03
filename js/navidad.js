// js/navidad.js — Decoración de temporada (1 de diciembre al 6 de enero). La carga js/layout.js.
// - Guirnalda de luces bajo el encabezado y una bola que sirve de botón para apagar/encender.
// - Copos que caen 15 segundos al abrir la página y luego se desvanecen (no caen todo el tiempo).
// - Saludo una vez por visita. El gorro de la enfermera virtual lo pinta css/asistente.css.
// Para probar fuera de temporada: ?navidad=1 (o ?navidad=0 para verla sin decoración).
(function () {
  'use strict';
  if (window.__navidadHDSA) return;
  window.__navidadHDSA = true;

  const BASE = window.location.pathname.includes('/Paginahospital/') ? '/Paginahospital/' : '/';
  const CLAVE_APAGADA = 'hdsa-navidad-apagada';
  const CLAVE_SALUDO = 'hdsa-navidad-saludo';
  const html = document.documentElement;
  const hoy = new Date();

  const forzar = new URLSearchParams(window.location.search).get('navidad');
  const enTemporada = hoy.getMonth() === 11 || (hoy.getMonth() === 0 && hoy.getDate() <= 6);
  if (forzar === '0' || (!enTemporada && forzar !== '1')) return;

  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const leer = (alm, k) => { try { return alm.getItem(k); } catch (e) { return null; } };
  const guardar = (alm, k, v) => { try { v === null ? alm.removeItem(k) : alm.setItem(k, v); } catch (e) { /* modo privado */ } };

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = BASE + 'css/navidad.css?v=1';
  document.head.appendChild(css);

  let encendida = leer(localStorage, CLAVE_APAGADA) !== '1';
  html.classList.toggle('navidad', encendida);

  // ---------- Guirnalda: un cable en ondas y un foco en cada punto bajo ----------
  const SVGNS = 'http://www.w3.org/2000/svg';
  const guirnalda = document.createElement('div');
  guirnalda.className = 'navidad-guirnalda';
  guirnalda.setAttribute('aria-hidden', 'true');

  function dibujarGuirnalda() {
    const ancho = guirnalda.clientWidth || window.innerWidth;
    const paso = ancho < 576 ? 46 : 62;
    const n = Math.ceil(ancho / paso) + 1;
    let cable = 'M0 2';
    let focos = '';
    for (let i = 0; i < n; i++) {
      const x0 = i * paso, xm = x0 + paso / 2, x1 = x0 + paso;
      cable += ` Q${xm} 16 ${x1} 2`;
      // el foco cuelga del punto más bajo de cada onda
      focos += `<g class="foco f${i % 5}" transform="translate(${xm} 9)">` +
        '<circle class="foco-halo" cx="0" cy="9" r="9"/>' +
        '<rect class="foco-casquillo" x="-2.6" y="0" width="5.2" height="4" rx="1"/>' +
        '<path class="foco-vidrio" d="M0 3.5c3.6 0 5 4 5 7 0 3.4-2.3 5.5-5 5.5s-5-2.1-5-5.5c0-3 1.4-7 5-7Z"/>' +
        '<ellipse class="foco-brillo" cx="-1.6" cy="8" rx="1.2" ry="2"/></g>';
    }
    guirnalda.innerHTML = `<svg xmlns="${SVGNS}" width="${ancho}" height="30" viewBox="0 0 ${ancho} 30">` +
      `<path class="cable" d="${cable}"/>${focos}</svg>`;
  }

  // ---------- Bola que apaga y enciende la decoración ----------
  const bola = document.createElement('button');
  bola.type = 'button';
  bola.className = 'navidad-bola';
  bola.innerHTML = '<span class="navidad-bola-hilo" aria-hidden="true"></span>' +
    '<span class="navidad-bola-esfera" aria-hidden="true"><i class="bi bi-snow"></i></span>';
  function rotularBola() {
    const txt = encendida ? 'Apagar la decoración navideña' : 'Encender la decoración navideña';
    bola.setAttribute('aria-label', txt);
    bola.title = txt;
    bola.setAttribute('aria-pressed', String(encendida));
  }
  bola.addEventListener('click', () => {
    encendida = !encendida;
    html.classList.toggle('navidad', encendida);
    guardar(localStorage, CLAVE_APAGADA, encendida ? null : '1');
    rotularBola();
    if (encendida) nevar(15000); else detenerNieve();
  });

  // ---------- Copos: caen unos segundos y se detienen solos ----------
  let lienzo = null, ctx = null, copos = [], animando = 0, finEmision = 0, ultimo = 0;
  const COLORES = ['#8ec5d6', '#a9d4e2', '#f2c14e', '#7fc8b8'];

  function nuevoCopo(arriba) {
    const r = 2 + Math.random() * 4.5;
    return {
      x: Math.random() * lienzo.width,
      y: arriba ? -10 - Math.random() * 60 : Math.random() * lienzo.height * 0.3 - 40,
      r, vy: 40 + Math.random() * 45 + r * 5, fase: Math.random() * 6.28,
      giro: Math.random() * 6.28, vg: (Math.random() - .5) * 1.2,
      color: COLORES[(Math.random() * COLORES.length) | 0],
      estrella: Math.random() < .55, alfa: .55 + Math.random() * .35
    };
  }

  function dibujarCopo(c) {
    ctx.save();
    ctx.globalAlpha = c.alfa;
    ctx.translate(c.x, c.y);
    if (c.estrella) {
      // copo de seis brazos
      ctx.rotate(c.giro);
      ctx.strokeStyle = c.color;
      ctx.lineWidth = Math.max(1, c.r / 3);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = k * Math.PI / 3, dx = Math.cos(a) * c.r * 1.6, dy = Math.sin(a) * c.r * 1.6;
        ctx.moveTo(-dx, -dy); ctx.lineTo(dx, dy);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(0, 0, c.r * .8, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  function cuadro(t) {
    const dt = Math.min(.05, (t - (ultimo || t)) / 1000);
    ultimo = t;
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    const emitiendo = t < finEmision;
    for (let i = copos.length - 1; i >= 0; i--) {
      const c = copos[i];
      c.y += c.vy * dt;
      c.fase += dt * 1.4;
      c.x += Math.sin(c.fase) * 14 * dt;
      c.giro += c.vg * dt;
      if (!emitiendo) c.alfa -= dt * .45; // terminada la nevada, los que quedan se desvanecen
      if (c.y > lienzo.height + 12 || c.alfa <= 0) {
        if (emitiendo) copos[i] = nuevoCopo(true); else copos.splice(i, 1);
        continue;
      }
      dibujarCopo(c);
    }
    if (copos.length) animando = requestAnimationFrame(cuadro);
    else detenerNieve();
  }

  function ajustarLienzo() {
    if (!lienzo) return;
    lienzo.width = window.innerWidth;
    lienzo.height = window.innerHeight;
  }

  function nevar(duracion) {
    if (quieto || !encendida || document.hidden) return;
    if (!lienzo) {
      lienzo = document.createElement('canvas');
      lienzo.className = 'navidad-nieve';
      lienzo.setAttribute('aria-hidden', 'true');
      document.body.appendChild(lienzo);
      ctx = lienzo.getContext('2d');
      ajustarLienzo();
    }
    const cantidad = window.innerWidth < 576 ? 16 : window.innerWidth < 992 ? 24 : 34;
    while (copos.length < cantidad) copos.push(nuevoCopo(false));
    finEmision = performance.now() + duracion;
    if (!animando) { ultimo = 0; animando = requestAnimationFrame(cuadro); }
  }

  function detenerNieve() {
    cancelAnimationFrame(animando);
    animando = 0;
    copos = [];
    if (lienzo) { lienzo.remove(); lienzo = null; ctx = null; }
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) detenerNieve(); });

  // ---------- Saludo (una vez por visita) ----------
  function saludar() {
    if (!encendida || leer(sessionStorage, CLAVE_SALUDO)) return;
    guardar(sessionStorage, CLAVE_SALUDO, '1');
    const anio = hoy.getMonth() === 11 ? hoy.getFullYear() + 1 : hoy.getFullYear();
    const caja = document.createElement('div');
    caja.className = 'navidad-saludo';
    caja.setAttribute('role', 'status');
    caja.innerHTML =
      '<span class="navidad-saludo-icono" aria-hidden="true">' +
        '<svg viewBox="0 0 40 46"><path d="M20 3l14 20h-7l10 13H3l10-13H6Z" fill="#1f8a5b"/>' +
        '<rect x="17" y="36" width="6" height="7" rx="1" fill="#8d5a3b"/>' +
        '<path class="estrella" d="M20 0l1.8 3.7 4 .6-2.9 2.8.7 4L20 9.2l-3.6 1.9.7-4-2.9-2.8 4-.6Z" fill="#f2c14e"/>' +
        '<circle cx="15" cy="20" r="1.8" fill="#e53935"/><circle cx="25" cy="27" r="1.8" fill="#f2c14e"/>' +
        '<circle cx="12" cy="32" r="1.8" fill="#1e88e5"/><circle cx="28" cy="33" r="1.8" fill="#ec407a"/></svg>' +
      '</span>' +
      `<span class="navidad-saludo-texto"><strong>¡Feliz Navidad y próspero ${anio}!</strong>` +
      '<span>El Hospital Departamental San Antonio les desea unas fiestas en familia y con salud. Celebremos sin pólvora.</span></span>' +
      '<button type="button" class="navidad-saludo-cerrar" aria-label="Cerrar el saludo"><i class="bi bi-x-lg" aria-hidden="true"></i></button>';
    document.body.appendChild(caja);
    const cerrar = () => { caja.classList.add('saliendo'); setTimeout(() => caja.remove(), quieto ? 0 : 400); };
    caja.querySelector('button').addEventListener('click', cerrar);
    setTimeout(() => { if (caja.isConnected) cerrar(); }, 10000);
  }

  // ---------- Montaje: cuando el encabezado ya está en la página ----------
  function montar() {
    const cabecera = document.querySelector('nav.cabecera');
    if (!cabecera || cabecera.querySelector('.navidad-guirnalda')) return;
    cabecera.appendChild(guirnalda);
    cabecera.appendChild(bola);
    rotularBola();
    dibujarGuirnalda();
    let espera;
    window.addEventListener('resize', () => {
      clearTimeout(espera);
      espera = setTimeout(() => { dibujarGuirnalda(); ajustarLienzo(); }, 150);
    });
    nevar(15000);
    setTimeout(saludar, 1200);
  }

  if (document.querySelector('nav.cabecera')) montar();
  else document.addEventListener('partialsLoaded', montar, { once: true });
})();
