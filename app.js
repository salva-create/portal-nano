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

// --- El aviso de "Lo más nuevo" ---
// arXiv publica de lunes a viernes. El robot no borra lo de ayer (paso 1.6),
// así que en fin de semana se ven los últimos artículos que encontró.
const avisoNuevos = document.getElementById("aviso-nuevos");

// ¿Cuántos días pasaron desde una fecha "2026-12-25" hasta hoy?
function diasDesde(fecha) {
  const entonces = new Date(`${fecha}T12:00:00`);   // mediodía, para no caer en el día anterior
  const hoy = new Date();
  hoy.setHours(12, 0, 0, 0);
  // Restar dos fechas da milisegundos: ÷ 1000 (segundos) ÷ 60 ÷ 60 ÷ 24 = días.
  return Math.round((hoy - entonces) / (1000 * 60 * 60 * 24));
}

function textoAvisoNuevos(articulos) {
  // getDay(): 0 = domingo, 1 = lunes, ..., 6 = sábado
  const dia = new Date().getDay();
  if (dia === 0 || dia === 6) {
    return "📅 Hoy es fin de semana y arXiv no publica artículos nuevos. " +
           "Estos son los últimos que encontró el robot; el lunes llegan más.";
  }
  // El artículo más reciente: como las fechas son "AAAA-MM-DD", se
  // pueden comparar como texto (la mayor es la más nueva).
  const masReciente = articulos.map((a) => a.fecha).sort().at(-1);
  if (masReciente && diasDesde(masReciente) > 3) {
    return "📅 arXiv no ha publicado artículos nuevos estos días (puede ser un día festivo). " +
           "Estos son los últimos que encontró el robot.";
  }
  return "📅 arXiv publica de lunes a viernes. Los fines de semana verás aquí los últimos artículos encontrados.";
}

async function dibujar() {
  // La barra de respaldo solo se ve en "Mis favoritos".
  barraRespaldo.hidden = estado.pestana !== "favoritos";
  // El aviso solo se ve en "Lo más nuevo" (y hasta que haya artículos).
  avisoNuevos.hidden = true;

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

  if (estado.pestana === "nuevos") {
    avisoNuevos.textContent = textoAvisoNuevos(datos.articulos);
    avisoNuevos.hidden = false;
  }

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
// ¿De qué sección llegaste al glosario? "articulos", "laboratorio" (paso 9.5)
// o null si llegaste por el menú.
let vengoDe = null;
let posicionAnterior = 0;              // dónde ibas en esa sección, para regresar ahí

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
  botonVolver.hidden = !vengoDe;
  botonVolver.textContent = vengoDe === "laboratorio" ? "← Regresar al laboratorio" : "← Regresar al artículo";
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
    if (estado.seccion !== "glosario") {
      vengoDe = estado.seccion;        // "articulos" o "laboratorio"
      posicionAnterior = window.scrollY;
    }
    irAlTermino(id);
  } else if (vengoDe) {
    // Tocaste "atrás" (o "← Regresar"): de vuelta a donde estabas, en el mismo lugar.
    const regresarA = vengoDe;
    vengoDe = null;
    botonVolver.hidden = true;
    mostrarSeccion(regresarA);
    window.scrollTo(0, posicionAnterior);
  }
});

// "← Regresar" hace lo mismo que el botón "atrás".
botonVolver.addEventListener("click", () => history.back());

// El evento "input" ocurre CADA VEZ que cambia el texto: con cada letra
// que escribes o borras. Por eso la lista se filtra mientras tecleas.
buscador.addEventListener("input", () => {
  if (glosario) dibujarGlosario();
});


// =============================================================
// 3d. El laboratorio 🧪 (Fase 9)
// =============================================================
// Las mismas fórmulas que probaste en laboratorio\superficie.py (paso 9.1).
const TAMANO_ATOMO_NM = 0.3;           // un átomo de oro mide unos 0.3 nm
const MAX_ATOMOS_POR_LADO = 50;        // el mismo "max" de la barrita

// Las fórmulas, traducidas de Python a JavaScript (paso 9.4).
// Python: n ** 3         → JavaScript: n ** 3       (¡igualito!)
// Python: max(0, n - 2)  → JavaScript: Math.max(0, n - 2)
function atomosTotales(n) {
  return n ** 3;
}

