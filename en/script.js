// =========================================================
// PORTFOLIO 3D · Faisal Alahdab
// Sin librerías: solo CSS 3D (perspective, translateZ) y JS.
// =========================================================

const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const esMovil = () => window.innerWidth < 860;


// ---------------------------------------------------------
// 1. TEXTO GIGANTE QUE LLENA EL ANCHO
// Medimos el texto a 100px y con una regla de tres sacamos el
// tamaño que ocupa todo el ancho. El tope (data-ajustar) es una
// fracción de la altura de la pantalla.
// ---------------------------------------------------------
function ajustarTexto() {
  document.querySelectorAll("[data-ajustar]").forEach((bloque) => {
    const lineas = bloque.querySelectorAll(".linea-ajustable");
    const tope = window.innerHeight * Number(bloque.dataset.ajustar);

    bloque.style.fontSize = "100px";
    let masAncha = 0;
    lineas.forEach((l) => (masAncha = Math.max(masAncha, l.scrollWidth)));

    const tamano = Math.min((100 * bloque.clientWidth) / masAncha, tope);
    bloque.style.fontSize = Math.floor(tamano) + "px";
  });
}
ajustarTexto();
document.fonts.ready.then(ajustarTexto);


// ---------------------------------------------------------
// 2. SIN MOVIMIENTO: si el sistema lo pide, la página se
// muestra plana (el CSS se encarga con la clase .estatico).
// ---------------------------------------------------------
if (sinMovimiento) {
  document.documentElement.classList.add("estatico");
  window.addEventListener("resize", ajustarTexto);
} else {
  iniciarViaje3D();
}


