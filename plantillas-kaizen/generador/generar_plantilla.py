# -*- coding: utf-8 -*-
"""
Generador de la Plantilla de Seguimiento KAIZEN (David Alzas Coach).

Crea dos archivos .xlsx compatibles con Google Sheets y Excel:
  - Kaizen_Plantilla_Seguimiento.xlsx          (vacía, lista para cada cliente)
  - Kaizen_Plantilla_Seguimiento_EJEMPLO.xlsx  (rellena con un cliente ficticio)

Uso:  python3 generar_plantilla.py
"""
import math
import os
import random

import openpyxl
from openpyxl.chart import LineChart, Reference
from openpyxl.comments import Comment
from openpyxl.formatting.rule import CellIsRule, ColorScaleRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation

from ejercicios import EJERCICIOS

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

# ----------------------------------------------------------------------------
# Marca (paleta de la landing: azul noche + azul eléctrico)
# ----------------------------------------------------------------------------
FONT = "Arial"
NAVY = "0A162C"
INK = "020913"
BLUE = "1650C9"
BLUE_D = "1141A3"
ACC = "6D9CFF"
SKY = "8CB4F5"
ICE = "EAF5FD"
ORANGE = "E8590C"
CREAM = "FFF4E6"
GREEN_F = "D3F9D8"
GREEN_T = "2B8A3E"
PINK = "FFC9C9"
RED_T = "C92A2A"
YELLOW = "FFF3BF"
GRAY = "F1F3F5"
GRAY_T = "868E96"
LINE = "D0D7E2"
WHITE = "FFFFFF"
TEXT = "1A1D24"


def F(size=10, bold=False, color=TEXT, italic=False):
    return Font(name=FONT, size=size, bold=bold, color=color, italic=italic)


def FILL(hex_):
    return PatternFill("solid", start_color=hex_, end_color=hex_)


thin = Side(style="thin", color=LINE)
med = Side(style="medium", color="9AA8BD")
navy_side = Side(style="medium", color=NAVY)
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)

CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
LEFT = Alignment(horizontal="left", vertical="center", wrap_text=True)
LEFT_TOP = Alignment(horizontal="left", vertical="top", wrap_text=True)


def style(cell, font=None, fill=None, align=None, border=None, fmt=None):
    if font is not None:
        cell.font = font
    if fill is not None:
        cell.fill = fill
    if align is not None:
        cell.alignment = align
    if border is not None:
        cell.border = border
    if fmt is not None:
        cell.number_format = fmt
    return cell


def box(ws, rng, value=None, font=None, fill=None, align=CENTER, border=BORDER, fmt=None):
    """Da estilo a todas las celdas de un rango, escribe en la primera y lo combina."""
    cells = ws[rng]
    if not isinstance(cells, tuple):
        cells = ((cells,),)
    elif not isinstance(cells[0], tuple):
        cells = (cells,)
    for row in cells:
        for c in row:
            style(c, font, fill, align, border, fmt)
    anchor = cells[0][0]
    if value is not None:
        anchor.value = value
    if len(cells) > 1 or len(cells[0]) > 1:
        ws.merge_cells(rng)
    return anchor


def note(cell, text):
    c = Comment(text, "Kaizen")
    c.width = 260
    c.height = 110
    cell.comment = c


# ----------------------------------------------------------------------------
# Estructura de la hoja de mesociclo
# ----------------------------------------------------------------------------
NW = 6                 # semanas por mesociclo
W0 = 8                 # primera columna de la semana 1 (H)
WCOLS = 7              # Reps | RIR | Kg obj. | Kg | Reps | RIR | Notas
DAYS = ["A", "B", "C", "D"]
EX_PER_DAY = 8
ROWS_PER_EX = 5
FIRST_ROW = 8
SUM_END = 300          # los resúmenes miran hasta esta fila (deja hueco para añadir bloques)
COL_EX = 50            # AX: ejercicio de cada fila (oculta)
COL_1RM = 51           # AY: mejor 1RM estimado de la fila (oculta)
HC0 = 53               # BA: inicio de la tabla auxiliar semanal (oculta)
COL_TOT = 60           # BH: totales del meso (oculta)

APROX = "Aproximación"


def wc(w, k):
    """Columna (número) de la semana w (1..NW), campo k (0..6)."""
    return W0 + (w - 1) * WCOLS + k


def wl(w, k):
    return L(wc(w, k))


def day_layout():
    """Devuelve [(letra, fila_cabecera, [fila_inicio_bloque, ...]), ...] y la última fila."""
    out = []
    r = 7
    for d in DAYS:
        hdr = r
        r += 1
        blocks = []
        for _ in range(EX_PER_DAY):
            blocks.append(r)
            r += ROWS_PER_EX
        out.append((d, hdr, blocks))
    return out, r - 1


LAYOUT, LAST_ROW = day_layout()


def prog_formula(r, w, r0):
    """Kg objetivo automático de la semana w (>=2) en la fila r (bloque que empieza en r0)."""
    p = lambda k: f"{wl(w - 1, k)}{r}"
    pR, pI, pO, pK, pD, pE = p(0), p(1), p(2), p(3), p(4), p(5)
    cR = f"{wl(w, 0)}{r}"
    inc = f"IF(ISNUMBER($C{r0}),$C{r0},Ajustes!$B$5)"
    base = f"IF(ISNUMBER({pK}),{pK},{pO})"
    maxr = f'IFERROR(VALUE(MID({pR},FIND("-",{pR})+1,9)),VALUE({pR}))'
    minr = f'IFERROR(VALUE(LEFT({pR},FIND("-",{pR})-1)),VALUE({pR}))'
    ok_rir = f"OR(NOT(ISNUMBER({pE})),NOT(ISNUMBER({pI})),{pE}>={pI})"
    core = (
        f"ROUND(IF({pD}>={maxr},IF({ok_rir},{base}+{inc},{base}),"
        f"IF({pD}<{minr},{base}*(1-Ajustes!$B$7),{base}))/Ajustes!$B$6,0)*Ajustes!$B$6"
    )
    return (
        f'=IF(OR(LEN({cR})=0,AND(NOT(ISNUMBER({pO})),NOT(ISNUMBER({pK})))),"",'
        f'IF($E{r}="{APROX}",IF(ISNUMBER({pO}),{pO},{pK}),'
        f"IF(NOT(ISNUMBER({pD})),{base},IFERROR({core},{base}))))"
    )


# Réplica en Python de la regla (solo para generar el ejemplo coherente)
def _rng(rep):
    s = str(rep)
    if "-" in s:
        a, b = s.split("-", 1)
        return float(a), float(b)
    return float(s), float(s)


def _round_half_up(x):
    return math.floor(x + 0.5)


def next_target(pR, pI, pO, pK, pD, pE, inc, step=0.5, red=0.05, tipo=None):
    if pO is None and pK is None:
        return None
    if tipo == APROX:
        return pO if pO is not None else pK
    base = pK if pK is not None else pO
    if pD is None:
        return base
    mn, mx = _rng(pR)
    if pD >= mx:
        v = base + inc if (pE is None or pI is None or pE >= pI) else base
    elif pD < mn:
        v = base * (1 - red)
    else:
        v = base
    return _round_half_up(v / step) * step


# ----------------------------------------------------------------------------
# Rutina de ejemplo
# ----------------------------------------------------------------------------
def S(n, tipo, desc, reps, rir, kg):
    return [(tipo, desc, reps, rir, kg)] * n


