// S&U Eventos: pestañas, galería, "Crea tu evento" y mensaje de WhatsApp (formato web-v1 para el bot).
const NUMERO = "50432694720";
const POR_DEFINIR = "por definir";

const EVENTOS = {
  "15": { nombre: "15 años", etiqueta: "15 años", foto: "15anos-trono-dorado" },
  boda: { nombre: "boda", etiqueta: "Boda", foto: "boda-mesa-montada" },
  cumple: { nombre: "cumpleaños", etiqueta: "Cumpleaños", foto: "cumple-backdrop-dorado" },
  baby: { nombre: "baby shower", etiqueta: "Baby shower", foto: "babyshower-arco-rosa" },
  grad: { nombre: "graduación", etiqueta: "Graduación", foto: "graduacion-globos" },
  empresa: { nombre: "evento de empresa", etiqueta: "Empresa", foto: "navidad-empresarial" },
  otro: { nombre: "otro", etiqueta: "Otro evento", foto: "salon-mesas-blancas" },
};

// [valor que va en el mensaje, nombre en pantalla, detalle, foto]
const SERVICIOS = [
  ["paquete quinceañera", "Paquete quinceañera", "Número 15, trono, bases, floreros, cofre y Torre Eiffel.", "15anos-trono-led"],
  ["decoración", "Decoración", "Globos, telas, flores, arcos y temáticas.", "15anos-arco-rosa"],
  ["mobiliario", "Mobiliario", "Mesas, sillas, sofás Luis XV y tronos.", "sofa-luis-xv"],
  ["centros de mesa", "Centros de mesa", "Floreros altos, flores naturales y velas.", "centro-mesa-dorado"],
  ["banquete", "Banquete", "Servicio de banquete para todo tipo de evento.", "banquete-platos"],
  ["meseros", "Meseros", "Atención a tus invitados.", "boda-mesa-montada"],
  ["bocadillos", "Bocadillos", "Dulces y salados, menú variado.", "bocadillos-cajas"],
  ["pastel", "Pastel", "Para toda ocasión.", "pastel-flores"],
  ["mesa de postres con candy bar", "Postres y candy bar", "Con fuente de chocolate.", "candy-bar-colores"],
  ["bases para pastel", "Bases para pastel", "Dorado y plateado.", "pastel-bases"],
  ["cámara 360", "Cámara 360", "Videos ilimitados con tu marco.", "camara360-luces"],
  ["números iluminados o espejo de bienvenida", "Números y espejo led", "Número iluminado y espejo de bienvenida.", "15anos-numero-morado"],
  ["cofre para regalos", "Cofre para regalos", "Para los regalos en efectivo.", "cofre-regalos"],
  ["animación", "Animación", "Para que nadie se quede sentado.", "15anos-escenario-luces"],
];

function limpiar(texto) {
  return String(texto == null ? "" : texto).replace(/\s+/g, " ").trim();
}

function fechaLegible(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpiar(iso));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : POR_DEFINIR;
}

function invitadosLegible(valor) {
  const t = limpiar(valor);
  const n = Number(t);
  return t && Number.isInteger(n) && n > 0 && n <= 100000 ? String(n) : POR_DEFINIR;
}

// Corta por letras (no por unidades de UTF-16) para no partir un emoji: un emoji partido rompe el enlace de WhatsApp.
function recortar(texto, max) {
  return Array.from(limpiar(texto)).slice(0, max).join("").trim();
}
const VALORES_SERVICIO = SERVICIOS.map((s) => s[0]);

// Formato web-v1: una línea por dato; el bot lo lee por las claves (ver su-eventos/RELEVO.md).
function armarMensaje(datos) {
  const d = datos || {};
  const e = EVENTOS[d.evento] || EVENTOS.otro;
  // Límites para que el mensaje no pase de 1000 caracteres (tope del bot): lugar 150, comentario 300, solo servicios conocidos.
  const servicios = (d.servicios || []).map(limpiar).filter((s) => VALORES_SERVICIO.includes(s));
  const lineas = [
    "Hola S&U Eventos, quiero cotizar este evento:",
    "Evento: " + e.nombre,
    "Fecha: " + fechaLegible(d.fecha),
    "Invitados: " + invitadosLegible(d.invitados),
    "Lugar: " + (recortar(d.lugar, 150) || POR_DEFINIR),
    "Servicios: " + (servicios.length ? servicios.join("; ") : POR_DEFINIR),
  ];
  const comentario = recortar(d.comentario, 300);
  if (comentario) lineas.push("Comentario: " + comentario);
  lineas.push("(ref: web-v1)");
  return lineas.join("\n");
}

