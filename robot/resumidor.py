# =============================================================
#  resumidor.py — Limpia, resume y arma la tarjeta de datos clave
# =============================================================
# Paso 2.1: limpiar las fórmulas en LaTeX.
#
# Los científicos escriben sus fórmulas en LaTeX, un "idioma" para
# escribir matemáticas. Entre signos de dólar va la fórmula:
#     "MoS$_2$"            se ve como  MoS₂
#     "$\sim 90\%$"        se ve como  ~90%
#     "$e^2/h$"            se ve como  e²/h
# El RSS nos manda el texto SIN convertir, así que lo traducimos
# a texto normal. Además, si no lo hiciéramos, la palabra clave
# "mos2" NUNCA encontraría "MoS$_2$".

import html                  # para traducir "&lt;" → "<", "&amp;" → "&"...
import re
import sys

import config


# Los comandos de LaTeX más comunes y su símbolo.
# (\alpha → α, \sim → ~ ...). Si falta alguno, se agrega aquí.
SIMBOLOS = {
    # Letras griegas
    "alpha": "α", "beta": "β", "gamma": "γ", "Gamma": "Γ",
    "delta": "δ", "Delta": "Δ", "epsilon": "ε", "varepsilon": "ε",
    "eta": "η", "theta": "θ", "Theta": "Θ", "kappa": "κ",
    "lambda": "λ", "Lambda": "Λ", "mu": "μ", "nu": "ν", "xi": "ξ",
    "pi": "π", "rho": "ρ", "sigma": "σ", "Sigma": "Σ", "tau": "τ",
    "phi": "φ", "varphi": "φ", "Phi": "Φ", "chi": "χ", "psi": "ψ",
    "Psi": "Ψ", "omega": "ω", "Omega": "Ω",
    # Símbolos
    "sim": "~", "approx": "≈", "times": "×", "pm": "±", "cdot": "·",
    "leq": "≤", "le": "≤", "geq": "≥", "ge": "≥", "lesssim": "≲",
    "gtrsim": "≳", "neq": "≠", "infty": "∞", "to": "→",
    "rightarrow": "→", "leftarrow": "←", "hbar": "ħ", "circ": "°",
    "AA": "Å", "partial": "∂", "nabla": "∇", "propto": "∝",
}

# Comandos de "formato" (letra recta, negrita...): solo nos
# quedamos con lo que tienen adentro.  \mathrm{TiO_2} → TiO_2
FORMATO = r"mathrm|mathbf|mathit|mathcal|text|textrm|textit|textbf|emph|rm|bf|it"

