# =============================================================
#  prueba_crossref.py — Prueba automática de crossref.py (paso 4.4)
# =============================================================
# Fabricamos artículos con la MISMA forma que manda Crossref,
# para saber exactamente qué debería salir.
#
# Correr con:  python robot\prueba_crossref.py

import sys

import crossref
import robot

sys.stdout.reconfigure(encoding="utf-8")

errores = 0


def revisar(descripcion, se_cumple):
    """Imprime ✅ o ❌ según si se cumple lo que esperábamos."""
    global errores
    if se_cumple:
        print(f"✅ {descripcion}")
    else:
        errores += 1
        print(f"❌ {descripcion}")


# --- 1. Citas por año --------------------------------------
print("--- Citas por año (en 2026) ---")
revisar("1000 citas desde 2016 → 100 por año",
        crossref.citas_por_ano(1000, 2016, 2026) == 100.0)
revisar("400 citas desde 2023 → 133.3 por año",
        crossref.citas_por_ano(400, 2023, 2026) == 133.3)
revisar("un artículo de ESTE año no divide entre cero (50 citas → 50 por año)",
        crossref.citas_por_ano(50, 2026, 2026) == 50.0)
revisar("sin fecha → 0 por año (no truena)",
        crossref.citas_por_ano(10, None, 2026) == 0)


# --- 2. Un artículo completo, como los manda Crossref -------
print("\n--- Un artículo con resumen ---")
ITEM = {
    "DOI": "10.0000/inventado.1",
    "title": ["Stable α-CsPbI\n    <sub>3</sub>\n    perovskite solar cells"],
    "author": [{"given": "Ana", "family": "Rakita"},
               {"given": "Luis", "family": "Gómez"},
               {"name": "The Perovskite Consortium"}],
    "container-title": ["Science"],
    "published": {"date-parts": [[2017, 5]]},          # sin día
    "is-referenced-by-count": 900,
    "abstract": ("<jats:title>Abstract</jats:title><jats:p>Perovskite solar cells are promising. "
                 "We use α-CsPbI<jats:sub>3</jats:sub> quantum dots. "
                 "The devices reach an efficiency of 13.4%.</jats:p>"),
}
a = crossref.item_a_diccionario(ITEM, anio_actual=2026)
revisar(f"título limpio: {a['titulo']!r}", a["titulo"] == "Stable α-CsPbI3 perovskite solar cells")
revisar(f"autores (con el grupo): {a['autores']}",
        a["autores"] == ["Ana Rakita", "Luis Gómez", "The Perovskite Consortium"])
revisar(f"fecha sin día → {a['fecha']}", a["fecha"] == "2017-05-01")
revisar(f"citas por año: 900 ÷ 9 = {a['citas_por_ano']}", a["citas_por_ano"] == 100.0)
revisar(f"liga al DOI: {a['liga']}", a["liga"] == "https://doi.org/10.0000/inventado.1")
revisar("etiqueta 'Revisado por pares' y revista 'Science'",
        a["confiabilidad"] == "Revisado por pares" and a["revista"] == "Science")
revisar(f"resumen corto de 2 oraciones: {len(a['resumen_corto'])}", len(a["resumen_corto"]) == 2)
revisar(f"materiales: {a['tarjeta']['materiales']}",
        "CsPbI₃" in a["tarjeta"]["materiales"] and "Perovskita" in a["tarjeta"]["materiales"])
revisar(f"números: {a['tarjeta']['numeros']}", a["tarjeta"]["numeros"] == ["13.4%"])


# --- 3. Un artículo SIN resumen ----------------------------
print("\n--- Un artículo sin resumen ---")
SIN_RESUMEN = {
    "DOI": "10.0000/inventado.2",
    "title": ["Graphene and MoS2 heterostructures"],
    "issued": {"date-parts": [[2020]]},                 # sin "published", y solo con año
    "is-referenced-by-count": 600,
}
b = crossref.item_a_diccionario(SIN_RESUMEN, anio_actual=2026)
revisar("sin resumen: resumen vacío y resumen corto vacío",
        b["resumen"] == "" and b["resumen_corto"] == [])
revisar(f"usa 'issued' si no hay 'published': {b['fecha']}", b["fecha"] == "2020-01-01")
revisar(f"materiales sacados del título: {b['tarjeta']['materiales']}",
        b["tarjeta"]["materiales"] == ["Grafeno", "MoS₂"])
revisar("sin autores: lista vacía (no truena)", b["autores"] == [])


# --- 4. Ordenar por citas por año ---------------------------
print("\n--- recortar() ordenando por citas por año ---")
viejo = {"id": "viejo", "fecha": "2016-01-01", "citas_por_ano": 90.9, "filtros": ["energia-solar"]}
nuevo = {"id": "nuevo", "fecha": "2023-01-01", "citas_por_ano": 133.3, "filtros": ["energia-solar"]}
orden = [x["id"] for x in robot.recortar([viejo, nuevo], 10, ordenar_por="citas_por_ano")]
revisar(f"el de 2023 (133.3/año) le gana al de 2016 (90.9/año): {orden}", orden == ["nuevo", "viejo"])


print()
print("🎉 ¡Todas las pruebas pasaron!" if errores == 0 else f"⚠️  {errores} prueba(s) fallaron.")
sys.exit(1 if errores else 0)     # 1 = "algo falló", para que GitHub Actions se detenga
