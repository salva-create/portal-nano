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
      const valor = crear("dd");
      if (nombre === "🧪 Materiales") {
        valor.append(...materialesConLigas(valores));   // paso 8.3: ligas al glosario
      } else {
        valor.textContent = valores.join(" · ");
      }
      datos.append(crear("dt", "", nombre), valor);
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

  // Las tarjetas necesitan el glosario para poner las ligas de los
  // materiales (paso 8.3). Si no se pudo bajar, salen como texto normal.
  await cargarGlosario();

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
// 3b. El glosario 📖 (paso 8.2)
// =============================================================
const listaGlosario = document.getElementById("lista-glosario");
const estadoGlosario = document.getElementById("estado-glosario");
const buscador = document.getElementById("buscador-glosario");
let glosario = null;                   // los términos, cuando ya se descargaron

// Para buscar sin que importen acentos, mayúsculas ni subíndices:
// "Óxido" → "oxido", "MoS₂" → "mos2". Así encuentras "óxido" aunque
// escribas "oxido", y "MoS₂" aunque escribas "mos2".
// normalize("NFKD") separa la letra de su acento ("ó" → "o" + "´")
// y convierte "₂" en "2". Nos quedamos con la PRIMERA parte, así cada
// letra sigue siendo UNA letra y sabemos dónde resaltar.
function simplificarLetra(letra) {
  const simple = [...letra.normalize("NFKD")][0].toLowerCase();
  // Los emojis miden "2" en JavaScript; los cambiamos por un solo
  // símbolo para que las posiciones no se muevan.
  return simple.length === 1 ? simple : "�";
}

function simplificar(texto) {
  // [...texto] parte el texto en letras (también sabe partir emojis bien).
  return [...texto].map(simplificarLetra).join("");
}

// Regresa el texto en pedazos, con las palabras buscadas dentro de <mark>.
// Ejemplo: resaltar("Grafeno", ["fen"]) → ["Gra", <mark>fen</mark>, "o"]
function resaltar(texto, palabras) {
  const letras = [...texto];
  const simple = letras.map(simplificarLetra).join("");

  // 1. Marcamos qué letras coinciden con alguna palabra buscada.
  const marcada = letras.map(() => false);
  for (const palabra of palabras) {
    let posicion = simple.indexOf(palabra);
    while (posicion !== -1) {
      for (let i = posicion; i < posicion + palabra.length; i++) {
        marcada[i] = true;
      }
      posicion = simple.indexOf(palabra, posicion + 1);   // ¿aparece otra vez?
    }
  }

  // 2. Juntamos las letras seguidas que están igual (marcadas o no).
  const pedazos = [];
  let inicio = 0;
  for (let i = 1; i <= letras.length; i++) {
    if (i === letras.length || marcada[i] !== marcada[inicio]) {
      const pedazo = letras.slice(inicio, i).join("");
      // Otra vez textContent (dentro de crear), nunca innerHTML.
      pedazos.push(marcada[inicio] ? crear("mark", "", pedazo) : pedazo);
      inicio = i;
    }
  }
  return pedazos;
}

// Un párrafo con su clase y su texto resaltado.
function parrafoResaltado(clase, texto, palabras, antes = "") {
  const parrafo = crear("p", clase);
  parrafo.append(antes, ...resaltar(texto, palabras));
  return parrafo;
}

function fabricarTermino(termino, palabras) {
  const caja = crear("article", "termino");
  // El id sirve de "dirección": portal-nano/#termino-grafeno (paso 8.3).
  caja.id = `termino-${termino.id}`;

  // --- Título y su nombre en inglés ---
  const titulo = crear("h3");
  titulo.append(...resaltar(termino.termino, palabras));
  // Si en inglés se dice igual (como "preprint"), no lo repetimos.
  if (simplificar(termino.ingles) !== simplificar(termino.termino)) {
    const ingles = crear("span", "termino-ingles");
    ingles.lang = "en";
    ingles.append(...resaltar(termino.ingles, palabras));
    titulo.append(" ", ingles);
  }
  caja.append(titulo, parrafoResaltado("termino-definicion", termino.definicion, palabras));

  // --- Con qué nombres sale en las tarjetas de los artículos ---
  if (termino.materiales && termino.materiales.length > 0) {
    caja.append(parrafoResaltado("termino-materiales", termino.materiales.join(" · "),
                                 palabras, "🧪 En las tarjetas: "));
  }

  caja.append(parrafoResaltado("termino-curioso", termino.dato_curioso, palabras, "💡 "));
  return caja;
}