EXAMPLE_PLAN = [
    ("LUNES · Torso", [
        ("A1", "Press banca con barra", "Escápulas atrás y abajo, pies firmes", "Bajar en 2 s",
         S(1, APROX, "2 min", "8", None, 40) + S(1, "Top set", "3 min", "5-8", 1, 80)
         + S(2, "Back-off", "2 min", "8-10", 2, 67.5)),
        ("A2", "Remo con barra", "Torso a 45º, tira hacia el ombligo", "",
         S(3, "Efectiva", "2 min", "8-10", 2, 60)),
        ("A3", "Press inclinado con mancuernas", "Banco a 30º", "Bajar en 3 s",
         S(3, "Efectiva", "2 min", "8-12", 2, 26)),
        ("A4", "Jalón al pecho agarre neutro", "Pecho arriba, sin balanceo", "",
         S(3, "Efectiva", "2 min", "10-12", 2, 55)),
        ("A5", "Elevaciones laterales con mancuernas", "Codos ligeramente flexionados", "",
         S(3, "Efectiva", "1:30 min", "12-15", 1, 10)),
        ("A6", "Curl con barra Z", "", "", S(2, "Efectiva", "1:30 min", "10-12", 1, 25)),
        ("A7", "Extensión de tríceps en polea con cuerda", "Abre la cuerda al final", "",
         S(2, "Efectiva", "1:30 min", "10-12", 1, 22.5)),
    ]),
    ("MARTES · Pierna", [
        ("B1", "Sentadilla trasera con barra", "Profundidad: cadera por debajo de la rodilla", "",
         S(1, APROX, "2 min", "8", None, 50) + S(1, "Top set", "3 min", "5-8", 1, 90)
         + S(2, "Back-off", "2:30 min", "8-10", 2, 75)),
        ("B2", "Peso muerto rumano con barra", "Cadera atrás, espalda neutra", "Bajar en 3 s",
         S(3, "Efectiva", "2:30 min", "8-10", 2, 80)),
        ("B3", "Prensa de piernas", "Pies a la anchura de hombros", "",
         S(3, "Efectiva", "2 min", "10-12", 2, 140)),
        ("B4", "Curl femoral tumbado", "", "", S(3, "Efectiva", "1:30 min", "10-12", 1, 40)),
        ("B5", "Elevación de gemelos de pie en máquina", "", "Pausa 1 s abajo",
         S(3, "Efectiva", "1:30 min", "10-15", 1, 60)),
        ("B6", "Plancha frontal", "Reps = segundos. Glúteo apretado", "",
         S(3, "Efectiva", "1 min", "30-45", None, None)),
    ]),
    ("JUEVES · Torso", [
        ("C1", "Press militar con barra", "Glúteo y abdomen apretados", "",
         S(3, "Efectiva", "2:30 min", "6-8", 2, 45)),
        ("C2", "Dominadas neutras", "Recorrido completo", "", S(3, "Efectiva", "2:30 min", "6-10", 2, None)),
        ("C3", "Press de pecho en máquina", "", "", S(3, "Efectiva", "2 min", "8-12", 1, 60)),
        ("C4", "Remo en polea baja", "Agarre estrecho", "", S(3, "Efectiva", "2 min", "10-12", 2, 55)),
        ("C5", "Face pull", "Tira hacia la frente", "", S(2, "Efectiva", "1:30 min", "12-15", 2, 20)),
        ("C6", "Curl martillo con mancuernas", "", "", S(2, "Efectiva", "1:30 min", "10-12", 1, 14)),
        ("C7", "Press francés con barra Z", "", "", S(2, "Efectiva", "1:30 min", "10-12", 1, 25)),
    ]),
    ("VIERNES · Pierna", [
        ("D1", "Hip thrust con barra", "Pausa 1 s arriba", "", S(3, "Efectiva", "2:30 min", "8-10", 2, 90)),
        ("D2", "Sentadilla búlgara con mancuernas", "Kg por mancuerna. Reps por pierna", "",
         S(3, "Efectiva", "2 min", "8-10", 2, 16)),
        ("D3", "Extensión de cuádriceps", "", "Pausa 1 s arriba", S(3, "Efectiva", "1:30 min", "12-15", 1, 45)),
        ("D4", "Curl femoral sentado", "", "", S(3, "Efectiva", "1:30 min", "10-12", 1, 45)),
        ("D5", "Elevación de gemelos sentado", "", "", S(3, "Efectiva", "1:30 min", "12-15", 1, 40)),
        ("D6", "Rueda abdominal", "Sin arquear la zona lumbar", "", S(3, "Efectiva", "1:30 min", "8-12", 2, None)),
    ]),
]

EXAMPLE_NOTES = {
    ("A1", 1): "Top set fácil, podía hacer 1 rep más",
    ("C2", 1): "La 3ª serie me ha costado mucho",
    ("B1", 2): "Rodilla bien. El último back-off muy duro",
    ("D2", 2): "Mejor equilibrio que la semana pasada",
}

INC_BY_NAME = {e[1]: e[2] for e in EJERCICIOS}