function atomosAdentro(n) {
  return Math.max(0, n - 2) ** 3;      // "cuando menos 0": sin átomos negativos
}

function atomosSuperficie(n) {
  return atomosTotales(n) - atomosAdentro(n);
}

function porcentajeSuperficie(n) {
  return 100 * atomosSuperficie(n) / atomosTotales(n);
}

const laboratorio = {
  n: 10,                               // átomos por lado (lo cambia la barrita del paso 9.3)
};

const lienzo = document.getElementById("lienzo-particula");
// El "contexto" es la caja de herramientas para dibujar en 2D:
// pinceles, colores, círculos...
const pincel = lienzo.getContext("2d");

// Lee un color de estilos.css, como "--preprint". Así el dibujo usa
// los MISMOS colores que la página, también en modo noche.
function colorDe(variable) {
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
}

// Un canvas tiene DOS tamaños: el que ves (el del CSS) y sus píxeles de
// verdad. En los celulares cada "píxel de CSS" son 2 o 3 píxeles reales
// (devicePixelRatio). Si no lo tomamos en cuenta, el dibujo sale borroso.
function prepararLienzo() {
  const lado = lienzo.clientWidth;     // lo que mide en pantalla
  const escala = window.devicePixelRatio || 1;
  lienzo.width = lado * escala;
  lienzo.height = lado * escala;
  // De aquí en adelante, dibujamos en "píxeles de CSS" y el pincel los escala solo.
  pincel.setTransform(escala, 0, 0, escala, 0, 0);
  return lado;
}

// Un átomo: un círculo con un brillo arriba a la izquierda, para que se
// vea como una esferita y no como un círculo plano.
function dibujarAtomo(x, y, radio, color) {
  const brillo = pincel.createRadialGradient(x - radio * 0.35, y - radio * 0.35, radio * 0.1, x, y, radio);
  brillo.addColorStop(0, "rgba(255, 255, 255, 0.85)");
  brillo.addColorStop(0.35, color);
  brillo.addColorStop(1, color);
  pincel.fillStyle = brillo;
  pincel.beginPath();
  pincel.arc(x, y, radio, 0, 2 * Math.PI);   // un círculo completo = 2π
  pincel.fill();
}

// Dibuja el CORTE por la mitad de un cubo de n × n × n átomos.
//
//   El (0, 0) del canvas está ARRIBA a la izquierda, y la "y" crece
//   hacia ABAJO (al revés que en matemáticas):
//
//   (0,0) ──── x ────▶
//     │  ●  ●  ●  ●
//     y  ●  ○  ○  ●
//     │  ●  ○  ○  ●
//     ▼  ●  ●  ●  ●
function dibujarParticula() {
  // Si el laboratorio está escondido, el lienzo mide 0: no hay nada que dibujar.
  if (lienzo.clientWidth === 0) return;
  const n = laboratorio.n;
  const lado = prepararLienzo();
  pincel.clearRect(0, 0, lado, lado);  // borrar el dibujo anterior

  const celda = lado / n;              // cuánto espacio le toca a cada átomo
  const radio = celda * 0.45;          // un poquito menos de la mitad, para que no se encimen
  const colorSuperficie = colorDe("--preprint");
  const colorAdentro = colorDe("--acento");

  for (let fila = 0; fila < n; fila++) {
    for (let columna = 0; columna < n; columna++) {
      // Está en la orilla si es la primera o la última fila o columna.
      // Con n = 1 o 2 no hay "adentro": todos tocan el exterior.
      const enSuperficie = n <= 2 || fila === 0 || fila === n - 1 ||
                           columna === 0 || columna === n - 1;
      // El centro de cada celda: su esquina + media celda.
      const x = columna * celda + celda / 2;
      const y = fila * celda + celda / 2;
      dibujarAtomo(x, y, radio, enSuperficie ? colorSuperficie : colorAdentro);
    }
  }

  const tamano = (n * TAMANO_ATOMO_NM).toFixed(1);   // 10 × 0.3 = "3.0"
  // "1 átomo" o "10 átomos": singular o plural según el número.
  const palabra = n === 1 ? "átomo" : "átomos";
  document.getElementById("lab-tamano").textContent =
    `${n} ${palabra} por lado · ${tamano} nm`;
  // Para los lectores de pantalla: en vez de decir solo "10", dicen la frase completa.
  barraTamano.setAttribute("aria-valuetext", `${n} ${palabra} por lado, ${tamano} nanómetros`);

  mostrarResultados(n);                // paso 9.4
  dibujarGrafica(n);
}

