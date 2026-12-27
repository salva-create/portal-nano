# =============================================================
#  config.py — El "panel de control" del robot de Portal Nano
# =============================================================
# Aquí NO hay lógica: solo datos que el robot va a usar.
# Si quieres agregar un tema, una palabra o cambiar un número,
# lo cambias aquí y no tienes que tocar el resto del código.


# -------------------------------------------------------------
# 1. ¿Cómo se presenta el robot ante arXiv y Crossref?
# -------------------------------------------------------------
# Es como decir "hola, soy fulano" al tocar una puerta.
# Los servidores agradecen saber quién les pregunta.
USER_AGENT = "portal-nano/0.1 (https://salva-create.github.io/portal-nano)"

# Segundos que el robot espera entre una pregunta y otra,
# para no saturar a los servidores (regla de buen vecino).
ESPERA_ENTRE_PETICIONES = 3


# -------------------------------------------------------------
# 2. Las categorías de arXiv que vamos a leer
# -------------------------------------------------------------
# Cada categoría tiene su propio RSS. La clave (izquierda) es el
# código que usa arXiv; el valor (derecha) es el nombre para nosotros.
CATEGORIAS_ARXIV = {
    "cond-mat.mes-hall": "Nanociencia (física mesoscópica y nanoescala)",
    "cond-mat.mtrl-sci": "Ciencia de materiales",
    "physics.app-ph": "Física aplicada",
}

# La dirección del RSS. {categoria} es un "hueco" que después
# llenamos con cada código de arriba.
URL_RSS_ARXIV = "https://rss.arxiv.org/rss/{categoria}"

# Tipos de anuncio que NO queremos: son versiones corregidas de
# artículos viejos, no artículos nuevos. (Un "set" es como una lista,
# pero sin repetidos y muy rápida para preguntar "¿está aquí?")
TIPOS_DESCARTADOS = {"replace", "replace-cross"}

# Todo lo que sale en esta categoría ya es nano por definición,
# así que entra a "Todo nano" aunque no tenga ninguna palabra clave.
CATEGORIA_SIEMPRE_NANO = "cond-mat.mes-hall"


# -------------------------------------------------------------
# 2b. Crossref (pestaña "Lo más importante")
# -------------------------------------------------------------
URL_CROSSREF = "https://api.crossref.org/works"

# Lo que le preguntamos a Crossref por cada filtro. Ojo: Crossref
# trae artículos con CUALQUIERA de estas palabras (por eso salen
# algunos de biología); después filtros.py separa los del tema.
BUSQUEDAS_CROSSREF = {
    "todo-nano": "nanoparticle nanomaterial nanostructure nanoscale quantum dot",
    "grafeno-2d": "graphene two-dimensional monolayer MoS2 van der Waals",
    "energia-solar": "solar cell photovoltaic perovskite",
}

ANOS_IMPORTANTES = 10     # buscar en los últimos 10 años
CROSSREF_FILAS = 1000     # cuántos artículos pedir por filtro (1000 es lo máximo)

# Solo los datos que vamos a usar, para que la respuesta pese menos.
CAMPOS_CROSSREF = ("DOI,title,author,container-title,published,"
                   "is-referenced-by-count,abstract,URL")


# -------------------------------------------------------------
# 3. Los filtros y sus palabras clave
# -------------------------------------------------------------
# Un artículo entra a un filtro si su título o su resumen
# contiene AL MENOS UNA de esas palabras.
#
# ⚠️ Escríbelas en minúsculas: el robot pasará el texto del
#    artículo a minúsculas antes de comparar, así "Graphene"
#    y "graphene" cuentan igual.
FILTROS = {
    "todo-nano": {
        "nombre": "Todo nano",
        "palabras": [
            "nano",            # atrapa nanoparticle, nanowire, nanotube, nanoscale...
            "quantum dot",
            "graphene",
            "2d material",
            "monolayer",
            "thin film",
            "single-atom",
        ],
    },
    "grafeno-2d": {
        "nombre": "Grafeno y 2D",
        "palabras": [
            "graphene",
            "2d material",
            "two-dimensional material",
            "van der waals",
            "monolayer",
            "bilayer",
            "dichalcogenide",  # los famosos TMD, como el MoS2
            "mos2",
            "ws2",
            "mose2",
            "wse2",
            "hexagonal boron nitride",
            "hbn",
            "phosphorene",
            "mxene",
        ],
    },
    "energia-solar": {
        "nombre": "Energía solar",
        "palabras": [
            "solar cell",      # también atrapa "solar cells"
            "photovoltaic",
            "power conversion efficiency",
            "perovskite solar",
            "solar energy",
            "tandem cell",
        ],
    },
}


# Palabras que se BORRAN del texto antes de buscar las palabras clave,
# porque contienen "nano" pero no tienen nada que ver con nanomateriales.
# "nano" es un PREFIJO (10⁻⁹) que se le pega a cualquier unidad.
# Nota: "nanosecond" también borra el "nanosecond" de "nanoseconds".
PALABRAS_EXCLUIDAS = [
    "nanosecond",    # tiempo
    "nanokelvin",    # temperatura (átomos ultrafríos)
    "nanoampere",    # corriente eléctrica
    "nanovolt",      # voltaje
    "nanowatt",      # potencia
    "nanotesla",     # campo magnético
    "nanogram",      # masa
    "nanoliter",     # volumen
    "nanosatellite", # satélites pequeñitos
]