// ---------------------------------------------------------
// 3. EL VIAJE 3D
// ---------------------------------------------------------
function iniciarViaje3D() {
  const viaje = document.querySelector(".viaje");
  const mundo = document.querySelector(".mundo");
  const escenario = document.querySelector(".escenario");
  const lienzo = document.querySelector(".suelo");
  const pincel = lienzo.getContext("2d");
  const intro = document.querySelector(".intro");
  const nombre = document.querySelector(".nombre");
  const barra = document.querySelector(".progreso span");
  const capas = [...document.querySelectorAll(".capa")];
  const profundidades = capas.map((c) => parseFloat(c.style.getPropertyValue("--z")));

  const limitar = (n, min, max) => Math.min(Math.max(n, min), max);

  // Curva "ease-in-out" fuerte: la cámara frena casi del todo
  // delante de cada escena y acelera entre una y otra.
  const suavizar = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);

  // --- Medidas que solo cambian al redimensionar ---
  // Las guardamos para no preguntarle al navegador en cada fotograma
  // (preguntar medidas en cada fotograma es una causa típica de tirones).
  let inicio = 0;
  let recorrido = 1;
  let alturaViaje = 0;
  let paradas = [];

  // Datos de la cámara para dibujar el suelo
  let focal = 900;    // la "perspective" del CSS
  let centroY = 0;    // altura del horizonte (perspective-origin)
  let ppp = 1;        // píxeles reales por píxel CSS (pantallas retina)

  function medir() {
    inicio = viaje.offsetTop;
    focal = parseFloat(getComputedStyle(escenario).perspective) || 900;
    centroY = window.innerHeight * 0.42;
    ppp = Math.min(window.devicePixelRatio || 1, 2);
    lienzo.width = Math.round(window.innerWidth * ppp);
    lienzo.height = Math.round(window.innerHeight * ppp);
    alturaViaje = viaje.offsetHeight;
    recorrido = alturaViaje - window.innerHeight;
    // Paradas de la cámara: un poco antes de cada escena.
    // En móvil nos paramos algo más lejos para que todo quepa.
    const separacion = esMovil() ? 260 : 150;
    paradas = [0, ...profundidades.map((z) => Math.abs(z) - separacion)];
  }

  // --- Cuadraditos de la portada ---
  // Menos cuadraditos en móvil: la pantalla es vertical y hay que
  // mover menos elementos.
  const contenedor = document.querySelector(".intro-pixeles");
  const columnas = esMovil() ? 6 : 12;
  const filas = esMovil() ? 10 : 8;
  contenedor.style.setProperty("--columnas", columnas);
  const pixeles = [];
  for (let i = 0; i < columnas * filas; i++) {
    const p = document.createElement("span");
    p.turno = Math.random() * 0.9; // en qué momento desaparece
    p.fuera = false;
    contenedor.appendChild(p);
    pixeles.push(p);
  }

  // ---------------------------------------------------------
  // SUAVIZADO CON INERCIA
  // "objetivo" es donde está el scroll de verdad.
  // "actual" es donde está la cámara: en cada fotograma recorre
  // una parte de la distancia que le falta. Así, aunque la rueda
  // del ratón dé saltos, la cámara se mueve de forma continua.
  // ---------------------------------------------------------
  let objetivo = 0;
  let actual = 0;
  let animando = false;
  let ultimoTiempo = 0;
  let ultimoIntro = -1;

  function leerScroll() {
    objetivo = limitar((window.scrollY - inicio) / recorrido, 0, 1);

    // Cabecera en blanco mientras tenga el fondo oscuro debajo: desde que
    // se rompe la portada hasta que el viaje sale por arriba de la pantalla.
    const sobreOscuro =
      window.scrollY > inicio + recorrido * 0.05 &&
      window.scrollY < inicio + alturaViaje - 60;
    document.body.classList.toggle("cabecera-clara", sobreOscuro);
  }

  function bucle(tiempo) {
    // dt: milisegundos desde el fotograma anterior. Con él, la
    // velocidad es la misma en pantallas de 60 Hz y de 120 Hz.
    const dt = Math.min(tiempo - ultimoTiempo, 50);
    ultimoTiempo = tiempo;
    const factor = 1 - Math.exp(-dt * 0.009);
    actual += (objetivo - actual) * factor;

    if (Math.abs(objetivo - actual) < 0.00005) {
      actual = objetivo;
      animando = false;
    }

    pintar(actual);
    if (animando) requestAnimationFrame(bucle);
  }

  function arrancar() {
    leerScroll();
    if (!animando) {
      animando = true;
      ultimoTiempo = performance.now();
      requestAnimationFrame(bucle);
    }
  }

  // ---------------------------------------------------------
  // PINTAR UN FOTOGRAMA
  // Solo escribimos transform y opacity: son las dos propiedades
  // que la tarjeta gráfica anima sin recalcular la página.
  // ---------------------------------------------------------
  function pintar(progreso) {
    // ----- Portada (primer 10 % del viaje) -----
    const pIntro = limitar(progreso / 0.1, 0, 1);
    if (pIntro !== ultimoIntro) {
      pixeles.forEach((p) => {
        const fuera = pIntro > p.turno;
        if (fuera !== p.fuera) {
          p.fuera = fuera;
          p.classList.toggle("fuera", fuera);
        }
      });
      nombre.style.transform = `scale(${1 + pIntro * 1.6})`;
      nombre.style.opacity = Math.max(0, 1 - pIntro * 1.2);
      intro.classList.toggle("terminada", pIntro >= 1);
      ultimoIntro = pIntro;
    }

    // ----- Cámara -----
    const pCamara = limitar((progreso - 0.06) / 0.94, 0, 1);
    const tramos = paradas.length - 1;
    const tramo = Math.min(Math.floor(pCamara * tramos), tramos - 1);
    const t = suavizar(pCamara * tramos - tramo);
    const z = paradas[tramo] + (paradas[tramo + 1] - paradas[tramo]) * t;

    const giroY = Math.sin(pCamara * Math.PI * 3) * 5;
    const giroX = 2 + Math.cos(pCamara * Math.PI * 2) * 1.5;
    // CSS aplica las transformaciones de derecha a izquierda: primero
    // acercamos el mundo y luego giramos, así el giro es "de cámara".
    mundo.style.transform = `rotateX(${giroX}deg) rotateY(${giroY}deg) translate3d(0, 0, ${z}px)`;

    dibujarSuelo(z, giroX, giroY);

    // ----- Escenas -----
    capas.forEach((capa, i) => {
      const distancia = profundidades[i] + z;
      let opacidad;
      if (distancia < -2200) opacidad = 0;
      else if (distancia < -700) opacidad = (distancia + 2200) / 1500;
      else if (distancia < 150) opacidad = 1;
      else opacidad = Math.max(0, 1 - (distancia - 150) / 350);

      // Las escenas invisibles se ocultan del todo: el navegador no las dibuja
      const visible = opacidad > 0;
      if (visible !== capa.visible) {
        capa.visible = visible;
        capa.style.visibility = visible ? "visible" : "hidden";
      }
      if (visible) capa.style.opacity = opacidad.toFixed(3);
      capa.classList.toggle("activa", distancia > -900 && distancia < 400);
    });

    barra.style.transform = `scaleX(${progreso})`;
  }

  // ---------------------------------------------------------
  // SUELO EN PERSPECTIVA
  // La fórmula de la perspectiva: un punto a una profundidad "d"
  // se dibuja en pantalla a una distancia del centro de:
  //      distancia_real * focal / d
  // Cuanto más lejos (d grande), más cerca del horizonte.
  // ---------------------------------------------------------
  const ALTURA = 300;     // a cuántos px por debajo de la cámara está el suelo
  const CASILLA = 200;    // tamaño de cada cuadrado
  const LEJOS = 7000;     // hasta dónde dibujamos
  const CERCA = 60;       // no dibujamos lo que está casi encima de la cámara

  function dibujarSuelo(z, giroX, giroY) {
    const ancho = lienzo.width / ppp;
    const alto = lienzo.height / ppp;
    // El balanceo de la cámara mueve el punto de fuga un poco
    const fugaX = ancho / 2 - Math.tan((giroY * Math.PI) / 180) * focal;
    const fugaY = centroY - Math.tan((giroX * Math.PI) / 180) * focal;

    pincel.setTransform(ppp, 0, 0, ppp, 0, 0);
    pincel.clearRect(0, 0, ancho, alto);
    pincel.lineWidth = 1.5;

    // Líneas horizontales: se acercan al avanzar la cámara.
    // "desfase" es lo que llevamos recorrido dentro de la casilla actual.
    const desfase = z % CASILLA;
    for (let d = CASILLA - desfase; d < LEJOS; d += CASILLA) {
      if (d < CERCA) continue;
      const y = fugaY + (ALTURA * focal) / d;
      const transparencia = 0.38 * (1 - d / LEJOS); // se apagan a lo lejos
      pincel.strokeStyle = `rgba(167, 139, 250, ${transparencia})`;
      pincel.beginPath();
      pincel.moveTo(0, y);
      pincel.lineTo(ancho, y);
      pincel.stroke();
    }

    // Líneas hacia el horizonte: todas salen del punto de fuga
    const degradado = pincel.createLinearGradient(0, fugaY, 0, alto);
    degradado.addColorStop(0, "rgba(167, 139, 250, 0)");
    degradado.addColorStop(1, "rgba(167, 139, 250, 0.38)");
    pincel.strokeStyle = degradado;
    pincel.beginPath();
    for (let x = -4000; x <= 4000; x += CASILLA) {
      const yCerca = fugaY + (ALTURA * focal) / CERCA;
      pincel.moveTo(fugaX + (x * focal) / LEJOS, fugaY + (ALTURA * focal) / LEJOS);
      pincel.lineTo(fugaX + (x * focal) / CERCA, yCerca);
    }
    pincel.stroke();
  }

  // --- Eventos ---
  window.addEventListener("scroll", arrancar, { passive: true });
  window.addEventListener("resize", () => {
    ajustarTexto();
    medir();
    arrancar();
  });

  // Primer fotograma sin inercia (para no ver la cámara "llegar" al cargar)
  medir();
  leerScroll();
  actual = objetivo;
  pintar(actual);
}


