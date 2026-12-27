# =============================================================
#  prueba_errores.py — ¿Aguanta el robot cuando algo sale mal?
# =============================================================
# No podemos esperar a que arXiv falle de verdad, así que
# SIMULAMOS los problemas:
#   1. Sin conexión: una dirección que no existe (.invalid es un
#      dominio reservado que nunca existe, así no molestamos a nadie).
#   2. arXiv responde 429 en una categoría: usamos un "doble de prueba",
#      como el doble de acción de una película: una función falsa
#      que se hace pasar por descargar_rss().
#   3. Un XML roto, cortado a la mitad.
#
# Correr con:  python robot\prueba_errores.py

import sys
import urllib.error

import arxiv
import config
import robot

sys.stdout.reconfigure(encoding="utf-8")
config.ESPERA_ENTRE_PETICIONES = 0      # en las pruebas no hace falta esperar

errores = 0


def revisar(descripcion, se_cumple):
    """Imprime ✅ o ❌ según si se cumple lo que esperábamos."""
    global errores
    if se_cumple:
        print(f"✅ {descripcion}")
    else:
        errores += 1
        print(f"❌ {descripcion}")


# --- Preparación: un archivo "de ayer" con 2 artículos ---------
ARCHIVO = robot.CARPETA_PRUEBA / "prueba-errores.json"
robot.CARPETA_PRUEBA.mkdir(exist_ok=True)
if ARCHIVO.exists():
    ARCHIVO.unlink()                     # empezamos desde cero
muestra = (arxiv.CARPETA_MUESTRAS / "arxiv-inventado.xml").read_bytes()
XML_ROTO = b"<rss><channel><item><title>Cortado a la mit"

print("--- Preparación ---")
robot.actualizar_nuevos([muestra], ARCHIVO)
antes = ARCHIVO.read_text(encoding="utf-8")   # así estaba "ayer"


# --- Prueba 1: sin conexión ----------------------------------
print("\n--- Prueba 1: sin conexión ---")
url_original = config.URL_RSS_ARXIV
config.URL_RSS_ARXIV = "https://no-existe.invalid/{categoria}"
descargas = arxiv.descargar_todas()
config.URL_RSS_ARXIV = url_original          # ¡siempre regresar todo como estaba!

revisar("sin conexión, el robot no truena y regresa 0 descargas", descargas == [])
se_guardo = robot.actualizar_nuevos([c for _, c in descargas], ARCHIVO)
revisar("sin nada que leer, actualizar_nuevos avisa que falló", se_guardo is False)
revisar("y el archivo de ayer quedó IDÉNTICO",
        ARCHIVO.read_text(encoding="utf-8") == antes)


# --- Prueba 2: arXiv responde 429 en una categoría -----------
print("\n--- Prueba 2: un 429 en cond-mat.mtrl-sci ---")


def descargar_falso(categoria):
    """El doble de prueba: falla en una categoría y en las otras regresa una muestra."""
    if categoria == "cond-mat.mtrl-sci":
        raise urllib.error.HTTPError("url-falsa", 429, "Rate exceeded", None, None)
    return (arxiv.CARPETA_MUESTRAS / "arxiv-vacio-sabado.xml").read_bytes()


descargar_original = arxiv.descargar_rss
arxiv.descargar_rss = descargar_falso        # entra el doble...
descargas = arxiv.descargar_todas()
arxiv.descargar_rss = descargar_original     # ...y sale el actor de verdad

categorias = [categoria for categoria, _ in descargas]
revisar(f"con un 429, solo se salta esa categoría (quedan {categorias})",
        len(descargas) == 2 and "cond-mat.mtrl-sci" not in categorias)


# --- Prueba 3: XML roto --------------------------------------
print("\n--- Prueba 3: un XML roto ---")
se_guardo = robot.actualizar_nuevos([XML_ROTO], ARCHIVO)
revisar("con un XML roto, el robot no truena y avisa que falló", se_guardo is False)
revisar("y el archivo de ayer quedó IDÉNTICO",
        ARCHIVO.read_text(encoding="utf-8") == antes)


# --- Prueba 4: uno roto y uno bueno --------------------------
print("\n--- Prueba 4: un XML roto y uno bueno ---")
se_guardo = robot.actualizar_nuevos([XML_ROTO, muestra], ARCHIVO)
revisar("con uno roto y uno bueno, se salta el roto y usa el bueno", se_guardo is True)


# --- Prueba 5: Crossref manda algo roto (paso 4.6) -----------
print("\n--- Prueba 5: respuestas rotas de Crossref ---")
ARCHIVO_IMP = robot.CARPETA_PRUEBA / "prueba-errores-importantes.json"
if ARCHIVO_IMP.exists():
    ARCHIVO_IMP.unlink()
se_guardo = robot.actualizar_importantes([b"{esto no es JSON", b'{"status": "error"}'], ARCHIVO_IMP)
revisar("con un JSON roto y uno sin 'items', no truena y avisa que falló", se_guardo is False)
revisar("y no creó el archivo", not ARCHIVO_IMP.exists())

BUENO = (b'{"message": {"items": [{"DOI": "10.0/x", "title": ["Graphene solar cells"], '
         b'"published": {"date-parts": [[2020]]}, "is-referenced-by-count": 60}]}}')
se_guardo = robot.actualizar_importantes([b"{roto", BUENO], ARCHIVO_IMP)
revisar("con uno roto y uno bueno, se salta el roto y usa el bueno", se_guardo is True)
if ARCHIVO_IMP.exists():
    ARCHIVO_IMP.unlink()


ARCHIVO.unlink()     # limpieza: borramos el archivo de prueba
print()
print("🎉 ¡Todas las pruebas pasaron!" if errores == 0 else f"⚠️  {errores} prueba(s) fallaron.")
sys.exit(1 if errores else 0)     # 1 = "algo falló", para que GitHub Actions se detenga