// --- Los resultados: las 3 cajitas y la nota (paso 9.4) ---
function mostrarResultados(n) {
  // toLocaleString("es-MX") pone las comas: 125000 → "125,000"
  document.getElementById("lab-total").textContent = atomosTotales(n).toLocaleString("es-MX");
  document.getElementById("lab-superficie").textContent = atomosSuperficie(n).toLocaleString("es-MX");
  document.getElementById("lab-porcentaje").textContent = `${porcentajeSuperficie(n).toFixed(1)} %`;

  // ¿Por qué el dibujo y el número no dicen lo mismo? El dibujo es UNA
  // rebanada (n × n); el cubo completo tiene n rebanadas, y las de hasta
  // arriba y hasta abajo son TODAS de superficie.
  const nota = document.getElementById("lab-nota");
  if (n <= 2) {
    nota.textContent = "Con tan pocos átomos, ninguno queda tapado: todos tocan el exterior.";
    return;
  }
  const enRebanada = n * n;
  const orillaRebanada = enRebanada - (n - 2) * (n - 2);
  const porcentajeRebanada = (100 * orillaRebanada / enRebanada).toFixed(1);
  nota.textContent =
    `En el dibujo (una sola rebanada) ves ${orillaRebanada.toLocaleString("es-MX")} de ` +
    `${enRebanada.toLocaleString("es-MX")} átomos en la orilla: ` +
    `${porcentajeRebanada} %. El cubo completo tiene más, ${porcentajeSuperficie(n).toFixed(1)} %, porque ` +
    `las rebanadas de hasta arriba y hasta abajo son todas de superficie.`;
}

// --- La gráfica SVG (paso 9.4) ---
// Los elementos de SVG viven en otro "idioma" (un namespace), por eso se
// crean con createElementNS y no con createElement.
const SVG = "http://www.w3.org/2000/svg";
const grafica = document.getElementById("grafica-superficie");

// Crea una figura de SVG con su clase y sus atributos.
// Ejemplo: figura("circle", "grafica-punto", { cx: 10, cy: 20, r: 5 })
function figura(tipo, clase, atributos, texto) {
  const elemento = document.createElementNS(SVG, tipo);
  if (clase) elemento.setAttribute("class", clase);
  for (const [nombre, valor] of Object.entries(atributos)) {
    elemento.setAttribute(nombre, valor);
  }
  if (texto) elemento.textContent = texto;
  return elemento;
}

// La "hoja" mide 320 × 200 (el viewBox). Dejamos márgenes para los números
// de los ejes. Igual que en el canvas, la "y" crece hacia ABAJO.
const HOJA = { ancho: 320, alto: 200, izquierda: 38, derecha: 14, arriba: 14, abajo: 32 };
const ANCHO_GRAFICA = HOJA.ancho - HOJA.izquierda - HOJA.derecha;
const ALTO_GRAFICA = HOJA.alto - HOJA.arriba - HOJA.abajo;
const MAX_NM = MAX_ATOMOS_POR_LADO * TAMANO_ATOMO_NM;   // 50 × 0.3 = 15 nm

// De "datos" a "posición en la hoja": una regla de tres.
//   0 nm → la orilla izquierda;  15 nm → la orilla derecha
//   100 % → hasta arriba;        0 %  → hasta abajo (¡al revés!)
const xDe = (nm) => HOJA.izquierda + (nm / MAX_NM) * ANCHO_GRAFICA;
const yDe = (porcentaje) => HOJA.arriba + (1 - porcentaje / 100) * ALTO_GRAFICA;