// ---------------------------------------------------------
// 4. PROYECTO VILLA 4: vídeo en bucle
// Se reproduce solo mientras se ve (ahorra batería) y, si el
// sistema pide menos movimiento, se queda en la imagen fija.
// ---------------------------------------------------------
(function videoVilla() {
  const video = document.querySelector(".villa-video");
  if (!video) return;
  if (sinMovimiento) {
    video.removeAttribute("autoplay");
    video.pause();
    return;
  }
  const vigia = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => {
      if (e.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
  });
  vigia.observe(video);
})();


// ---------------------------------------------------------
// 5. VERSIÓN 2: apariciones, menú activo, app de Amorino y copiar
// ---------------------------------------------------------
document.documentElement.classList.add("js");

(function aparecer() {
  const piezas = document.querySelectorAll(".revelar");
  if (sinMovimiento || !("IntersectionObserver" in window)) {
    piezas.forEach((p) => p.classList.add("visto"));
    return;
  }
  const vigia = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("visto");
        vigia.unobserve(e.target);
      }
    });
  }, { rootMargin: "0px 0px -12% 0px" });
  piezas.forEach((p) => vigia.observe(p));
})();

(function menuActivo() {
  const enlaces = [...document.querySelectorAll('.menu a[href^="#"]')];
  const secciones = enlaces
    .map((a) => document.querySelector(a.getAttribute("href")))
    .map((el) => (el && el.tagName === "H2" ? el.closest("section") : el));
  const vigia = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => {
      const i = secciones.indexOf(e.target);
      if (i >= 0 && e.isIntersecting) {
        enlaces.forEach((a) => a.classList.remove("activo"));
        enlaces[i].classList.add("activo");
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  secciones.forEach((s) => s && vigia.observe(s));
})();

(function appAmorino() {
  const botones = document.querySelectorAll(".movil-modos button");
  const vistas = document.querySelectorAll(".movil-vista");
  botones.forEach((boton) => {
    boton.addEventListener("click", () => {
      botones.forEach((b) => b.setAttribute("aria-selected", b === boton));
      vistas.forEach((v) => (v.hidden = v.dataset.vista !== boton.dataset.modo));
    });
  });
})();

(function copiarCorreo() {
  const boton = document.querySelector(".copiar");
  if (!boton) return;
  boton.addEventListener("click", async () => {
    const correo = boton.dataset.copiar;
    try {
      await navigator.clipboard.writeText(correo);
      boton.textContent = "Copied!";
    } catch {
      const seleccion = window.getSelection();
      const rango = document.createRange();
      rango.selectNodeContents(document.querySelector(".correo-texto"));
      seleccion.removeAllRanges();
      seleccion.addRange(rango);
      boton.textContent = "Select it and copy it";
    }
    boton.classList.add("copiado");
    setTimeout(() => {
      boton.textContent = "Copy email";
      boton.classList.remove("copiado");
    }, 2200);
  });
})();


// ---------------------------------------------------------
// 6. VERSIÓN 3: demo de reservas, inclinación y botones magnéticos
// ---------------------------------------------------------
(function demoReservas() {
  const mensajes = document.querySelector(".demo-mensajes");
  const opciones = document.querySelector(".demo-opciones");
  const diaTexto = document.querySelector(".demo-agenda-dia");
  const huecos = document.querySelector(".demo-huecos");
  const wa = document.querySelector(".demo-wa");
  const waTexto = document.querySelector(".demo-wa-texto");
  if (!mensajes) return;

  const agendas = {
    Today: { "9:00": "Taken", "11:30": "Free", "13:00": "Taken", "17:00": "Free", "18:30": "Taken" },
    "Tomorrow": { "9:00": "Free", "11:30": "Taken", "13:00": "Free", "17:00": "Taken", "18:30": "Free" },
    "Saturday": { "9:00": "Taken", "11:30": "Taken", "13:00": "Free", "17:00": "Free", "18:30": "Taken" },
  };
  const espera = (ms) => new Promise((r) => setTimeout(r, sinMovimiento ? 0 : ms));
  let reserva = {};

  function burbuja(texto, clase) {
    const p = document.createElement("p");
    p.className = "va-burbuja " + clase;
    p.textContent = texto;
    mensajes.appendChild(p);
    mensajes.scrollTop = mensajes.scrollHeight;
    return p;
  }

  async function ia(texto) {
    const puntos = document.createElement("p");
    puntos.className = "va-burbuja va-ia escribiendo";
    puntos.innerHTML = "<span></span><span></span><span></span>";
    mensajes.appendChild(puntos);
    mensajes.scrollTop = mensajes.scrollHeight;
    await espera(750);
    puntos.remove();
    burbuja(texto, "va-ia");
  }

  function botones(lista, alElegir) {
    opciones.innerHTML = "";
    lista.forEach(({ texto, desactivado }) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = texto;
      b.disabled = !!desactivado;
      b.addEventListener("click", () => {
        opciones.innerHTML = "";
        burbuja(texto, "va-yo");
        alElegir(texto);
      });
      opciones.appendChild(b);
    });
    mensajes.scrollTop = mensajes.scrollHeight;
  }

  function pintarAgenda(dia, nombre, hora) {
    diaTexto.textContent = dia;
    huecos.innerHTML = "";
    Object.entries(agendas[dia]).forEach(([h, estado]) => {
      const li = document.createElement("li");
      const b = document.createElement("b");
      b.textContent = h;
      li.appendChild(b);
      const reservadoAhora = h === hora && nombre;
      li.appendChild(document.createTextNode(reservadoAhora ? nombre : estado));
      li.className = reservadoAhora ? "reservado" : estado === "Free" ? "libre" : "";
      huecos.appendChild(li);
    });
  }

  async function empezar() {
    mensajes.innerHTML = "";
    opciones.innerHTML = "";
    huecos.innerHTML = "";
    diaTexto.textContent = "Pick a day in the chat";
    wa.hidden = true;
    reserva = {};
    const negocio = typeof datosVisitante !== "undefined" && datosVisitante.negocio;
    await ia(negocio ? `Hi! I'm the assistant at ${negocio}. What day would you like to come?` : "Hi! I'm the booking assistant. What day would you like to come?");
    botones(Object.keys(agendas).map((d) => ({ texto: d })), elegirDia);
  }

  async function elegirDia(dia) {
    reserva.dia = dia;
    pintarAgenda(dia);
    await ia("Checking the calendar… These times are free:");
    const lista = Object.entries(agendas[dia]).map(([h, estado]) => ({ texto: h, desactivado: estado !== "Free" }));
    botones(lista, elegirHora);
  }

  async function elegirHora(hora) {
    reserva.hora = hora;
    await ia(`Perfect, ${reserva.dia === "Saturday" ? "Saturday" : reserva.dia.toLowerCase()} at ${hora}. What name is it for?`);
    opciones.innerHTML = "";
    const form = document.createElement("form");
    const campo = document.createElement("input");
    campo.type = "text";
    campo.maxLength = 20;
    campo.placeholder = "Your name";
    campo.setAttribute("aria-label", "Your name");
    campo.autocomplete = "off";
    const enviar = document.createElement("button");
    enviar.type = "submit";
    enviar.className = "enviar";
    enviar.textContent = "Enviar";
    form.append(campo, enviar);
    opciones.appendChild(form);
    mensajes.scrollTop = mensajes.scrollHeight;
    campo.focus({ preventScroll: true });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nombre = campo.value.trim().slice(0, 20) || "Laura";
      opciones.innerHTML = "";
      burbuja(nombre, "va-yo");
      confirmar(nombre);
    });
  }

  async function confirmar(nombre) {
    await ia(`Done, ${nombre}. You're booked in, and I'm sending the confirmation on WhatsApp.`);
    pintarAgenda(reserva.dia, nombre, reserva.hora);
    await espera(600);
    waTexto.textContent = `Hi, ${nombre}! Your booking for ${reserva.dia === "Saturday" ? "Saturday" : reserva.dia.toLowerCase()} at ${reserva.hora} is confirmed. If you can't make it, reply CANCEL.`;
    wa.hidden = false;
    if (typeof lanzarConfeti === "function") lanzarConfeti();
    await espera(400);
    opciones.innerHTML = "";
    const otra = document.createElement("button");
    otra.type = "button";
    otra.textContent = "Try again";
    otra.addEventListener("click", empezar);
    const hablar = document.createElement("button");
    hablar.type = "button";
    hablar.textContent = "I want one for my business";
    hablar.addEventListener("click", () => document.querySelector("#contacto").scrollIntoView());
    opciones.append(otra, hablar);
    mensajes.scrollTop = mensajes.scrollHeight;
  }

  const vigia = new IntersectionObserver((entradas) => {
    if (entradas[0].isIntersecting) {
      empezar();
      vigia.disconnect();
    }
  }, { threshold: 0.3 });
  vigia.observe(document.querySelector(".demo"));
})();