# ----------------------------------------------------------------------------
# Hoja: Meso
# ----------------------------------------------------------------------------
def build_meso(wb, title, example):
    ws = wb.create_sheet(title)
    ws.sheet_properties.tabColor = BLUE
    ws.sheet_view.showGridLines = False
    ws.sheet_view.zoomScale = 90

    widths = {1: 7, 2: 30, 3: 6, 4: 4, 5: 12, 6: 8, 7: 10}
    for c, wdt in widths.items():
        ws.column_dimensions[L(c)].width = wdt
    for w in range(1, NW + 1):
        for k, wdt in enumerate([7, 5, 7.5, 7, 6, 5, 22]):
            ws.column_dimensions[wl(w, k)].width = wdt
    for c in range(COL_EX, COL_TOT + 1):
        ws.column_dimensions[L(c)].hidden = True

    hdr_font = F(10, True, WHITE)
    # --- Cabecera izquierda -------------------------------------------------
    box(ws, "A1:C1", '="KAIZEN · "&UPPER(B2)', F(12, True, WHITE), FILL(NAVY), LEFT)
    box(ws, "D1:E1", "Volumen total", F(9, True, WHITE), FILL(BLUE), CENTER)
    box(ws, "F1:G1", f"={L(COL_TOT)}3", F(10, True, WHITE), FILL(BLUE), CENTER, fmt='#,##0" kg"')

    labels = [("Meso", "Meso 1"), ("Inicio", None), ("Semana", 1), ("Cliente", None)]
    for i, (lab, val) in enumerate(labels):
        r = 2 + i
        style(ws.cell(r, 1, lab), F(8, True, WHITE), FILL(NAVY), LEFT, BORDER)
        a = box(ws, f"B{r}:C{r}", None, F(10, True), FILL(WHITE), LEFT)
        if lab == "Meso":
            a.value = val
        elif lab == "Inicio":
            a.value = "=IF(ISNUMBER('Ficha inicial'!B7),'Ficha inicial'!B7,\"\")"
            a.number_format = "dd/mm/yyyy"
        elif lab == "Semana":
            a.value = 1
            a.number_format = '"Semana "0'
        else:
            a.value = "=IF('Ficha inicial'!B6=\"\",\"\",'Ficha inicial'!B6)"
    note(ws["B2"], "Escribe aquí el mismo nombre que tiene la pestaña (ej: Meso 1). El Historial lo usa para encontrar este bloque.")
    note(ws["B3"], "Fecha del primer día de la Semana 1. Por defecto toma la fecha de inicio de la Ficha inicial; puedes escribir otra.")
    note(ws["B4"], "Elige la semana en la que está el cliente. Se resalta en la cabecera y la adherencia del meso se calcula hasta aquí.")

    legend = [("Pauta · entrenador", ICE), ("Registro · cliente (pendiente)", CREAM),
              ("Serie hecha", GREEN_F), ("Más duro de lo pautado", PINK)]
    for i, (txt, col) in enumerate(legend):
        box(ws, f"D{2 + i}:G{2 + i}", txt, F(8, False, TEXT), FILL(col), LEFT)

    heads = ["Orden", "Grupo ▸ Ejercicio", "Inc.\n(kg)", "Nº", "Tipo de serie", "Desc.", "Tempo"]
    for c, h in enumerate(heads, start=1):
        style(ws.cell(6, c, h), hdr_font, FILL(NAVY), CENTER, BORDER)
    note(ws["C6"], "Incremento de carga cuando el cliente cumple la pauta. Se rellena solo según el ejercicio (Ejercicios > columna C). Puedes cambiarlo.")
    note(ws["E6"], "Las series de Aproximación no cuentan para series efectivas ni adherencia (sí para el tonelaje) y su carga no sube sola.")

    # --- Cabeceras de cada semana -------------------------------------------
    for w in range(1, NW + 1):
        c0, c6 = wl(w, 0), wl(w, 6)
        hc = L(HC0 + w - 1)
        box(ws, f"{c0}1:{c6}1", f'=IF($B$4={w},"SEMANA {w}  ·  ACTUAL","SEMANA {w}")',
            F(11, True, WHITE), FILL(BLUE_D), CENTER)
        box(ws, f"{c0}2:{c6}2",
            f'=IF(ISNUMBER($B$3),TEXT($B$3+{7 * (w - 1)},"dd/mm")&" – "&TEXT($B$3+{7 * (w - 1) + 6},"dd/mm"),"")',
            F(9, False, TEXT), FILL(ICE), CENTER)
        for i, (lab, f, fmt) in enumerate([
            ("Tonelaje", f"={hc}3", '#,##0" kg"'),
            ("Series", f'={hc}4&" / "&{hc}5', "@"),
            ("Adherencia", f'=IF(OR({hc}5=0,{hc}4=0),"",{hc}4/{hc}5)', "0%"),
        ]):
            r = 3 + i
            box(ws, f"{c0}{r}:{wl(w, 2)}{r}", lab, F(8, False, TEXT), FILL(WHITE), LEFT)
            box(ws, f"{wl(w, 3)}{r}:{c6}{r}", f, F(10, True, TEXT), FILL(WHITE), CENTER, fmt=fmt)
        sub = [("Reps", BLUE), ("RIR", BLUE), ("Kg obj.", BLUE), ("Kg", ORANGE), ("Reps", ORANGE),
               ("RIR", ORANGE), ("Notas", NAVY)]
        for k, (h, col) in enumerate(sub):
            style(ws.cell(6, wc(w, k), h), hdr_font, FILL(col), CENTER, BORDER)
        if w == 1:
            note(ws.cell(6, wc(1, 0)), "Pauta: un número (8) o un rango (8-12). Las semanas 2-6 copian esta pauta; puedes cambiarla escribiendo encima.")
            note(ws.cell(6, wc(1, 1)), "RIR = repeticiones en recámara (0 = al fallo). Escribe un solo número.")
            note(ws.cell(6, wc(1, 2)), "Semana 1: lo escribes tú. Semanas 2-6: se calcula solo según lo que registró el cliente (puedes sobrescribirlo).")
            note(ws.cell(6, wc(1, 3)), "Cliente: kilos que has usado en esta serie.")

        # tabla auxiliar oculta
        ws.cell(2, HC0 + w - 1, w)
        K, D, R = wl(w, 3), wl(w, 4), wl(w, 0)
        ws.cell(3, HC0 + w - 1, f"=SUMPRODUCT({K}{FIRST_ROW}:{K}{SUM_END},{D}{FIRST_ROW}:{D}{SUM_END})")
        ws.cell(4, HC0 + w - 1,
                f'=SUMPRODUCT((LEN({R}{FIRST_ROW}:{R}{SUM_END})>0)*(LEN({D}{FIRST_ROW}:{D}{SUM_END})>0)'
                f'*($E${FIRST_ROW}:$E${SUM_END}<>"{APROX}"))')
        ws.cell(5, HC0 + w - 1,
                f'=SUMPRODUCT((LEN({R}{FIRST_ROW}:{R}{SUM_END})>0)*($E${FIRST_ROW}:$E${SUM_END}<>"{APROX}"))')
    hc_first, hc_last = L(HC0), L(HC0 + NW - 1)
    T = L(COL_TOT)
    ws[f"{T}2"] = "Totales"
    ws[f"{T}3"] = f"=SUM({hc_first}3:{hc_last}3)"
    mask = (f"(({hc_first}2:{hc_last}2<$B$4)+({hc_first}2:{hc_last}2=$B$4)"
            f"*({hc_first}4:{hc_last}4>0))")
    ws[f"{T}4"] = (f'=IFERROR(SUMPRODUCT({mask}*{hc_first}4:{hc_last}4)'
                   f'/SUMPRODUCT({mask}*{hc_first}5:{hc_last}5),"")')
    ws[f"{T}5"] = f'=COUNTIF({hc_first}4:{hc_last}4,">0")'
    ws.cell(1, COL_EX, "Ejercicio (fila)")
    ws.cell(1, COL_1RM, "Mejor 1RM est.")

    # --- Validaciones ---------------------------------------------------------
    dv_ex = DataValidation(type="list", formula1="Ejercicios!$B$2:$B$600", allow_blank=True,
                           showErrorMessage=False)
    dv_tipo = DataValidation(type="list", formula1="Ajustes!$A$12:$A$21", allow_blank=True,
                             showErrorMessage=False)
    dv_desc = DataValidation(type="list", formula1="Ajustes!$C$12:$C$21", allow_blank=True,
                             showErrorMessage=False)
    dv_sem = DataValidation(type="list", formula1='"1,2,3,4,5,6"', allow_blank=False)
    dv_num = DataValidation(type="decimal", operator="greaterThanOrEqual", formula1="0",
                            allow_blank=True, showErrorMessage=True, errorStyle="warning",
                            errorTitle="Solo números", error="Escribe solo el número (ej: 62.5).")
    for dv in (dv_ex, dv_tipo, dv_desc, dv_sem, dv_num):
        ws.add_data_validation(dv)
    dv_sem.add("B4")

    # --- Días y bloques -------------------------------------------------------
    plan = EXAMPLE_PLAN if example else None
    rnd = random.Random(7)
    block_map = {}  # (letra, i) -> r0

    for di, (d, hdr, blocks) in enumerate(LAYOUT):
        style(ws.cell(hdr, 1, f"DÍA {d}"), F(10, True, WHITE), FILL(INK), CENTER, BORDER)
        day_name = plan[di][0] if plan else ""
        box(ws, f"B{hdr}:G{hdr}", day_name, F(10, True, WHITE), FILL(INK), LEFT)
        for c in range(W0, wc(NW, 6) + 1):
            style(ws.cell(hdr, c), fill=FILL(INK), border=BORDER)
        ws.row_dimensions[hdr].height = 20

        for bi, r0 in enumerate(blocks):
            block_map[(d, bi)] = r0
            r1, r3, r4 = r0 + 1, r0 + 3, r0 + 4
            box(ws, f"A{r0}:A{r4}", f"{d}{bi + 1}", F(10, True, BLUE_D), FILL(WHITE), CENTER)
            style(ws.cell(r0, 2,
                          f'=IF(B{r1}="","",IFERROR(INDEX(Ejercicios!$A$2:$A$600,MATCH(B{r1},Ejercicios!$B$2:$B$600,0)),""))'),
                  F(8, True, BLUE), FILL(ICE), LEFT, BORDER)
            box(ws, f"B{r1}:B{r0 + 2}", None, F(10, True, TEXT), FILL(WHITE), LEFT)
            box(ws, f"B{r3}:B{r4}", None, F(8, False, "5C4813", italic=True), FILL(YELLOW), LEFT)
            box(ws, f"C{r0}:C{r4}",
                f'=IF(B{r1}="","",IFERROR(INDEX(Ejercicios!$C$2:$C$600,MATCH(B{r1},Ejercicios!$B$2:$B$600,0)),Ajustes!$B$5))',
                F(9, False, TEXT), FILL(GRAY), CENTER, fmt="General")
            box(ws, f"G{r0}:G{r4}", None, F(8, False, TEXT), FILL(WHITE), CENTER)
            dv_ex.add(f"B{r1}")

            for s in range(ROWS_PER_EX):
                r = r0 + s
                style(ws.cell(r, 4, s + 1), F(8, False, GRAY_T), FILL(WHITE), CENTER, BORDER)
                style(ws.cell(r, 5), F(9), FILL(WHITE), CENTER, BORDER)
                style(ws.cell(r, 6), F(9), FILL(WHITE), CENTER, BORDER)
                for w in range(1, NW + 1):
                    for k in range(6):
                        cell = ws.cell(r, wc(w, k))
                        fill = FILL(ICE) if k < 3 else FILL(WHITE)
                        style(cell, F(10, k == 2, TEXT), fill, CENTER, BORDER)
                    if w >= 2:
                        ws.cell(r, wc(w, 0), f'=IF(LEN({wl(w - 1, 0)}{r})=0,"",{wl(w - 1, 0)}{r})')
                        ws.cell(r, wc(w, 1), f'=IF(LEN({wl(w - 1, 1)}{r})=0,"",{wl(w - 1, 1)}{r})')
                        ws.cell(r, wc(w, 2), prog_formula(r, w, r0))
                # columnas auxiliares ocultas
                ws.cell(r, COL_EX, f"=B{r1}")
                terms = ",".join(
                    f"IF(N({wl(w, 4)}{r})>0,N({wl(w, 3)}{r})*(1+N({wl(w, 4)}{r})/30),0)" for w in range(1, NW + 1))
                ws.cell(r, COL_1RM, f"=ROUND(MAX({terms}),1)")

            for w in range(1, NW + 1):
                box(ws, f"{wl(w, 6)}{r0}:{wl(w, 6)}{r4}", None, F(8, False, TEXT), FILL(WHITE), LEFT_TOP)

            # borde inferior del bloque
            for c in range(1, wc(NW, 6) + 1):
                cell = ws.cell(r4, c)
                b = cell.border
                cell.border = Border(left=b.left, right=b.right, top=b.top, bottom=med)

            dv_tipo.add(f"E{r0}:E{r4}")
            dv_desc.add(f"F{r0}:F{r4}")
            for w in range(1, NW + 1):
                dv_num.add(f"{wl(w, 3)}{r0}:{wl(w, 5)}{r4}")

    # separación vertical entre semanas
    for w in range(1, NW + 1):
        for r in range(1, LAST_ROW + 1):
            cell = ws.cell(r, wc(w, 0))
            b = cell.border
            cell.border = Border(left=navy_side, right=b.right, top=b.top, bottom=b.bottom)

    tip_row = LAST_ROW + 2
    box(ws, f"A{tip_row}:{wl(1, 6)}{tip_row}",
        "+ ¿Más ejercicios o un 5º día? Selecciona las 5 filas de un bloque (pulsando en los números de fila), "
        "cópialas y pégalas debajo del último bloque. Las fórmulas se ajustan solas.",
        F(8, True, BLUE_D), FILL(ICE), LEFT)
    ws.row_dimensions[tip_row].height = 30

    for r in range(1, 6):
        ws.row_dimensions[r].height = 17
    ws.row_dimensions[6].height = 30
    ws.freeze_panes = "C7"

    # --- Formato condicional ----------------------------------------------------
    rows = f"{FIRST_ROW}:{LAST_ROW}"
    for w in range(1, NW + 1):
        R, I, O, K, D, E = (wl(w, k) for k in range(6))
        top = FIRST_ROW
        minr = f'IFERROR(VALUE(LEFT(${R}{top},FIND("-",${R}{top})-1)),VALUE(${R}{top}))'
        # Reps registradas
        rng = f"{D}{FIRST_ROW}:{D}{LAST_ROW}"
        ws.conditional_formatting.add(rng, FormulaRule(
            formula=[f"AND(ISNUMBER({D}{top}),LEN(${R}{top})>0,IFERROR({D}{top}<{minr},FALSE))"],
            fill=FILL(PINK), font=Font(color=RED_T, bold=True), stopIfTrue=True))
        ws.conditional_formatting.add(rng, FormulaRule(formula=[f"LEN({D}{top})>0"], fill=FILL(GREEN_F),
                                                       stopIfTrue=True))
        ws.conditional_formatting.add(rng, FormulaRule(formula=[f"LEN(${R}{top})>0"], fill=FILL(CREAM)))
        # RIR registrado
        rng = f"{E}{FIRST_ROW}:{E}{LAST_ROW}"
        ws.conditional_formatting.add(rng, FormulaRule(
            formula=[f"AND(ISNUMBER({E}{top}),ISNUMBER(${I}{top}),{E}{top}<${I}{top})"],
            fill=FILL(PINK), font=Font(color=RED_T, bold=True), stopIfTrue=True))
        ws.conditional_formatting.add(rng, FormulaRule(formula=[f"LEN({E}{top})>0"], fill=FILL(GREEN_F),
                                                       stopIfTrue=True))
        ws.conditional_formatting.add(rng, FormulaRule(formula=[f"LEN(${I}{top})>0"], fill=FILL(CREAM)))
        # Kg registrado
        rng = f"{K}{FIRST_ROW}:{K}{LAST_ROW}"
        ws.conditional_formatting.add(rng, FormulaRule(formula=[f"LEN({K}{top})>0"], fill=FILL(GREEN_F),
                                                       stopIfTrue=True))
        ws.conditional_formatting.add(rng, FormulaRule(formula=[f"LEN(${O}{top})>0"], fill=FILL(CREAM)))
        # Kg objetivo que sube / baja
        if w >= 2:
            pO, pK = wl(w - 1, 2), wl(w - 1, 3)
            prev = f"IF(ISNUMBER(${pK}{top}),${pK}{top},${pO}{top})"
            rng = f"{O}{FIRST_ROW}:{O}{LAST_ROW}"
            ws.conditional_formatting.add(rng, FormulaRule(
                formula=[f"AND(ISNUMBER({O}{top}),ISNUMBER({prev}),{O}{top}>{prev})"],
                fill=FILL(GREEN_F), font=Font(color=GREEN_T, bold=True)))
            ws.conditional_formatting.add(rng, FormulaRule(
                formula=[f"AND(ISNUMBER({O}{top}),ISNUMBER({prev}),{O}{top}<{prev})"],
                font=Font(color=ORANGE, bold=True)))
        # semana actual
        ws.conditional_formatting.add(f"{R}1:{wl(w, 6)}1", FormulaRule(
            formula=[f"$B$4={w}"], fill=FILL(ACC), font=Font(color=INK, bold=True)))
        # adherencia de la semana
        ad = f"{K}5"
        ws.conditional_formatting.add(ad, FormulaRule(formula=[f'AND(ISNUMBER({K}5),{K}5>=0.9)'],
                                                      font=Font(color=GREEN_T, bold=True)))
        ws.conditional_formatting.add(ad, FormulaRule(formula=[f'AND(ISNUMBER({K}5),{K}5<0.7)'],
                                                      font=Font(color=RED_T, bold=True)))
    ws.conditional_formatting.add(f"E{FIRST_ROW}:E{LAST_ROW}", FormulaRule(
        formula=[f'E{FIRST_ROW}="{APROX}"'], font=Font(color=GRAY_T, italic=True)))

    # --- Ejemplo --------------------------------------------------------------
    if example:
        ws["B3"] = "=IF(ISNUMBER('Ficha inicial'!B7),'Ficha inicial'!B7,\"\")"
        ws["B4"] = 3
        for di, (day_name, exercises) in enumerate(plan):
            d = DAYS[di]
            for bi, (orden, ex, ind, tempo, sets) in enumerate(exercises):
                r0 = block_map[(d, bi)]
                ws.cell(r0, 1).value = orden
                ws.cell(r0 + 1, 2).value = ex
                if ind:
                    ws.cell(r0 + 3, 2).value = ind
                if tempo:
                    ws.cell(r0, 7).value = tempo
                inc = INC_BY_NAME.get(ex, 2.5)
                for s, (tipo, desc, reps, rir, kg) in enumerate(sets):
                    r = r0 + s
                    ws.cell(r, 5).value = tipo
                    ws.cell(r, 6).value = desc
                    ws.cell(r, wc(1, 0)).value = int(reps) if reps.isdigit() else reps
                    if rir is not None:
                        ws.cell(r, wc(1, 1)).value = rir
                    if kg is not None:
                        ws.cell(r, wc(1, 2)).value = kg
                    mn, mx = _rng(reps)
                    # semana 1
                    if tipo == APROX:
                        d1, e1 = int(mx), None
                    else:
                        d1 = int(rnd.choice([mx, mx, mx, mx - 1, mn + 1]))
                        e1 = None if rir is None else (rir - 1 if rnd.random() < 0.12 else rir)
                    k1 = kg
                    if k1 is not None:
                        ws.cell(r, wc(1, 3)).value = k1
                    ws.cell(r, wc(1, 4)).value = d1
                    if e1 is not None:
                        ws.cell(r, wc(1, 5)).value = e1
                    # semana 2 (el cliente usa el objetivo calculado)
                    t2 = next_target(reps, rir, kg, k1, d1, e1, inc, tipo=tipo)
                    up = t2 is not None and k1 is not None and t2 > k1
                    if tipo == APROX:
                        d2, e2 = int(mx), None
                    elif up:
                        d2 = int(rnd.choice([mn, mn + 1, mx - 1]))
                        e2 = None if rir is None else rir
                    else:
                        d2 = int(rnd.choice([mx, mx, mx - 1]))
                        e2 = None if rir is None else (rir - 1 if rnd.random() < 0.15 else rir)
                    if (orden, s) == ("D6", 2):
                        continue  # serie sin registrar (para ver la adherencia < 100 %)
                    if t2 is not None:
                        ws.cell(r, wc(2, 3)).value = t2
                    ws.cell(r, wc(2, 4)).value = d2
                    if e2 is not None:
                        ws.cell(r, wc(2, 5)).value = e2
                for w in (1, 2):
                    txt = EXAMPLE_NOTES.get((orden, w))
                    if txt:
                        ws.cell(r0, wc(w, 6)).value = txt
    return ws


