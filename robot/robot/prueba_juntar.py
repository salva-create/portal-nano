# =============================================================
#  prueba_juntar.py — Prueba automática de juntar() y recortar()
# =============================================================
# Con la muestra inventada solo hay 2 artículos, así que nunca
# veríamos el recorte a 10. Aquí fabricamos artículos falsos
# con código para probar los casos difíciles.
#
# Correr con:  python robot\prueba_juntar.py

import sys

import robot

sys.stdout.reconfigure(encoding="utf-8")


def articulo_falso(identificador, fecha, filtros_del_articulo):
    """Fabrica un artículo mínimo, solo con lo que necesitan juntar() y recortar()."""
    return {"id": identificador, "fecha": fecha, "filtros": filtros_del_articulo}


errores = 0


def revisar(descripcion, se_cumple):
    """Imprime ✅ o ❌ según si se cumple lo que esperábamos."""
    global errores
    if se_cumple:
        print(f"✅ {descripcion}")
    else:
        errores += 1
        print(f"❌ {descripcion}")


# --- Prueba 1: juntar no repite -------------------------------
ayer = [articulo_falso("A", "2026-12-24", ["todo-nano"]),
        articulo_falso("B", "2026-12-24", ["todo-nano"])]
hoy = [articulo_falso("B", "2026-12-24", ["todo-nano"]),   # ¡B llega otra vez!
       articulo_falso("C", "2026-12-25", ["todo-nano"])]
juntos = robot.juntar(ayer, hoy)
ids = sorted(a["id"] for a in juntos)
revisar(f"juntar sin repetir: A, B + B, C → {ids}", ids == ["A", "B", "C"])


# --- Prueba 2: recortar deja solo los 10 más recientes ---------
# 15 artículos de grafeno, del 1 al 15 de diciembre.
grafeno = [articulo_falso(f"G{dia}", f"2026-12-{dia:02d}", ["todo-nano", "grafeno-2d"])
           for dia in range(1, 16)]
# 3 artículos de solar, más viejos (noviembre).
solar = [articulo_falso(f"S{dia}", f"2026-11-{dia:02d}", ["energia-solar"])
         for dia in range(1, 4)]

recortados = robot.recortar(grafeno + solar, 10)
ids = {a["id"] for a in recortados}

revisar("se quedan los 10 de grafeno más recientes (G6 a G15)",
        all(f"G{dia}" in ids for dia in range(6, 16)))
revisar("se van los 5 de grafeno más viejos (G1 a G5)",
        not any(f"G{dia}" in ids for dia in range(1, 6)))
revisar("los 3 de solar se quedan aunque sean viejos (su filtro tiene menos de 10)",
        {"S1", "S2", "S3"} <= ids)
revisar(f"en total quedan 13 (salieron {len(recortados)})", len(recortados) == 13)
revisar("el primero de la lista es el más nuevo (G15)", recortados[0]["id"] == "G15")


# --- Prueba 3: un día vacío no borra nada ---------------------
juntos = robot.juntar(recortados, [])
revisar("si hoy no llega nada (fin de semana), se conservan los de ayer",
        len(juntos) == 13)


print()
print("🎉 ¡Todas las pruebas pasaron!" if errores == 0 else f"⚠️  {errores} prueba(s) fallaron.")
sys.exit(1 if errores else 0)     # 1 = "algo falló", para que GitHub Actions se detenga