# -------------------------------------------------------------
# 4. El resumidor: cuántos puntos da cada cosa
# -------------------------------------------------------------
# Para escoger las oraciones más importantes, cada oración junta
# puntos. Las que más puntos tengan son las que se enseñan.
# (Escríbelas en minúsculas, igual que las palabras clave.)
PALABRAS_IMPORTANTES = {
    # Resultados: "aquí está nuestro descubrimiento"
    "we demonstrate": 3,
    "we show": 3,
    "we report": 2,
    "for the first time": 3,
    "achieve": 3,
    "reach": 2,
    "record": 3,
    "outperform": 2,
    "increase": 1,
    "improve": 1,
    "enhance": 1,
    "efficiency": 2,
    "stability": 1,
    # Importancia: "por qué esto vale la pena"
    "promising": 2,
    "remarkable": 1,
    "viable": 1,
    "challenge": 1,
    "our results": 1,
}

PUNTOS_POR_PORCENTAJE = 2      # cada número con %, como "24.8%"
PUNTOS_POR_NUMERO = 1          # cada otro número, como "1000 hours"
PUNTOS_PRIMERA_ORACION = 1     # la primera suele decir de qué trata el artículo
ORACIONES_EN_RESUMEN = 2       # cuántas oraciones enseñar


# -------------------------------------------------------------
# 5. La tarjeta de datos clave
# -------------------------------------------------------------
# Materiales que el robot reconoce: lo que se busca (en minúsculas)
# → el nombre que se enseña en la tarjeta. Si en tu proyecto de
# paneles solares encuentras otro material, agrégalo aquí.
MATERIALES = {
    # Grafeno y materiales 2D
    "graphene": "Grafeno",
    "graphene oxide": "Óxido de grafeno",
    "reduced graphene oxide": "Óxido de grafeno reducido",
    "hexagonal boron nitride": "hBN",
    "hbn": "hBN",
    "mos2": "MoS₂",
    "ws2": "WS₂",
    "mose2": "MoSe₂",
    "wse2": "WSe₂",
    "mxene": "MXeno",
    "phosphorene": "Fosforeno",
    "black phosphorus": "Fosforeno",
    # Carbono y nanoestructuras
    "carbon nanotube": "Nanotubos de carbono",
    "fullerene": "Fulereno",
    "quantum dot": "Puntos cuánticos",
    "cdse": "CdSe",
    # Energía solar ☀️
    "perovskite": "Perovskita",
    "mapbi3": "MAPbI₃",
    "fapbi3": "FAPbI₃",
    "cspbbr3": "CsPbBr₃",
    "cspbi3": "CsPbI₃",
    "spiro-ometad": "Spiro-OMeTAD",
    "silicon": "Silicio",
    "cdte": "CdTe",
    "cigs": "CIGS",
    "gaas": "GaAs",
    "tio2": "TiO₂",
    "titanium dioxide": "TiO₂",
    "zno": "ZnO",
    "zinc oxide": "ZnO",
    # Metales y óxidos
    "gold": "Oro (Au)",
    "silver": "Plata (Ag)",
    "platinum": "Platino (Pt)",
    "copper": "Cobre (Cu)",
    "fe2o3": "Fe₂O₃ (hematita)",
    "hematite": "Fe₂O₃ (hematita)",
}

# Unidades que hacen que un número sea "importante" para la tarjeta.
UNIDADES = ["%", "eV", "meV", "nm", "μm", "K", "°C", "hours", "h",
            "cm²/Vs", "GHz", "THz", "mW", "mA", "V", "T"]
MAX_NUMEROS_EN_TARJETA = 4


# -------------------------------------------------------------
# 6. Números que puedes ajustar
# -------------------------------------------------------------
CANTIDAD_POR_FILTRO = 10        # cuántos artículos mostrar en cada filtro


# -------------------------------------------------------------
# Prueba rápida: esto SOLO corre si ejecutas este archivo
# directamente (python robot\config.py). Cuando otro archivo
# haga "import config", esta parte se salta.
# -------------------------------------------------------------
if __name__ == "__main__":
    print("=== Panel de control de Portal Nano ===\n")

    print("Categorías de arXiv que se van a leer:")
    for codigo, nombre in CATEGORIAS_ARXIV.items():
        print(f"  - {codigo}: {nombre}")
        print(f"    RSS: {URL_RSS_ARXIV.format(categoria=codigo)}")

    print("\nFiltros:")
    for clave, filtro in FILTROS.items():
        print(f"  - {filtro['nombre']} ({len(filtro['palabras'])} palabras clave)")

    print(f"\nArtículos por filtro: {CANTIDAD_POR_FILTRO}")
    print(f"Espera entre peticiones: {ESPERA_ENTRE_PETICIONES} segundos")