# ----------------------------------------------------------------------------
# Hoja: Ejercicios
# ----------------------------------------------------------------------------
def build_ejercicios(wb):
    ws = wb.create_sheet("Ejercicios")
    ws.sheet_properties.tabColor = GRAY_T
    ws.sheet_view.showGridLines = False
    heads = ["Grupo muscular", "Ejercicio", "Incremento (kg)", "Material"]
    for c, h in enumerate(heads, start=1):
        style(ws.cell(1, c, h), F(10, True, WHITE), FILL(NAVY), CENTER, BORDER)
    for i, (g, ex, inc, mat) in enumerate(EJERCICIOS, start=2):
        style(ws.cell(i, 1, g), F(9, True, BLUE_D), None, LEFT, BORDER)
        style(ws.cell(i, 2, ex), F(10), None, LEFT, BORDER)
        style(ws.cell(i, 3, inc), F(10, color="0000FF"), None, CENTER, BORDER, "0.0#")
        style(ws.cell(i, 4, mat), F(9, color=GRAY_T), None, LEFT, BORDER)
    for c, wdt in zip("ABCD", [18, 44, 16, 16]):
        ws.column_dimensions[c].width = wdt
    ws.column_dimensions["F"].width = 60
    box(ws, "F1:F6",
        "Base de ejercicios del desplegable.\n\n• Añade ejercicios nuevos al final de la lista (hasta la fila 600) y "
        "aparecerán solos en los desplegables.\n• No repitas nombres.\n• Incremento = kilos que sube la carga "
        "automática cuando el cliente cumple la pauta (0 = progresa por repeticiones).",
        F(9, False, TEXT), FILL(ICE), LEFT_TOP)
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:D{len(EJERCICIOS) + 1}"
    return ws


# ----------------------------------------------------------------------------
# Hoja: Ajustes
# ----------------------------------------------------------------------------
TIPOS = [APROX, "Efectiva", "Top set", "Back-off", "Drop set", "Rest-pause", "Myo-reps", "Al fallo"]
DESCANSOS = ["1 min", "1:30 min", "2 min", "2:30 min", "3 min", "4 min", "5 min"]


def build_ajustes(wb):
    ws = wb.create_sheet("Ajustes")
    ws.sheet_properties.tabColor = GRAY_T
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 44
    ws.column_dimensions["B"].width = 16
    ws.column_dimensions["C"].width = 18
    ws.column_dimensions["D"].width = 70
    box(ws, "A1:D1", "AJUSTES · KAIZEN", F(14, True, WHITE), FILL(NAVY), LEFT)
    box(ws, "A2:D2", "Las celdas en azul se pueden cambiar. Afectan a todos los mesociclos del archivo.",
        F(9, False, GRAY_T), None, LEFT, border=Border())
    box(ws, "A4:D4", "PROGRESIÓN AUTOMÁTICA DE CARGAS", F(10, True, WHITE), FILL(BLUE), LEFT)
    rows = [
        ("Incremento por defecto (kg)", 2.5, "0.0#",
         "Se usa si el ejercicio no tiene incremento propio en la pestaña Ejercicios."),
        ("Redondeo de cargas (kg)", 0.5, "0.0#",
         "La carga calculada se redondea a este múltiplo (0,5 = 62,5 / 63 / 63,5…)."),
        ("Reducción si no llega al mínimo de reps", 0.05, "0%",
         "Si el cliente no llega al mínimo del rango, la semana siguiente la carga baja este %. Pon 0% para mantenerla."),
        ("Fórmula del 1RM estimado", "Epley", None, "1RM ≈ kg × (1 + reps / 30). Es una estimación, no un test máximo."),
    ]
    for i, (lab, val, fmt, expl) in enumerate(rows):
        r = 5 + i
        style(ws.cell(r, 1, lab), F(10, True), None, LEFT, BORDER)
        c = style(ws.cell(r, 2, val), F(10, True, "0000FF"), FILL(YELLOW) if fmt else FILL(GRAY), CENTER, BORDER)
        if fmt:
            c.number_format = fmt
        box(ws, f"C{r}:D{r}", expl, F(9, False, GRAY_T), None, LEFT)
        ws.row_dimensions[r].height = 28

    box(ws, "A10:D10", "LISTAS DE LOS DESPLEGABLES (puedes editarlas o añadir opciones)",
        F(10, True, WHITE), FILL(BLUE), LEFT)
    style(ws.cell(11, 1, "Tipos de serie"), F(10, True, WHITE), FILL(NAVY), CENTER, BORDER)
    style(ws.cell(11, 3, "Descansos"), F(10, True, WHITE), FILL(NAVY), CENTER, BORDER)
    for i in range(10):
        style(ws.cell(12 + i, 1, TIPOS[i] if i < len(TIPOS) else None), F(10, color="0000FF"), None, LEFT, BORDER)
        style(ws.cell(12 + i, 3, DESCANSOS[i] if i < len(DESCANSOS) else None), F(10, color="0000FF"), None, CENTER,
              BORDER)
    box(ws, "D11:D15",
        f'Importante: no cambies el nombre "{APROX}". Las fórmulas lo usan para no contar las series de '
        "calentamiento en las series efectivas ni en la adherencia.",
        F(9, False, TEXT), FILL(ICE), LEFT_TOP)
    return ws


