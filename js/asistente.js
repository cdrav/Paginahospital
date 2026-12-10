// js/asistente.js — "Antonia", asistente virtual de preguntas frecuentes.
// Lo carga js/layout.js en las páginas públicas. Las preguntas y respuestas se editan en
// data/faq.json (no hace falta tocar este archivo). Todo funciona en el navegador:
// no usa servidor, no usa IA y no guarda ni envía lo que escribe el usuario.

(function () {
  'use strict';
  if (window.__asistenteHDSA) return;
  window.__asistenteHDSA = true;

  const BASE = location.pathname.includes('/Paginahospital/') ? '/Paginahospital/' : '/';

  // Orden de revisión de lo que escribe el usuario (antes de buscar en data/faq.json):
  // 1. CRISIS: ideas de hacerse daño → mensaje de apoyo, 123 y urgencias.
  // 2. EMERGENCIA: síntomas graves → 123 y urgencias.
  // 3. MEDICAMENTO: piden qué tomar, dosis o un medicamento → respuesta "medicamentos" de
  //    data/faq.json (no automedicarse). Antonia nunca recomienda medicamentos ni dosis.
  const CRISIS = [
    'suicid', 'matarme', 'quitarme la vida', 'hacerme dano', 'no quiero vivir', 'quiero morir',
    'me quiero morir', 'acabar con mi vida'
  ];
  const EMERGENCIA = [
    'dolor de pecho', 'dolor en el pecho', 'duele el pecho', 'no respira', 'no puede respirar', 'dificultad para respirar',
    'me ahogo', 'ahogando', 'atragant', 'infarto', 'convulsion', 'convulsiona', 'inconsciente',
    'no reacciona', 'perdio el conocimiento', 'desmay', 'sangrado', 'sangra mucho', 'hemorragia',
    'envenen', 'intoxic', 'sobredosis', 'me tome muchas', 'se tomo muchas', 'derrame', 'paralisis',
    'me estoy muriendo', 'se esta muriendo', 'accidente grave', 'quemadura', 'quemado con polvora',
    'polvora', 'rompio la fuente', 'mordedura de serpiente', 'emergencia'
  ];
  const MEDICAMENTO = [
    'que me tomo', 'que puedo tomar', 'que debo tomar', 'que me puedo tomar', 'que le doy', 'que le puedo dar',
    'que tomo para', 'me recomienda', 'recomiendame', 'recetame', 'formulame', 'automedic', 'dosis',
    'cuantas pastillas', 'cuantas tabletas', 'cada cuanto me tomo', 'cada cuanto tomo', 'pastilla para',
    'pastillas para', 'remedio para', 'medicamento para', 'medicina para', 'jarabe para', 'antibiotico',
    'acetaminofen', 'paracetamol', 'ibuprofeno', 'naproxeno', 'diclofenaco', 'dolex', 'aspirina',
    'amoxicilina', 'loratadina', 'omeprazol'
  ];

  // Palabras que no ayudan a encontrar la pregunta
  const VACIAS = new Set(('a al algo como con cual cuales cuando cuanto de del donde el en es esta este hay '
    + 'la las le lo los me mi mis necesito para por puedo que quiero se si sobre su sus te tengo tiene un una '
    + 'uno y ya hola buenas buenos dias tardes noches favor gracias hospital quisiera saber debo hacer hago').split(' '));

  let datos = null;
  let raiz, lanzador, panel, registro, formulario, entrada;
  let focoPrevio = null;

  // ---------- Utilidades ----------
  const normalizar = (t) => String(t || '').toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  function el(etiqueta, clase, texto) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function resolverUrl(url) {
    return url.startsWith('/') ? BASE + url.slice(1) : url;
  }

  // Ilustración propia (SVG, estilo muñequita de cuerpo entero). La cruz del gorro es
  // verde institucional, no roja: la cruz roja sobre blanco es un emblema protegido.
  // soloCabeza recorta el mismo dibujo para el encabezado del panel.
  let contadorSvg = 0;
  function avatar(clase, soloCabeza) {
    const p = 'asis' + (++contadorSvg) + '-'; // los ids únicos por copia del dibujo
    const caja = document.createElement('span');
    caja.className = 'asis-avatar-caja';
    caja.innerHTML = `
      <svg class="${clase} acc-reinvertir" viewBox="${soloCabeza ? '30 2 100 100' : '0 0 160 220'}" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id="${p}piel" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#ffe3cf"/><stop offset=".7" stop-color="#f6c6a3"/><stop offset="1" stop-color="#e9a982"/></radialGradient>
          <linearGradient id="${p}pelo" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#11100d"/><stop offset="1" stop-color="#2f1a12"/></linearGradient>
          <linearGradient id="${p}uni" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16b89f"/><stop offset=".55" stop-color="#069681"/><stop offset="1" stop-color="#04695a"/></linearGradient>
          <linearGradient id="${p}gorro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfeeea"/></linearGradient>
          <radialGradient id="${p}ojo" cx=".5" cy=".65" r=".6"><stop offset="0" stop-color="#6c92f1"/><stop offset=".55" stop-color="#4a2a1a"/><stop offset="1" stop-color="#1e120c"/></radialGradient>
          <radialGradient id="${p}metal" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#8fa3ad"/></radialGradient>
        </defs>
        ${soloCabeza ? '' : '<ellipse cx="80" cy="211" rx="36" ry="6" fill="#0b3b36" opacity=".18"/>'}
        <g class="asis-cuerpo">
          <!-- cola de caballo con moño rosado -->
          <g class="asis-cola">
            <path d="M50 46c-26-6-40 22-32 50 4 14 16 20 22 14-10-14-10-34 6-46Z" fill="url(#${p}pelo)"/>
            <path d="M56 42c-6-7-15-7-18 0 4 6 12 8 18 0Z" fill="#ec6a98"/>
            <path d="M40 42c-6-7-15-4-15 3 5 4 12 3 15-3Z" fill="#e2507f"/>
            <circle cx="40" cy="43" r="4" fill="#f58fb3"/>
          </g>
          ${soloCabeza ? '' : `
          <!-- piernas y zapatos -->
          <rect x="62" y="166" width="15" height="36" rx="7" fill="#05806e"/>
          <rect x="83" y="166" width="15" height="36" rx="7" fill="#05806e"/>
          <path d="M58 204c0-6 4-9 11-9s11 3 11 9Z" fill="#fff" stroke="#cfe2de"/>
          <path d="M80 204c0-6 4-9 11-9s11 3 11 9Z" fill="#fff" stroke="#cfe2de"/>
          <!-- brazo izquierdo en la cintura -->
          <path d="M55 116l-11 20 12 15" stroke="url(#${p}uni)" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M47 135l10 15" stroke="#f3bf9b" stroke-width="10" stroke-linecap="round"/>
          <circle cx="58" cy="152" r="6.5" fill="url(#${p}piel)"/>
          <!-- uniforme -->
          <path d="M54 118c2-12 12-17 26-17s24 5 26 17l6 52c-22 8-42 8-64 0Z" fill="url(#${p}uni)"/>
          <path d="M70 101l10 16 10-16Z" fill="#f6c6a3"/>
          <path d="M70 101l10 16 10-16" fill="none" stroke="#04695a" stroke-width="2" stroke-linejoin="round"/>
          <!-- estetoscopio -->
          <path d="M68 104c-5 16-2 30 8 34M92 104c4 14 2 26-6 32" stroke="#4b5b61" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          <path d="M76 138c2 6 8 6 10-2" stroke="#4b5b61" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          <circle cx="81" cy="146" r="5.5" fill="url(#${p}metal)" stroke="#6f838c" stroke-width="1.2"/>
          <!-- carnet del hospital: pinza, franja verde con cruz, foto y nombre -->
          <g class="asis-carnet-dibujo">
            <path d="M101 104l-4 14" stroke="#ec6a98" stroke-width="2.4" stroke-linecap="round"/>
            <rect x="94.5" y="116.5" width="5" height="5" rx="1.2" fill="url(#${p}metal)" stroke="#6f838c" stroke-width=".8"/>
            <rect x="86" y="120" width="21" height="28" rx="3" fill="#fff" stroke="#9fc9c0" stroke-width="1"/>
            <path d="M86 127v-4a3 3 0 0 1 3-3h15a3 3 0 0 1 3 3v4Z" fill="#069681"/>
            <rect x="95.3" y="121.2" width="2.4" height="5" rx=".5" fill="#fff"/>
            <rect x="94" y="122.5" width="5" height="2.4" rx=".5" fill="#fff"/>
            <circle cx="96.5" cy="133" r="4.2" fill="#fde3ec"/>
            <circle cx="96.5" cy="132" r="2" fill="#f3bf9b"/>
            <path d="M93.4 136.4c.8-1.8 5.4-1.8 6.2 0" fill="#069681"/>
            <rect x="89.5" y="139.5" width="14" height="2" rx="1" fill="#164443"/>
            <rect x="91.5" y="143" width="10" height="1.6" rx=".8" fill="#ec6a98"/>
          </g>
          <!-- brazo derecho saludando -->
          <g class="asis-brazo">
            <path d="M104 116l19-9 14-25" stroke="url(#${p}uni)" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M123 107l14-25" stroke="#f3bf9b" stroke-width="10" stroke-linecap="round"/>
            <ellipse cx="140" cy="74" rx="8" ry="9" fill="url(#${p}piel)"/>
            <path d="M133 77c-3-1-5-4-3-6" stroke="#f3bf9b" stroke-width="4" fill="none" stroke-linecap="round"/>
          </g>
          `}
          <!-- cuello y cabeza -->
          <rect x="73" y="90" width="14" height="16" rx="6" fill="#e9a982"/>
          <circle cx="45" cy="64" r="6.5" fill="#f3bf9b"/>
          <circle cx="115" cy="64" r="6.5" fill="#f3bf9b"/>
          <ellipse cx="80" cy="60" rx="35" ry="36" fill="url(#${p}piel)"/>
          <!-- flequillo -->
          <path d="M44 62c-4-30 14-46 37-46 24 0 40 16 35 46-4-12-12-20-24-24 1 9-8 15-20 14-8 0-14-4-15-9-6 4-11 11-13 19Z" fill="url(#${p}pelo)"/>
          <path d="M60 30c8-6 20-8 30-5" stroke="#9a6449" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7"/>
          <!-- gorro de enfermera (en temporada navideña lo reemplaza el gorro rojo, ver css/asistente.css) -->
          <g class="asis-cofia">
            <path d="M53 27l5-15c14-6 30-6 44 0l5 15c-17-6-37-6-54 0Z" fill="url(#${p}gorro)" stroke="#c4dbd6" stroke-width="1.2"/>
            <rect x="77.5" y="11" width="5" height="12" rx="1.2" fill="#069681"/>
            <rect x="74" y="14.5" width="12" height="5" rx="1.2" fill="#069681"/>
          </g>
          <g class="asis-gorro-navidad">
            <path d="M46 31C46 15 60 5 80 5c17 0 29 7 37 17l6 8c-3-1-7-1-9 2l-3 3Z" fill="#d32f2f"/>
            <path d="M64 9c10-4 26-3 36 3" stroke="#ff6f60" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
            <rect x="42" y="25" width="76" height="12" rx="6" fill="#fff" stroke="#e3e9e8" stroke-width="1"/>
            <circle cx="123" cy="31" r="6.5" fill="#fff" stroke="#e3e9e8" stroke-width="1"/>
            <!-- ramita de acebo en el gorro -->
            <path d="M50 30c-6-5-4-11 2-12-1 4 2 6 5 6-3 2-5 4-7 6Z" fill="#2e7d32"/>
            <path d="M52 30c3-7 9-8 12-3-4 0-5 3-5 6-2-2-4-3-7-3Z" fill="#388e3c"/>
            <circle cx="52" cy="29" r="2.6" fill="#e53935"/>
            <circle cx="55.5" cy="31" r="2.3" fill="#c62828"/>
            <circle cx="51.4" cy="28.2" r=".8" fill="#fff" opacity=".7"/>
          </g>
          <!-- bufanda de rayas (solo en temporada navideña) -->
          <g class="asis-navidad-extra">
            <path d="M58 97c13 7 31 7 44 0l3 10c-16 8-34 8-50 0Z" fill="#d32f2f"/>
            <path d="M66 101l-2 9M76 103l-1 9M86 103l1 9M96 101l2 9" stroke="#fff" stroke-width="3" opacity=".9"/>
            ${soloCabeza ? '' : `
            <path d="M63 104l-6 26 11 2 5-26Z" fill="#c62828"/>
            <path d="M60.5 112l9 1.6M59 119l9 1.6M57.6 126l9 1.6" stroke="#fff" stroke-width="2.6"/>
            <path d="M57 131l-1 4M60 131.5l-.6 4M63 132l-.3 4M66 132.3l0 4" stroke="#c62828" stroke-width="1.6" stroke-linecap="round"/>`}
          </g>
          <!-- cejas -->
          <path d="M60 52q6-4 12-1M88 51q6-3 12 1" stroke="#4a2a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
          <!-- ojos grandes con brillos -->
          <g class="asis-ojos">
            <ellipse cx="66" cy="65" rx="7" ry="8.5" fill="url(#${p}ojo)"/>
            <ellipse cx="94" cy="65" rx="7" ry="8.5" fill="url(#${p}ojo)"/>
            <circle cx="68.5" cy="61" r="2.8" fill="#fff"/>
            <circle cx="96.5" cy="61" r="2.8" fill="#fff"/>
            <circle cx="64" cy="69" r="1.3" fill="#fff" opacity=".85"/>
            <circle cx="92" cy="69" r="1.3" fill="#fff" opacity=".85"/>
            <path d="M58 60q-3-2-4 1M102 60q3-2 4 1" stroke="#1e120c" stroke-width="1.8" fill="none" stroke-linecap="round"/>
          </g>
          <!-- mejillas, nariz y sonrisa -->
          <ellipse cx="57" cy="78" rx="6.5" ry="3.8" fill="#f78f96" opacity=".45"/>
          <ellipse cx="103" cy="78" rx="6.5" ry="3.8" fill="#f78f96" opacity=".45"/>
          <path d="M78.5 74q1.5 1.5 3 0" stroke="#d98a66" stroke-width="1.8" fill="none" stroke-linecap="round"/>
          <path d="M71 80q9 11 18 0q-9 4-18 0Z" fill="#9c3b3b"/>
          <path d="M75 84.5q5 3 10 0q-5-2-10 0Z" fill="#f07c7c"/>
        </g>
        ${soloCabeza ? '' : `
        <!-- destellos que titilan alrededor (solo en temporada navideña) -->
        <g class="asis-navidad-extra asis-destellos">
          <path class="asis-destello d1" d="M22 22l2.2 6 6 2.2-6 2.2-2.2 6-2.2-6-6-2.2 6-2.2Z" fill="#f2c14e"/>
          <path class="asis-destello d2" d="M146 40l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6Z" fill="#f2c14e"/>
          <path class="asis-destello d3" d="M18 132l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8Z" fill="#8ec5d6"/>
          <path class="asis-destello d4" d="M138 148l1.4 3.8 3.8 1.4-3.8 1.4-1.4 3.8-1.4-3.8-3.8-1.4 3.8-1.4Z" fill="#ec6a98"/>
        </g>`}
      </svg>`;
    return caja;
  }

  // ---------- Búsqueda de respuestas ----------
  function puntuar(pregunta, textoNorm, palabras) {
    let puntos = 0;
    const usadas = new Set(); // cada palabra del usuario suma una sola vez (si no, "examen" y "examenes" contarían doble)
    for (const clave of pregunta._claves) {
      if (clave.includes(' ')) {
        if (textoNorm.includes(clave)) puntos += 3;
        continue;
      }
      const p = palabras.find(w => !usadas.has(w) && (w === clave || (clave.length >= 4 && w.length >= 4 && (w.startsWith(clave) || clave.startsWith(w)))));
      if (p) { usadas.add(p); puntos += 2; }
    }
    for (const p of pregunta._palabras) if (palabras.includes(p)) puntos += 1;
    return puntos;
  }

  function buscar(texto) {
    const textoNorm = normalizar(texto);
    const palabras = textoNorm.split(' ').filter(p => p && !VACIAS.has(p));
    if (!palabras.length) return [];
    return datos.preguntas
      .map(p => ({ p, puntos: puntuar(p, textoNorm, palabras) }))
      .filter(r => r.puntos >= 2)
      .sort((a, b) => b.puntos - a.puntos);
  }

  const contiene = (texto, lista) => {
    const t = normalizar(texto);
    return lista.some(e => t.includes(e));
  };

  // ---------- Mensajes ----------
  // Cada pregunta nueva queda arriba del chat y la respuesta se lee de arriba hacia abajo,
  // sin tener que devolverse. Si la respuesta cabe completa, se ve entera con lo anterior arriba.
  let ancla = null;
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
  function bajar() {
    const destino = ancla ? Math.max(0, ancla.offsetTop - 12) : registro.scrollHeight;
    registro.scrollTo({ top: destino, behavior: sinMovimiento.matches ? 'auto' : 'smooth' });
  }

  function mensajeUsuario(texto) {
    const m = el('div', 'asis-msj asis-msj-usuario');
    m.appendChild(el('p', null, texto));
    registro.appendChild(m);
    ancla = m;
    bajar();
  }

  function mensajeBot(texto, enlaces, clase) {
    const m = el('div', 'asis-msj asis-msj-bot' + (clase ? ' ' + clase : ''));
    // Cada salto de línea (\n en data/faq.json) es un párrafo; las líneas que empiezan
    // con "• " se muestran como lista.
    let lista = null;
    String(texto).split('\n').map(l => l.trim()).filter(Boolean).forEach(linea => {
      if (linea.startsWith('• ')) {
        if (!lista) { lista = el('ul', 'asis-lista'); m.appendChild(lista); }
        lista.appendChild(el('li', null, linea.slice(2)));
      } else {
        lista = null;
        m.appendChild(el('p', null, linea));
      }
    });
    if (enlaces && enlaces.length) {
      const fila = el('div', 'asis-enlaces');
      enlaces.forEach(e => {
        const a = el('a', 'asis-enlace', e.texto);
        a.href = resolverUrl(e.url);
        if (e.externo) {
          a.target = '_blank';
          a.rel = 'noopener';
          a.appendChild(el('span', 'visually-hidden', ' (se abre en otra pestaña)'));
        }
        fila.appendChild(a);
      });
      m.appendChild(fila);
    }
    registro.appendChild(m);
    bajar();
    return m;
  }

  function chips(lista, titulo) {
    const caja = el('div', 'asis-chips');
    if (titulo) caja.appendChild(el('p', 'asis-chips-titulo', titulo));
    const fila = el('div', 'asis-chips-fila');
    lista.forEach(p => {
      const b = el('button', 'asis-chip', p.boton || p.pregunta);
      b.type = 'button';
      b.addEventListener('click', () => responderPregunta(p, true));
      fila.appendChild(b);
    });
    caja.appendChild(fila);
    registro.appendChild(caja);
    bajar();
  }

  function mostrarTemas(titulo) {
    const temas = datos.temas.map(id => datos.preguntas.find(p => p.id === id)).filter(Boolean);
    chips(temas, titulo);
  }

  function responderPregunta(p, mostrarPregunta) {
    if (mostrarPregunta) mensajeUsuario(p.pregunta);
    mensajeBot(p.respuesta, p.enlaces);
  }

  function responderTexto(texto) {
    mensajeUsuario(texto);
    if (contiene(texto, CRISIS)) {
      mensajeBot('Lamento mucho que estés pasando por esto. No tienes que enfrentarlo sin ayuda.\n'
        + 'Si estás pensando en hacerte daño o tu vida está en riesgo, llama ya a la línea de emergencias 123 o ven a nuestro servicio de Urgencias, que atiende las 24 horas en la Avenida Santander No. 10-50, Roldanillo.\n'
        + 'También puedes buscar a alguien de confianza y pedirle que te acompañe.',
        [{ texto: 'Llamar al 123', url: 'tel:123' }, { texto: 'Llamar al hospital', url: 'tel:+576028912317' }],
        'asis-msj-alerta');
      return;
    }
    if (contiene(texto, EMERGENCIA)) {
      mensajeBot('Si se trata de una emergencia, no esperes: llama a la línea de emergencias 123 o acude de inmediato a nuestro servicio de Urgencias, que atiende las 24 horas en la Avenida Santander No. 10-50, Roldanillo.',
        [{ texto: 'Llamar al 123', url: 'tel:123' }, { texto: 'Llamar al hospital', url: 'tel:+576028912317' }],
        'asis-msj-alerta');
      return;
    }
    const medicamentos = datos.preguntas.find(p => p.id === 'medicamentos');
    // Las vacunas no son automedicación: esas preguntas siguen a la búsqueda normal (promoción y prevención)
    if (medicamentos && contiene(texto, MEDICAMENTO) && !contiene(texto, ['vacun'])) {
      responderPregunta(medicamentos, false);
      const entrega = datos.preguntas.find(p => p.id === 'entrega-medicamentos');
      if (entrega) chips([entrega], 'También te puede servir');
      return;
    }
    const resultados = buscar(texto);
    if (!resultados.length) {
      mensajeBot(datos.asistente.sinRespuesta, [
        { texto: 'Llamar 602 891 2317', url: 'tel:+576028912317' },
        { texto: 'Escribir un correo', url: 'mailto:ventanillaunica@hdsa.gov.co' },
        { texto: 'Radicar PQRSD', url: '/pqrs.html' }
      ]);
      mostrarTemas('Temas frecuentes');
      return;
    }
    responderPregunta(resultados[0].p, false);
    const otras = resultados.slice(1, 4).map(r => r.p);
    if (otras.length) chips(otras, 'También te puede servir');
  }

  // ---------- Abrir y cerrar ----------
  async function cargarDatos() {
    if (datos) return datos;
    const res = await fetch(BASE + 'data/faq.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    datos = await res.json();
    datos.preguntas.forEach(p => {
      p._claves = (p.claves || []).map(normalizar);
      p._palabras = normalizar(p.pregunta).split(' ').filter(w => w.length > 3 && !VACIAS.has(w));
    });
    return datos;
  }

  async function abrir() {
    focoPrevio = document.activeElement;
    raiz.classList.add('abierto');
    clearTimeout(temporizadorGlobo);
    raiz.classList.remove('globo-visible');
    lanzador.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    if (!registro.childElementCount) {
      try {
        await cargarDatos();
        panel.querySelector('.asis-aviso').textContent = datos.asistente.aviso;
        mensajeBot(datos.asistente.saludo);
        mostrarTemas();
      } catch (err) {
        console.error('[asistente] No se pudieron cargar las preguntas:', err);
        registro.appendChild(el('p', 'asis-msj asis-msj-bot',
          'No pude cargar las preguntas frecuentes. Comunícate al 602 891 2317.'));
      }
    }
    // En dispositivos moviles no se abre el teclado de una vez: así se ven primero los temas.
    if (window.matchMedia('(min-width: 576px)').matches) entrada.focus();
    else panel.querySelector('.asis-cerrar').focus();
  }

  function cerrar() {
    raiz.classList.remove('abierto');
    lanzador.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    (focoPrevio && document.contains(focoPrevio) ? focoPrevio : lanzador).focus();
    mostrarGlobo(4000);
  }

  // El globo "¿Te ayudo?" saluda un momento y se recoge para no tapar la página;
  // vuelve al pasar el mouse o enfocar a Antonia (css/asistente.css).
  let temporizadorGlobo = 0;
  function mostrarGlobo(ms) {
    clearTimeout(temporizadorGlobo);
    raiz.classList.add('globo-visible');
    temporizadorGlobo = setTimeout(() => raiz.classList.remove('globo-visible'), ms);
  }

  // ---------- Construcción ----------
  function construir() {
    raiz = el('div', 'asistente-hdsa');

    lanzador = el('button', 'asis-lanzador');
    lanzador.type = 'button';
    lanzador.setAttribute('aria-expanded', 'false');
    lanzador.setAttribute('aria-controls', 'asis-panel');
    lanzador.appendChild(avatar('asis-avatar'));
    // Placa con el nombre, como un carnet: para que la gente la reconozca (también en celular)
    const placa = el('span', 'asis-placa');
    placa.setAttribute('aria-hidden', 'true');
    placa.innerHTML = '<i class="bi bi-plus-lg"></i><span><b>Antonia</b><small>Asistente virtual</small></span>';
    lanzador.appendChild(placa);
    const globo = el('span', 'asis-globo');
    globo.appendChild(el('strong', null, '¿Te ayudo?'));
    globo.appendChild(el('span', 'asis-globo-normal', 'Preguntas frecuentes'));
    // En temporada navideña (clase navidad en <html>) css/asistente.css muestra esta línea en su lugar
    globo.appendChild(el('span', 'asis-globo-navidad', '¡Feliz Navidad! Pregúntame'));
    lanzador.appendChild(globo);
    lanzador.appendChild(el('span', 'visually-hidden', 'Abrir asistente virtual de preguntas frecuentes'));
    globo.setAttribute('aria-hidden', 'true');

    panel = el('div', 'asis-panel');
    panel.id = 'asis-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'asis-titulo');

    const cabeza = el('div', 'asis-cabeza');
    cabeza.appendChild(avatar('asis-avatar-mini', true));
    const titulos = el('div', 'asis-titulos');
    const h = el('h2', 'asis-titulo', 'Antonia');
    h.id = 'asis-titulo';
    titulos.appendChild(h);
    titulos.appendChild(el('p', 'asis-subtitulo', 'Asistente virtual'));
    cabeza.appendChild(titulos);
    const temasBtn = el('button', 'asis-icono-btn');
    temasBtn.type = 'button';
    temasBtn.innerHTML = '<i class="bi bi-grid-3x3-gap-fill" aria-hidden="true"></i><span class="visually-hidden">Ver temas</span>';
    temasBtn.title = 'Ver temas';
    // Los temas pedidos con este botón se muestran al final del chat (sin pregunta que anclar)
    temasBtn.addEventListener('click', () => { if (datos) { ancla = null; mostrarTemas('Temas frecuentes'); } });
    cabeza.appendChild(temasBtn);
    const x = el('button', 'asis-icono-btn asis-cerrar');
    x.type = 'button';
    x.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i><span class="visually-hidden">Cerrar asistente</span>';
    x.title = 'Cerrar';
    x.addEventListener('click', cerrar);
    cabeza.appendChild(x);

    registro = el('div', 'asis-registro');
    registro.setAttribute('role', 'log');
    registro.setAttribute('aria-live', 'polite');
    registro.setAttribute('aria-label', 'Conversación con Antonia');
    registro.tabIndex = 0;

    formulario = el('form', 'asis-form');
    formulario.setAttribute('autocomplete', 'off');
    const etiqueta = el('label', 'visually-hidden', 'Escribe tu pregunta');
    etiqueta.htmlFor = 'asis-entrada';
    entrada = el('input', 'asis-entrada');
    entrada.id = 'asis-entrada';
    entrada.type = 'text';
    entrada.maxLength = 200;
    entrada.placeholder = 'Escribe tu pregunta…';
    entrada.setAttribute('enterkeyhint', 'send');
    const enviar = el('button', 'asis-enviar');
    enviar.type = 'submit';
    enviar.innerHTML = '<i class="bi bi-send-fill" aria-hidden="true"></i><span class="visually-hidden">Enviar</span>';
    formulario.append(etiqueta, entrada, enviar);
    formulario.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const texto = entrada.value.trim();
      if (!texto || !datos) return;
      entrada.value = '';
      responderTexto(texto);
    });

    const aviso = el('p', 'asis-aviso', 'No reemplaza una consulta médica ni atiende emergencias.');

    panel.append(cabeza, registro, formulario, aviso);
    raiz.append(panel, lanzador);
    document.body.appendChild(raiz);
    setTimeout(() => { if (!raiz.classList.contains('abierto')) mostrarGlobo(8000); }, 1200);

    lanzador.addEventListener('click', () => (panel.hidden ? abrir() : cerrar()));
    panel.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') cerrar(); });

    // Cuando el pie de página entra en pantalla, Antonia sube con él para no taparlo
    let pendiente = false;
    const ajustar = () => {
      pendiente = false;
      const pie = document.querySelector('footer.pie') || document.getElementById('footer-placeholder');
      if (!pie) return;
      const asoma = Math.max(0, window.innerHeight - pie.getBoundingClientRect().top);
      // Si el pie ocupa casi toda la pantalla (celular, al final) no queda sitio: se oculta hasta volver a subir
      const tope = Math.max(0, window.innerHeight - 190);
      raiz.style.setProperty('--asis-pie', Math.round(Math.min(asoma, tope)) + 'px');
      raiz.classList.toggle('sin-sitio', asoma > tope);
    };
    const programar = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(ajustar); } };
    window.addEventListener('scroll', programar, { passive: true });
    window.addEventListener('resize', programar);
    // El contenido puede crecer después (noticias, imágenes): se vuelve a medir
    if ('ResizeObserver' in window) new ResizeObserver(programar).observe(document.body);
    ajustar();
  }

  function iniciar() {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = BASE + 'css/asistente.css?v=11';
    // Se construye cuando llega el CSS para que no aparezca sin estilos.
    css.onload = construir;
    css.onerror = () => console.error('[asistente] No se pudo cargar css/asistente.css');
    document.head.appendChild(css);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
