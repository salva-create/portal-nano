# =============================================================
#  robot.py — El programa principal: une todas las piezas
# =============================================================
# Paso 1.6: junta los artículos de hoy con los que ya había,
# sin repetir, se queda con los más recientes de cada filtro
# y guarda todo en un JSON que leerá la página web.
# Paso 1.7: tres modos, del más seguro al más real:
#
#   python robot\robot.py --sin-internet   muestras/      → salida-prueba/
#   python robot\robot.py --prueba         internet real  → salida-prueba/
#   python robot\robot.py --real           internet real  → datos/   (lo usará GitHub)
#
# Sin ninguna opción NO hace nada: solo enseña esta ayuda.
# Así nunca se escribe en datos/ por accidente.
#
# Paso 4.6: con --importantes, en lugar de arXiv (Lo más nuevo) trabaja
# con Crossref (Lo más importante) y escribe importantes.json.

import json
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

import arxiv
import config
import crossref
import filtros


# La carpeta del proyecto es la "mamá" de la carpeta robot/.
CARPETA_PROYECTO = Path(__file__).parent.parent
CARPETA_PRUEBA = CARPETA_PROYECTO / "salida-prueba"
CARPETA_DATOS = CARPETA_PROYECTO / "datos"

AYUDA = """
🤖 Robot de Portal Nano: hay que decirle en qué modo trabajar.

  python robot\\robot.py --sin-internet   usa las muestras guardadas, escribe en salida-prueba/
  python robot\\robot.py --prueba         pregunta a arXiv de verdad, escribe en salida-prueba/
  python robot\\robot.py --real           pregunta a arXiv de verdad, escribe en datos/

  Agrega --importantes para trabajar con Crossref ("Lo más importante") en vez de arXiv:
  python robot\\robot.py --sin-internet --importantes
"""

MODOS = ("--sin-internet", "--prueba", "--real")


def cargar_json(archivo):
    """Lee los artículos que se guardaron la vez pasada. Si no hay archivo, regresa []."""
    if not archivo.exists():
        return []
    datos = json.loads(archivo.read_text(encoding="utf-8"))
    return datos["articulos"]


def juntar(anteriores, de_hoy):
    """Junta dos listas de artículos SIN repetir ninguno.

    Usamos un diccionario cuya llave es el id del artículo:
    un diccionario no puede tener dos llaves iguales, así que si
    un artículo llega dos veces, el segundo simplemente reemplaza
    al primero. (Es la misma idea que un set, pero guardando todo
    el artículo y no solo su id.)
    """
    por_id = {}
    for articulo in anteriores:
        por_id[articulo["id"]] = articulo
    for articulo in de_hoy:                  # los de hoy van después: si hay
        por_id[articulo["id"]] = articulo    # repetido, gana la versión nueva
    return list(por_id.values())


def recortar(articulos, cantidad, ordenar_por="fecha"):
    """Se queda con los `cantidad` primeros de CADA filtro.

    ordenar_por dice qué significa "primeros":
      "fecha"          → los más recientes (Lo más nuevo)
      "citas_por_ano"  → los más citados por año (Lo más importante, paso 4.4)
    """
    # 1. Ordenamos de mayor a menor.
    #    key=lambda a: a[ordenar_por] significa "ordena usando ese dato".
    #    (lambda es una función chiquita de una sola línea.)
    ordenados = sorted(articulos, key=lambda a: a[ordenar_por], reverse=True)

    # 2. Para cada filtro, apuntamos los ids de sus primeros `cantidad`.
    conservar = set()
    for clave in config.FILTROS:
        del_filtro = [a for a in ordenados if clave in a["filtros"]]
        for articulo in del_filtro[:cantidad]:     # [:10] = los primeros 10
            conservar.add(articulo["id"])

    # 3. Nos quedamos con los apuntados, sin perder el orden.
    return [a for a in ordenados if a["id"] in conservar]


def guardar_json(archivo, articulos):
    """Guarda los artículos en un JSON, junto con la hora de actualización."""
    archivo.parent.mkdir(exist_ok=True)
    # ⚠️ Con la ZONA HORARIA. Las computadoras de GitHub usan la hora de
    # Londres (UTC). Sin zona, "03:37" se leía en tu celular como 3:37 am
    # de México, ¡6 horas de más! Con "+00:00", el navegador la convierte
    # solo a tu hora (21:37 del día anterior).
    datos = {
        "actualizado": datetime.now(timezone.utc).isoformat(timespec="minutes"),
        "articulos": articulos,
    }
    texto = json.dumps(datos, indent=2, ensure_ascii=False)
    archivo.write_text(texto, encoding="utf-8")