function enlaceWhatsApp(texto) {
  return "https://wa.me/" + NUMERO + "?text=" + encodeURIComponent(texto);
}

// ---------- Chat con el bot (contrato chat-v1: su-eventos/CONTRATO-CHAT-WEB.md) ----------
// Vacío = sin servidor: el chat ofrece WhatsApp. Para probar en local: "http://127.0.0.1:<puerto del bot>".
const CHAT_API = "";
const SECCIONES = ["inicio", "servicios", "galeria", "galeria-15-anos", "galeria-bodas", "galeria-cumpleanos", "galeria-baby-shower", "galeria-empresas", "camara-360", "paquete-quinceanera", "crea-tu-evento", "como-trabajamos", "preguntas", "contacto"];
const NO_ENTENDI = "Perdón, no te entendí. ¿Me lo escribes de otra forma?";

function normalizarRespuesta(datos) {
  const d = datos || {};
  const texto = typeof d.respuesta === "string" ? d.respuesta.trim().slice(0, 2000) : "";
  const wa = typeof d.whatsapp_texto === "string" && d.whatsapp_texto.trim() ? d.whatsapp_texto.trim() : "Hola S&U Eventos, quiero información sobre sus servicios.";
  return {
    respuesta: texto || NO_ENTENDI,
    irA: SECCIONES.includes(d.ir_a) ? d.ir_a : null,
    whatsapp: d.pasar_a_whatsapp === true ? enlaceWhatsApp(wa) : null,
  };
}

function crearCliente(api, fetchFn) {
  let token = null;
  async function llamar(ruta, cuerpo, conToken) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const reloj = ctrl && setTimeout(() => ctrl.abort(), 15000);
    try {
      const headers = { "Content-Type": "application/json" };
      if (conToken) headers["X-Sesion"] = token;
      return await fetchFn(api + ruta, { method: "POST", headers, body: JSON.stringify(cuerpo), signal: ctrl ? ctrl.signal : undefined });
    } finally {
      clearTimeout(reloj);
    }
  }
  async function sesion() {
    const r = await llamar("/api/web/sesion", {}, false);
    const d = r.ok ? await r.json() : null;
    if (!d || typeof d.token !== "string" || !d.token) throw new Error("sin sesión");
    token = d.token;
    return typeof d.saludo === "string" && d.saludo.trim() ? d.saludo.trim() : "¡Hola! Soy el asistente de S&U Eventos. ¿Qué vas a celebrar?";
  }
  return {
    async saludo() {
      if (!api) return { ok: false, motivo: "sin-servidor" };
      try {
        return { ok: true, saludo: await sesion() };
      } catch (_) {
        return { ok: false, motivo: "sin-servidor" };
      }
    },
    async enviar(texto, seccion) {
      const t = String(texto == null ? "" : texto).trim();
      if (!t) return { ok: false, motivo: "vacio" };
      if (t.length > 1000) return { ok: false, motivo: "largo" };
      if (!api) return { ok: false, motivo: "sin-servidor" };
      try {
        for (let intento = 0; intento < 2; intento++) {
          if (!token) await sesion();
          const r = await llamar("/api/web/mensaje", { texto: t, seccion_actual: seccion || null }, true);
          if (r.status === 401) {
            token = null; // vencido: sesión nueva y un reintento
            continue;
          }
          if (r.status === 413) return { ok: false, motivo: "largo" };
          if (r.status === 429) return { ok: false, motivo: "muchos" };
          if (!r.ok) return { ok: false, motivo: "error" };
          return Object.assign({ ok: true }, normalizarRespuesta(await r.json()));
        }
        return { ok: false, motivo: "error" };
      } catch (_) {
        return { ok: false, motivo: "sin-servidor" };
      }
    },
  };
}

if (typeof module !== "undefined") module.exports = { armarMensaje, enlaceWhatsApp, normalizarRespuesta, crearCliente, SECCIONES };

