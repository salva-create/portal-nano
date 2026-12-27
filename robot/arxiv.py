# =============================================================
#  arxiv.py — La parte del robot que habla con arXiv
# =============================================================
# Paso 1.2: descargar el RSS de cada categoría y guardarlo en la
#           carpeta "muestras", para poder practicar sin internet.
# Paso 1.3: LEER el XML y recorrer cada artículo (<item>).
# Paso 1.4: convertir cada artículo en un diccionario limpio.

import json                  # para imprimir los diccionarios bonitos
import sys                   # para leer opciones como --descargar
import time                  # para esperar entre peticiones
import urllib.error          # los tipos de error que puede dar internet
import urllib.request        # para pedir cosas por internet
import xml.etree.ElementTree as ET   # para leer XML ("ET" es un apodo corto)
from email.utils import parsedate_to_datetime   # para leer fechas como "Fri, 25 Dec 2026 ..."
from pathlib import Path     # para manejar carpetas y archivos (ya lo conoces)

import config                # nuestro panel de control
import resumidor             # para limpiar el LaTeX (paso 2.1)


# Los "namespaces" (espacios de nombres) del RSS de arXiv.
# En el XML aparecen etiquetas como <dc:creator>. Ese "dc:" es un
# apodo, y el propio XML dice al principio a qué dirección
# corresponde. ElementTree necesita que le digamos lo mismo.
ESPACIOS = {
    "dc": "http://purl.org/dc/elements/1.1/",
    "arxiv": "http://arxiv.org/schemas/atom",
}


# La carpeta "muestras" está junto a este archivo.
# __file__ es la ruta de este mismo archivo (arxiv.py).
CARPETA_MUESTRAS = Path(__file__).parent / "muestras"


def descargar_rss(categoria):
    """Pide el RSS de una categoría y regresa lo que contestó arXiv (en bytes)."""
    # 1. Llenamos el "hueco" de la dirección con la categoría.
    url = config.URL_RSS_ARXIV.format(categoria=categoria)

    # 2. Armamos la petición, presentándonos con nuestro User-Agent.
    peticion = urllib.request.Request(url, headers={"User-Agent": config.USER_AGENT})

    # 3. La mandamos. timeout=30 significa: si en 30 segundos no
    #    contesta, nos rendimos (para que el robot no se quede colgado).
    with urllib.request.urlopen(peticion, timeout=30) as respuesta:
        print(f"  {categoria}: código {respuesta.status}")
        return respuesta.read()


def descargar_todas():
    """Descarga el RSS de todas las categorías.

    Regresa una lista de parejas (categoria, contenido), SOLO de las
    que sí se pudieron descargar. Si una falla, avisa y sigue con
    las demás (paso 1.8).
    """
    resultados = []
    categorias = list(config.CATEGORIAS_ARXIV)
    for numero, categoria in enumerate(categorias, start=1):
        try:
            contenido = descargar_rss(categoria)
            resultados.append((categoria, contenido))

        # HTTPError: arXiv SÍ contestó, pero con un código de error
        # (429 "espérate", 503 "servidor ocupado", 404 "no existe"...).
        # Va primero porque es un caso especial de URLError.
        except urllib.error.HTTPError as error:
            print(f"  ⚠️  {categoria}: arXiv respondió con el código "
                  f"{error.code} ({error.reason}). Se salta esta categoría.")

        # URLError: ni siquiera pudimos hablar con arXiv (sin internet,
        # dirección equivocada...). TimeoutError: tardó más de 30 segundos.
        except (urllib.error.URLError, TimeoutError) as error:
            print(f"  ⚠️  {categoria}: no se pudo conectar ({error}). "
                  f"Se salta esta categoría.")

        # Regla de buen vecino: esperamos antes de la siguiente,
        # pero no después de la última (no hace falta).
        if numero < len(categorias):
            time.sleep(config.ESPERA_ENTRE_PETICIONES)
    return resultados


def guardar_muestras():
    """Descarga el RSS de todas las categorías y lo guarda en muestras/."""
    CARPETA_MUESTRAS.mkdir(exist_ok=True)   # la crea si no existe

    for categoria, contenido in descargar_todas():
        archivo = CARPETA_MUESTRAS / f"arxiv-{categoria}.xml"
        # write_bytes: guardamos tal cual llegó, sin convertirlo a texto.
        # El propio XML dice en su primera línea que está en UTF-8.
        archivo.write_bytes(contenido)
        print(f"    guardado en muestras/{archivo.name} ({len(contenido):,} bytes)")


def leer_items(contenido):
    """Convierte el XML (bytes) en un árbol y regresa la lista de <item>."""
    # fromstring "arma el árbol" a partir del texto del XML.
    raiz = ET.fromstring(contenido)          # raiz = la etiqueta <rss>

    # El árbol es:  <rss> → <channel> → muchos <item>
    # findall busca TODAS las etiquetas que siguen ese camino.
    return raiz.findall("./channel/item")


