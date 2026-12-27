# =============================================================
#  crossref.py — La parte del robot que habla con Crossref
# =============================================================
# Paso 4.2: descargar los artículos más citados de cada filtro,
#           guardarlos en muestras/ y leer el JSON.
# Paso 4.4: convertir cada artículo en un diccionario limpio
#           (igual que los de arXiv) y calcular las citas por año.

import json
import sys
import time
import urllib.error
import urllib.parse          # para armar URLs con parámetros sin errores
import urllib.request
from datetime import date
from pathlib import Path

import config
import filtros               # ¡el mismo de arXiv! Por eso iba en su propio archivo
import resumidor             # limpiar etiquetas, resumir y tarjeta

CARPETA_MUESTRAS = Path(__file__).parent / "muestras"
MAX_AUTORES = 10             # hay artículos con ¡miles! de autores; guardamos 10


# =============================================================
# Paso 4.4: de un "item" de Crossref a un diccionario limpio
# =============================================================

def primero(lista):
    """Crossref manda muchas cosas como lista: ["Título"]. Regresa el primero, o ""."""
    return lista[0] if lista else ""


def nombre_autor(autor):
    """{"given": "Ana", "family": "Rakita"} → "Ana Rakita". Algunos son grupos con "name"."""
    if "name" in autor:
        return autor["name"]
    return f"{autor.get('given', '')} {autor.get('family', '')}".strip()


def fecha_de(item):
    """La fecha viene como {"date-parts": [[2021, 2, 17]]}. Regresa (año, "2021-02-17")."""
    # Si no trae "published", probamos con "issued" (otra fecha que a veces usan).
    fecha = item.get("published") or item.get("issued") or {}
    partes = primero(fecha.get("date-parts", []))
    if not partes or partes[0] is None:
        return None, ""
    # Algunas fechas solo traen año, o año y mes: lo que falte será 1.
    anio, mes, dia = (list(partes) + [1, 1])[:3]
    return anio, f"{anio:04d}-{mes:02d}-{dia:02d}"


def citas_por_ano(citas, anio, anio_actual):
    """Citas totales ÷ años desde que se publicó.

    Un artículo de ESTE año llevaría 0 años, ¡y dividir entre cero es un
    error! Por eso contamos como mínimo 1 año.
    """
    if anio is None:
        return 0
    anos = max(1, anio_actual - anio)
    return round(citas / anos, 1)


def item_a_diccionario(item, anio_actual=None):
    """Convierte un artículo de Crossref en el mismo tipo de diccionario que arXiv."""
    if anio_actual is None:
        anio_actual = date.today().year

    titulo = resumidor.limpiar_etiquetas(primero(item.get("title")))
    resumen = resumidor.limpiar_etiquetas(item.get("abstract", ""))
    anio, fecha = fecha_de(item)
    citas = item.get("is-referenced-by-count", 0)
    doi = item.get("DOI", "")

    return {
        "id": doi,                          # el DOI es el "número de identidad" del artículo
        "titulo": titulo,
        "autores": [nombre_autor(a) for a in item.get("author", [])[:MAX_AUTORES]],
        "fecha": fecha,
        "resumen": resumen,
        "resumen_corto": resumidor.resumir(resumen),
        "tarjeta": resumidor.datos_clave(titulo, resumen),
        "categorias": [],                   # Crossref no usa categorías como arXiv
        "liga": f"https://doi.org/{doi}",   # doi.org lleva directo a la revista
        "fuente": "Crossref",
        "revista": resumidor.limpiar_etiquetas(primero(item.get("container-title"))),
        "confiabilidad": "Revisado por pares",
        "citas": citas,
        "citas_por_ano": citas_por_ano(citas, anio, anio_actual),
    }


