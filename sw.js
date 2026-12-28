// ===== Service worker de Portal Nano (Fase 7) =====
// Es un mini programa que el navegador corre APARTE de la página.
// Se pone "en medio" de cada archivo que pide la página y decide:
// ¿lo traigo de internet o uso la copia guardada?
// (Es el mismo que hiciste para "Mis Gastos", con su mismo cuidado.)

// OJO: tus apps de gastos y Portal Nano viven en el mismo sitio
// (salva-create.github.io) y COMPARTEN la caché del navegador. Por eso
// todas nuestras "cajas" empiezan con "portal-nano-": así nunca tocamos
// las de tus otras apps.
const PREFIJO = "portal-nano-";
// Si un día cambias la lista de ARCHIVOS, súbele el número (v2, v3...):
// así el navegador vuelve a guardar todo. v2 = se agregó glosario.json (Fase 8).
// v3 = se agregó nanoparticulas.json (Fase 9).
const CAJA = PREFIJO + "v3";

// Lo que necesita la página para abrir sin internet.
const ARCHIVOS = [
  "./",
  "./index.html",
  "./estilos.css",
  "./app.js",
  "./manifest.json",
  "./glosario.json",                   // el glosario también funciona sin señal
  "./nanoparticulas.json",             // y la galería del laboratorio
  "./icono-192.png",
  "./icono-512.png",
];

// 1) INSTALAR: la primera vez, guardar una copia de todos los archivos.
self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CAJA).then((caja) => caja.addAll(ARCHIVOS)));
  self.skipWaiting(); // activarse de inmediato, sin esperar a que cierres la página
});

// 2) ACTIVAR: borrar cajas viejas DE ESTA APP (nunca las de tus apps de gastos).
self.addEventListener("activate", (evento) => {
  evento.waitUntil(borrarCajasViejas());
  self.clients.claim(); // empezar a controlar la página que ya está abierta
});

async function borrarCajasViejas() {
  for (const nombre of await caches.keys()) {
    if (nombre.startsWith(PREFIJO) && nombre !== CAJA) {
      await caches.delete(nombre);
    }
  }
}

// 3) CADA VEZ que la página pide un archivo...
self.addEventListener("fetch", (evento) => {
  if (evento.request.method !== "GET") return;                              // solo lecturas
  if (new URL(evento.request.url).origin !== self.location.origin) return;  // solo de este sitio
  evento.respondWith(primeroInternet(evento.request));
});

// Estrategia "primero internet". ¿Por qué no "primero la copia"? Porque el
// robot cambia nuevos.json CADA MAÑANA: con "primero la copia" verías los
// artículos de hace días. Así: con señal, siempre lo más nuevo; sin señal,
// la última copia que se guardó.
async function primeroInternet(pedido) {
  const caja = await caches.open(CAJA);
  try {
    // 1. Intentar traerlo de internet. { cache: "no-cache" } = "pregúntale a
    //    GitHub si hay una versión nueva; no uses una copia guardada sin
    //    preguntar". Sin esto, durante unos 10 minutos después de subir cambios
    //    el navegador podía juntar un index.html nuevo con un app.js viejo.
    //    Si el archivo no cambió, GitHub contesta "sigue igual" (código 304)
    //    y casi no se gastan datos.
    const respuesta = await fetch(pedido, { cache: "no-cache" });
    if (respuesta.ok) {
      caja.put(pedido, respuesta.clone());        // 2. guardar una copia (solo si salió bien)
    }
    return respuesta;
  } catch (error) {
    // 3. Sin internet: usar la copia guardada.
    const copia = await caja.match(pedido);
    if (copia) return copia;
    // Si pedían la página y no hay copia exacta, damos la principal.
    if (pedido.mode === "navigate") return caja.match("./index.html");
    // Si no, un "no hay" claro (en vez de undefined, que haría tronar la página).
    return new Response("Sin conexión", { status: 503, statusText: "Sin conexión" });
  }
}