(function inclinacionYMagnetismo() {
  const conRaton = window.matchMedia("(pointer: fine)").matches;
  if (!conRaton || sinMovimiento) return;

  document.querySelectorAll(".caso-visual").forEach((v) => {
    v.addEventListener("mousemove", (e) => {
      const r = v.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      v.style.transform = `perspective(900px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) scale(1.01)`;
    });
    v.addEventListener("mouseleave", () => (v.style.transform = ""));
  });

  document.querySelectorAll(".boton, .copiar").forEach((b) => {
    b.addEventListener("mousemove", (e) => {
      const r = b.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      b.style.transform = `translate(${x * 0.18}px, ${y * 0.25}px)`;
    });
    b.addEventListener("mouseleave", () => (b.style.transform = ""));
  });
})();


// ---------------------------------------------------------
// 7. VERSIÓN 4: calculadora, configurador y confeti
// ---------------------------------------------------------
const formatoEuros = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const datosVisitante = { negocio: "", tipo: "peluqueria", perdidaMes: 0 };

(function calculadora() {
  const llamadas = document.querySelector("#c-llamadas");
  const cierre = document.querySelector("#c-cierre");
  const ticket = document.querySelector("#c-ticket");
  if (!llamadas) return;
  const oLlamadas = document.querySelector("#o-llamadas");
  const oCierre = document.querySelector("#o-cierre");
  const rMes = document.querySelector("#r-mes");
  const rAno = document.querySelector("#r-ano");
  const cifra = document.querySelector(".calc-cifra");
  let mostrado = 0;
  let animacion = null;

  function contar(destino) {
    cancelAnimationFrame(animacion);
    const desde = mostrado;
    const inicio = performance.now();
    const dura = sinMovimiento ? 0 : 500;
    function paso(ahora) {
      const t = dura ? Math.min((ahora - inicio) / dura, 1) : 1;
      mostrado = Math.round(desde + (destino - desde) * (1 - (1 - t) ** 3));
      rMes.textContent = formatoEuros.format(mostrado);
      if (t < 1) animacion = requestAnimationFrame(paso);
    }
    animacion = requestAnimationFrame(paso);
  }

  function calcular() {
    const l = Number(llamadas.value);
    const c = Number(cierre.value) / 10;
    const t = Math.min(Math.max(Number(ticket.value) || 0, 0), 5000);
    oLlamadas.textContent = l;
    oCierre.textContent = Number(cierre.value);
    const mes = Math.round(l * c * t * 4.33);
    datosVisitante.perdidaMes = mes;
    rAno.textContent = formatoEuros.format(mes * 12) + " €";
    contar(mes);
    cifra.classList.remove("sube");
    void cifra.offsetWidth;
    cifra.classList.add("sube");
    actualizarCorreo();
  }

  [llamadas, cierre, ticket].forEach((c) => c.addEventListener("input", calcular));
  const vigia = new IntersectionObserver((e) => {
    if (e[0].isIntersecting) { calcular(); vigia.disconnect(); }
  }, { threshold: 0.3 });
  vigia.observe(document.querySelector(".calc-panel"));
})();