# ----------------------------------------------------------------------------
# Hoja: Ficha inicial
# ----------------------------------------------------------------------------
PARQ = [
    "1. ¿Algún médico te ha dicho que tienes un problema de corazón o la tensión alta?",
    "2. ¿Sientes dolor en el pecho en reposo, en tu día a día o al hacer ejercicio?",
    "3. ¿Pierdes el equilibrio por mareos o has perdido el conocimiento en los últimos 12 meses?",
    "4. ¿Te han diagnosticado alguna otra enfermedad crónica (diabetes, asma, etc.)?",
    "5. ¿Tomas actualmente medicación para alguna enfermedad crónica?",
    "6. ¿Tienes (o has tenido en los últimos 12 meses) algún problema de huesos, articulaciones o músculos "
    "que pueda empeorar con el ejercicio?",
    "7. ¿Algún médico te ha dicho que solo debes hacer ejercicio bajo supervisión médica?",
]

FICHA_EXAMPLE = {
    6: "Carlos Martín", 7: "2026-11-02", 8: 36, 9: 178, 10: 92.4, 11: 101,
    12: "Ingeniero. Trabajo sentado 8-9 h al día", 13: "9:00 – 18:00 (teletrabajo 2 días)",
    15: "Perder grasa", 16: "8-10 kg",
    17: "Me veo peor en las fotos y me canso jugando con mis hijos. Quiero hacerlo bien de una vez.",
    18: "Dietas muy estrictas y apps de rutinas. Aguantaba 3-4 semanas y lo dejaba.",
    19: "Boda de mi hermano en junio", 21: "De 6 meses a 2 años", 22: 4, 23: 60, 24: "Gimnasio",
    25: "—", 26: "Nada en especial", 28: 3, 29: "Mi pareja y yo", 30: "1-2 (fines de semana)", 31: 6.5,
    32: 7, 33: "5.000 – 6.000", 34: "Ninguna",
    44: "Molestia antigua en el hombro derecho (2023), ahora sin dolor", 45: "Ninguna", 46: "Ninguna",
    49: "Sí", 50: "2026-11-01", 51: "Carlos Martín",
}


def build_ficha(wb, example):
    import datetime as dt
    ws = wb.create_sheet("Ficha inicial")
    ws.sheet_properties.tabColor = ACC
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 58
    ws.column_dimensions["B"].width = 26
    ws.column_dimensions["C"].width = 26
    box(ws, "A1:C1", "KAIZEN · FICHA INICIAL", F(14, True, WHITE), FILL(NAVY), LEFT)
    box(ws, "A2:C2", "Rellénala antes de empezar. Tus datos solo se usan para diseñar y ajustar tu plan Kaizen.",
        F(9, False, GRAY_T), None, LEFT, border=Border())
    ws.row_dimensions[1].height = 26

    def section(r, txt):
        box(ws, f"A{r}:C{r}", txt, F(10, True, WHITE), FILL(BLUE), LEFT)
        ws.row_dimensions[r].height = 20

    def field(r, label, fmt=None, tall=False):
        style(ws.cell(r, 1, label), F(10), FILL(WHITE), LEFT, BORDER)
        a = box(ws, f"B{r}:C{r}", None, F(10, True, TEXT), FILL(CREAM), LEFT, fmt=fmt)
        if tall:
            ws.row_dimensions[r].height = 38
        return a

    section(5, "DATOS PERSONALES")
    field(6, "Nombre y apellidos")
    field(7, "Fecha de inicio en Kaizen", "dd/mm/yyyy")
    field(8, "Edad")
    field(9, "Altura (cm)")
    field(10, "Peso actual (kg)")
    field(11, "Cintura a la altura del ombligo (cm)")
    field(12, "Profesión y tipo de trabajo (sentado / de pie / físico)", tall=True)
    field(13, "Horario laboral")
    section(14, "TU OBJETIVO")
    field(15, "Objetivo principal")
    field(16, "¿Cuántos kilos te gustaría perder?")
    field(17, "¿Por qué ahora? ¿Qué te ha hecho dar el paso?", tall=True)
    field(18, "¿Qué has probado antes y por qué no te funcionó?", tall=True)
    field(19, "¿Hay alguna fecha o evento importante?")
    section(20, "ENTRENAMIENTO")
    field(21, "Experiencia entrenando con pesas")
    field(22, "Días que puedes entrenar a la semana")
    field(23, "Tiempo disponible por sesión (minutos)")
    field(24, "¿Dónde entrenas?")
    field(25, "Material disponible (si entrenas en casa)")
    field(26, "Ejercicios que no puedes o no quieres hacer", tall=True)
    section(27, "NUTRICIÓN Y ESTILO DE VIDA")
    field(28, "Comidas que haces al día")
    field(29, "¿Quién cocina en casa?")
    field(30, "Alcohol (veces por semana)")
    field(31, "Horas de sueño por noche")
    field(32, "Nivel de estrés (1 = nada · 10 = muchísimo)")
    field(33, "Pasos diarios aproximados")
    field(34, "Alergias o intolerancias alimentarias")
    section(35, "SALUD · CUESTIONARIO PAR-Q (responde Sí o No)")
    for i, q in enumerate(PARQ):
        r = 36 + i
        style(ws.cell(r, 1, q), F(9), FILL(WHITE), LEFT, BORDER)
        box(ws, f"B{r}:C{r}", None, F(10, True), FILL(CREAM), CENTER)
        ws.row_dimensions[r].height = 30 if len(q) < 95 else 40
    style(ws.cell(43, 1, "Resultado del cuestionario"), F(10, True), FILL(WHITE), LEFT, BORDER)
    box(ws, "B43:C43",
        '=IF(COUNTIF(B36:B42,"Sí")>0,"⚠ Consulta con tu médico antes de empezar y avísame",'
        'IF(COUNTA(B36:B42)<7,"Responde las 7 preguntas","✔ Sin contraindicaciones declaradas"))',
        F(10, True, TEXT), FILL(GRAY), LEFT)
    ws.row_dimensions[43].height = 30
    field(44, "Lesiones actuales o pasadas", tall=True)
    field(45, "Medicación actual")
    field(46, "Otras enfermedades o condiciones")
    section(47, "CONSENTIMIENTO")
    box(ws, "A48:C48",
        "Declaro que la información que he facilitado es verdadera y que avisaré a mi entrenador de cualquier "
        "cambio en mi estado de salud. Entiendo que el método Kaizen es un servicio de entrenamiento y nutrición "
        "que no sustituye el consejo médico, y que los resultados dependen de cada persona y de mi constancia. "
        "Acepto que mis datos se usen solo para prestarme este servicio.",
        F(9, False, TEXT), FILL(ICE), LEFT_TOP)
    ws.row_dimensions[48].height = 64
    field(49, "Acepto (Sí / No)")
    field(50, "Fecha", "dd/mm/yyyy")
    field(51, "Nombre completo (firma)")

    dv_sn = DataValidation(type="list", formula1='"Sí,No"', allow_blank=True)
    dv_obj = DataValidation(type="list",
                            formula1='"Perder grasa,Perder grasa y ganar músculo,Mejorar mi composición corporal,Salud y energía"',
                            allow_blank=True, showErrorMessage=False)
    dv_exp = DataValidation(type="list",
                            formula1='"Nunca he entrenado,Menos de 6 meses,De 6 meses a 2 años,Más de 2 años"',
                            allow_blank=True, showErrorMessage=False)
    dv_dias = DataValidation(type="list", formula1='"2,3,4,5,6"', allow_blank=True)
    dv_lugar = DataValidation(type="list", formula1='"Gimnasio,Casa,Gimnasio y casa"', allow_blank=True,
                              showErrorMessage=False)
    dv_10 = DataValidation(type="list", formula1='"1,2,3,4,5,6,7,8,9,10"', allow_blank=True)
    for dv in (dv_sn, dv_obj, dv_exp, dv_dias, dv_lugar, dv_10):
        ws.add_data_validation(dv)
    dv_sn.add("B36:B42")
    dv_sn.add("B49")
    dv_obj.add("B15")
    dv_exp.add("B21")
    dv_dias.add("B22")
    dv_lugar.add("B24")
    dv_10.add("B32")
    ws.conditional_formatting.add("B36:B42", FormulaRule(formula=['B36="Sí"'], fill=FILL(PINK),
                                                         font=Font(color=RED_T, bold=True)))
    ws.conditional_formatting.add("B43", FormulaRule(formula=['COUNTIF(B36:B42,"Sí")>0'], fill=FILL(PINK),
                                                     font=Font(color=RED_T, bold=True)))
    ws.conditional_formatting.add("B43", FormulaRule(formula=['COUNTIF(B36:B42,"No")=7'], fill=FILL(GREEN_F),
                                                     font=Font(color=GREEN_T, bold=True)))

    if example:
        for r, v in FICHA_EXAMPLE.items():
            if isinstance(v, str) and len(v) == 10 and v[4] == "-" and v[7] == "-":
                v = dt.datetime.strptime(v, "%Y-%m-%d")
            ws.cell(r, 2).value = v
        for r in range(36, 43):
            ws.cell(r, 2).value = "No"
    return ws