# Para los superíndices: cada carácter normal y su versión chiquita de arriba.
A_SUPERINDICE = str.maketrans("0123456789+-−n", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻ⁿ")
SE_PUEDE_SUBIR = set("0123456789+-−n")


def superindice(contenido):
    """'2' → '²', '3+' → '³⁺'. Si tiene algo que no se puede subir, lo deja con ^."""
    if contenido == "°":                      # ^{\circ} → °  (grados)
        return "°"
    if contenido and all(c in SE_PUEDE_SUBIR for c in contenido):
        return contenido.translate(A_SUPERINDICE)
    return "^" + contenido


def limpiar_formula(formula):
    """Traduce lo que va ENTRE signos de dólar a texto normal."""
    # 1. \frac{a}{b} → a/b
    formula = re.sub(r"\\frac\{([^{}]*)\}\{([^{}]*)\}", r"\1/\2", formula)

    # 2. \mathrm{X} → X
    formula = re.sub(r"\\(?:" + FORMATO + r")\s*\{([^{}]*)\}", r"\1", formula)

    # 3. \% → %
    formula = formula.replace("\\%", "%")

    # 4. \nombre → símbolo. Aquí re.sub recibe una FUNCIÓN: para cada
    #    comando encontrado, la función decide qué poner en su lugar.
    #    Si no está en SIMBOLOS, deja el nombre sin la diagonal.
    formula = re.sub(r"\\([a-zA-Z]+)",
                     lambda encontrado: SIMBOLOS.get(encontrado.group(1), encontrado.group(1)),
                     formula)

    # 5. En LaTeX los espacios dentro de una fórmula no cuentan: los quitamos.
    formula = formula.replace(" ", "")

    # 6. Subíndices: _{2} o _2 → 2   (MoS_2 → MoS2, así lo encuentra "mos2")
    formula = re.sub(r"_\{([^{}]*)\}", r"\1", formula)
    formula = re.sub(r"_(\w)", r"\1", formula)

    # 7. Superíndices: ^{-1} → ⁻¹,  ^2 → ²
    formula = re.sub(r"\^\{([^{}]*)\}", lambda e: superindice(e.group(1)), formula)
    formula = re.sub(r"\^([\w+\-°])", lambda e: superindice(e.group(1)), formula)

    # 8. Las llaves que hayan sobrado.
    return formula.replace("{", "").replace("}", "")


def limpiar_texto(texto):
    """Lo que va FUERA de los dólares: solo unas cuantas cosas de LaTeX."""
    texto = re.sub(r"\\(?:" + FORMATO + r")\s*\{([^{}]*)\}", r"\1", texto)
    texto = texto.replace("\\%", "%")
    # En LaTeX, "5~nm" es un espacio que no se corta, pero algunos autores
    # escriben "~25%" queriendo decir "aproximadamente". La diferencia:
    # el espacio va PEGADO a algo antes ("5~nm"); el "aproximadamente"
    # va después de un espacio (" ~25%"). (?<=\S) significa "si antes
    # hay algo que no es espacio".
    texto = re.sub(r"(?<=\S)~", " ", texto)
    return texto


def limpiar_latex(texto):
    """Convierte un título o resumen con LaTeX en texto normal."""
    if "$" not in texto and "\\" not in texto and "~" not in texto:
        return texto                          # no hay LaTeX: no hacemos nada

    # re.split con paréntesis CONSERVA lo que separa. Así queda una
    # lista que alterna: [texto, $fórmula$, texto, $fórmula$, texto...]
    pedazos = re.split(r"(\$[^$]*\$)", texto)

    limpio = []
    for pedazo in pedazos:
        if pedazo.startswith("$") and pedazo.endswith("$") and len(pedazo) >= 2:
            limpio.append(limpiar_formula(pedazo[1:-1]))   # [1:-1] quita los dólares
        else:
            limpio.append(limpiar_texto(pedazo))

    texto = "".join(limpio).replace("$", "")   # algún dólar suelto que haya quedado
    return " ".join(texto.split())             # espacios de más


# =============================================================
# Paso 4.3: limpiar las etiquetas de Crossref (JATS y HTML)
# =============================================================
# Las revistas mandan sus resúmenes en JATS, un formato con
# etiquetas parecidas a HTML:
#   <jats:title>Abstract</jats:title>
#   <jats:p>... CsPbI<jats:sub>3</jats:sub> ... Fe<jats:sup>3+</jats:sup> ...</jats:p>

# Etiquetas que se borran CON TODO Y SU CONTENIDO:
#  - title: encabezados como "Abstract" o "Background"
#  - tex-math: la misma fórmula repetida en LaTeX (ya viene en otra forma)
#  - copyright: "© 2018 Elsevier..."
BORRAR_CON_CONTENIDO = r"<(jats:)?(title|tex-math|copyright)\b[^>]*>.*?</(jats:)?\2>"
SUBINDICE = r"\s*<(?:jats:)?sub>\s*(.*?)\s*</(?:jats:)?sub>"
SUPERINDICE = r"\s*<(?:jats:)?sup>\s*(.*?)\s*</(?:jats:)?sup>"


def limpiar_etiquetas(texto):
    """Convierte un título o resumen con etiquetas JATS/HTML en texto normal."""
    if "<" not in texto and "&" not in texto:
        return limpiar_latex(texto)

    # 1. Fuera los encabezados, las fórmulas repetidas y el copyright.
    #    re.DOTALL hace que el "." también acepte saltos de línea.
    texto = re.sub(BORRAR_CON_CONTENIDO, " ", texto, flags=re.DOTALL)

    # 2. Subíndices y superíndices, PEGADOS a lo de antes:
    #    "CsPbI\n   <sub>3</sub>" → "CsPbI3"   (así "cspbi3" lo encuentra)
    #    "Fe<sup>3+</sup>"         → "Fe³⁺"
    texto = re.sub(SUBINDICE, r"\1", texto, flags=re.DOTALL)
    texto = re.sub(SUPERINDICE, lambda e: superindice(e.group(1)), texto, flags=re.DOTALL)

    # 3. Las demás etiquetas (<jats:p>, <jats:italic>, <mml:mi>...) se
    #    cambian por un espacio: nos quedamos con su texto.
    texto = re.sub(r"<[^>]+>", " ", texto)

    # 4. Las "entidades": &lt; → <, &amp; → &
    #    ⚠️ Esto va DESPUÉS del paso 3. Si fuera antes, "&lt;5 nm" se
    #    volvería "<5 nm" y el paso 3 lo borraría pensando que es etiqueta.
    #    Algunas revistas las mandan DOBLES: "&amp;gt;" → "&gt;" → ">".
    #    Por eso traducimos hasta que ya no cambie (máximo 3 veces).
    for _ in range(3):
        traducido = html.unescape(texto)
        if traducido == texto:
            break
        texto = traducido

    # 5. Por si traen LaTeX, y los espacios de más.
    texto = limpiar_latex(texto)
    texto = " ".join(texto.split())

    # 6. Espacios que quedaron antes de la puntuación: "stable ." → "stable."
    texto = re.sub(r"\s+([.,;:!?)])", r"\1", texto)
    texto = re.sub(r"\(\s+", "(", texto)
    return texto


# =============================================================
# Paso 2.2: partir el resumen en oraciones
# =============================================================
# La idea básica: una oración termina en . ? o !, seguida de un
# espacio y de una letra MAYÚSCULA o un número.
#   - "25.3%"  → después del punto no hay espacio: no se corta ✅
#   - "et al. found" → después viene minúscula: no se corta ✅
#   - "in Fig. 2" → ¡después viene un número! Se cortaría mal ❌
# Para eso están las abreviaturas: antes de cortar, les ponemos un
# "disfraz" a sus puntos para que no parezcan fin de oración, y al
# final se lo quitamos.

ABREVIATURAS = [
    "et al.", "e.g.", "i.e.", "cf.", "vs.", "ca.", "approx.", "resp.",
    "Fig.", "Figs.", "Eq.", "Eqs.", "Ref.", "Refs.", "Sec.", "Tab.",
    "No.", "Dr.", "Prof.",
]
DISFRAZ = "∯"     # un símbolo rarísimo que nunca sale en un resumen


def partir_oraciones(texto):
    """Parte un texto en una lista de oraciones."""
    # 1. Disfrazamos los puntos de las abreviaturas: "Fig." → "Fig∯"
    #    (?<![A-Za-z]) = "que antes NO haya una letra". Así "ca." no
    #    se confunde con el final de "Africa." 🌍
    #    re.escape hace que los puntos de la abreviatura se busquen
    #    como puntos de verdad (en una regex, "." significa "cualquier cosa").
    for abreviatura in ABREVIATURAS:
        disfrazada = abreviatura.replace(".", DISFRAZ)
        texto = re.sub(r"(?<![A-Za-z])" + re.escape(abreviatura), disfrazada, texto)

    # 2. Cortamos. Esta expresión regular se lee así:
    #    (?<=[.!?])   "si justo antes hay un . ? o !"
    #    \s+          "y aquí hay uno o más espacios"   ← aquí se corta
    #    (?=[A-Z0-9]) "y justo después viene mayúscula o número"
    #    Lo que está en (?<=...) y (?=...) solo se REVISA, no se borra.
    pedazos = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", texto)

    # 3. Quitamos el disfraz y descartamos pedazos vacíos.
    oraciones = []
    for pedazo in pedazos:
        pedazo = pedazo.replace(DISFRAZ, ".").strip()
        if pedazo:
            oraciones.append(pedazo)
    return oraciones


# =============================================================
# Paso 2.3: dar puntos a cada oración y quedarse con las mejores
# =============================================================
# Cuando te preguntamos, tú escogiste la oración con los DATOS
# (24.8%, ~90%, 1000 hours) y la que dice por qué el tema IMPORTA
# ("are promising"). La tabla de puntos de config.py imita eso.

# Un número: uno o más dígitos, y quizá un punto decimal y más dígitos.
NUMERO = r"\d+(?:\.\d+)?"


def puntuar(oracion, posicion):
    """Cuenta los puntos de una oración. `posicion` empieza en 0."""
    texto = oracion.lower()
    puntos = 0

    # 1. Palabras importantes de la tabla.
    for palabra, valor in config.PALABRAS_IMPORTANTES.items():
        if palabra in texto:
            puntos += valor

    # 2. Números. re.findall regresa TODOS los que encuentre.
    porcentajes = re.findall(NUMERO + r"\s?%", oracion)          # "24.8%", "90 %"
    numeros = re.findall(NUMERO, oracion)                         # todos los números
    puntos += len(porcentajes) * config.PUNTOS_POR_PORCENTAJE
    puntos += (len(numeros) - len(porcentajes)) * config.PUNTOS_POR_NUMERO

    # 3. La primera oración suele decir de qué trata el artículo.
    if posicion == 0:
        puntos += config.PUNTOS_PRIMERA_ORACION

    return puntos


def resumir(resumen):
    """Regresa las oraciones más importantes, EN SU ORDEN ORIGINAL."""
    oraciones = partir_oraciones(resumen)
    cantidad = config.ORACIONES_EN_RESUMEN
    if len(oraciones) <= cantidad:
        return oraciones                  # si ya es cortito, va completo

    # Hacemos parejas (posición, oración) para no olvidar dónde estaba cada una.
    con_posicion = list(enumerate(oraciones))

    # Ordenamos de más a menos puntos. Si dos empatan, sorted respeta el
    # orden en que venían, así que gana la que aparece primero.
    por_puntos = sorted(con_posicion,
                        key=lambda pareja: puntuar(pareja[1], pareja[0]),
                        reverse=True)
    ganadoras = por_puntos[:cantidad]

    # Las regresamos en el orden del resumen, para que se lean naturales:
    # primero el contexto ("are promising") y luego el resultado.
    ganadoras.sort()                      # ordena por posición
    return [oracion for posicion, oracion in ganadoras]


# =============================================================
# Paso 2.4: la tarjeta de datos clave (materiales y números)
# =============================================================

def detectar_materiales(texto):
    """Regresa los materiales mencionados, en el orden en que aparecen."""
    texto = texto.lower()
    encontrados = []          # parejas (posición en el texto, nombre bonito)

    # Buscamos primero los nombres LARGOS: "graphene oxide" antes que
    # "graphene". Si no, el óxido de grafeno contaría también como grafeno.
    for busqueda in sorted(config.MATERIALES, key=len, reverse=True):
        # (?<![a-z]) = que antes no haya una letra ("hbn" sí, "xhbn" no).
        patron = r"(?<![a-z])" + re.escape(busqueda)

        # finditer encuentra TODAS las veces que aparece, con su posición.
        for encontrado in re.finditer(patron, texto):
            encontrados.append((encontrado.start(), config.MATERIALES[busqueda]))

        # Tapamos lo encontrado con espacios del MISMO largo. Así:
        #  - "graphene" ya no se encuentra dentro de "graphene oxide"
        #  - las posiciones de lo demás no se mueven
        texto = re.sub(patron, lambda e: " " * len(e.group()), texto)

    # Ordenamos por posición y quitamos repetidos ("hbn" y
    # "hexagonal boron nitride" son el mismo material).
    nombres = []
    for posicion, nombre in sorted(encontrados):
        if nombre not in nombres:
            nombres.append(nombre)
    return nombres


# Un dato: quizá un "~", un número, quizá un espacio y una unidad.
# Las unidades largas van primero ("hours" antes que "h").
_UNIDADES = "|".join(re.escape(u) for u in sorted(config.UNIDADES, key=len, reverse=True))
PATRON_DATO = (r"(?<![A-Za-z\d.])"         # que no esté pegado a letras (TiO2 no es "2")
               r"[~≈]?" + NUMERO +          # ~ opcional y el número
               r"\s?(?:" + _UNIDADES + r")" # la unidad
               r"(?![A-Za-z])")             # y que la unidad no siga ("T" sí, "The" no)


def detectar_numeros(texto):
    """Regresa los números con unidad (como '24.8%' o '1.6 eV'), sin repetir."""
    datos = []
    for encontrado in re.finditer(PATRON_DATO, texto):
        dato = encontrado.group()
        if dato.endswith("%"):
            dato = dato.replace(" ", "")       # "25.3 %" → "25.3%"
        if dato not in datos:
            datos.append(dato)
    return datos[:config.MAX_NUMEROS_EN_TARJETA]


def datos_clave(titulo, resumen):
    """Arma la tarjeta de datos clave de un artículo."""
    texto = titulo + ". " + resumen
    return {
        "materiales": detectar_materiales(texto),
        "numeros": detectar_numeros(texto),
    }


# -------------------------------------------------------------
# Pruebas automáticas: python robot\resumidor.py
# -------------------------------------------------------------
def revisar_casos(nombre, funcion, casos):
    """Prueba una función con una lista de (entrada, salida esperada). Regresa los errores."""
    print(f"\n--- {nombre} ---")
    errores = 0
    for entrada, esperado in casos:
        obtenido = funcion(entrada)
        if obtenido == esperado:
            print(f"✅ {entrada[:60]!r}")
        else:
            errores += 1
            print(f"❌ {entrada!r}\n   salió:       {obtenido!r}\n   esperábamos: {esperado!r}")
    return errores


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")

    CASOS_ORACIONES = [
        ("Smith et al. found 25.3% efficiency in Fig. 2. We confirm it.",
         ["Smith et al. found 25.3% efficiency in Fig. 2.", "We confirm it."]),
        ("We use 2D materials, e.g. MoS2 and WS2. They are thin.",
         ["We use 2D materials, e.g. MoS2 and WS2.", "They are thin."]),
        ("Is it stable? Yes! It lasts 1000 hours.",
         ["Is it stable?", "Yes!", "It lasts 1000 hours."]),
        ("The gap is 1.6 eV. 2D crystals behave differently.",
         ["The gap is 1.6 eV.", "2D crystals behave differently."]),
        ("This agrees with theory (see Ref. 12). Results are robust.",
         ["This agrees with theory (see Ref. 12).", "Results are robust."]),
        ("Bulk vs. monolayer samples differ, i.e. the gap opens.",
         ["Bulk vs. monolayer samples differ, i.e. the gap opens."]),
        ("Samples came from South Africa. Results vary.",      # "ca." dentro de una palabra
         ["Samples came from South Africa.", "Results vary."]),
        ("There is no final period here",
         ["There is no final period here"]),
        ("", []),
    ]

    CASOS_LATEX = [
        # (lo que manda arXiv, lo que queremos)
        ("MoS$_2$ monolayers", "MoS2 monolayers"),
        ("keep $\\sim 90\\%$ of it", "keep ~90% of it"),
        ("with $\\sim$40\\% efficiency", "with ~40% efficiency"),
        ("the Hall conductance $e^2/h$", "the Hall conductance e²/h"),
        ("at filling $\\nu=2/3$", "at filling ν=2/3"),
        ("toward $\\frac{2e^2}{3h}$ upon heating", "toward 2e²/3h upon heating"),
        ("Fe$^{3+}$ ions", "Fe³⁺ ions"),
        ("$\\mathrm{TiO_2}$ nanotubes", "TiO2 nanotubes"),
        ("a mobility of $1.5\\times10^{4}$ cm$^2$/Vs", "a mobility of 1.5×10⁴ cm²/Vs"),
        ("$\\alpha$-Fe$_2$O$_3$ nanoparticles", "α-Fe2O3 nanoparticles"),
        ("a 5~nm thick film", "a 5 nm thick film"),
        ("about ~25% more light", "about ~25% more light"),   # este ~ sí es "aproximadamente"
        ("rotated by $30^\\circ$", "rotated by 30°"),
        ("No LaTeX here: 25.3% efficiency.", "No LaTeX here: 25.3% efficiency."),
    ]

    PEROVSKITA = ("Perovskite solar cells are promising but degrade quickly. "
                  "We insert a thin graphene oxide layer between the perovskite and the electrode. "
                  "The devices reach a power conversion efficiency of 24.8% and keep ~90% of it "
                  "after 1000 hours. "
                  "This approach could make perovskite photovoltaics commercially viable.")
    GRAFENO = ("Twisted bilayer graphene shows remarkable electronic properties. "
               "Here we demonstrate that applying a small mechanical strain increases the "
               "electron mobility by 40%. "
               "We fabricate the devices on hexagonal boron nitride substrates. "
               "Our results open a simple route to tunable graphene electronics.")

    CASOS_RESUMEN = [
        # La "hoja de respuestas" de la perovskita la escribiste TÚ: oraciones 1 y 3.
        (PEROVSKITA, ["Perovskite solar cells are promising but degrade quickly.",
                      "The devices reach a power conversion efficiency of 24.8% and keep ~90% "
                      "of it after 1000 hours."]),
        (GRAFENO, ["Twisted bilayer graphene shows remarkable electronic properties.",
                   "Here we demonstrate that applying a small mechanical strain increases the "
                   "electron mobility by 40%."]),
        # Un resumen de 2 oraciones o menos se queda completo.
        ("Short abstract. Only two sentences.", ["Short abstract.", "Only two sentences."]),
        ("", []),
    ]

    CASOS_MATERIALES = [
        ("Strain-tunable electron mobility in twisted bilayer graphene. " + GRAFENO,
         ["Grafeno", "hBN"]),
        # "graphene oxide" NO debe contar también como "Grafeno"
        ("Stable perovskite solar cells with a graphene oxide interlayer. " + PEROVSKITA,
         ["Perovskita", "Óxido de grafeno"]),
        ("MAPbI3 and FAPbI3 perovskites on TiO2 with a gold contact",
         ["MAPbI₃", "FAPbI₃", "Perovskita", "TiO₂", "Oro (Au)"]),
        ("hBN encapsulation, hexagonal boron nitride again", ["hBN"]),   # sin repetir
        ("Fatigue cracks in large steel bridges", []),
    ]

    CASOS_NUMEROS = [
        (PEROVSKITA, ["24.8%", "~90%", "1000 hours"]),
        (GRAFENO, ["40%"]),
        ("We reach 25.3 % at 300 K with a 1.6 eV gap", ["25.3%", "300 K", "1.6 eV"]),
        # Los "2" de las fórmulas no son datos, y "3 The" no es "3 T"
        ("TiO2 and MoS2 layers. In 3 The samples", []),
        ("Five numbers: 1%, 2%, 3%, 4%, 5%", ["1%", "2%", "3%", "4%"]),   # máximo 4
    ]

    CASOS_ETIQUETAS = [
        # Título REAL de Crossref (con sus saltos de línea y todo)
        ("Quantum dot–induced phase stabilization of α-CsPbI\n                    <sub>3</sub>\n"
         "                    perovskite for high-efficiency photovoltaics",
         "Quantum dot–induced phase stabilization of α-CsPbI3 perovskite for high-efficiency photovoltaics"),
        # Pedazo de un resumen REAL
        ("<jats:title>Maintaining a stable phase</jats:title>\n  <jats:p>\n    The cubic structure of CsPbI\n"
         "    <jats:sub>3</jats:sub>\n    is an exception. Swarnkar\n    <jats:italic>et al.</jats:italic>\n"
         "    show that α-CsPbI\n    <jats:sub>3</jats:sub>\n    quantum dots are stable.</jats:p>",
         "The cubic structure of CsPbI3 is an exception. Swarnkar et al. show that α-CsPbI3 quantum dots are stable."),
        ("<jats:p>Sizes &lt;5 nm and Fe<jats:sup>3+</jats:sup> ions.</jats:p>",
         "Sizes <5 nm and Fe³⁺ ions."),
        ("<jats:title>Abstract</jats:title><jats:p>First.</jats:p><jats:p>Second.</jats:p>",
         "First. Second."),
        ("<jats:p>An area of 10 cm<jats:sup>2</jats:sup> with <jats:italic>in situ</jats:italic> growth.</jats:p>",
         "An area of 10 cm² with in situ growth."),
        ("<jats:p>Great results.</jats:p><jats:copyright>© 2018 Elsevier Ltd.</jats:copyright>",
         "Great results."),
        ("Plain text stays the same.", "Plain text stays the same."),
        # Encontrado en los datos REALES: entidades dobles
        ("percentage points; P &amp;lt;.001).", "percentage points; P <.001)."),
        ("RNA transcripts &gt;200 nucleotides", "RNA transcripts >200 nucleotides"),
    ]

    errores = 0
    errores += revisar_casos("Paso 4.3: limpiar etiquetas de Crossref", limpiar_etiquetas, CASOS_ETIQUETAS)
    errores += revisar_casos("Paso 2.1: limpiar LaTeX", limpiar_latex, CASOS_LATEX)
    errores += revisar_casos("Paso 2.2: partir en oraciones", partir_oraciones, CASOS_ORACIONES)
    errores += revisar_casos("Paso 2.3: escoger las 2 mejores", resumir, CASOS_RESUMEN)
    errores += revisar_casos("Paso 2.4: detectar materiales", detectar_materiales, CASOS_MATERIALES)
    errores += revisar_casos("Paso 2.4: detectar números", detectar_numeros, CASOS_NUMEROS)

    # Para entender POR QUÉ escogió esas: los puntos de cada oración.
    print("\n--- Los puntos de cada oración de la perovskita ---")
    for posicion, oracion in enumerate(partir_oraciones(PEROVSKITA)):
        print(f"  {puntuar(oracion, posicion):2} puntos │ {oracion[:70]}")

    print()
    print("🎉 ¡Todas las pruebas pasaron!" if errores == 0 else f"⚠️  {errores} prueba(s) fallaron.")
    sys.exit(1 if errores else 0)     # 1 = "algo falló", para que GitHub Actions se detenga