function dibujarGrafica(nActual) {
  const piezas = [];
  const abajo = yDe(0);

  // 1. La rejilla y los números del eje "y" (0 %, 25 %, 50 %...)
  for (const porcentaje of [0, 25, 50, 75, 100]) {
    const y = yDe(porcentaje);
    piezas.push(figura("line", "grafica-rejilla", { x1: HOJA.izquierda, y1: y, x2: xDe(MAX_NM), y2: y }));
    piezas.push(figura("text", "grafica-texto", { x: HOJA.izquierda - 6, y: y + 3, "text-anchor": "end" },
                       `${porcentaje} %`));
  }

  // 2. Los números del eje "x" (0, 3, 6... nm)
  for (let nm = 0; nm <= MAX_NM; nm += 3) {
    piezas.push(figura("text", "grafica-texto", { x: xDe(nm), y: abajo + 14, "text-anchor": "middle" }, `${nm}`));
  }
  piezas.push(figura("text", "grafica-texto", { x: xDe(MAX_NM / 2), y: abajo + 28, "text-anchor": "middle" },
                     "tamaño de la partícula (nm)"));

  // 3. La curva: un punto por cada tamaño, de 1 a 50 átomos por lado.
  //    "x,y x,y x,y..." es la forma en que SVG recibe una lista de puntos.
  const puntos = [];
  for (let n = 1; n <= MAX_ATOMOS_POR_LADO; n++) {
    puntos.push(`${xDe(n * TAMANO_ATOMO_NM).toFixed(1)},${yDe(porcentajeSuperficie(n)).toFixed(1)}`);
  }
  // El área sombreada: la misma curva, pero cerrada hasta el piso.
  const primeraX = xDe(TAMANO_ATOMO_NM).toFixed(1);
  const ultimaX = xDe(MAX_NM).toFixed(1);
  piezas.push(figura("polygon", "grafica-area", { points: `${primeraX},${abajo} ${puntos.join(" ")} ${ultimaX},${abajo}` }));
  piezas.push(figura("polyline", "grafica-curva", { points: puntos.join(" ") }));

  // 4. Los ejes (encima de la rejilla)
  piezas.push(figura("line", "grafica-eje", { x1: HOJA.izquierda, y1: abajo, x2: xDe(MAX_NM), y2: abajo }));
  piezas.push(figura("line", "grafica-eje", { x1: HOJA.izquierda, y1: HOJA.arriba, x2: HOJA.izquierda, y2: abajo }));

  // 5. El puntito de la partícula que tienes ahorita, con una línea guía hasta el piso.
  const x = xDe(nActual * TAMANO_ATOMO_NM);
  const y = yDe(porcentajeSuperficie(nActual));
  piezas.push(figura("line", "grafica-guia", { x1: x, y1: y, x2: x, y2: abajo }));
  piezas.push(figura("circle", "grafica-punto", { cx: x, cy: y, r: 5 }));
  // La etiqueta va a la derecha del punto, o a la izquierda si ya no cabe.
  const cabeDerecha = x < HOJA.ancho - 70;
  piezas.push(figura("text", "grafica-etiqueta",
                     { x: cabeDerecha ? x + 9 : x - 9, y: Math.max(y - 8, HOJA.arriba + 10),
                       "text-anchor": cabeDerecha ? "start" : "end" },
                     `${porcentajeSuperficie(nActual).toFixed(1)} %`));

  grafica.replaceChildren(...piezas);
}

// --- La barrita (paso 9.3) ---
const barraTamano = document.getElementById("barra-tamano");

// "input" ocurre MIENTRAS arrastras la barrita (con cada paso), no solo al
// soltarla. Es el mismo evento del buscador del glosario: por eso el dibujo
// cambia en vivo.
barraTamano.addEventListener("input", () => {
  // ¡Ojo! value siempre es TEXTO ("10"), aunque parezca número.
  // Number("10") lo convierte en el número 10, para poder hacer cuentas.
  laboratorio.n = Number(barraTamano.value);
  dibujarParticula();
});

// --- La galería de nanopartículas famosas (paso 9.5) ---
// Cada forma es una función que regresa las figuras de su dibujo, en una
// hoja de 80 × 80 con el centro en (40, 40). "c" es el color de la partícula.

// Un reflejo blanco medio transparente: hace que se vea "de bulto".
const reflejo = (cx, cy, r) => figura("circle", "", { cx, cy, r, fill: "#ffffff", "fill-opacity": 0.45 });

