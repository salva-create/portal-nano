# 🔬 Portal Nano — Plan del proyecto

Un portal web de nanotecnología para leer desde el celular, con tres secciones:

1. **📰 Artículos**: un robot en Python busca cada día artículos científicos nuevos y los importantes, los resume y los publica. Los que te gusten los guardas en **❤️ Favoritos**.
2. **🧪 Laboratorio**: simulaciones interactivas de nanopartículas en el navegador.
3. **📖 Glosario**: las palabras de nanotecnología explicadas en español.

> ⚠️ **Regla del proyecto:** se avanza paso a paso. Al terminar cada paso, tú decides si seguimos.

---

## ✅ Requisitos acordados

| Tema | Decisión |
|---|---|
| Nombre | **Portal Nano**, carpeta y repositorio `portal-nano` |
| Pestaña "Lo más nuevo" | **Feed RSS de arXiv** (preprints), de 3 categorías: nanociencia (`cond-mat.mes-hall`), materiales (`cond-mat.mtrl-sci`) y física aplicada (`physics.app-ph`). Se revisa **cada mañana** (7:00 am, hora de México) |
| Cuántos artículos nuevos | El robot **agrega** los de hoy a los que ya tenía y se queda con los **10 más recientes de cada filtro**. Así nunca queda una pestaña vacía, ni los fines de semana (arXiv no publica sábado ni domingo) |
| Pestaña "Lo más importante" | **Crossref** (revistas revisadas por pares), sin registrarse |
| Cómo se mide "importante" | **Citas por año** = citas totales ÷ años desde que se publicó. Busca en los **últimos 10 años**. Los **10 primeros de cada filtro**. Se actualiza **una vez por semana** (lunes) |
| Filtros | **Todo nano** · **Grafeno y 2D** · **Energía solar** |
| Confiabilidad | Cada artículo lleva su etiqueta: **"Preprint"** o **"Revisado por pares"** |
| Resumen | El programa escoge las **2 oraciones más importantes** del resumen original (*abstract*) |
| Tarjeta de datos clave | **Materiales** detectados, **números importantes** (como "25.3 %") y **tema** |
| Artículos sin resumen | **Sí se incluyen**, con etiqueta **"Sin resumen disponible"** y los materiales detectados en el título |
| Idioma | Los resúmenes quedan en inglés, marcados con `lang="en"` para que **Chrome ofrezca "Traducir página"** |
| **❤️ Favoritos** | Un botón en cada tarjeta para guardarla. Se guarda **completa** en el celular (`localStorage`) y aparece en la pestaña **"Mis favoritos"** aunque el robot ya la haya quitado. Con **respaldo** para descargarlos o recuperarlos |
| Glosario | Sección propia con buscador, y los materiales de las tarjetas llevan a su definición |
| Laboratorio | Primera simulación: **A. Relación superficie/volumen** |
| Extras | **Modo noche** ✅ e **instalable en el celular** ✅ |

### ¿Por qué el RSS y no la API de arXiv?
En el paso 0.2 la API de arXiv respondió **`429 Rate exceeded`** ("demasiadas peticiones"), aunque solo le hicimos 3 preguntas. En el foro oficial de arXiv mucha gente reporta lo mismo desde 2025, porque sus servidores están saturados. El **RSS sí respondió**. Además es justo "lo que salió hoy", que es lo que necesita esta pestaña, y también es **XML**, así que se aprende lo mismo.

### ¿Por qué "citas por año" y por qué 10 años?
- **Citas por año:** así un artículo viejo no gana solo por llevar más tiempo publicado. Por ejemplo, uno de 2015 con 1,000 citas tiene ≈ 91 por año, y uno de 2023 con 400 citas tiene ≈ 133 por año, así que gana el de 2023.
- **10 años:** en ese periodo caben los artículos que ya demostraron ser importantes y también los recientes que están "pegando".
- **Una vez por semana:** las citas cambian lento, así que no hace falta preguntar a Crossref todos los días.
- Todos estos números van en `config.py`. **Si después quieres cambiarlos, es cambiar un número.**

