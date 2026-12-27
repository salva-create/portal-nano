// =========================================================
// Paso 23: el service worker de Elementia ✈️
// =========================================================
// Es un mini programa que el navegador corre APARTE de la página (igual que en tus apps de gastos).
// Se pone "en medio" de cada archivo que pide la app y decide:
// ¿lo traigo de internet o uso la copia guardada?

// El nombre de la "caja" donde guardamos las copias.
// OJO: esta app va a vivir en el mismo sitio que tus apps de gastos (salva-create.github.io),
// y todas comparten la caché. Por eso nuestras cajas empiezan con "elementia-":
// así nunca tocamos las cajas de las otras apps.
const PREFIJO = "elementia-";
const CAJA = PREFIJO + "v1";

// Todos los archivos que necesita la app para funcionar sin internet.
// (Esta app tiene MUCHOS más que tus apps de gastos, porque la separamos en partes.)
// pruebas.html no está, porque esa página es solo para ti cuando programas.
const ARCHIVOS = [
  "./",
  "./index.html",
  "./estilos.css",
  "./manifest.json",
  "./datos/elementos.js",
  "./js/tema.js",
  "./js/pestanas.js",
  "./js/configuracion.js",
  "./js/tarjeta.js",
  "./js/tabla.js",
  "./js/buscador.js",
  "./js/formulas.js",
  "./js/calculadora.js",
  "./js/preguntas.js",
  "./js/quiz.js",
  "./iconos/icono-192.png",
  "./iconos/icono-512.png"
];

// 1) INSTALAR: la primera vez, guardar una copia de todos los archivos
self.addEventListener("install", function (evento) {
  evento.waitUntil(guardarArchivos());
  self.skipWaiting();   // activarse de inmediato, sin esperar a que cierres la app
});

async function guardarArchivos() {
  const caja = await caches.open(CAJA);
  // cache: "reload" = bajarlos frescos del servidor, no de la caché normal del navegador
  await caja.addAll(ARCHIVOS.map(function (archivo) {
    return new Request(archivo, { cache: "reload" });
  }));
}

// 2) ACTIVAR: borrar cajas viejas DE ESTA APP (nunca las de otras apps del mismo sitio)
self.addEventListener("activate", function (evento) {
  evento.waitUntil(borrarCajasViejas());
  self.clients.claim();   // empezar a controlar la página que ya está abierta
});

async function borrarCajasViejas() {
  const nombres = await caches.keys();
  for (const nombre of nombres) {
    if (nombre.startsWith(PREFIJO) && nombre !== CAJA) {
      await caches.delete(nombre);
    }
  }
}

// 3) CADA VEZ que la app pide un archivo...
self.addEventListener("fetch", function (evento) {
  if (evento.request.method !== "GET") {
    return;   // solo nos interesan las lecturas normales
  }
  // Solo los archivos de ESTA app; lo de otros sitios pasa directo, sin guardarse
  if (new URL(evento.request.url).origin !== self.location.origin) {
    return;
  }
  evento.respondWith(primeroInternet(evento.request));
});

// Estrategia "primero internet": si hay señal, siempre traes la versión más nueva
// (y se guarda una copia); si no hay, usas la copia guardada.
//
// ¡Y esto arregla el problema de la CACHÉ que tuvimos tantas veces! 🗂️
// Con cache: "no-cache" le decimos al navegador: "pregúntale SIEMPRE al servidor si el archivo
// cambió". Si no cambió, el servidor contesta rapidísimo "304: sigue igual" y no se baja de nuevo;
// si cambió, baja el nuevo. Así ya nunca verás una versión vieja por error.
async function primeroInternet(pedido) {
  const caja = await caches.open(CAJA);
  try {
    const respuesta = await fetch(pedido, { cache: "no-cache" });
    if (respuesta.ok) {
      caja.put(pedido, respuesta.clone());   // guardar una copia actualizada (solo si salió bien)
    }
    return respuesta;
  } catch (error) {
    // Sin internet: usar la copia guardada (o la página principal, como último recurso)
    const copia = await caja.match(pedido, { ignoreSearch: true });
    return copia || caja.match("./index.html");
  }
}
