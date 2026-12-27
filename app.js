// =============================================================
//  app.js — Lo que hace que la página "reaccione"
// =============================================================
// Paso 3.1: cambiar de sección, de pestaña y de filtro.
// Paso 3.2: leer el JSON del robot y fabricar las tarjetas.


// Lo que el usuario tiene escogido en este momento.
const estado = {
  seccion: "articulos",
  pestana: "nuevos",
  filtro: "todo-nano",
};

// De dónde sale cada pestaña. Primero se busca en datos/ (lo de verdad,
// lo que escribe el robot en GitHub). Si no existe, se usa salida-prueba/
// (lo que escribe el robot cuando practicas en tu compu).
const ARCHIVOS = {
  nuevos: "nuevos.json",
  importantes: "importantes.json",
};
const CARPETAS = ["datos", "salida-prueba"];

// Cuántos artículos enseñar por filtro (el mismo número que CANTIDAD_POR_FILTRO
// del robot). El robot a veces guarda unos de más: un artículo de grafeno que
// entró al top 10 de "Grafeno y 2D" también cuenta en "Todo nano", aunque ahí
// no esté entre los 10 primeros. Como el JSON ya viene ordenado, basta con
// quedarnos con los primeros 10.
const CANTIDAD_POR_FILTRO = 10;

// Aquí guardamos lo que ya se descargó, para no pedirlo dos veces.
const cargados = {};


// =============================================================
// 0. Favoritos ❤️ (Fase 5)
// =============================================================
// Se guardan en localStorage, como en tus apps de gastos. Guardamos el
// artículo COMPLETO, porque mañana el robot puede quitarlo del JSON y,
// si solo guardáramos su id, ya no sabríamos ni su título.
const CLAVE_FAVORITOS = "portal-nano-favoritos";

function leerFavoritos() {
  try {
    // JSON.parse convierte el texto guardado otra vez en una lista.
    return JSON.parse(localStorage.getItem(CLAVE_FAVORITOS)) || [];
  } catch (error) {
    // Si alguien lo dañó a mano, no tronamos: empezamos con la lista vacía.
    console.warn("Los favoritos guardados estaban dañados:", error);
    return [];
  }
}

function guardarFavoritos(favoritos) {
  // localStorage solo guarda TEXTO, por eso convertimos la lista con JSON.stringify.
  localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos));
  actualizarContador();
}

// El id (el número de arXiv o el DOI) es único: sirve para reconocer al artículo.
function esFavorito(id) {
  // some = "¿ALGUNO de la lista cumple esto?"
  return leerFavoritos().some((favorito) => favorito.id === id);
}

// Si ya era favorito lo quita; si no, lo agrega. Regresa true si quedó guardado.
function alternarFavorito(articulo) {
  const favoritos = leerFavoritos();
  // findIndex = "¿en qué posición está?" (o -1 si no está)
  const posicion = favoritos.findIndex((favorito) => favorito.id === articulo.id);

  if (posicion >= 0) {
    favoritos.splice(posicion, 1);          // splice(posición, 1) = quita 1 elemento ahí
    guardarFavoritos(favoritos);
    return false;
  }
  // { ...articulo, guardado: ... } = una copia del artículo con un dato extra.
  favoritos.push({ ...articulo, guardado: new Date().toISOString() });
  guardarFavoritos(favoritos);
  return true;
}

// ---------- Respaldo de favoritos (paso 5.4) ----------

// Arma el texto del archivo de respaldo.
function crearRespaldo() {
  return JSON.stringify({
    app: "portal-nano",                 // para reconocer que el archivo es nuestro
    version: 1,
    creado: new Date().toISOString(),
    favoritos: leerFavoritos(),
  }, null, 2);                          // null, 2 = con sangría, para que se pueda leer
}