### ¿Por qué los favoritos se guardan completos?
El robot cambia los artículos cada día. Si solo guardáramos "el artículo número 2612.39821", al día siguiente ya no estaría en el JSON y no sabríamos ni su título. Por eso se guarda **todo**: título, autores, resumen, tarjeta y liga.

**Cuidado:** `localStorage` vive **en ese navegador de ese celular**. Si borras los datos del navegador, se pierden los favoritos. Para eso es el **respaldo**, como en tus apps de gastos.

---

## 🧭 Cómo funciona todo junto

```
  Cada mañana / cada lunes (GitHub Actions)
              │
              ▼
   🐍 Robot en Python ──► lee el RSS de arXiv (XML)
              │      └──► pregunta a Crossref (JSON)
              ▼
   filtra por tema → resume → arma la tarjeta de datos clave
              │
              ▼
   guarda  datos/nuevos.json  y  datos/importantes.json
              │
              ▼
   🌐 La página (HTML + CSS + JS) lee esos JSON y dibuja las tarjetas
              │                         └─► ❤️ favoritos guardados en tu celular
              ▼
   📱 GitHub Pages la publica y la abres en tu celular
```

**¿Por qué el robot guarda JSON y no la página ya hecha?** Así cada parte hace una sola cosa. **Python consigue y prepara los datos**, y **JavaScript los muestra** (filtros, favoritos, modo noche…). Si un día quieres cambiar el diseño, no tienes que tocar el robot.

---

## 📁 Cómo quedará la carpeta

```
portal-nano/
├── PLAN.md                  ← este archivo
├── index.html               ← la portada con las secciones
├── estilos.css
├── app.js                   ← tarjetas, filtros, favoritos, modo noche
├── manifest.json, sw.js, iconos/   ← para instalarla en el celular
├── datos/
│   ├── nuevos.json          ← lo escribe el robot (arXiv)
│   ├── importantes.json     ← lo escribe el robot (Crossref)
│   └── glosario.json        ← lo escribes tú
├── robot/
│   ├── config.py            ← categorías, temas, palabras clave, números ajustables
│   ├── arxiv.py             ← lee el RSS de arXiv
│   ├── filtros.py           ← decide los filtros de cada artículo (sirve para arXiv y Crossref)
│   ├── crossref.py          ← habla con Crossref
│   ├── resumidor.py         ← escoge las 2 oraciones y arma la tarjeta
│   ├── robot.py             ← el programa principal que une todo
│   ├── prueba_juntar.py     ← prueba automática de juntar() y recortar()
│   ├── prueba_errores.py    ← simula fallas (sin conexión, 429, XML roto, JSON roto)
│   ├── prueba_crossref.py   ← prueba automática de crossref.py (citas por año…)
│   └── muestras/            ← respuestas guardadas para probar sin internet
├── salida-prueba/           ← aquí escribe el robot cuando está en modo práctica
├── laboratorio/
│   └── superficie-volumen.html (+ .js)
└── .github/workflows/
    ├── robot-diario.yml     ← arXiv, cada mañana
    └── robot-semanal.yml    ← Crossref, cada lunes
```

---

## 🛡️ Cómo probar el robot en un lugar seguro (antes de subir nada a GitHub)

Igual que con el organizador de Descargas, **nada se publica hasta que funcione en tu compu**. Son tres niveles de prueba, del más seguro al más real:

| Nivel | Comando | ¿Qué hace? | ¿Para qué? |
|---|---|---|---|
| 1. **Sin internet** | `python robot\robot.py --sin-internet` | Usa las respuestas guardadas en `robot/muestras/` y escribe en `salida-prueba/` | Probar el resumidor y la limpieza de datos sin depender de internet. Siempre da el mismo resultado, así que es fácil ver si algo cambió |
| 2. **En vivo, pero en prueba** | `python robot\robot.py --prueba` | Pregunta de verdad a arXiv y Crossref, pero escribe en `salida-prueba/` | Ver que las fuentes responden como esperamos, sin tocar los datos "buenos" |
| (solo GitHub) **Real** | `python robot\robot.py --real` | Pregunta de verdad y escribe en `datos/` | Es el modo que usará GitHub Actions. **Sin ninguna opción el robot no hace nada**: solo enseña la ayuda, para que nunca se escriba en `datos/` por accidente |
| 3. **Ver la página** | `python -m http.server 8000` y abrir `http://localhost:8000` | Un mini servidor que ya viene en Python | Ver la página como se verá en internet, pero solo en tu compu |