const FORMAS = {
  esfera: (c) => [
    figura("circle", "", { cx: 40, cy: 40, r: 24, fill: c }),
    reflejo(32, 32, 7),
  ],
  baston: (c) => [
    figura("rect", "", { x: 8, y: 30, width: 64, height: 20, rx: 10, fill: c }),
    figura("rect", "", { x: 16, y: 34, width: 38, height: 4, rx: 2, fill: "#ffffff", "fill-opacity": 0.45 }),
  ],
  triangulo: (c) => [
    figura("polygon", "", { points: "40,12 70,64 10,64", fill: c }),
    figura("polygon", "", { points: "40,24 50,42 34,42", fill: "#ffffff", "fill-opacity": 0.35 }),
  ],
  // Cuatro puntos cuánticos: el más chico azul y el más grande rojo.
  puntos: () => [[12, 5, "#3b6bff"], [27, 7, "#2fbf71"], [45, 9, "#f2b134"], [66, 12, "#e5484d"]]
    .flatMap(([cx, r, color]) => [figura("circle", "", { cx, cy: 40, r, fill: color }), reflejo(cx - r / 3, 40 - r / 3, r / 3)]),
  // Balón de fútbol: un pentágono oscuro en el centro, rodeado de hexágonos
  // claros, y 5 pentágonos más que se asoman por la orilla.
  balon: (c) => {
    // Las esquinas de un pentágono: 5 puntos en un círculo, cada 72° (360 ÷ 5).
    // Math.cos y Math.sin convierten un ángulo en una posición (x, y).
    const pentagono = (cx, cy, radio, giro) => {
      const puntos = [];
      for (let i = 0; i < 5; i++) {
        const angulo = (giro + i * 72) * Math.PI / 180;
        puntos.push(`${(cx + radio * Math.cos(angulo)).toFixed(1)},${(cy + radio * Math.sin(angulo)).toFixed(1)}`);
      }
      return puntos.join(" ");
    };
    // clipPath = "recorta todo lo que se salga de este círculo".
    const recorte = figura("clipPath", "", { id: "recorte-balon" });
    recorte.append(figura("circle", "", { cx: 40, cy: 40, r: 26 }));
    const balon = figura("g", "", { "clip-path": "url(#recorte-balon)" });
    balon.append(figura("circle", "", { cx: 40, cy: 40, r: 26, fill: "#eef0f5" }));
    for (let i = 0; i < 5; i++) {
      const angulo = (-90 + i * 72) * Math.PI / 180;
      // Costura: del pentágono del centro hacia afuera...
      balon.append(figura("line", "", { x1: 40 + 8 * Math.cos(angulo), y1: 40 + 8 * Math.sin(angulo),
                                        x2: 40 + 17 * Math.cos(angulo), y2: 40 + 17 * Math.sin(angulo),
                                        stroke: c, "stroke-width": 1.5 }));
      // ...y un pentágono de la orilla, entre dos costuras (36° más allá).
      const entre = (-90 + 36 + i * 72) * Math.PI / 180;
      balon.append(figura("polygon", "", { points: pentagono(40 + 24 * Math.cos(entre), 40 + 24 * Math.sin(entre),
                                                              7, -90 + 36 + i * 72 + 180), fill: c }));
    }
    balon.append(figura("polygon", "", { points: pentagono(40, 40, 8, -90), fill: c }));
    return [
      recorte,
      balon,
      figura("circle", "", { cx: 40, cy: 40, r: 26, fill: "none", stroke: c, "stroke-width": 2 }),
      reflejo(31, 30, 5),
    ];
  },
  // Tubo: un rectángulo, la "boca" del tubo y rayitas como la red del grafeno.
  tubo: (c) => {
    const piezas = [figura("rect", "", { x: 8, y: 26, width: 60, height: 28, fill: c })];
    for (let i = 0; i < 6; i++) {
      piezas.push(figura("line", "", { x1: 12 + i * 10, y1: 26, x2: 20 + i * 10, y2: 54,
                                       stroke: "#ffffff", "stroke-opacity": 0.35, "stroke-width": 1.5 }));
    }
    piezas.push(figura("ellipse", "", { cx: 68, cy: 40, rx: 6, ry: 14, fill: c, stroke: "#ffffff", "stroke-opacity": 0.5 }));
    return piezas;
  },
  // Cubo visto "en 3D": 3 caras, la de arriba más clara y la derecha más oscura.
  cubo: (c) => [
    figura("polygon", "", { points: "40,12 64,24 40,36 16,24", fill: c }),
    figura("polygon", "", { points: "40,12 64,24 40,36 16,24", fill: "#ffffff", "fill-opacity": 0.35 }),
    figura("polygon", "", { points: "16,24 40,36 40,66 16,54", fill: c }),
    figura("polygon", "", { points: "40,36 64,24 64,54 40,66", fill: c }),
    figura("polygon", "", { points: "40,36 64,24 64,54 40,66", fill: "#000000", "fill-opacity": 0.2 }),
  ],
  // Nanopartícula lipídica: un anillo de "cabecitas" de grasa con ARN (azul) adentro.
  lipidica: (c) => {
    const piezas = [figura("circle", "", { cx: 40, cy: 40, r: 23, fill: c, "fill-opacity": 0.25 })];
    for (let i = 0; i < 16; i++) {
      const angulo = i * (2 * Math.PI / 16);
      piezas.push(figura("circle", "", { cx: 40 + 26 * Math.cos(angulo), cy: 40 + 26 * Math.sin(angulo), r: 4, fill: c }));
    }
    const onda = [];
    for (let x = 24; x <= 56; x += 2) {
      onda.push(`${x},${(40 + 6 * Math.sin((x - 24) / 3)).toFixed(1)}`);
    }
    piezas.push(figura("polyline", "", { points: onda.join(" "), fill: "none", stroke: "#3b6bff", "stroke-width": 2.5 }));
    return piezas;
  },
  // Granitos que se pegan unos con otros, cada uno de su tamaño.
  irregular: (c) => [[32, 34, 14], [49, 30, 11], [47, 49, 13], [27, 51, 9], [58, 44, 8]]
    .map(([cx, cy, r]) => figura("circle", "", { cx, cy, r, fill: c, stroke: "#9aa3b8", "stroke-width": 1 })),
};