function dibujarGlosario() {
  // "  celda   SOLAR " → ["celda", "solar"]
  const palabras = simplificar(buscador.value).split(/\s+/).filter(Boolean);

  // Un término se queda si TODAS las palabras aparecen en algún lado.
  // every = "¿TODOS cumplen esto?" (es el primo de some).
  const encontrados = glosario.filter((termino) => {
    const todo = simplificar([termino.termino, termino.ingles, termino.definicion,
                              termino.dato_curioso, ...(termino.materiales || [])].join(" "));
    return palabras.every((palabra) => todo.includes(palabra));
  });

  estadoGlosario.textContent = palabras.length === 0
    ? `📖 ${glosario.length} términos`
    : `🔍 ${encontrados.length} de ${glosario.length} términos`;

  if (encontrados.length === 0) {
    listaGlosario.replaceChildren(mensaje("🔍",
      `No encontré "${buscador.value.trim()}". Prueba con otra palabra, también en inglés.`));
    return;
  }

  // Agrupamos por categoría, en el orden en que vienen en el JSON.
  // new Set(...) quita los repetidos: ["A", "A", "B"] → {"A", "B"}.
  const categorias = [...new Set(encontrados.map((termino) => termino.categoria))];
  const piezas = [];
  for (const categoria of categorias) {
    piezas.push(crear("h2", "grupo-glosario", categoria));
    // Primero los que tienen lo buscado EN SU NOMBRE: si buscas "perovskita",
    // "Perovskita" sale antes que "Óxido de grafeno" (que solo la menciona).
    // sort compara de dos en dos: un número negativo pone a "a" antes que "b".
    const enElNombre = (termino) =>
      palabras.every((palabra) => simplificar(termino.termino).includes(palabra)) ? 1 : 0;
    const deEsta = encontrados
      .filter((termino) => termino.categoria === categoria)
      .sort((a, b) => enElNombre(b) - enElNombre(a));
    piezas.push(...deEsta.map((termino) => fabricarTermino(termino, palabras)));
  }
  listaGlosario.replaceChildren(...piezas);
}

// ¿En qué término se explica cada material de la tarjeta? (paso 8.3)
// Ejemplo: { "MAPbI₃": "perovskita", "Grafeno": "grafeno", ... }
const materialATermino = {};

// Descarga glosario.json UNA sola vez. Antes (paso 8.2) se bajaba al abrir
// el glosario, pero ahora las tarjetas también lo necesitan para saber qué
// materiales llevan liga. Pesa poquito (unos 15 KB) y sw.js lo guarda.
// Guardamos la PROMESA (la "descarga en camino"): si dos partes de la página
// lo piden al mismo tiempo, las dos esperan la misma descarga, no dos.
let descargaGlosario = null;

function cargarGlosario() {
  if (!descargaGlosario) {
    descargaGlosario = (async () => {
      try {
        const respuesta = await fetch("glosario.json");
        if (!respuesta.ok) throw new Error(`código ${respuesta.status}`);
        glosario = (await respuesta.json()).terminos;
        for (const termino of glosario) {
          for (const material of termino.materiales || []) {
            materialATermino[material] = termino.id;
          }
        }
        return glosario;
      } catch (error) {
        console.warn("No se pudo leer glosario.json:", error);
        descargaGlosario = null;       // para poder intentarlo otra vez después
        return null;
      }
    })();
  }
  return descargaGlosario;
}

async function abrirGlosario() {
  if (!(await cargarGlosario())) {
    estadoGlosario.textContent = "";
    listaGlosario.replaceChildren(mensaje("📭", "No se pudo cargar el glosario. Revisa tu conexión."));
    return;
  }
  dibujarGlosario();
}