**¿Por qué hace falta el mini servidor?** Si abres `index.html` con doble clic, el navegador por seguridad **no deja que JavaScript lea los archivos JSON**. Con el servidor local sí se puede, y nada sale de tu compu.

Ya en GitHub, el robot primero se corre **a mano con un botón** (`workflow_dispatch`). Solo cuando funciona se le pone horario.

### Reglas de buen vecino con las fuentes 🤝
- **arXiv:** solo **una lectura del RSS al día por categoría**, con `time.sleep(3)` entre una y otra.
- **Crossref** pide que el programa **se identifique**. Lo haremos con el nombre del proyecto y la liga de tu página. Crossref también sugiere poner un correo, pero eso es opcional: **tú decides** si lo pones cuando lleguemos ahí.
- Si una fuente responde con un error (**429** "espérate", **503** "servidor ocupado"…), el robot **no insiste ni borra nada**: deja los datos de ayer y lo vuelve a intentar al día siguiente.

---

## 🪜 Fases y pasos

Cada paso es chiquito y tiene **qué haces** y **qué aprendes**.

### Fase 0 — Preparación ✅
| # | Qué haces | Qué aprendes | |
|---|---|---|---|
| 0.1 | Revisar que Python funciona (`python --version` dio 3.13.14) y que trae `urllib`, `xml`, `json` y `re` | Usar la terminal y qué es un **módulo** | ✅ |
| 0.2 | Preguntarle a arXiv con una URL. La API respondió **429** y el **RSS** sí respondió | Qué es una **API**, las **URL con parámetros** y los **códigos HTTP** (200, 404, 429) | ✅ |

### Fase 1 — Robot de "Lo más nuevo" (RSS de arXiv) 🐍 ✅
| # | Qué haces | Qué aprendes |
|---|---|---|
| 1.1 | Escribir `config.py` con las 3 categorías y las palabras clave de cada filtro (grafeno: *graphene, MoS2, 2D material*…; solar: *solar cell, photovoltaic, perovskite*…) | Separar la **configuración** del código, con listas y diccionarios |
| 1.2 | Descargar el RSS con `urllib` y guardarlo en `muestras/` | Cómo funciona una **petición HTTP**, qué es el **User-Agent** y para qué sirve `time.sleep` |
| 1.3 | Leer el XML con `xml.etree.ElementTree` y recorrer cada `<item>` | El XML es un **árbol**; usar `find`/`findall` y los **namespaces** (como `dc:creator`) |
| 1.4 | Sacar de cada artículo: título, autores, fecha, resumen y liga. Quitar el texto de arXiv que va antes del resumen y descartar los "replace" y "replace-cross", que son versiones corregidas de artículos viejos (el 25 de dic. fueron 15 de 45) | Limpiar texto (`split`, `strip`) y armar un **diccionario por artículo** |
| 1.5 | En `filtros.py`: filtrar por palabras clave, con una lista de **palabras excluidas** (*nanosecond*, *nanokelvin*…) para no caer en la trampa del prefijo "nano", y una **prueba automática** que compara lo esperado con lo obtenido | `lower()`, `in`, `any`, conjuntos (`set`) y **pruebas automáticas** |
| 1.6 | Juntar los de hoy con los que ya había, sin repetir, y quedarse con los 10 más recientes de cada filtro. Guardar `nuevos.json` | Evitar duplicados con un **conjunto** (`set`), ordenar por fecha, `json.dump` y **UTF-8** |
| 1.7 | Agregar `--sin-internet` y `--prueba` | `sys.argv` (ya lo conoces) y por qué **probar sin internet** |
| 1.8 | Si arXiv responde con error, **no borrar** lo de ayer: se salta la categoría que falla. Si fallan todas, no toca el archivo y sale con código 1. `prueba_errores.py` simula las fallas | `try/except` con `HTTPError`, `URLError` y `ParseError`, y **dobles de prueba** para simular errores |