if (typeof document !== "undefined") {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const foto = (n, w = 440) => "img/" + n + "-" + w + ".webp";
  document.documentElement.classList.add("js");

  // ---------- Pestañas por #hash ----------
  let seccion = "inicio"; // la que se le manda al bot como seccion_actual
  const PANELES = ["inicio", "servicios", "galeria", "crea-tu-evento", "contacto"];
  function mostrar(id, enfocar) {
    if (!PANELES.includes(id)) return;
    $$("[data-panel]").forEach((p) => (p.hidden = p.id !== id));
    $$("[data-ir]").forEach((a) => (a.dataset.ir === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    seccion = id;
    const panel = document.getElementById(id);
    document.title = panel.dataset.titulo + " · S&U Eventos";
    if (enfocar) {
      window.scrollTo(0, 0);
      $("h1, h2", panel).focus({ preventScroll: true });
    }
  }
  addEventListener("hashchange", () => ir(location.hash.slice(1), true));

  // ---------- Estado de "Crea tu evento" (se guarda por si recarga) ----------
  const CLAVE = "su-evento-web-v1";
  let estado = { evento: "", fecha: "", invitados: "", lugar: "", servicios: [], comentario: "", paso: 1 };
  try {
    Object.assign(estado, JSON.parse(localStorage.getItem(CLAVE)) || {});
  } catch (_) {}
  const guardar = () => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(estado));
    } catch (_) {}
  };

  // ---------- Armar tarjetas desde los datos ----------
  $("#tipos").innerHTML = Object.entries(EVENTOS)
    .map(([k, e]) => `<label class="tipo"><input type="radio" name="evento" value="${k}"><img src="${foto(e.foto)}" alt="" width="440" height="440" loading="lazy" decoding="async"><span>${e.etiqueta}</span></label>`)
    .join("");
  $("#tiles").innerHTML = SERVICIOS.map(
    ([v, n, d, f]) => `<label class="tile"><input type="checkbox" name="servicio" value="${v}"><img src="${foto(f)}" alt="" width="440" height="440" loading="lazy" decoding="async"><span class="tile-texto"><span class="tile-nombre">${n}</span><span class="tile-detalle">${d}</span></span><svg class="tile-marca" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></label>`
  ).join("");

  const form = $("#form-crea");
  const pasos = $$(".paso", form);
  const hoy = new Date();
  form.elements.fecha.min = new Date(hoy.getTime() - hoy.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

  function aviso(texto) {
    const a = $("#aviso");
    a.textContent = texto;
    a.classList.add("visible");
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => a.classList.remove("visible"), 2600);
  }

  // Pinta todo lo que depende del estado
  function pintar() {
    $$('input[name="evento"]', form).forEach((i) => (i.checked = i.value === estado.evento));
    $$('input[name="servicio"]', form).forEach((i) => (i.checked = estado.servicios.includes(i.value)));
    ["fecha", "invitados", "lugar", "comentario"].forEach((k) => {
      if (form.elements[k].value !== estado[k]) form.elements[k].value = estado[k];
    });
    $$("[data-servicio]").forEach((b) => b.setAttribute("aria-pressed", estado.servicios.includes(b.dataset.servicio)));
    const n = estado.servicios.length;
    $$(".contador").forEach((c) => {
      c.textContent = n || "";
      c.hidden = !n;
    });
    const e = EVENTOS[estado.evento];
    const resumen = {
      evento: e ? e.etiqueta : "Sin elegir",
      fecha: fechaLegible(estado.fecha),
      invitados: invitadosLegible(estado.invitados),
      lugar: limpiar(estado.lugar) || POR_DEFINIR,
      servicios: n ? estado.servicios.join(", ") : POR_DEFINIR,
    };
    Object.entries(resumen).forEach(([k, v]) => ($("#r-" + k).textContent = v));
    const mensaje = armarMensaje(estado);
    $("#burbuja").textContent = mensaje;
    $("#enviar").href = enlaceWhatsApp(mensaje);
    guardar();
  }

  function irPaso(n, dir) {
    estado.paso = Math.min(4, Math.max(1, n));
    pasos.forEach((p, i) => {
      p.hidden = i + 1 !== estado.paso;
      p.classList.toggle("atras", dir < 0);
    });
    $$(".progreso li").forEach((li, i) => {
      li.classList.toggle("hecho", i + 1 < estado.paso);
      if (i + 1 === estado.paso) li.setAttribute("aria-current", "step");
      else li.removeAttribute("aria-current");
    });
    $(".barra-avance").style.setProperty("--avance", (estado.paso - 1) / 3);
    $("#paso-actual").textContent = "Paso " + estado.paso + " de 4: " + pasos[estado.paso - 1].dataset.nombre;
    $("#error-paso").textContent = "";
    const atras = $('[data-mover="-1"]', form);
    const sigue = $('[data-mover="1"]', form);
    atras.hidden = estado.paso === 1;
    sigue.hidden = estado.paso === 4;
    sigue.textContent = estado.paso === 3 ? "Ver resumen" : "Siguiente";
    guardar();
  }

  function valido() {
    const p = pasos[estado.paso - 1];
    if (estado.paso === 1 && !estado.evento) {
      $("#error-paso").textContent = "Elige qué vas a celebrar para seguir.";
      return false;
    }
    const malo = $$("input", p).find((i) => !i.checkValidity());
    if (malo) {
      malo.reportValidity();
      return false;
    }
    return true;
  }

  form.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.name === "evento") estado.evento = t.value;
    else if (t.name === "servicio") estado.servicios = $$('input[name="servicio"]:checked', form).map((i) => i.value);
    else if (t.name in estado) estado[t.name] = t.value;
    if (t.name === "evento") $("#error-paso").textContent = "";
    pintar();
  });
  form.addEventListener("submit", (ev) => ev.preventDefault());
  form.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-mover], [data-paso-ir], [data-reiniciar]");
    if (!b) return;
    if (b.dataset.reiniciar !== undefined) {
      estado = { evento: "", fecha: "", invitados: "", lugar: "", servicios: [], comentario: "", paso: 1 };
      pintar();
      irPaso(1, -1);
      return;
    }
    const destino = b.dataset.pasoIr ? Number(b.dataset.pasoIr) : estado.paso + Number(b.dataset.mover);
    if (destino > estado.paso && !valido()) return;
    irPaso(destino, destino < estado.paso ? -1 : 1);
    $("#paso-actual").focus({ preventScroll: true });
    $("#crea-tu-evento").scrollIntoView({ behavior: quieto ? "auto" : "smooth" });
  });

  // Botones "Agregar" de la pestaña Servicios
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-servicio]");
    if (b) {
      const v = b.dataset.servicio;
      const ya = estado.servicios.includes(v);
      estado.servicios = ya ? estado.servicios.filter((s) => s !== v) : [...estado.servicios, v];
      pintar();
      aviso(ya ? "Quitado de tu evento" : "Agregado a tu evento (" + estado.servicios.length + ")");
      return;
    }
    const ev2 = ev.target.closest("[data-evento]");
    if (ev2) {
      estado.evento = ev2.dataset.evento;
      pintar();
      irPaso(2, 1);
    }
  });

  // ---------- Galería con filtro y visor ----------
  const FOTOS = [
    ["15", "15anos-trono-dorado", "Trono dorado con número 15 y fondo rojo"],
    ["15", "15anos-arco-rosa", "Arco rosa con globos y número 15"],
    ["15", "15anos-decoracion-verde", "Decoración de 15 años en verde con alfombra roja"],
    ["15", "15anos-escenario-luces", "Escenario de 15 años con pista iluminada"],
    ["15", "15anos-trono-led", "Trono con número 15 iluminado"],
    ["15", "15anos-trono-rosa", "Trono rosa para quinceañera"],
    ["15", "15anos-alfombra-trono", "Pasillo con alfombra roja hacia el trono de 15 años"],
    ["15", "15anos-numero-morado", "Número 15 con luces moradas"],
    ["15", "15anos-numero-led-verde", "Número 15 iluminado en verde"],
    ["bodas", "boda-mesa-montada", "Mesa montada con sillas doradas y centro de mesa"],
    ["bodas", "boda-salon", "Salón decorado para boda"],
    ["bodas", "salon-mesas-negras-doradas", "Mesas negras con sillas doradas"],
    ["bodas", "boda-sillas-tiffany", "Mesas redondas con sillas tiffany al aire libre"],
    ["bodas", "mesas-azul-rey", "Mesas con manteles azul rey"],
    ["bodas", "salon-mesas-blancas", "Salón con mesas blancas"],
    ["bodas", "salon-sillas-doradas", "Salón con mesas y sillas doradas"],
    ["bodas", "salon-mesas-montaje", "Montaje de mesas en salón"],
    ["bodas", "montaje-exterior", "Montaje de mesas al aire libre de noche"],
    ["fiestas", "babyshower-arco-rosa", "Arco de globos rosa con peluches para baby shower", "baby"],
    ["fiestas", "cumple-backdrop-dorado", "Fondo dorado con globos negro y dorado", "cumple"],
    ["fiestas", "sofa-globos-verde-dorado", "Sofá blanco con globos verde y dorado"],
    ["fiestas", "graduacion-globos", "Arco de globos negro y dorado para graduación", "cumple"],
    ["fiestas", "globos-azul-dorado", "Trono blanco con globos azul y dorado"],
    ["fiestas", "arco-globos-negro-dorado", "Arco de globos negro y dorado"],
    ["fiestas", "navidad-empresarial", "Decoración navideña para evento de empresa", "empresa"],
    ["fiestas", "pared-follaje-cortinas", "Pared de follaje con cortinas blancas"],
    ["detalles", "sofa-luis-xv", "Sofá estilo Luis XV blanco y dorado"],
    ["detalles", "sofa-blanco-corazon", "Sofá blanco con fondo de corazón"],
    ["detalles", "centro-mesa-dorado", "Centro de mesa alto dorado con flores"],
    ["detalles", "centros-mesa-altos", "Centros de mesa altos en salón"],
    ["detalles", "centros-velas-flotantes", "Centros de mesa con velas flotantes"],
    ["detalles", "flores-naranja-rosa", "Arreglo de flores naturales naranja y rosa"],
    ["detalles", "flores-azul-blanco", "Arreglo de flores azul y blanco"],
    ["detalles", "flores-centro-mesa", "Centro de mesa con flores blancas"],
    ["detalles", "bases-pastel-espejo", "Base para pastel con letra M"],
    ["detalles", "cofre-regalos", "Cofre rosa para regalos en efectivo"],
    ["detalles", "detalle-jaula-dorada", "Jaula decorativa dorada con vela"],
    ["comida", "mesa-postres-elegante", "Mesa de postres con pastel azul y velas"],
    ["comida", "fuente-chocolate", "Fuente de chocolate"],
    ["comida", "candy-bar-colores", "Candy bar de colores con fuente de chocolate"],
    ["comida", "pastel-flores", "Pastel decorado con flores"],
    ["comida", "banquete-platos", "Platos servidos de banquete"],
    ["comida", "bocadillos-cajas", "Bocadillos dulces y salados en cajas"],
    ["comida", "pastel-bases", "Pastel rosa sobre bases decorativas"],
    ["comida", "pastel-boda", "Pastel de boda con flores"],
    ["360", "camara360-luces", "Plataforma de la cámara 360 iluminada"],
    ["360", "camara360-plataforma-logo", "Plataforma 360 con el logo de S&U Eventos"],
    ["360", "camara360-terraza", "Cámara 360 en evento al aire libre"],
    ["360", "camara360-accesorios", "Accesorios divertidos para la cámara 360"],
  ];
  let vistas = [];
  let actual = 0;
  function filtrar(cat, marca) {
    $$("[data-filtro]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.filtro === cat));
    vistas = FOTOS.filter((f) => f[0] === cat);
    $("#rejilla").innerHTML = vistas
      .map(
        ([, f, alt, sub], i) =>
          `<li style="--i:${i}"${marca && sub === marca ? ' class="resaltar"' : ""}><button type="button" class="foto" data-ver="${i}" aria-label="Ver grande: ${alt}"><img src="${foto(f)}" srcset="${foto(f)} 440w, ${foto(f, 800)} 800w" sizes="(min-width: 900px) 24vw, 48vw" alt="" width="440" height="440" loading="lazy" decoding="async"></button></li>`
      )
      .join("");
    $("#cuenta-fotos").textContent = vistas.length + " fotos";
  }
  $(".filtros").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-filtro]");
    if (b) filtrar(b.dataset.filtro);
  });

  const visor = $("#visor");
  function ver(i) {
    actual = (i + vistas.length) % vistas.length;
    const [, f, alt] = vistas[actual];
    const img = $("#visor-img");
    img.src = foto(f, 800);
    img.alt = alt;
    $("#visor-texto").textContent = alt;
    $("#visor-num").textContent = actual + 1 + " de " + vistas.length;
  }
  $("#rejilla").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-ver]");
    if (!b) return;
    ver(Number(b.dataset.ver));
    visor.showModal();
  });
  $("#visor-ant").addEventListener("click", () => ver(actual - 1));
  $("#visor-sig").addEventListener("click", () => ver(actual + 1));
  $("#visor-cerrar").addEventListener("click", () => visor.close());
  visor.addEventListener("click", (ev) => ev.target === visor && visor.close());
  visor.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowLeft") ver(actual - 1);
    if (ev.key === "ArrowRight") ver(actual + 1);
  });
  let toqueX = null;
  visor.addEventListener("touchstart", (ev) => (toqueX = ev.touches[0].clientX), { passive: true });
  visor.addEventListener("touchend", (ev) => {
    const dx = ev.changedTouches[0].clientX - toqueX;
    if (toqueX !== null && Math.abs(dx) > 40) ver(actual + (dx < 0 ? 1 : -1));
    toqueX = null;
  });

  // ---------- Fotos del inicio que van cambiando (con pausa) ----------
  const slides = $$(".arco img");
  let slide = 0;
  let reloj = null;
  const pausa = $("#pausa");
  function correr(si) {
    clearInterval(reloj);
    reloj = si
      ? setInterval(() => {
          slides[slide].classList.remove("activa");
          slide = (slide + 1) % slides.length;
          slides[slide].classList.add("activa");
        }, 5000)
      : null;
    pausa.setAttribute("aria-pressed", !si);
    pausa.setAttribute("aria-label", si ? "Pausar fotos" : "Reanudar fotos");
  }
  pausa.addEventListener("click", () => correr(!reloj));
  correr(!quieto);
  if (quieto) pausa.hidden = true;

  // ---------- Ir a una sección: pestañas, #hash y el bot (ids del contrato chat-v1) ----------
  const FILTRO_DE = { "galeria-15-anos": ["15"], "galeria-bodas": ["bodas"], "galeria-cumpleanos": ["fiestas", "cumple"], "galeria-baby-shower": ["fiestas", "baby"], "galeria-empresas": ["fiestas", "empresa"] };
  const NOMBRE_DE = { inicio: "Inicio", servicios: "Servicios", galeria: "Galería", "galeria-15-anos": "fotos de 15 años", "galeria-bodas": "fotos de bodas", "galeria-cumpleanos": "fotos de cumpleaños", "galeria-baby-shower": "fotos de baby shower", "galeria-empresas": "fotos de eventos de empresa", "camara-360": "Cámara 360", "paquete-quinceanera": "Paquete quinceañera", "crea-tu-evento": "Crea tu evento", "como-trabajamos": "Así de fácil", preguntas: "Preguntas frecuentes", contacto: "Contacto" };
  function ir(id, enfocar) {
    if (!SECCIONES.includes(id)) return false;
    if (PANELES.includes(id)) {
      mostrar(id, enfocar);
      if (!enfocar) window.scrollTo(0, 0);
      return true;
    }
    $$(".resaltar").forEach((m) => m.classList.remove("resaltar"));
    const filtro = FILTRO_DE[id];
    const destino = filtro ? $(`[data-filtro="${filtro[0]}"]`) : document.getElementById(id);
    mostrar(destino.closest("[data-panel]").id, false);
    seccion = id;
    if (filtro) filtrar(filtro[0], filtro[1]);
    if (!filtro || !filtro[1]) destino.classList.add("resaltar");
    const marcados = $$(".resaltar");
    marcados[0].scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: filtro && filtro[1] ? "center" : "start" });
    setTimeout(() => marcados.forEach((m) => m.classList.remove("resaltar")), 2600);
    if (enfocar) {
      if (!destino.matches("button")) destino.setAttribute("tabindex", "-1");
      destino.focus({ preventScroll: true });
    }
    return true;
  }

  // ---------- Chat del asistente (respuestas siempre como texto plano) ----------
  const cliente = crearCliente(CHAT_API, (u, o) => fetch(u, o));
  const bot = $("#bot");
  const abrir = $("#bot-abrir");
  const lista = $("#bot-lista");
  const atajos = $("#bot-atajos");
  const formBot = $("#bot-form");
  const entrada = $("#bot-texto");
  const WA_GENERAL = enlaceWhatsApp("Hola S&U Eventos, quiero información sobre sus servicios.");
  let iniciado = false;
  let ocupado = false;

  function decir(texto, clase) {
    const li = document.createElement("div");
    li.className = "bot-msg " + (clase || "de-bot");
    const p = document.createElement("p");
    p.textContent = texto;
    li.append(p);
    lista.append(li);
    lista.scrollTop = lista.scrollHeight;
    return li;
  }
  function botonWhatsApp(li, url) {
    const a = document.createElement("a");
    a.className = "boton bot-wa";
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Seguir por WhatsApp";
    li.append(a);
    lista.scrollTop = lista.scrollHeight;
  }
  function ponerAtajos(items) {
    atajos.replaceChildren(
      ...items.map(([texto, accion]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = texto;
        b.addEventListener("click", accion);
        return b;
      })
    );
    atajos.hidden = !items.length;
  }
  function guiar(id) {
    if (!ir(id, false)) return;
    history.replaceState(null, "", "#" + id); // la dirección queda en la sección mostrada, sin disparar otro salto
    decir("Te llevé a: " + NOMBRE_DE[id] + ".", "de-bot nota");
  }
  function modoWhatsApp(texto) {
    botonWhatsApp(decir(texto), WA_GENERAL);
    formBot.hidden = true;
    $("#bot-estado").textContent = "Te atendemos por WhatsApp";
    ponerAtajos([["Ver la galería", () => guiar("galeria")], ["Ver servicios", () => guiar("servicios")], ["Crear mi evento", () => guiar("crea-tu-evento")], ["Preguntas frecuentes", () => guiar("preguntas")]]);
  }
  async function iniciar() {
    iniciado = true;
    const espera = decir("Escribiendo…", "de-bot escribiendo");
    const r = await cliente.saludo();
    espera.remove();
    if (!r.ok) return modoWhatsApp("Escríbenos por WhatsApp al 3269-4720 y te atendemos. Mientras, te muestro la página:");
    decir(r.saludo);
    formBot.hidden = false;
    ponerAtajos(["¿Qué servicios tienen?", "Quiero ver decoración de bodas", "¿Qué incluye el paquete de 15 años?", "Quiero cotizar mi evento"].map((t) => [t, () => mandar(t)]));
    entrada.focus();
  }
  async function mandar(texto) {
    const t = String(texto).trim();
    if (!t || ocupado) return;
    ocupado = true;
    formBot.querySelector("button").disabled = true;
    ponerAtajos([]);
    decir(t, "de-cliente");
    entrada.value = "";
    const espera = decir("Escribiendo…", "de-bot escribiendo");
    const r = await cliente.enviar(t, seccion);
    espera.remove();
    ocupado = false;
    formBot.querySelector("button").disabled = false;
    if (r.ok) {
      const li = decir(r.respuesta);
      if (r.whatsapp) botonWhatsApp(li, r.whatsapp);
      if (r.irA) guiar(r.irA);
    } else if (r.motivo === "muchos") decir("Vas muy rápido. Espera un momento y vuelve a escribir.");
    else if (r.motivo === "largo") decir("Tu mensaje es muy largo. Escríbelo más corto, por favor.");
    else if (r.motivo === "error") botonWhatsApp(decir("Algo falló de nuestro lado. Sigamos por WhatsApp:"), WA_GENERAL);
    else if (r.motivo === "sin-servidor") modoWhatsApp("Se cortó la conexión con el asistente. Escríbenos por WhatsApp y te atendemos:");
    if (!formBot.hidden) entrada.focus();
  }
  function abrirBot(si) {
    bot.hidden = !si;
    abrir.hidden = si;
    abrir.setAttribute("aria-expanded", si);
    if (!si) return abrir.focus();
    $("#bot-cerrar").focus();
    if (!iniciado) iniciar();
    else if (!formBot.hidden) entrada.focus();
  }
  abrir.addEventListener("click", () => abrirBot(true));
  $("#bot-cerrar").addEventListener("click", () => abrirBot(false));
  bot.addEventListener("keydown", (ev) => ev.key === "Escape" && abrirBot(false));
  formBot.addEventListener("submit", (ev) => {
    ev.preventDefault();
    mandar(entrada.value);
  });

  // ---------- Arranque ----------
  $("#wa-general").href = enlaceWhatsApp("Hola S&U Eventos, quiero información sobre sus servicios.");
  filtrar("15");
  pintar();
  irPaso(estado.paso || 1, 1);
  mostrar("inicio", false);
  if (location.hash) ir(location.hash.slice(1), false);
}