(function configurador() {
  const campo = document.querySelector("#n-nombre");
  if (!campo) return;
  const vista = document.querySelector(".conf-vista");
  const tipos = {
    peluqueria: { nombre: "Hair salon", lema: "Your next haircut, one tap away.", cta: "Book now", servicios: ["Cuts", "Color", "Styling"] },
    restaurante: { nombre: "Restaurant", lema: "Book your table without waiting on the phone.", cta: "Book a table", servicios: ["Menu", "Set lunch", "Events"] },
    gimnasio: { nombre: "Gym", lema: "Your first class is waiting for you.", cta: "Try a class", servicios: ["Classes", "Timetable", "Prices"] },
    clinica: { nombre: "Clinic", lema: "Book an appointment whenever suits you.", cta: "Book a visit", servicios: ["Treatments", "Team", "First visit"] },
    tienda: { nombre: "Shop", lema: "What you're looking for, ready to collect.", cta: "See the catalog", servicios: ["New in", "Catalog", "Orders"] },
  };
  const el = (id) => document.querySelector(id);

  function pintar() {
    const nombre = campo.value.trim() || "Tu negocio";
    const t = tipos[datosVisitante.tipo];
    datosVisitante.negocio = campo.value.trim();
    const url = nombre
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "").slice(0, 24) || "yourbusiness";
    el("#v-url").textContent = url;
    el("#v-marca").textContent = nombre;
    el("#v-nombre").textContent = nombre;
    el("#v-tipo").textContent = t.nombre;
    el("#v-lema").textContent = t.lema;
    el("#v-cta").textContent = t.cta;
    el("#v-cta-menu").textContent = t.cta;
    el("#v-saludo").textContent = `Hi, I'm the assistant at ${nombre}. Can I help you book?`;
    const servicios = el("#v-servicios");
    servicios.innerHTML = "";
    t.servicios.forEach((s) => {
      const d = document.createElement("div");
      d.textContent = s;
      servicios.appendChild(d);
    });
    const cabecera = document.querySelector("#demo-negocio");
    if (cabecera) cabecera.textContent = datosVisitante.negocio ? "Bookings · " + datosVisitante.negocio : "Bookings";
    actualizarCorreo();
  }

  function destello(...ids) {
    ids.forEach((id) => {
      const n = el(id);
      n.classList.remove("cambio");
      void n.offsetWidth;
      n.classList.add("cambio");
    });
  }

  campo.addEventListener("input", pintar);
  document.querySelectorAll(".conf-tipos button").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".conf-tipos button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      datosVisitante.tipo = b.dataset.tipo;
      pintar();
      destello("#v-lema", "#v-cta", "#v-servicios", "#v-tipo");
    });
  });
  document.querySelectorAll(".conf-colores button").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".conf-colores button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      vista.style.setProperty("--marca", b.dataset.color);
    });
  });
  pintar();
})();