### Fase 2 — El resumidor y la tarjeta de datos clave ✂️
| # | Qué haces | Qué aprendes |
|---|---|---|
| 2.1 ✅ | `limpiar_latex()` en `resumidor.py`: traduce las fórmulas (`MoS$_2$` → MoS2, `$e^2/h$` → e²/h, `$\nu$` → ν…). Se llama desde `arxiv.py` **antes de filtrar**, para que "mos2" sí encuentre "MoS$_2$". Prueba automática con 14 casos | Qué es LaTeX, `re.sub` con una **función**, `re.split` que conserva separadores y `str.translate` para los superíndices |
| 2.2 ✅ | `partir_oraciones()` en `resumidor.py`: corta en `. ? !` + espacio + mayúscula o número. A los puntos de las abreviaturas (et al., Fig., e.g.…) les pone un "disfraz" antes de cortar. Prueba automática con 9 casos | *Lookbehind* `(?<=...)` y *lookahead* `(?=...)`, `re.escape` y el truco del disfraz |
| 2.3 ✅ | `puntuar()` y `resumir()` en `resumidor.py`: cada oración junta puntos según la tabla `PALABRAS_IMPORTANTES` de `config.py`, más los números (% valen 2) y un punto extra para la primera oración. Se quedan las 2 mejores **en su orden original** y se guardan como `resumen_corto`. La hoja de respuestas de la prueba la escogiste tú: en la perovskita, las oraciones 1 (contexto) y 3 (datos) | Diccionario palabra → puntos, `re.findall`, `sorted` con `key` y el desempate estable |
| 2.4 ✅ | `detectar_materiales()` y `detectar_numeros()` en `resumidor.py`, usando las listas `MATERIALES` (35 nombres, con los de celdas solares) y `UNIDADES` de `config.py`. Busca primero los nombres largos y los "tapa", para que el óxido de grafeno no cuente también como grafeno. Se guardan en `tarjeta` | `re.finditer` (encuentra con posición), ordenar por largo con `key=len` y búsquedas que no se pegan a letras |
| 2.5 ✅ | `temas_bonitos()` en `filtros.py`: pone en la tarjeta los nombres de los filtros específicos ("Grafeno y 2D", "Energía solar"). "Todo nano" solo aparece, como "Nanociencia en general", si no hay otro tema | Listas por comprensión con `if` y `setdefault` |
| 2.6 | Comparar lo que escoge el programa con lo que escogerías tú, en 5 artículos de muestra | **Evaluar tu propio programa** y mejorar las reglas |

### Fase 3 — La página de Artículos 🌐
| # | Qué haces | Qué aprendes |
|---|---|---|
| 3.1 ✅ | `index.html`, `estilos.css` y `app.js`: las 3 secciones, las 3 pestañas y los 3 filtros (los botones ya cambian), más una tarjeta de ejemplo escrita a mano. Los colores van en variables de CSS (para el modo noche) y hay un `@media` para celular | Estructura con `section` y `hidden`, atributos `data-*`, `addEventListener`, `classList.toggle` y `@media` |
| 3.2 ✅ | `app.js` lee `nuevos.json` (primero de `datos/` y, si no existe, de `salida-prueba/`, avisando "🧪 datos de prueba"), fabrica una tarjeta por artículo y los filtros ya funcionan. Las pestañas que todavía no existen enseñan un aviso | `fetch`, `async/await`, `createElement` + `textContent` (y por qué **no** `innerHTML`: seguridad), `filter` y el error de fechas con la zona horaria |
| 3.3 ✅ | Probar con el mini servidor: `python -m http.server 8005 --bind 127.0.0.1` y abrir `http://localhost:8005`. Si lo corres desde la carpeta `claude`, la página queda en `http://localhost:8005/portal-nano/`. Ya se comprobó que `app.js` carga y que `fetch` lee `salida-prueba/nuevos.json` (código 200) | Qué es un servidor y un **puerto**, `--bind 127.0.0.1` (solo tu compu), Ctrl + C para apagarlo y por qué `fetch` no funciona con doble clic |
| 3.4 | Marcar los resúmenes con `lang="en"` y probar "Traducir" en el celular | Para qué sirve el atributo `lang` |
| 3.5 | Etiquetas "Preprint", "Revisado por pares" y "Sin resumen disponible" | Clases de CSS según los datos |
| 3.6 ✅ | Modo noche: botón 🌙/☀️ arriba a la derecha. Recuerda tu elección con `localStorage` y, si nunca elegiste, usa el modo de tu celular. Un `<script>` chiquito en el `<head>` pone el tema **antes** de dibujar, para que no haya parpadeo | `:root[data-tema="noche"]` reemplaza las variables, `prefers-color-scheme`, `localStorage` y por qué importa el **orden** en que carga la página |