function fabricarNano(particula) {
  const caja = crear("article", "nano");

  // Su dibujo, en SVG (si la forma no existe, una esfera).
  const dibujo = document.createElementNS(SVG, "svg");
  dibujo.setAttribute("viewBox", "0 0 80 80");
  dibujo.setAttribute("role", "img");
  dibujo.setAttribute("aria-label", `Forma: ${particula.forma_texto}`);
  dibujo.append(...(FORMAS[particula.forma] || FORMAS.esfera)(particula.color));

  const texto = crear("div");
  texto.append(
    crear("h3", "", particula.nombre),
    crear("p", "nano-datos", `🔷 ${particula.forma_texto} · 📏 ${particula.tamano}`),
    crear("p", "", particula.por_que),
    crear("p", "nano-donde", `📍 ${particula.donde}`),
  );
  // Si su tema está en el glosario, una liga (paso 8.3, ahora desde el laboratorio).
  if (particula.glosario) {
    const liga = crear("a", "material-liga", "📖 Ver en el glosario");
    liga.href = `#termino-${particula.glosario}`;
    const renglon = crear("p");
    renglon.append(liga);
    texto.append(renglon);
  }

  caja.append(dibujo, texto);
  return caja;
}

// Se descarga la primera vez que abres el laboratorio.
let galeriaLista = false;

async function abrirGaleria() {
  if (galeriaLista) return;
  const galeria = document.getElementById("galeria-nano");
  try {
    const respuesta = await fetch("nanoparticulas.json");
    if (!respuesta.ok) throw new Error(`código ${respuesta.status}`);
    const datos = await respuesta.json();
    galeria.replaceChildren(...datos.nanoparticulas.map(fabricarNano));
    galeriaLista = true;
  } catch (error) {
    console.warn("No se pudo leer nanoparticulas.json:", error);
    galeria.replaceChildren(mensaje("📭", "No se pudo cargar la galería. Revisa tu conexión."));
  }
}

// Si cambias el tamaño de la ventana (o giras el celular), volvemos a dibujar.
window.addEventListener("resize", () => {
  if (estado.seccion === "laboratorio") dibujarParticula();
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
  if (id === "laboratorio") {
    dibujarParticula();                // paso 9.2 (ya se ve, así que ya mide algo)
    abrirGaleria();                    // paso 9.5
  }
}

botonesSeccion.forEach((boton) => {
  boton.addEventListener("click", () => {
    // Si cambias de sección con el menú, ya no "vienes de" ningún lado.
    vengoDe = null;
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
  // El canvas no cambia de color solo (no usa CSS): hay que volver a pintarlo.
  dibujarParticula();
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
