"""
Prueba automática del glosario (paso 8.1).

Revisa que glosario.json esté bien escrito:
  1. Que sea JSON válido (sin comas de más ni comillas faltantes).
  2. Que cada término tenga todos sus campos.
  3. Que no haya dos términos con el mismo "id".
  4. Que los "materiales" de cada término existan en config.MATERIALES,
     para que en el paso 8.3 la tarjeta pueda llevar a su definición.

Además AVISA (sin fallar) qué materiales de la tarjeta todavía no
tienen definición. ¡Esos los puedes escribir tú! 🙂

Uso:   python robot\\prueba_glosario.py
"""

import json
import sys
from pathlib import Path

import config

sys.stdout.reconfigure(encoding="utf-8")

ARCHIVO = Path(__file__).parent.parent / "glosario.json"
CAMPOS = ["id", "termino", "ingles", "categoria", "definicion", "dato_curioso"]

errores = 0


def revisar(condicion, mensaje):
    """Imprime ✅ o ❌ y cuenta los errores."""
    global errores
    if condicion:
        print(f"✅ {mensaje}")
    else:
        print(f"❌ {mensaje}")
        errores += 1


# 1. ¿Es JSON válido?
try:
    datos = json.loads(ARCHIVO.read_text(encoding="utf-8"))
except json.JSONDecodeError as error:
    # error.lineno dice en qué renglón está el problema
    print(f"❌ glosario.json no es JSON válido: renglón {error.lineno}, {error.msg}")
    sys.exit(1)

terminos = datos.get("terminos", [])
revisar(len(terminos) > 0, f"glosario.json se leyó bien: {len(terminos)} términos")

# 2. ¿Cada término tiene todos sus campos, y no están vacíos?
for t in terminos:
    faltan = [c for c in CAMPOS if not str(t.get(c, "")).strip()]
    if faltan:
        revisar(False, f"'{t.get('id', '¿sin id?')}' no tiene: {', '.join(faltan)}")
revisar(all(str(t.get(c, "")).strip() for t in terminos for c in CAMPOS),
        "todos los términos tienen sus 6 campos")

# 3. ¿Hay ids repetidos?
ids = [t.get("id") for t in terminos]
repetidos = sorted({i for i in ids if ids.count(i) > 1})
revisar(not repetidos, "no hay ids repetidos" if not repetidos
        else f"ids repetidos: {repetidos}")

# 4. ¿Los materiales existen en la tarjeta?
nombres_tarjeta = set(config.MATERIALES.values())
con_definicion = set()
for t in terminos:
    for material in t.get("materiales", []):
        if material in nombres_tarjeta:
            con_definicion.add(material)
        else:
            revisar(False, f"'{t['id']}' menciona '{material}', que no está en config.MATERIALES")
revisar(True, f"{len(con_definicion)} materiales de la tarjeta ya llevan a su definición")

# Aviso: materiales sin definición todavía
sin_definicion = sorted(nombres_tarjeta - con_definicion)
if sin_definicion:
    print(f"\n💡 Materiales que todavía no tienen definición ({len(sin_definicion)}):")
    print("   " + ", ".join(sin_definicion))
    print("   ¡Puedes escribirlos tú en glosario.json!")

print()
print("🎉 ¡Todas las pruebas pasaron!" if errores == 0
      else f"⚠️  {errores} prueba(s) fallaron.")
sys.exit(1 if errores else 0)