# ----------------------------------------------------------------------------
# Hoja: Revisión semanal
# ----------------------------------------------------------------------------
NREV = 16
REV_EXAMPLE = {
    6: [92.4, 91.8], 8: [101, 100.2], 10: [6500, 7900], 11: ["Sí", "Sí"],
    13: [6, 7], 14: [6, 7], 15: [8, 8], 16: [7, 8], 17: [7, 6], 18: [7, 6], 19: [6, 6],
    21: [7, 8], 22: [3, 2], 28: ["No", "No"], 29: ["", ""],
    31: ["He caminado 20 min después de comer 4 días", "He preparado la comida del día siguiente 5 de 7 noches"],
    32: ["Picar por la noche viendo la tele", "Las cenas del fin de semana"],
    33: ["Llegar a 8.000 pasos de media", "Planificar la cena del sábado antes de salir"],
    35: ["Buen arranque, Carlos. -0,6 kg es un ritmo perfecto. Mantenemos calorías y subimos pasos a 8.000.",
         "Gran semana: subes carga en press banca y sentadilla. Seguimos igual, sin cambios en el plan."],
}


def build_revision(wb, example):
    ws = wb.create_sheet("Revisión semanal")
    ws.sheet_properties.tabColor = ORANGE
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 42
    last_col = 1 + NREV
    for c in range(2, last_col + 1):
        ws.column_dimensions[L(c)].width = 14
    LC = L(last_col)
    box(ws, f"A1:{LC}1", "KAIZEN · REVISIÓN SEMANAL", F(14, True, WHITE), FILL(NAVY), LEFT)
    ws.row_dimensions[1].height = 26
    style(ws.cell(2, 1, "Fecha de inicio"), F(9, True, WHITE), FILL(NAVY), LEFT, BORDER)
    style(ws.cell(2, 2, "=IF(ISNUMBER('Ficha inicial'!B7),'Ficha inicial'!B7,\"\")"), F(10, True), FILL(WHITE),
          CENTER, BORDER, "dd/mm/yyyy")
    box(ws, f"C2:{LC}2",
        "Rellénala una vez por semana (por ejemplo el domingo). Peso medio = media de tus pesajes en ayunas de la semana.",
        F(9, False, GRAY_T), None, LEFT, border=Border())
    style(ws.cell(3, 1, "Semana nº"), F(10, True, WHITE), FILL(NAVY), LEFT, BORDER)
    style(ws.cell(4, 1, "Fechas"), F(9, True, WHITE), FILL(NAVY), LEFT, BORDER)
    for n in range(1, NREV + 1):
        c = 1 + n
        style(ws.cell(3, c, n), F(10, True, WHITE), FILL(BLUE), CENTER, BORDER, '"Semana "0')
        style(ws.cell(4, c,
                      f'=IF(ISNUMBER($B$2),TEXT($B$2+{7 * (n - 1)},"dd/mm")&" – "&TEXT($B$2+{7 * (n - 1) + 6},"dd/mm"),"")'),
              F(8), FILL(ICE), CENTER, BORDER)

    rows = [
        (5, "CUERPO", "sec"),
        (6, "Peso medio de la semana (kg)", "num"),
        (7, "Cambio vs semana anterior (kg)", "delta6"),
        (8, "Cintura a la altura del ombligo (cm)", "num"),
        (9, "Cambio de cintura (cm)", "delta8"),
        (10, "Pasos medios al día", "int"),
        (11, "¿Fotos de progreso enviadas?", "sn"),
        (12, "SENSACIONES · del 1 al 10", "sec"),
        (13, "Energía", "pos"),
        (14, "Calidad del sueño", "pos"),
        (15, "Motivación", "pos"),
        (16, "Rendimiento en los entrenos", "pos"),
        (17, "Estrés (1 = nada · 10 = muchísimo)", "neg"),
        (18, "Hambre (1 = nada · 10 = muchísima)", "neg"),
        (19, "Fatiga muscular (1 = nada · 10 = muchísima)", "neg"),
        (20, "NUTRICIÓN", "sec"),
        (21, "Cumplimiento del plan nutricional (1-10)", "pos"),
        (22, "Comidas libres o alcohol (nº de veces)", "int"),
        (23, "ENTRENAMIENTO", "sec"),
        (24, "Mesociclo (nombre de la pestaña)", "meso"),
        (25, "Semana del mesociclo", "mweek"),
        (26, "Adherencia al entrenamiento (automático)", "adh"),
        (27, "Tonelaje de la semana (automático)", "ton"),
        (28, "¿Has tenido dolor o molestias?", "sn"),
        (29, "¿Dónde y cuándo?", "txt"),
        (30, "KAIZEN · MEJORA CONTINUA", "sec"),
        (31, "Mi 1% de mejora esta semana", "txt"),
        (32, "Lo que más me ha costado", "txt"),
        (33, "Mi micro-objetivo para la próxima semana", "txt"),
        (34, "RESPUESTA DEL ENTRENADOR", "sec"),
        (35, "Respuesta y ajustes", "txtc"),
    ]
    dv_sn = DataValidation(type="list", formula1='"Sí,No"', allow_blank=True)
    dv_10 = DataValidation(type="list", formula1='"1,2,3,4,5,6,7,8,9,10"', allow_blank=True)
    dv_num = DataValidation(type="decimal", operator="greaterThanOrEqual", formula1="0", allow_blank=True,
                            showErrorMessage=True, errorStyle="warning", errorTitle="Solo números",
                            error="Escribe solo el número (ej: 84.6).")
    for dv in (dv_sn, dv_10, dv_num):
        ws.add_data_validation(dv)
    rng_all = lambda r: f"B{r}:{LC}{r}"

    for r, label, kind in rows:
        if kind == "sec":
            box(ws, f"A{r}:{LC}{r}", label, F(9, True, WHITE), FILL(ORANGE if r != 34 else BLUE), LEFT)
            continue
        auto = kind in ("delta6", "delta8", "adh", "ton")
        coach = kind == "txtc"
        style(ws.cell(r, 1, label), F(10, kind in ("txtc",)), FILL(GRAY if auto else WHITE), LEFT, BORDER)
        for n in range(1, NREV + 1):
            c = 1 + n
            col, prev = L(c), L(c - 1)
            cell = ws.cell(r, c)
            fill = FILL(GRAY) if auto else (FILL(ICE) if coach else FILL(WHITE))
            align = LEFT_TOP if kind.startswith("txt") else CENTER
            style(cell, F(10, kind in ("num",)), fill, align, BORDER)
            if kind == "num":
                cell.number_format = "0.0"
            elif kind == "int":
                cell.number_format = "#,##0"
            elif kind in ("delta6", "delta8"):
                src = 6 if kind == "delta6" else 8
                if n > 1:
                    cell.value = f'=IF(AND(ISNUMBER({col}{src}),ISNUMBER({prev}{src})),{col}{src}-{prev}{src},"")'
                cell.number_format = '+0.0;-0.0;0.0'
            elif kind == "meso":
                cell.value = f"Meso {(n - 1) // 6 + 1}"
                cell.font = F(9, False, BLUE_D)
            elif kind == "mweek":
                cell.value = (n - 1) % 6 + 1
                cell.font = F(9, False, BLUE_D)
            elif kind == "adh":
                cell.value = (f'=IFERROR(IF(INDEX(INDIRECT("\'"&{col}$24&"\'!$BA$4:$BF$4"),1,{col}$25)=0,"",'
                              f'INDEX(INDIRECT("\'"&{col}$24&"\'!$BA$4:$BF$4"),1,{col}$25)'
                              f'/INDEX(INDIRECT("\'"&{col}$24&"\'!$BA$5:$BF$5"),1,{col}$25)),"")')
                cell.number_format = "0%"
            elif kind == "ton":
                cell.value = (f'=IFERROR(IF(INDEX(INDIRECT("\'"&{col}$24&"\'!$BA$3:$BF$3"),1,{col}$25)=0,"",'
                              f'INDEX(INDIRECT("\'"&{col}$24&"\'!$BA$3:$BF$3"),1,{col}$25)),"")')
                cell.number_format = '#,##0" kg"'
        if kind.startswith("txt"):
            ws.row_dimensions[r].height = 62 if kind == "txtc" else 48
        if kind in ("pos", "neg"):
            dv_10.add(rng_all(r))
            if kind == "pos":
                ws.conditional_formatting.add(rng_all(r), ColorScaleRule(
                    start_type="num", start_value=1, start_color="FFC9C9",
                    mid_type="num", mid_value=5.5, mid_color="FFF3BF",
                    end_type="num", end_value=10, end_color="B2F2BB"))
            else:
                ws.conditional_formatting.add(rng_all(r), ColorScaleRule(
                    start_type="num", start_value=1, start_color="B2F2BB",
                    mid_type="num", mid_value=5.5, mid_color="FFF3BF",
                    end_type="num", end_value=10, end_color="FFC9C9"))
        if kind == "sn":
            dv_sn.add(rng_all(r))
        if kind in ("num", "int"):
            dv_num.add(rng_all(r))
        if kind in ("delta6", "delta8"):
            ws.conditional_formatting.add(rng_all(r), CellIsRule(operator="lessThan", formula=["0"],
                                                                 font=Font(color=GREEN_T, bold=True)))
            ws.conditional_formatting.add(rng_all(r), CellIsRule(operator="greaterThan", formula=["0"],
                                                                 font=Font(color=ORANGE, bold=True)))
    ws.conditional_formatting.add(rng_all(28), FormulaRule(formula=['B28="Sí"'], fill=FILL(PINK),
                                                           font=Font(color=RED_T, bold=True)))
    ws.conditional_formatting.add(rng_all(26), FormulaRule(formula=['AND(ISNUMBER(B26),B26>=0.9)'],
                                                           font=Font(color=GREEN_T, bold=True)))
    ws.conditional_formatting.add(rng_all(26), FormulaRule(formula=['AND(ISNUMBER(B26),B26<0.7)'],
                                                           font=Font(color=RED_T, bold=True)))
    note(ws["A24"], "Escribe el nombre exacto de la pestaña del mesociclo que corresponde a esta semana. "
                    "Viene relleno en bloques de 6 semanas; cámbialo si tus mesos duran otra cosa.")
    note(ws["A31"], "Kaizen = mejorar un poco cada semana. Una sola cosa concreta que hayas hecho mejor.")

    # Filas auxiliares (ocultas) para el panel de Inicio
    H = 60
    labels = ["aux: primer peso", "aux: último peso", "aux: primera cintura", "aux: última cintura",
              "aux: última semana con check-in"]
    for i, lab in enumerate(labels):
        ws.cell(H + i, 1, lab)
        ws.row_dimensions[H + i].hidden = True
    for n in range(1, NREV + 1):
        c = 1 + n
        col, prev = L(c), L(c - 1)
        if n == 1:
            ws.cell(H, c, f'=IF(ISNUMBER({col}6),{col}6,"")')
            ws.cell(H + 1, c, f'=IF(ISNUMBER({col}6),{col}6,"")')
            ws.cell(H + 2, c, f'=IF(ISNUMBER({col}8),{col}8,"")')
            ws.cell(H + 3, c, f'=IF(ISNUMBER({col}8),{col}8,"")')
            ws.cell(H + 4, c, f'=IF(ISNUMBER({col}6),{col}$3,0)')
        else:
            ws.cell(H, c, f'=IF(ISNUMBER({prev}{H}),{prev}{H},IF(ISNUMBER({col}6),{col}6,""))')
            ws.cell(H + 1, c, f'=IF(ISNUMBER({col}6),{col}6,{prev}{H + 1})')
            ws.cell(H + 2, c, f'=IF(ISNUMBER({prev}{H + 2}),{prev}{H + 2},IF(ISNUMBER({col}8),{col}8,""))')
            ws.cell(H + 3, c, f'=IF(ISNUMBER({col}8),{col}8,{prev}{H + 3})')
            ws.cell(H + 4, c, f'=IF(ISNUMBER({col}6),{col}$3,{prev}{H + 4})')

    # Gráficos de evolución
    for i, (r, title, color) in enumerate([(6, "Peso medio semanal (kg)", BLUE), (8, "Cintura (cm)", ORANGE)]):
        ch = LineChart()
        ch.title = title
        ch.style = 2
        ch.height = 7
        ch.width = 16
        ch.legend = None
        ch.roundedCorners = False
        ch.y_axis.delete = False
        ch.x_axis.delete = False
        ch.y_axis.majorGridlines = None
        data = Reference(ws, min_col=1, max_col=last_col, min_row=r, max_row=r)
        cats = Reference(ws, min_col=2, max_col=last_col, min_row=3, max_row=3)
        ch.add_data(data, from_rows=True, titles_from_data=True)
        ch.set_categories(cats)
        s = ch.series[0]
        s.graphicalProperties.line.solidFill = color
        s.graphicalProperties.line.width = 28000
        s.marker.symbol = "circle"
        s.marker.size = 6
        s.marker.graphicalProperties.solidFill = color
        s.marker.graphicalProperties.line.solidFill = color
        s.smooth = False
        ch.title.overlay = False
        ws.add_chart(ch, f"{'A' if i == 0 else 'F'}37")

    ws.freeze_panes = "B5"

    if example:
        for r, vals in REV_EXAMPLE.items():
            for i, v in enumerate(vals):
                if v != "":
                    ws.cell(r, 2 + i).value = v
    return ws