// Descarga el respaldo como archivo .json
function descargarRespaldo() {
  if (leerFavoritos().length === 0) {
    mensajeRespaldo.textContent = "No tienes favoritos que respaldar todavía.";
    return;
  }
  // Un Blob es un "archivo en memoria". Le creamos una dirección temporal
  // y fingimos un clic en una liga que lo descarga.
  const archivo = new Blob([crearRespaldo()], { type: "application/json" });
  const liga = document.createElement("a");
  liga.href = URL.createObjectURL(archivo);
  liga.download = `portal-nano-favoritos-${new Date().toISOString().slice(0, 10)}.json`;
  liga.click();
  URL.revokeObjectURL(liga.href);       // ya no la necesitamos: liberamos la memoria
  mensajeRespaldo.textContent = `💾 Listo: se descargó ${liga.download}`;
}

// Recupera favoritos desde el TEXTO de un respaldo. Regresa un mensaje.
// Ojo: NO borra los que ya tienes. Solo AGREGA los que te falten.
function recuperarDesdeTexto(texto) {
  let respaldo;
  try {
    respaldo = JSON.parse(texto);
  } catch (error) {
    return "❌ Ese archivo no es un respaldo de Portal Nano (no es JSON).";
  }
  // Revisamos que sea NUESTRO y que tenga la forma correcta.
  if (!respaldo || respaldo.app !== "portal-nano" || !Array.isArray(respaldo.favoritos)) {
    return "❌ Ese archivo no es un respaldo de Portal Nano.";
  }
  const validos = respaldo.favoritos.filter((f) => f && f.id && f.titulo && Array.isArray(f.filtros));

  const favoritos = leerFavoritos();
  const yaTenia = new Set(favoritos.map((f) => f.id));
  const nuevos = validos.filter((f) => !yaTenia.has(f.id));
  guardarFavoritos([...favoritos, ...nuevos]);

  return `📂 Se recuperaron ${nuevos.length} favorito(s); ` +
         `${validos.length - nuevos.length} ya los tenías.`;
}

// El número que sale en la pestaña: "❤️ Mis favoritos (3)"
function actualizarContador() {
  const pestana = document.querySelector('[data-pestana="favoritos"]');
  const cuantos = leerFavoritos().length;
  pestana.textContent = cuantos > 0 ? `❤️ Mis favoritos (${cuantos})` : "❤️ Mis favoritos";
}

const lista = document.getElementById("lista-articulos");
const textoEstado = document.getElementById("estado");
const barraRespaldo = document.getElementById("barra-respaldo");
const mensajeRespaldo = document.getElementById("mensaje-respaldo");


// =============================================================
// 1. Leer el JSON (paso 3.2)
// =============================================================

// async = esta función se tarda (espera a internet), así que la
// página no se congela mientras tanto. await = "espera aquí la respuesta".
async function cargarPestana(pestana) {
  if (cargados[pestana]) {
    return cargados[pestana];          // ya lo teníamos
  }

  for (const carpeta of CARPETAS) {
    try {
      const respuesta = await fetch(`${carpeta}/${ARCHIVOS[pestana]}`);
      if (!respuesta.ok) {
        continue;                      // 404 = no está aquí, probamos la siguiente carpeta
      }
      const datos = await respuesta.json();
      datos.esPrueba = carpeta === "salida-prueba";
      cargados[pestana] = datos;
      return datos;
    } catch (error) {
      console.warn(`No se pudo leer ${carpeta}/${ARCHIVOS[pestana]}:`, error);
    }
  }
  return null;                         // no hay en ninguna carpeta
}


// =============================================================
// 2. Fabricar una tarjeta (paso 3.2)
// =============================================================

// Crea una etiqueta de HTML con su clase y su texto.
// ⚠️ Usamos textContent y NO innerHTML a propósito: si un título trae
// algo como "<script>", textContent lo enseña como texto normal en vez
// de ejecutarlo. Así nadie puede "colar" código en tu página.
function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto) elemento.textContent = texto;
  return elemento;
}