### Fase 4 — Robot de "Lo más importante" (Crossref) ⭐ ✅
| # | Qué haces | Qué aprendes |
|---|---|---|
| 4.1 ✅ | Ver en el navegador una respuesta de Crossref. **Trampa descubierta:** Crossref busca *cualquiera* de las palabras ("cell" trae biología celular), y al ordenar por citas salen artículos de otros temas. Si se ordena por relevancia, los artículos sí son del tema pero casi no tienen citas. **Solución:** pedir los 1000 más citados y que **`filtros.py` separe los del tema**, como con arXiv. Así salieron clásicos como *magic-angle graphene* (8163 citas) y *triple cation perovskite solar cells* (5404) | **JSON comparado con XML**, y por qué no confiar en una búsqueda sin revisar sus resultados |
| 4.2 ✅ | `crossref.py`: una pregunta por filtro (`rows=1000`, `sort=is-referenced-by-count`, artículos de revista de los últimos 10 años), guardada en `muestras/crossref-*.json` con `--descargar`, y después `filtros.py`. Resultado: de cada 1000 quedan 474 (nano), 85 (grafeno) y 119 (solar) | `urllib.parse.urlencode`, `json.loads`, `.get()` con valor por defecto y **reutilizar** `filtros.py` |
| 4.3 ✅ | `limpiar_etiquetas()` en `resumidor.py`: limpia el *abstract* y el **título**. Borra encabezados, fórmulas repetidas y copyright; pega subíndices (`CsPbI<sub>3</sub>` → CsPbI3) y sube superíndices (Fe³⁺); traduce entidades (`&lt;` → <), incluso las dobles (`&amp;lt;`). Revisado con los **3938** textos reales: 0 restos | `re.sub` con `re.DOTALL`, `html.unescape`, por qué importa el **orden** de los pasos y **probar con datos reales** |
| 4.4 ✅ | `item_a_diccionario()` en `crossref.py` convierte cada artículo en el mismo tipo de diccionario que arXiv, con `citas`, `citas_por_ano`, `revista`, liga a `doi.org` y "Revisado por pares". `robot.recortar()` ahora acepta `ordenar_por="citas_por_ano"`. Prueba: `prueba_crossref.py` (19 casos) | **No dividir entre cero** (un artículo de este año cuenta como 1 año), datos que faltan (`issued` si no hay `published`) y **reutilizar** `recortar()` con un parámetro nuevo |
| 4.5 ✅ | Artículos sin resumen: la tarjeta enseña título, revista, año, "⭐ Citas: 852 por año (5,967 en total)", los materiales del título y "Sin resumen disponible" | Manejar **datos que faltan** |
| 4.6 ✅ | `robot.py --importantes` (con `--sin-internet`, `--prueba` o `--real`) junta las 3 búsquedas sin repetir, filtra, recorta por citas por año y guarda `importantes.json`. Si todas las respuestas llegan rotas, no toca el archivo. La página enseña la etiqueta **verde** "Revisado por pares", la revista y el botón "Leer en la revista →". La página corta a 10 por filtro (`slice`) | Guardar un **módulo en una variable** (`fuente = crossref if ... else arxiv`), `json.JSONDecodeError`/`KeyError` y reutilizar el código de la Fase 3 |