# ----------------------------------------------------------------------------
# Hoja: Historial
# ----------------------------------------------------------------------------
NMESO = 12
HIST_EX = ["Press banca con barra", "Sentadilla trasera con barra", "Peso muerto rumano con barra",
           "Hip thrust con barra", "Press militar con barra", "Remo con barra"]


def build_historial(wb, example):
    ws = wb.create_sheet("Historial")
    ws.sheet_properties.tabColor = BLUE_D
    ws.sheet_view.showGridLines = False
    widths = [14, 12, 12, 16, 12] + [17] * 6
    for i, wdt in enumerate(widths, start=1):
        ws.column_dimensions[L(i)].width = wdt
    box(ws, "A1:K1", "KAIZEN · HISTORIAL DE MESOCICLOS", F(14, True, WHITE), FILL(NAVY), LEFT)
    ws.row_dimensions[1].height = 26
    box(ws, "A2:K2",
        "Se rellena solo. Nuevo mesociclo: duplica la pestaña «Meso 1», llámala «Meso 2» (igual que aquí) y listo.",
        F(9, False, GRAY_T), None, LEFT, border=Border())
    box(ws, "A4:E4", "RESUMEN DEL BLOQUE", F(9, True, WHITE), FILL(NAVY), CENTER)
    box(ws, "F4:K4", "MEJOR 1RM ESTIMADO POR MESOCICLO (kg) · elige los ejercicios clave en la fila 5",
        F(9, True, WHITE), FILL(BLUE), CENTER)
    heads = ["Mesociclo", "Inicio", "Semanas con registro", "Tonelaje total", "Adherencia"]
    for c, h in enumerate(heads, start=1):
        style(ws.cell(5, c, h), F(9, True, WHITE), FILL(NAVY), CENTER, BORDER)
    dv_ex = DataValidation(type="list", formula1="Ejercicios!$B$2:$B$600", allow_blank=True,
                           showErrorMessage=False)
    ws.add_data_validation(dv_ex)
    for j in range(6):
        c = 6 + j
        style(ws.cell(5, c, HIST_EX[j] if example else None), F(9, True, NAVY), FILL(ICE), CENTER, BORDER)
        dv_ex.add(ws.cell(5, c).coordinate)
    ws.row_dimensions[5].height = 42
    for i in range(NMESO):
        r = 6 + i
        ref = lambda a: f'INDIRECT("\'"&$A{r}&"\'!{a}")'
        style(ws.cell(r, 1, f"Meso {i + 1}"), F(10, True, BLUE_D), FILL(WHITE), CENTER, BORDER)
        style(ws.cell(r, 2, f'=IFERROR(IF(ISNUMBER({ref("$B$3")}),{ref("$B$3")},""),"")'), F(10), FILL(GRAY),
              CENTER, BORDER, "dd/mm/yy")
        safe = lambda a: f'=IFERROR(IF(ISNUMBER({ref(a)}),{ref(a)},""),"")'
        style(ws.cell(r, 3, safe("$BH$5")), F(10), FILL(GRAY), CENTER, BORDER, "0")
        style(ws.cell(r, 4, safe("$BH$3")), F(10, True), FILL(GRAY), CENTER, BORDER, '#,##0" kg"')
        style(ws.cell(r, 5, safe("$BH$4")), F(10, True), FILL(GRAY), CENTER, BORDER, "0%")
        for j in range(6):
            c = 6 + j
            hdr = f"{L(c)}$5"
            style(ws.cell(r, c,
                          f'=IF(OR($A{r}="",{hdr}=""),"",IFERROR(_xlfn.MAXIFS({ref("$AY$8:$AY$300")},'
                          f'{ref("$AX$8:$AX$300")},{hdr}),""))'),
                  F(10), FILL(GRAY), CENTER, BORDER, '0.0;-0.0;"–"')
    ws.conditional_formatting.add(f"E6:E{5 + NMESO}", FormulaRule(formula=['AND(ISNUMBER(E6),E6>=0.9)'],
                                                                   font=Font(color=GREEN_T, bold=True)))
    ws.conditional_formatting.add(f"E6:E{5 + NMESO}", FormulaRule(formula=['AND(ISNUMBER(E6),E6<0.7)'],
                                                                   font=Font(color=RED_T, bold=True)))
    note(ws["A5"], "El nombre debe coincidir exactamente con el de la pestaña del mesociclo.")
    note(ws["F4"], "1RM estimado con la fórmula de Epley a partir de la mejor serie registrada en el bloque. "
                   "Sirve para ver la tendencia de fuerza, no es un test máximo.")
    ws.freeze_panes = "B6"
    return ws