def armar_url(clave):
    """Arma la pregunta a Crossref para un filtro."""
    desde = date.today().year - config.ANOS_IMPORTANTES
    parametros = {
        "query": config.BUSQUEDAS_CROSSREF[clave],
        "filter": f"from-pub-date:{desde}-01-01,type:journal-article",
        "sort": "is-referenced-by-count",     # los más citados primero
        "order": "desc",
        "rows": config.CROSSREF_FILAS,
        "select": config.CAMPOS_CROSSREF,
    }
    # urlencode convierte el diccionario en "query=...&filter=...", y
    # cambia los espacios y símbolos raros por códigos que una URL sí acepta.
    return config.URL_CROSSREF + "?" + urllib.parse.urlencode(parametros)


def descargar(clave):
    """Pide los artículos de un filtro y regresa lo que contestó Crossref (en bytes)."""
    peticion = urllib.request.Request(armar_url(clave),
                                      headers={"User-Agent": config.USER_AGENT})
    # 1000 artículos tardan más que el RSS: le damos hasta 90 segundos.
    with urllib.request.urlopen(peticion, timeout=90) as respuesta:
        contenido = respuesta.read()
        print(f"  {clave}: código {respuesta.status} ({len(contenido):,} bytes)")
        return contenido


def descargar_todas():
    """Descarga todos los filtros. Regresa parejas (clave, contenido) de las que sí llegaron."""
    resultados = []
    claves = list(config.BUSQUEDAS_CROSSREF)
    for numero, clave in enumerate(claves, start=1):
        try:
            resultados.append((clave, descargar(clave)))
        except urllib.error.HTTPError as error:
            print(f"  ⚠️  {clave}: Crossref respondió con el código "
                  f"{error.code} ({error.reason}). Se salta este filtro.")
        except (urllib.error.URLError, TimeoutError) as error:
            print(f"  ⚠️  {clave}: no se pudo conectar ({error}). Se salta este filtro.")
        if numero < len(claves):
            time.sleep(config.ESPERA_ENTRE_PETICIONES)
    return resultados


def leer_items(contenido):
    """Convierte el JSON (bytes) en la lista de artículos."""
    # json.loads convierte el texto JSON en diccionarios y listas de Python.
    datos = json.loads(contenido)
    # La respuesta es: {"status": "ok", "message": {"items": [ ... ]}}
    return datos["message"]["items"]


def guardar_muestras():
    """Descarga todos los filtros y los guarda en muestras/."""
    CARPETA_MUESTRAS.mkdir(exist_ok=True)
    for clave, contenido in descargar_todas():
        archivo = CARPETA_MUESTRAS / f"crossref-{clave}.json"
        archivo.write_bytes(contenido)
        print(f"    guardado en muestras/{archivo.name}")


def mostrar_muestras():
    """Lee las muestras guardadas y enseña lo principal."""
    for clave in config.BUSQUEDAS_CROSSREF:
        archivo = CARPETA_MUESTRAS / f"crossref-{clave}.json"
        if not archivo.exists():
            print(f"\n📄 {archivo.name}: no existe todavía (corre con --descargar)")
            continue

        items = leer_items(archivo.read_bytes())

        # 1. Cada item → diccionario limpio (paso 4.4)
        articulos = [item_a_diccionario(item) for item in items]
        # 2. filtros.py, igual que con arXiv
        del_tema = [a for a in filtros.clasificar(articulos) if clave in a["filtros"]]
        # 3. Los 5 con más citas POR AÑO
        mejores = sorted(del_tema, key=lambda a: a["citas_por_ano"], reverse=True)[:5]

        nombre = config.FILTROS[clave]["nombre"]
        print(f"\n📄 {nombre}: {len(items)} recibidos → {len(del_tema)} del tema. Los 5 mejores:")
        print("   citas/año │ citas │ año  │ título")
        for a in mejores:
            print(f"   {a['citas_por_ano']:>9} │ {a['citas']:>5} │ {a['fecha'][:4]} │ {a['titulo'][:60]}")


#   python robot\crossref.py              → lee las muestras (sin internet)
#   python robot\crossref.py --descargar  → baja los más citados a muestras/
if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--descargar" in sys.argv:
        print("Descargando de Crossref (puede tardar un poco)...")
        guardar_muestras()
        print("¡Listo!")
    else:
        mostrar_muestras()