### Fase 5 — ❤️ Favoritos ✅
| # | Qué haces | Qué aprendes |
|---|---|---|
| 5.1 ✅ | Un botón ❤️ en cada tarjeta que guarda el artículo **completo** en `localStorage` (clave `portal-nano-favoritos`), con la fecha en que lo guardaste. Si los datos guardados están dañados, empieza con la lista vacía en lugar de tronar | `localStorage`, `JSON.stringify` / `JSON.parse`, `try/catch` y copiar un objeto con `{ ...articulo }` |
| 5.2 ✅ | El ❤️ se ve lleno (con un "latido") si ya es favorito, y al tocarlo otra vez se quita | `some`, `findIndex` y `splice` usando el `id` (arXiv o DOI) como **identificador único**, `@keyframes` y `aria-pressed` |
| 5.3 ✅ | La pestaña "Mis favoritos (2)", con contador, que dibuja los guardados (el más reciente primero) aunque ya no estén en los JSON del robot. "Todo nano" enseña todos y los otros filtros sí filtran | Reutilizar `fabricarTarjeta()` y ordenar con `sort` + `localeCompare` |
| 5.4 ✅ | Botones **💾 Descargar respaldo** y **📂 Recuperar respaldo**, que solo se ven en "Mis favoritos". El archivo `portal-nano-favoritos-AAAA-MM-DD.json` lleva `"app": "portal-nano"` para reconocerlo. Al recuperar **no borra** nada: solo agrega los que falten. Rechaza archivos que no son JSON o que son de otra app | `Blob` y `URL.createObjectURL`, `<input type="file">` dentro de una `<label>`, `file.text()`, `Set` para no repetir y **validar** lo que llega de afuera |

### Fase 6 — Subir a GitHub y automatizar 🤖
| # | Qué haces | Qué aprendes |
|---|---|---|
| 6.1 | Crear el repositorio `portal-nano`, subir los archivos y activar GitHub Pages | Ya lo sabes hacer 🙂 |
| 6.2 | Escribir `robot-diario.yml`, primero **solo con botón manual** | YAML y `workflow_dispatch` |
| 6.3 | Correrlo a mano y leer el registro (*log*) | Encontrar errores en la nube |
| 6.4 | Darle permiso de guardar los JSON (`contents: write`) | Permisos de GitHub Actions (como en tu robot del DOF) |
| 6.5 | Ponerle horario: diario `0 13 * * *` y semanal los lunes | **cron** y **UTC** (7:00 am en México son las 13:00 UTC) |

### Fase 7 — Instalable en el celular 📱
| # | Qué haces | Qué aprendes |
|---|---|---|
| 7.1 | `manifest.json` e iconos | Ya lo conoces de tus apps |
| 7.2 | `sw.js` con un detalle nuevo: los JSON se buscan **primero en internet** y, si no hay señal, se usa la copia guardada | Estrategias de caché: por qué aquí no sirve "caché primero" (verías artículos viejos) |

### Fase 8 — Glosario 📖
| # | Qué haces | Qué aprendes |
|---|---|---|
| 8.1 | Escribir `glosario.json` con unos 20 términos (*preprint*, revisado por pares, grafeno, perovskita, punto cuántico, banda prohibida, superficie/volumen…) | **Estudias nanotecnología mientras programas** 😄 |
| 8.2 | Sección del glosario con buscador | `filter` y el evento `input` |
| 8.3 | Que los materiales de las tarjetas lleven a su definición | Ligas internas con `#id` |

### Fase 9 — Laboratorio: simulación A, superficie/volumen 🧪
| # | Qué haces | Qué aprendes |
|---|---|---|
| 9.1 | **La ciencia primero, en papel:** un cubo de *n* × *n* × *n* átomos tiene *n*³ átomos, de los cuales (*n*−2)³ están adentro y el resto en la superficie. Ejemplo: con *n* = 10 hay 1000 átomos y 488 están en la superficie (**48.8 %**). Para una esfera, S/V = 3/r | Convertir una idea científica en **fórmulas** antes de programar |
| 9.2 | Dibujar la partícula en un `canvas`, con los átomos de la superficie de otro color | El `canvas` y su sistema de coordenadas |
| 9.3 | Una barrita para cambiar el tamaño (átomos por lado y tamaño en nm) | El evento `input` de un `<input type="range">` |
| 9.4 | Mostrar el % de átomos en superficie y una gráfica de % contra tamaño | Reutilizar lo que aprendiste de gráficas SVG |
| 9.5 | Un texto que explique **por qué importa**: catálisis, nanopartículas en celdas solares… | Comunicar ciencia |