def actualizar_nuevos(contenidos_xml, archivo_salida):
    """Todo el proceso de "Lo más nuevo", de los XML hasta el JSON.

    Regresa True si se guardó el archivo, o False si no se pudo leer
    NINGÚN RSS (en ese caso el archivo de ayer se queda intacto).
    """
    # 1. Leer y limpiar los artículos de todas las categorías de hoy.
    de_hoy = []
    leidos = 0
    for contenido in contenidos_xml:
        try:
            de_hoy += arxiv.leer_articulos(contenido)
            leidos += 1
        # ParseError: llegó algo que no es un XML bien formado
        # (por ejemplo, una página de error o un archivo cortado a la mitad).
        except ET.ParseError as error:
            print(f"  ⚠️  Un RSS llegó roto y no se pudo leer ({error}). Se salta.")

    # Si no se pudo leer nada, NO tocamos el archivo. Si lo guardáramos,
    # su hora de "actualizado" diría mentiras: que revisamos y no es cierto.
    if leidos == 0:
        print(f"  ❌ No se pudo leer ninguna categoría. "
              f"No se tocó {archivo_salida.name}: se queda lo de antes.")
        return False

    # 2. Quedarnos solo con los que entran a algún filtro.
    de_hoy = filtros.clasificar(de_hoy)

    # 3. Juntar con lo que ya teníamos y recortar a 10 por filtro.
    anteriores = cargar_json(archivo_salida)
    todos = juntar(anteriores, de_hoy)
    finales = recortar(todos, config.CANTIDAD_POR_FILTRO)

    # 4. Guardar.
    guardar_json(archivo_salida, finales)

    print(f"  Hoy llegaron {len(de_hoy)} artículos que entran a algún filtro.")
    print(f"  Ya había {len(anteriores)}; juntos y sin repetir son {len(todos)}.")
    print(f"  Después de recortar quedan {len(finales)}.")
    for clave, filtro in config.FILTROS.items():
        cuantos = sum(1 for a in finales if clave in a["filtros"])
        print(f"    - {filtro['nombre']}: {cuantos}")
    print(f"  Guardado en {archivo_salida.relative_to(CARPETA_PROYECTO)}")
    return True


def actualizar_importantes(contenidos_json, archivo_salida):
    """Todo el proceso de "Lo más importante", de los JSON de Crossref hasta el JSON de la página.

    A diferencia de "Lo más nuevo", aquí NO juntamos con lo de la semana
    pasada: cada semana se vuelve a calcular el ranking completo.
    Regresa True si se guardó, o False si no se pudo leer ninguna respuesta.
    """
    # 1. Leer y convertir cada respuesta de Crossref (una por filtro).
    articulos = []
    leidos = 0
    for contenido in contenidos_json:
        try:
            items = crossref.leer_items(contenido)
            articulos += [crossref.item_a_diccionario(item) for item in items]
            leidos += 1
        # JSONDecodeError: no era un JSON. KeyError: era JSON, pero sin "message"/"items".
        except (json.JSONDecodeError, KeyError) as error:
            print(f"  ⚠️  Una respuesta de Crossref llegó rota ({error!r}). Se salta.")

    if leidos == 0:
        print(f"  ❌ No se pudo leer ninguna respuesta. "
              f"No se tocó {archivo_salida.name}: se queda lo de antes.")
        return False

    # 2. filtros.py decide los temas. Un artículo puede llegar en dos
    #    búsquedas (ej. grafeno Y solar): juntar() quita los repetidos.
    del_tema = juntar([], filtros.clasificar(articulos))

    # 3. Los 10 con más citas POR AÑO de cada filtro.
    finales = recortar(del_tema, config.CANTIDAD_POR_FILTRO, ordenar_por="citas_por_ano")
    guardar_json(archivo_salida, finales)

    print(f"  Llegaron {len(articulos)} artículos; {len(del_tema)} son del tema (sin repetir).")
    print(f"  Después de recortar quedan {len(finales)}.")
    for clave, filtro in config.FILTROS.items():
        cuantos = sum(1 for a in finales if clave in a["filtros"])
        print(f"    - {filtro['nombre']}: {cuantos}")
    print(f"  Guardado en {archivo_salida.relative_to(CARPETA_PROYECTO)}")
    return True


def elegir_modo(argumentos):
    """Busca cuál de los MODOS escribió el usuario. Regresa None si no hay ninguno."""
    escogidos = [modo for modo in MODOS if modo in argumentos]
    if len(escogidos) != 1:      # ninguno, o más de uno a la vez: no adivinamos
        return None
    return escogidos[0]


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")

    # sys.argv[0] es el nombre del archivo; las opciones empiezan en [1].
    modo = elegir_modo(sys.argv[1:])

    if modo is None:
        print(AYUDA)
        # Salir con código 1 significa "algo no salió bien". Si un día
        # GitHub Actions llama al robot sin modo, lo marcará en rojo.
        sys.exit(1)

    importantes = "--importantes" in sys.argv
    print(f"🤖 Robot de Portal Nano, modo {modo}"
          + (" (Lo más importante, Crossref)" if importantes else " (Lo más nuevo, arXiv)"))

    carpeta = CARPETA_DATOS if modo == "--real" else CARPETA_PRUEBA
    fuente = crossref if importantes else arxiv            # ¡un módulo también se guarda en una variable!

    if modo == "--sin-internet":
        patron = "crossref-*.json" if importantes else "arxiv-*.xml"
        muestras = sorted(fuente.CARPETA_MUESTRAS.glob(patron))
        print(f"  Leyendo {len(muestras)} muestras guardadas...")
        contenidos = [archivo.read_bytes() for archivo in muestras]
    else:
        print("  Descargando...")
        contenidos = [contenido for _, contenido in fuente.descargar_todas()]

    if importantes:
        se_guardo = actualizar_importantes(contenidos, carpeta / "importantes.json")
    else:
        se_guardo = actualizar_nuevos(contenidos, carpeta / "nuevos.json")

    # Si fallaron TODAS las descargas, salimos con código 1 para que
    # GitHub Actions lo marque en rojo y te enteres. Los datos de ayer
    # siguen a salvo. Si solo falló una, no es grave: sale en verde.
    if not se_guardo:
        sys.exit(1)
