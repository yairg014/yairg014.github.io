// S&U Eventos: personaliza el espejo de bienvenida y arma el mensaje de WhatsApp.
const NUMERO = "50432694720";
const EVENTOS = {
  "15": { espejo: "tus 15 años", mensaje: "mis 15 años", corto: "15 años" },
  boda: { espejo: "tu boda", mensaje: "mi boda", corto: "boda" },
  cumple: { espejo: "tu cumpleaños", mensaje: "mi cumpleaños", corto: "cumpleaños" },
  baby: { espejo: "tu baby shower", mensaje: "mi baby shower", corto: "baby shower" },
  grad: { espejo: "tu graduación", mensaje: "mi graduación", corto: "graduación" },
  empresa: { espejo: "tu evento de empresa", mensaje: "un evento de empresa", corto: "evento de empresa" },
};

function unirLista(items) {
  if (items.length < 2) return items.join("");
  return items.slice(0, -1).join(", ") + " y " + items[items.length - 1];
}

function armarMensaje(evento, servicios) {
  const e = EVENTOS[evento];
  let texto = "Hola S&U Eventos, quiero cotizar para " + (e ? e.mensaje : "mi evento") + ".";
  if (servicios.length) texto += " Me interesa: " + unirLista(servicios) + ".";
  return texto;
}

function enlaceWhatsApp(texto) {
  return "https://wa.me/" + NUMERO + "?text=" + encodeURIComponent(texto);
}

if (typeof document !== "undefined") {
  const formEvento = document.getElementById("form-evento");
  const formLista = document.getElementById("form-lista");
  const textoEspejo = document.getElementById("evento-texto");
  const resumen = document.getElementById("resumen");
  const contador = document.getElementById("contador");
  const enlaces = ["wa-principal", "wa-lista", "wa-flotante"].map((id) => document.getElementById(id));

  function actualizar(cambioEvento) {
    const evento = formEvento.elements.evento.value;
    const servicios = [...formLista.querySelectorAll("input:checked")].map((i) => i.value);
    const url = enlaceWhatsApp(armarMensaje(evento, servicios));
    enlaces.forEach((a) => a && (a.href = url));
    const e = EVENTOS[evento];
    if (cambioEvento && e && textoEspejo.textContent !== e.espejo) {
      textoEspejo.textContent = e.espejo;
      textoEspejo.classList.remove("aplicar");
      void textoEspejo.offsetWidth; // reinicia la animación del vinil
      textoEspejo.classList.add("aplicar");
    }
    const n = servicios.length;
    resumen.textContent = "Mensaje: " + (e ? e.corto : "tu evento") + (n ? " + " + n + (n === 1 ? " servicio" : " servicios") : "") + ".";
    contador.textContent = n
      ? "Tu lista: " + unirLista(servicios) + "."
      : "Aún no marcas nada: te cotizamos el evento completo.";
  }

  formEvento.addEventListener("change", () => actualizar(true));
  formLista.addEventListener("change", () => actualizar(false));
  formEvento.addEventListener("submit", (ev) => ev.preventDefault());
  formLista.addEventListener("submit", (ev) => ev.preventDefault());
  actualizar(true);

  // El botón flotante solo aparece cuando el del espejo ya no se ve.
  const flotante = document.getElementById("wa-flotante");
  const principal = document.getElementById("wa-principal");
  if ("IntersectionObserver" in window && flotante && principal) {
    new IntersectionObserver(([v]) => flotante.classList.toggle("visible", !v.isIntersecting)).observe(principal);
  } else if (flotante) {
    flotante.classList.add("visible");
  }
}

if (typeof module !== "undefined") module.exports = { armarMensaje, enlaceWhatsApp };