---

## 🔮 Ideas para después (no entran todavía)
- **Simulación B:** punto cuántico que cambia de color según su tamaño (y su relación con las celdas solares).
- Más fuentes: **ChemRxiv** (preprints de química) u **OpenAlex** (necesita una clave gratis).
- Resúmenes escritos y traducidos con inteligencia artificial (necesita una API de pago).
- Notas personales en cada favorito ("esto me sirve para mi proyecto de paneles solares").

---

## 📌 Recordatorios
- Esta carpeta es **solo** para este proyecto. No se tocan `gastos`, `gastos-empresa`, `organizador-descargas` ni la carpeta del Proyecto A.
- Avance: **Fase 0 ✅ · Fase 1 ✅**. El robot de "Lo más nuevo" descarga, lee, limpia y filtra el RSS, junta sin repetir, recorta a 10 por filtro y guarda el JSON. Tiene 3 modos (`--sin-internet`, `--prueba`, `--real`) y aguanta errores de conexión, 429 y XML roto.
- Fase 2: pasos 2.1 ✅ (limpiar LaTeX), 2.2 ✅ (partir en oraciones), 2.3 ✅ (escoger las 2 mejores), 2.4 ✅ (materiales y números) y 2.5 ✅ (temas).
- Pruebas automáticas, que conviene correr después de cada cambio: `python robot\resumidor.py` (9 + 14 + 9 + 4 + 5 + 5 casos), `python robot\filtros.py` (4 + 4 casos), `python robot\prueba_juntar.py` (7 de 7) y `python robot\prueba_errores.py` (10 de 10) y `python robot\prueba_crossref.py` (19 de 19).
- Fase 3 (adelantada): pasos 3.1 ✅ (estructura de la página), 3.2 ✅ (tarjetas desde el JSON), 3.5 ✅ (etiquetas), 3.6 ✅ (modo noche) y 3.3 ✅ (mini servidor, en el puerto 8005 porque gastos usa el 8000 y gastos-empresa el 8003).
- Pendiente de la Fase 2: **paso 2.6** (probar el resumidor con artículos reales), en cuanto haya muestras reales del lunes.
- Pendiente de la Fase 3: **paso 3.4** (probar "Traducir" de Chrome en el celular). El `lang="en"` ya está puesto, pero se prueba hasta que la página esté en GitHub Pages (Fase 6).
- Fase 4: pasos 4.1 ✅ (respuesta de Crossref y la trampa de la búsqueda), 4.2 ✅ (`crossref.py` descarga y filtra), 4.3 ✅ (limpiar etiquetas), 4.4 ✅ (diccionarios y citas por año), 4.5 ✅ y 4.6 ✅ (`importantes.json` y la pestaña ⭐). **Fase 4 completa.**
- ⚠️ Las muestras de Crossref pesan unos 30 MB (la de grafeno, 22 MB). **No hace falta subir `robot/muestras/` a GitHub**: la web de GitHub acepta archivos de hasta 25 MB y el robot las descarga solo.
- Fase 5: pasos 5.1 ✅ a 5.4 ✅ (favoritos que se guardan, se quitan, se ven en su pestaña y tienen respaldo). **Fase 5 completa.**
- 💡 Si después de un cambio la página se ve "vieja", el navegador está usando una copia guardada (**caché**): recarga con **Ctrl + F5**.
- Siguiente paso: **Fase 6, paso 6.1** (crear el repositorio `portal-nano` en GitHub y activar Pages), o el **2.6** si ya hay artículos reales de arXiv.
- Pendiente: el lunes, correr `python robot\arxiv.py --descargar` para bajar muestras **reales** (el sábado 26 de dic. llegaron vacías).