function actualizarCorreo() {
  const enlaces = document.querySelectorAll('.contacto a[href^="mailto:"]');
  const negocio = datosVisitante.negocio;
  let asunto = negocio ? `I want an assistant for ${negocio}` : "Hi, Faisal";
  let cuerpo = "Hi Faisal,\n\n";
  if (negocio) cuerpo += `I have a business (${negocio}) and I'm interested in what you do.\n`;
  if (datosVisitante.perdidaMes > 0) {
    cuerpo += `Your calculator says I'm missing out on about €${formatoEuros.format(datosVisitante.perdidaMes)} a month from unanswered calls.\n`;
  }
  cuerpo += "\nCan we talk?";
  const href = `mailto:ahhdabfaisal@outlook.com?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  enlaces.forEach((a) => (a.href = href));
  const intro = document.querySelector(".contacto-intro");
  if (intro && negocio) intro.textContent = `Shall we talk about ${negocio}? I'll reply myself, not an assistant.`;
}

function lanzarConfeti() {
  if (sinMovimiento) return;
  const capa = document.createElement("div");
  capa.className = "confeti";
  const colores = ["#6d28d9", "#c4b5fd", "#25d366", "#fde68a", "#ffffff"];
  for (let i = 0; i < 70; i++) {
    const p = document.createElement("i");
    p.style.left = Math.random() * 100 + "vw";
    p.style.background = colores[i % colores.length];
    p.style.setProperty("--x", (Math.random() - 0.5) * 240 + "px");
    p.style.setProperty("--r", Math.random() * 900 + "deg");
    p.style.setProperty("--t", 1.6 + Math.random() * 1.4 + "s");
    p.style.animationDelay = Math.random() * 0.3 + "s";
    capa.appendChild(p);
  }
  document.body.appendChild(capa);
  setTimeout(() => capa.remove(), 3500);
}