def texto(item, etiqueta):
    """Regresa el texto de una etiqueta, o "" si no existe.

    Así, si un día arXiv manda un artículo sin alguna etiqueta,
    el robot no truena con un error de "None no tiene .text".
    """
    encontrada = item.find(etiqueta, ESPACIOS)
    if encontrada is None or encontrada.text is None:
        return ""
    # split() + join() junta los espacios y saltos de línea de más:
    # "Hola   \n  mundo" → "Hola mundo"
    return " ".join(encontrada.text.split())


def item_a_diccionario(item):
    """Convierte un <item> en un diccionario limpio.

    Regresa None si el artículo es de un tipo que no queremos.
    """
    # 1. ¿Es una versión corregida? Entonces lo descartamos.
    tipo = texto(item, "arxiv:announce_type")
    if tipo in config.TIPOS_DESCARTADOS:
        return None

    # 2. La liga, y de ella sacamos el identificador:
    #    "https://arxiv.org/abs/0000.00001" → "0000.00001"
    liga = texto(item, "link")
    identificador = liga.split("/")[-1]

    # 3. Los autores vienen en un solo texto separado por comas;
    #    lo convertimos en una lista de verdad.
    autores = [nombre.strip() for nombre in texto(item, "dc:creator").split(",")]

    # 4. La fecha viene como "Fri, 25 Dec 2026 00:00:00 -0500".
    #    La convertimos a "2026-12-25", que se puede ordenar fácilmente.
    fecha_rss = texto(item, "pubDate")
    fecha = parsedate_to_datetime(fecha_rss).date().isoformat() if fecha_rss else ""

    # 5. El resumen viene con un "encabezado" de arXiv:
    #    "arXiv:0000.00001v1 Announce Type: new Abstract: Twisted bilayer..."
    #    Nos quedamos solo con lo que va después de "Abstract:".
    descripcion = texto(item, "description")
    if "Abstract:" in descripcion:
        resumen = descripcion.split("Abstract:", 1)[1].strip()
    else:
        resumen = descripcion

    # 6. Traducimos el LaTeX a texto normal AQUÍ, al principio, para que
    #    todo lo que viene después (filtros, tarjeta, página) ya lo
    #    reciba limpio. Si no, "mos2" nunca encontraría "MoS$_2$".
    titulo = resumidor.limpiar_latex(texto(item, "title"))
    resumen = resumidor.limpiar_latex(resumen)

    return {
        "id": identificador,
        "titulo": titulo,
        "autores": autores,
        "fecha": fecha,
        "resumen": resumen,
        "resumen_corto": resumidor.resumir(resumen),   # las 2 mejores oraciones (paso 2.3)
        "tarjeta": resumidor.datos_clave(titulo, resumen),   # materiales y números (paso 2.4)
        "categorias": [c.text for c in item.findall("category")],
        "liga": liga,
        "fuente": "arXiv",
        "confiabilidad": "Preprint",
    }


def leer_articulos(contenido):
    """Del XML completo, regresa la lista de diccionarios (sin los descartados)."""
    articulos = []
    for item in leer_items(contenido):
        articulo = item_a_diccionario(item)
        if articulo is not None:
            articulos.append(articulo)
    return articulos


def mostrar_articulos(archivo):
    """Lee un archivo de muestras/ y enseña cómo quedaron los diccionarios."""
    contenido = archivo.read_bytes()
    total = len(leer_items(contenido))
    articulos = leer_articulos(contenido)

    print(f"\n📄 {archivo.name}")
    print(f"   {total} en el RSS → {len(articulos)} se quedan, "
          f"{total - len(articulos)} descartados")

    for articulo in articulos:
        print(f"   - [{articulo['id']}] {articulo['titulo']}")

    # Enseñamos el primero completo, para ver cómo quedó el diccionario.
    # indent=2 lo hace legible; ensure_ascii=False respeta los acentos.
    if articulos:
        print("\n   Así quedó el primero:")
        print(json.dumps(articulos[0], indent=2, ensure_ascii=False))


# Esto solo corre si ejecutas este archivo directamente:
#   python robot\arxiv.py              → lee las muestras (sin internet)
#   python robot\arxiv.py --descargar  → baja el RSS de hoy a muestras/
if __name__ == "__main__":
    # Windows a veces imprime con un "alfabeto" viejo (cp1252) que no
    # conoce emojis ni letras griegas como α o Δ, que salen mucho en los
    # títulos científicos. Con esto le pedimos que use UTF-8, que conoce todo.
    sys.stdout.reconfigure(encoding="utf-8")

    if "--descargar" in sys.argv:
        print("Descargando el RSS de arXiv...")
        guardar_muestras()
        print("¡Listo!")
    else:
        mostrar_articulos(CARPETA_MUESTRAS / "arxiv-inventado.xml")
        mostrar_articulos(CARPETA_MUESTRAS / "arxiv-vacio-sabado.xml")
