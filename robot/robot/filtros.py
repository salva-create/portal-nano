# =============================================================
#  filtros.py — Decide a qué filtros pertenece cada artículo
# =============================================================
# Paso 1.5. Está en su propio archivo porque lo vamos a REUTILIZAR:
# primero con arXiv y, en la Fase 4, con Crossref.

import sys

import config


def preparar_texto(articulo):
    """Junta título y resumen, los pasa a minúsculas y borra las palabras excluidas."""
    texto = (articulo["titulo"] + " " + articulo["resumen"]).lower()

    # Borramos las palabras tramposas (como "nanosecond") ANTES de buscar,
    # para que su "nano" no cuente.
    for palabra in config.PALABRAS_EXCLUIDAS:
        texto = texto.replace(palabra, " ")

    return texto


def encontrar_filtros(articulo):
    """Regresa la lista de filtros a los que pertenece el artículo (puede estar vacía)."""
    texto = preparar_texto(articulo)
    encontrados = []

    for clave, filtro in config.FILTROS.items():
        # any(...) es True si AL MENOS UNA palabra clave está en el texto.
        if any(palabra in texto for palabra in filtro["palabras"]):
            encontrados.append(clave)

    # Regla especial: todo lo de la categoría de nanociencia es nano.
    es_de_nanociencia = config.CATEGORIA_SIEMPRE_NANO in articulo.get("categorias", [])
    if es_de_nanociencia and "todo-nano" not in encontrados:
        encontrados.insert(0, "todo-nano")    # insert(0, ...) lo pone al principio

    return encontrados


def temas_bonitos(claves):
    """Convierte las claves de filtros en los temas que se enseñan en la tarjeta (paso 2.5).

    "Todo nano" no se enseña como tema si hay uno más específico:
    decir "Grafeno y 2D" dice más que decir "Todo nano".
    """
    especificos = [config.FILTROS[clave]["nombre"] for clave in claves if clave != "todo-nano"]
    if especificos:
        return especificos
    if "todo-nano" in claves:
        return ["Nanociencia en general"]
    return []


def clasificar(articulos):
    """Le pone a cada artículo su lista de filtros y regresa solo los que tienen alguno."""
    clasificados = []
    for articulo in articulos:
        articulo["filtros"] = encontrar_filtros(articulo)
        if articulo["filtros"]:               # una lista vacía cuenta como False
            # setdefault: si el artículo no tiene "tarjeta", le crea una vacía.
            articulo.setdefault("tarjeta", {})["temas"] = temas_bonitos(articulo["filtros"])
            clasificados.append(articulo)
    return clasificados


# -------------------------------------------------------------
# Prueba automática con la muestra inventada.
# Como NOSOTROS inventamos los artículos, sabemos qué DEBERÍA salir.
# El programa compara lo que esperamos con lo que realmente sale.
# -------------------------------------------------------------
if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    import arxiv     # lo importamos aquí porque solo lo usa la prueba

    ESPERADO = {
        "0000.00001": {"todo-nano", "grafeno-2d"},                   # grafeno bicapa
        "0000.00002": {"todo-nano", "grafeno-2d", "energia-solar"},  # perovskita + óxido de grafeno
        "0000.00003": set(),                                         # 😈 la trampa del nanosecond
        "0000.00005": set(),                                         # puentes de acero
    }

    contenido = (arxiv.CARPETA_MUESTRAS / "arxiv-inventado.xml").read_bytes()
    articulos = arxiv.leer_articulos(contenido)

    errores = 0
    for articulo in articulos:
        obtenido = set(encontrar_filtros(articulo))
        esperado = ESPERADO[articulo["id"]]
        if obtenido == esperado:
            print(f"✅ {articulo['id']}: {sorted(obtenido) or 'ningún filtro'}")
        else:
            errores += 1
            print(f"❌ {articulo['id']}: salió {sorted(obtenido)}, "
                  f"pero esperábamos {sorted(esperado) or 'ningún filtro'}")
            print(f"   título: {articulo['titulo']}")

    # Paso 2.5: los temas de la tarjeta.
    print("\n--- Paso 2.5: temas de la tarjeta ---")
    CASOS_TEMAS = [
        (["todo-nano", "grafeno-2d"], ["Grafeno y 2D"]),
        (["todo-nano", "grafeno-2d", "energia-solar"], ["Grafeno y 2D", "Energía solar"]),
        (["todo-nano"], ["Nanociencia en general"]),
        ([], []),
    ]
    for claves, esperado in CASOS_TEMAS:
        obtenido = temas_bonitos(claves)
        if obtenido == esperado:
            print(f"✅ {claves} → {obtenido}")
        else:
            errores += 1
            print(f"❌ {claves}: salió {obtenido}, pero esperábamos {esperado}")

    print()
    if errores == 0:
        print("🎉 ¡Todas las pruebas pasaron!")
    else:
        print(f"⚠️  {errores} prueba(s) fallaron.")

    quedan = clasificar(articulos)
    print(f"De {len(articulos)} artículos, {len(quedan)} entran a algún filtro.")

    # Código de salida: 0 = todo bien, 1 = algo falló. Así GitHub Actions
    # se detiene (en rojo) ANTES de correr el robot con un error (paso 6.2).
    sys.exit(1 if errores else 0)