# ----------------------------------------------------------------------------
# Hoja: Inicio (panel + instrucciones)
# ----------------------------------------------------------------------------
def build_inicio(wb):
    ws = wb.create_sheet("Inicio", 0)
    ws.sheet_properties.tabColor = NAVY
    ws.sheet_view.showGridLines = False
    for c in range(1, 9):
        ws.column_dimensions[L(c)].width = 15
    box(ws, "A1:H1", "KAIZEN", F(28, True, WHITE), FILL(NAVY), LEFT)
    ws.row_dimensions[1].height = 46
    box(ws, "A2:H2", "Sistema de seguimiento · Método Kaizen · David Alzas Coach",
        F(11, False, SKY), FILL(NAVY), LEFT)
    ws.row_dimensions[2].height = 20
    box(ws, "A4:H4", "PANEL DEL CLIENTE  ·  se actualiza solo", F(10, True, WHITE), FILL(BLUE), LEFT)

    RS = "'Revisión semanal'"
    FI = "'Ficha inicial'"
    lastc = L(1 + NREV)
    cards = [
        [("Cliente", f'=IF({FI}!B6="","—",{FI}!B6)', "@"),
         ("Objetivo", f'=IF({FI}!B15="","—",{FI}!B15)', "@"),
         ("Inicio", f'=IF(ISNUMBER({FI}!B7),{FI}!B7,"—")', "dd/mm/yyyy"),
         ("Semana en Kaizen", f'=IF(ISNUMBER({FI}!B7),MAX(1,INT((TODAY()-{FI}!B7)/7)+1),"—")', '"Semana "0')],
        [("Peso inicial", f'=IF(ISNUMBER({RS}!{lastc}60),{RS}!{lastc}60,IF(ISNUMBER({FI}!B10),{FI}!B10,"—"))',
          '0.0" kg"'),
         ("Peso actual", f'=IF(ISNUMBER({RS}!{lastc}61),{RS}!{lastc}61,"—")', '0.0" kg"'),
         ("Cambio de peso", '=IF(AND(ISNUMBER(C9),ISNUMBER(A9)),C9-A9,"—")', '+0.0" kg";-0.0" kg";0.0" kg"'),
         ("Cambio de cintura",
          f'=IFERROR(IF(ISNUMBER({RS}!{lastc}63),{RS}!{lastc}63-IF(ISNUMBER({RS}!{lastc}62),{RS}!{lastc}62,{FI}!B11),"—"),"—")',
          '+0.0" cm";-0.0" cm";0.0" cm"')],
        [("Adherencia media (entreno)", '=IFERROR(AVERAGE(Historial!E6:E17),"—")', "0%"),
         ("Mesociclos registrados", '=COUNTIF(Historial!D6:D17,">0")', "0"),
         ("Último check-in", f'=IF(N({RS}!{lastc}64)>0,{RS}!{lastc}64,"—")', '"Semana "0'),
         ("Tonelaje acumulado", "=SUM(Historial!D6:D17)", '#,##0" kg"')],
    ]
    for i, row in enumerate(cards):
        rl, rv = 5 + i * 3, 6 + i * 3
        for j, (lab, f, fmt) in enumerate(row):
            c1, c2 = L(1 + j * 2), L(2 + j * 2)
            box(ws, f"{c1}{rl}:{c2}{rl}", lab, F(8, True, GRAY_T), FILL(ICE), LEFT)
            box(ws, f"{c1}{rv}:{c2}{rv}", f, F(14, True, NAVY), FILL(ICE), LEFT, fmt=fmt)
        ws.row_dimensions[rl].height = 16
        ws.row_dimensions[rv].height = 28
    for addr in ("E9",):
        ws.conditional_formatting.add(addr, FormulaRule(formula=["AND(ISNUMBER(E9),E9<0)"],
                                                        font=Font(color=GREEN_T, bold=True, size=14)))
    ws.conditional_formatting.add("E9", FormulaRule(formula=["AND(ISNUMBER(E9),E9>0)"],
                                                    font=Font(color=ORANGE, bold=True, size=14)))
    ws.conditional_formatting.add("G9", FormulaRule(formula=["AND(ISNUMBER(G9),G9<0)"],
                                                    font=Font(color=GREEN_T, bold=True, size=14)))

    r = 15

    def section(title, color=BLUE):
        nonlocal r
        box(ws, f"A{r}:H{r}", title, F(10, True, WHITE), FILL(color), LEFT)
        ws.row_dimensions[r].height = 20
        r += 1

    def para(text, h=30, bold=False, fill=None, color=TEXT):
        nonlocal r
        box(ws, f"A{r}:H{r}", text, F(10, bold, color), fill, LEFT, border=Border())
        ws.row_dimensions[r].height = h
        r += 1

    section("CÓMO FUNCIONA · PARA TI, ENTRENADOR")
    para("1.  Duplica este archivo para cada cliente (Archivo › Hacer una copia) y ponle su nombre.", 20)
    para("2.  Ficha inicial: envíasela antes de empezar o rellénala en la llamada. Si responde «Sí» en el PAR-Q, "
         "pide valoración médica antes de empezar.", 32)
    para("3.  Meso 1: elige cada ejercicio en el desplegable (escribe para buscar). El grupo muscular y el "
         "incremento de carga se rellenan solos.", 32)
    para("4.  Pauta solo la Semana 1: tipo de serie, descanso, reps (8 o 8-12), RIR y Kg objetivo. Las semanas 2 a 6 "
         "copian la pauta y calculan el Kg objetivo solas según lo que registre el cliente.", 32)
    para("5.  Cada semana cambia «Semana» (celda B4 del meso) y revisa tonelaje, series hechas y adherencia, que "
         "aparecen encima de cada semana. Si quieres cambiar algo, escribe encima de la celda: tu criterio manda.", 32)
    para("6.  Nuevo mesociclo: clic derecho en la pestaña «Meso 1» › Duplicar › renómbrala «Meso 2». En la nueva "
         "pestaña cambia el nombre (B2) y la fecha de inicio (B3), borra los registros naranjas y ajusta la pauta. "
         "El Historial y la Revisión semanal la encuentran solos.", 44)
    r += 1
    section("CÓMO FUNCIONA · PARA TU CLIENTE", ORANGE)
    para("1.  Abre la hoja desde la app de Google Sheets en el móvil (te llega un enlace por email).", 20)
    para("2.  En cada entreno rellena las columnas naranjas de cada serie: Kg que has usado, repeticiones y RIR.", 20)
    para("3.  RIR = repeticiones en recámara: cuántas más podrías haber hecho con buena técnica (0 = al fallo).", 20)
    para("4.  Usa «Notas» para contar sensaciones o molestias. Tu coach lo revisa cada semana.", 20)
    para("5.  Una vez por semana completa la Revisión semanal: peso medio, cintura, sensaciones y tu 1% de mejora.", 20)
    r += 1
    section("CÓMO SE CALCULA EL KG OBJETIVO (progresión automática)", BLUE_D)
    para("•  Llegaste al máximo del rango de reps con el RIR pautado (o más fácil)  ›  sube el incremento del "
         "ejercicio (p. ej. +2,5 kg).", 32)
    para("•  Te quedaste dentro del rango, o llegaste al máximo pero más duro de lo pautado  ›  mantiene la carga "
         "para consolidar.", 32)
    para("•  No llegaste al mínimo del rango  ›  baja un 5 % (se cambia en Ajustes).", 20)
    para("•  La serie no se registró  ›  mantiene el objetivo.", 20)
    para("Mejoras pequeñas, constantes y sostenibles: así funciona Kaizen. La progresión es una propuesta; "
         "el entrenador siempre puede ajustarla.", 32, True, FILL(ICE), NAVY)
    r += 1
    section("LEYENDA DE COLORES", NAVY)
    legend = [(ICE, "Pauta del entrenador"), (CREAM, "Pendiente de registrar (cliente)"),
              (GREEN_F, "Serie hecha"), (PINK, "Más duro de lo pautado"),
              (YELLOW, "Indicaciones técnicas"), (GRAY, "Cálculo automático (no tocar)")]
    for i in range(0, len(legend), 2):
        for j, (col, txt) in enumerate(legend[i:i + 2]):
            c1 = 1 + j * 4
            style(ws.cell(r, c1), fill=FILL(col), border=BORDER)
            box(ws, f"{L(c1 + 1)}{r}:{L(c1 + 3)}{r}", txt, F(10), None, LEFT, border=Border())
        ws.row_dimensions[r].height = 20
        r += 1
    r += 1
    section("CONSEJO · EVITA QUE SE BORREN FÓRMULAS (opcional, 1 minuto)", GRAY_T)
    para("En Google Sheets: menú Datos › Proteger hojas y rangos › Añadir hoja o intervalo › elige la pestaña "
         "«Ajustes» o «Ejercicios» › Establecer permisos › «Mostrar una advertencia al editar este intervalo». "
         "Así tu cliente puede registrar sin miedo a romper nada.", 44)
    para("El cuestionario PAR-Q y esta plantilla no sustituyen una valoración médica. Los resultados dependen de "
         "cada persona.", 30, False, None, GRAY_T)
    return ws


# ----------------------------------------------------------------------------
def build(example, filename):
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    build_ficha(wb, example)
    build_meso(wb, "Meso 1", example)
    build_revision(wb, example)
    build_historial(wb, example)
    build_ejercicios(wb)
    build_ajustes(wb)
    build_inicio(wb)
    wb.active = 0
    path = os.path.join(OUT_DIR, filename)
    wb.save(path)
    return path


if __name__ == "__main__":
    print(build(False, "Kaizen_Plantilla_Seguimiento.xlsx"))
    print(build(True, "Kaizen_Plantilla_Seguimiento_EJEMPLO.xlsx"))