// "2026-12-25" → "25 dic 2026"
function fechaBonita(fecha) {
  if (!fecha) return "";
  // ¡Ojo! new Date("2026-12-25") se entiende como medianoche en Londres,
  // que en México todavía es el 24. Con "T12:00" (mediodía) no hay pierde.
  const dia = new Date(`${fecha}T12:00:00`);
  return dia.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}

// Con muchos autores, enseñamos 3 y "et al." (que significa "y otros").
function autoresCortos(autores) {
  if (autores.length <= 3) return autores.join(", ");
  return `${autores.slice(0, 3).join(", ")} et al.`;
}

// ❤️ lleno si es favorito, 🤍 vacío si no.
function pintarCorazon(boton, guardado) {
  boton.textContent = guardado ? "❤️" : "🤍";
  boton.classList.toggle("activo", guardado);
  boton.title = guardado ? "Quitar de favoritos" : "Guardar en favoritos";
  // aria-pressed le dice a los lectores de pantalla (para personas ciegas)
  // si el botón está "presionado" o no.
  boton.setAttribute("aria-pressed", guardado);
}

function fabricarTarjeta(articulo) {
  const tarjeta = crear("article", "tarjeta");
  const tarjetaDatos = articulo.tarjeta || {};

  // --- Etiquetas: confiabilidad + temas ---
  const etiquetas = crear("div", "etiquetas");
  const esPreprint = articulo.confiabilidad === "Preprint";
  // Naranja = preprint (todavía sin revisar); verde = revisado por pares.
  etiquetas.append(crear("span", esPreprint ? "etiqueta etiqueta-preprint" : "etiqueta etiqueta-revisado",
                         articulo.confiabilidad));
  for (const tema of tarjetaDatos.temas || []) {
    etiquetas.append(crear("span", "etiqueta", tema));
  }
  tarjeta.append(etiquetas);

  // --- Título con su liga ---
  const titulo = crear("h3", "tarjeta-titulo");
  const liga = crear("a", "", articulo.titulo);
  liga.href = articulo.liga;
  liga.target = "_blank";              // se abre en otra pestaña
  liga.rel = "noopener";
  titulo.append(liga);
  tarjeta.append(titulo);

  // --- Autores y fecha ---
  // Los de Crossref traen revista; a veces su fecha solo dice el año
  // (el robot rellena con "01-01"), así que ahí enseñamos solo el año.
  const partes = [autoresCortos(articulo.autores)];
  if (articulo.revista) {
    partes.push(articulo.revista, articulo.fecha.slice(0, 4));
  } else {
    partes.push(fechaBonita(articulo.fecha));
  }
  tarjeta.append(crear("p", "tarjeta-autores", partes.filter(Boolean).join(" · ")));

  // --- El resumen corto (las 2 oraciones del resumidor) ---
  if (articulo.resumen_corto && articulo.resumen_corto.length > 0) {
    const resumen = crear("ul", "tarjeta-resumen");
    resumen.lang = "en";               // "esto está en inglés": Chrome ofrece traducir
    for (const oracion of articulo.resumen_corto) {
      resumen.append(crear("li", "", oracion));
    }
    tarjeta.append(resumen);
  } else {
    tarjeta.append(crear("p", "tarjeta-sin-resumen", "Sin resumen disponible: ábrelo para ver de qué trata."));
  }

  // --- Datos clave: solo las filas que tengan algo ---
  const filas = [
    ["🧪 Materiales", tarjetaDatos.materiales],
    ["📊 Datos", tarjetaDatos.numeros],
  ];
  // Los de Crossref traen citas (paso 4.6).
  if (articulo.citas_por_ano !== undefined) {
    // toLocaleString("es-MX") pone las comas de miles: 5967 → "5,967"
    filas.unshift(["⭐ Citas", [`${Math.round(articulo.citas_por_ano).toLocaleString("es-MX")} por año ` +
                               `(${articulo.citas.toLocaleString("es-MX")} en total)`]]);
  }
  const conAlgo = filas.filter(([, valores]) => valores && valores.length > 0);

  if (conAlgo.length > 0) {
    const datos = crear("dl", "tarjeta-datos");
    for (const [nombre, valores] of conAlgo) {
      datos.append(crear("dt", "", nombre), crear("dd", "", valores.join(" · ")));
    }
    tarjeta.append(datos);
  }

  // --- Acciones ---
  const acciones = crear("div", "tarjeta-acciones");
  // arXiv → "Leer en arXiv"; Crossref → la liga lleva a la revista.
  const boton = crear("a", "boton", articulo.revista ? "Leer en la revista →" : `Leer en ${articulo.fuente} →`);
  boton.href = articulo.liga;
  boton.target = "_blank";
  boton.rel = "noopener";
  const favorito = crear("button", "boton-favorito");
  pintarCorazon(favorito, esFavorito(articulo.id));
  favorito.addEventListener("click", () => {
    const quedoGuardado = alternarFavorito(articulo);
    pintarCorazon(favorito, quedoGuardado);
    // En la pestaña de favoritos, si lo quitas, la tarjeta desaparece.
    if (estado.pestana === "favoritos") {
      dibujar();
    }
  });
  acciones.append(boton, favorito);
  tarjeta.append(acciones);

  return tarjeta;
}