// =============================================================
// 3c. De la tarjeta al glosario 🔗 (paso 8.3)
// =============================================================
// Cada material con definición es una liga a "#termino-grafeno". Lo que va
// después del # se llama "hash": cambia la dirección SIN recargar la página,
// y el navegador lo guarda en su historial. Por eso el botón "atrás" de tu
// celular te regresa al artículo. 📱
const botonVolver = document.getElementById("boton-volver");
let llegoDesdeTarjeta = false;
let posicionArticulos = 0;             // dónde ibas en la lista, para regresar ahí

// "Grafeno · hBN" → [<a>Grafeno</a>, " · ", <a>hBN</a>]
function materialesConLigas(materiales) {
  const piezas = [];
  materiales.forEach((material, i) => {
    if (i > 0) piezas.push(" · ");
    const id = materialATermino[material];
    if (id) {
      const liga = crear("a", "material-liga", material);
      liga.href = `#termino-${id}`;
      liga.title = "Ver qué es en el glosario";
      piezas.push(liga);
    } else {
      piezas.push(material);           // todavía sin definición: texto normal
    }
  });
  return piezas;
}

// "#termino-perovskita" → "perovskita" (o null si el hash es otra cosa)
function terminoDelHash() {
  const hash = decodeURIComponent(location.hash);
  return hash.startsWith("#termino-") ? hash.slice("#termino-".length) : null;
}

async function irAlTermino(id) {
  buscador.value = "";                 // que una búsqueda vieja no lo esconda
  mostrarSeccion("glosario");
  botonVolver.hidden = !llegoDesdeTarjeta;
  await abrirGlosario();

  const caja = document.getElementById(`termino-${id}`);
  if (!caja) return;                   // una liga vieja o mal escrita: solo abrimos el glosario
  caja.scrollIntoView({ behavior: "smooth", block: "start" });
  // Un brillo de 2 segundos para que lo encuentres rápido.
  caja.classList.add("destacado");
  setTimeout(() => caja.classList.remove("destacado"), 2000);
}

// Quita el #... de la dirección sin agregar un paso al historial.
function quitarHash() {
  history.replaceState(null, "", location.pathname + location.search);
}

// hashchange ocurre cada vez que cambia lo que va después del #.
window.addEventListener("hashchange", () => {
  const id = terminoDelHash();
  if (id) {
    if (estado.seccion === "articulos") {
      llegoDesdeTarjeta = true;
      posicionArticulos = window.scrollY;
    }
    irAlTermino(id);
  } else if (llegoDesdeTarjeta) {
    // Tocaste "atrás" (o "← Regresar"): de vuelta al artículo, en el mismo lugar.
    llegoDesdeTarjeta = false;
    botonVolver.hidden = true;
    mostrarSeccion("articulos");
    window.scrollTo(0, posicionArticulos);
  }
});

// "← Regresar al artículo" hace lo mismo que el botón "atrás".
botonVolver.addEventListener("click", () => history.back());

// El evento "input" ocurre CADA VEZ que cambia el texto: con cada letra
// que escribes o borras. Por eso la lista se filtra mientras tecleas.
buscador.addEventListener("input", () => {
  if (glosario) dibujarGlosario();
});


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
  if (id === "glosario") {
    abrirGlosario();                   // paso 8.2
  }
}

botonesSeccion.forEach((boton) => {
  boton.addEventListener("click", () => {
    // Si cambias de sección con el menú, ya no "vienes de una tarjeta".
    llegoDesdeTarjeta = false;
    botonVolver.hidden = true;
    quitarHash();                      // si no, tocar otra vez el mismo material no haría nada
    mostrarSeccion(boton.dataset.seccion);
  });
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

// Si alguien abre una liga directa como portal-nano/#termino-grafeno
// (por ejemplo, una que te mandó un amigo), vamos directo a ese término.
if (terminoDelHash()) {
  irAlTermino(terminoDelHash());
}