// =============================================================
// 3. Dibujar la lista según la pestaña y el filtro
// =============================================================

function mensaje(icono, texto) {
  const caja = crear("div", "proximamente");
  caja.append(crear("p", "icono-grande", icono), crear("p", "", texto));
  return caja;
}

function dibujarFavoritos() {
  // Los más recién guardados primero.
  let favoritos = leerFavoritos().sort((a, b) => b.guardado.localeCompare(a.guardado));

  // "Todo nano" enseña TODOS tus favoritos (aunque alguno de solar no sea
  // "nano"); los otros filtros sí filtran.
  if (estado.filtro !== "todo-nano") {
    favoritos = favoritos.filter((a) => a.filtros.includes(estado.filtro));
  }

  textoEstado.textContent = `❤️ ${favoritos.length} favorito(s) · guardados en este navegador`;

  if (favoritos.length === 0) {
    const texto = leerFavoritos().length === 0
      ? "Todavía no tienes favoritos. Toca 🤍 en un artículo para guardarlo."
      : "No tienes favoritos de este tema.";
    lista.replaceChildren(mensaje("🤍", texto));
    return;
  }
  lista.replaceChildren(...favoritos.map(fabricarTarjeta));
}

async function dibujar() {
  // La barra de respaldo solo se ve en "Mis favoritos".
  barraRespaldo.hidden = estado.pestana !== "favoritos";

  // Los favoritos no vienen del robot: vienen de tu navegador.
  if (estado.pestana === "favoritos") {
    dibujarFavoritos();
    return;
  }

  const datos = await cargarPestana(estado.pestana);
  if (!datos) {
    textoEstado.textContent = "";
    lista.replaceChildren(mensaje("📭", "Todavía no hay artículos aquí. Llegan cuando corra el robot."));
    return;
  }

  // filter: nos quedamos solo con los artículos del filtro elegido.
  // slice(0, 10): solo los primeros 10 (el JSON ya viene ordenado).
  const delFiltro = datos.articulos
    .filter((a) => a.filtros.includes(estado.filtro))
    .slice(0, CANTIDAD_POR_FILTRO);

  const actualizado = new Date(datos.actualizado).toLocaleString("es-MX", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
  textoEstado.textContent = `Actualizado: ${actualizado} · ${delFiltro.length} artículo(s)` +
                            (datos.esPrueba ? " · 🧪 datos de prueba" : "") +
                            // Sin señal, el service worker da la última copia guardada (Fase 7).
                            (navigator.onLine ? "" : " · 📴 sin conexión: copia guardada");

  if (delFiltro.length === 0) {
    lista.replaceChildren(mensaje("🔍", "No hay artículos de este tema por ahora."));
    return;
  }

  // replaceChildren quita las tarjetas viejas y pone las nuevas.
  lista.replaceChildren(...delFiltro.map(fabricarTarjeta));
}


// =============================================================
// 4. Botones (paso 3.1)
// =============================================================

// Marca como "activo" el botón elegido de un grupo y desmarca a los demás.
function marcarActivo(grupo, atributo, valor) {
  grupo.forEach((boton) => {
    // classList.toggle(clase, condición): pone la clase si la condición
    // es verdadera y la quita si es falsa.
    boton.classList.toggle("activo", boton.dataset[atributo] === valor);
  });
}

// --- Secciones: Artículos / Laboratorio / Glosario ---
const botonesSeccion = document.querySelectorAll("[data-seccion]");
const secciones = document.querySelectorAll(".seccion");

function mostrarSeccion(id) {
  estado.seccion = id;
  secciones.forEach((seccion) => {
    seccion.hidden = seccion.id !== id;
  });
  marcarActivo(botonesSeccion, "seccion", id);
}

botonesSeccion.forEach((boton) => {
  boton.addEventListener("click", () => mostrarSeccion(boton.dataset.seccion));
});

// --- Pestañas: Lo más nuevo / Lo más importante / Favoritos ---
const botonesPestana = document.querySelectorAll("[data-pestana]");

botonesPestana.forEach((boton) => {
  boton.addEventListener("click", () => {
    estado.pestana = boton.dataset.pestana;
    marcarActivo(botonesPestana, "pestana", estado.pestana);
    dibujar();
  });
});

// --- Filtros: Todo nano / Grafeno y 2D / Energía solar ---
const botonesFiltro = document.querySelectorAll("[data-filtro]");

botonesFiltro.forEach((boton) => {
  boton.addEventListener("click", () => {
    estado.filtro = boton.dataset.filtro;
    marcarActivo(botonesFiltro, "filtro", estado.filtro);
    dibujar();
  });
});


// --- Botones de respaldo (paso 5.4) ---
document.getElementById("boton-descargar").addEventListener("click", descargarRespaldo);

document.getElementById("archivo-respaldo").addEventListener("change", async (evento) => {
  const archivo = evento.target.files[0];
  if (!archivo) return;                         // cerró la ventana sin escoger
  mensajeRespaldo.textContent = recuperarDesdeTexto(await archivo.text());
  evento.target.value = "";                     // para poder escoger el mismo archivo otra vez
  dibujar();
});


// =============================================================
// 5. Modo noche 🌙 (paso 3.6)
// =============================================================
// El tema inicial ya lo puso el <script> chiquito del <head>.
// Aquí solo manejamos el botón.
const botonTema = document.getElementById("boton-tema");

function ponerTema(tema) {
  if (tema === "noche") {
    document.documentElement.dataset.tema = "noche";   // <html data-tema="noche">
  } else {
    delete document.documentElement.dataset.tema;      // quitamos el atributo
  }
  // El botón enseña a qué modo te CAMBIA, no en cuál estás.
  const esNoche = tema === "noche";
  botonTema.textContent = esNoche ? "☀️" : "🌙";
  botonTema.title = esNoche ? "Cambiar a modo día" : "Cambiar a modo noche";
}

botonTema.addEventListener("click", () => {
  const nuevo = document.documentElement.dataset.tema === "noche" ? "dia" : "noche";
  ponerTema(nuevo);
  // localStorage guarda datos en el navegador aunque cierres la página
  // (igual que en tus apps de gastos).
  localStorage.setItem("portal-nano-tema", nuevo);
});

// Que el botón arranque con el ícono correcto.
ponerTema(document.documentElement.dataset.tema === "noche" ? "noche" : "dia");


// =============================================================
// 6. Instalable y sin señal 📱 (Fase 7)
// =============================================================
// Registramos el service worker (sw.js). "in navigator" revisa primero
// que el navegador sepa usarlos (casi todos los modernos sí).
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((error) => {
    console.warn("No se pudo registrar el service worker:", error);
  });
}


// ¡Arrancamos! Al abrir la página, dibujamos la pestaña inicial.
actualizarContador();
dibujar();
