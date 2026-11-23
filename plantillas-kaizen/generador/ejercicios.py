# -*- coding: utf-8 -*-
"""Base de ejercicios de la plantilla Kaizen: (grupo, ejercicio, incremento_kg, material)."""

INC = {
    "Barra": 2.5, "Barra Z": 2.5, "Mancuernas": 2, "Máquina": 2.5, "Polea": 2.5, "Multipower": 2.5,
    "Disco": 5, "Lastre": 2.5, "Peso corporal": 0, "Kettlebell": 4, "Cardio": 0, "Banda": 0, "Trineo": 5,
}

_RAW = {
    "Pecho": [
        ("Press banca con barra", "Barra"), ("Press banca con mancuernas", "Mancuernas"),
        ("Press inclinado con barra", "Barra"), ("Press inclinado con mancuernas", "Mancuernas"),
        ("Press declinado con barra", "Barra"), ("Press banca en multipower", "Multipower"),
        ("Press inclinado en multipower", "Multipower"), ("Press de pecho en máquina", "Máquina"),
        ("Press inclinado en máquina", "Máquina"), ("Aperturas con mancuernas", "Mancuernas"),
        ("Aperturas inclinadas con mancuernas", "Mancuernas"), ("Contractora de pecho (pec deck)", "Máquina"),
        ("Cruce de poleas alto", "Polea"), ("Cruce de poleas medio", "Polea"), ("Cruce de poleas bajo", "Polea"),
        ("Fondos en paralelas (pecho)", "Peso corporal"), ("Flexiones", "Peso corporal"),
        ("Flexiones con lastre", "Lastre"), ("Press Svend con disco", "Disco"),
        ("Pullover con mancuerna", "Mancuernas"),
    ],
    "Espalda": [
        ("Dominadas pronas", "Peso corporal"), ("Dominadas supinas", "Peso corporal"),
        ("Dominadas neutras", "Peso corporal"), ("Dominadas lastradas", "Lastre"),
        ("Dominadas asistidas en máquina", "Máquina"), ("Jalón al pecho agarre ancho", "Polea"),
        ("Jalón al pecho agarre neutro", "Polea"), ("Jalón al pecho supino", "Polea"),
        ("Jalón unilateral en polea", "Polea"), ("Remo con barra", "Barra"), ("Remo Pendlay", "Barra"),
        ("Remo con mancuerna a una mano", "Mancuernas"), ("Remo con mancuernas en banco inclinado", "Mancuernas"),
        ("Remo en polea baja", "Polea"), ("Remo en polea baja unilateral", "Polea"), ("Remo en máquina", "Máquina"),
        ("Remo en máquina con apoyo en pecho", "Máquina"), ("Remo en T", "Barra"), ("Remo en multipower", "Multipower"),
        ("Remo invertido", "Peso corporal"), ("Pullover en polea alta", "Polea"),
        ("Peso muerto convencional", "Barra"), ("Rack pull", "Barra"),
        ("Hiperextensiones lumbares", "Peso corporal"), ("Encogimientos con mancuernas", "Mancuernas"),
        ("Encogimientos con barra", "Barra"),
    ],
    "Hombro": [
        ("Press militar con barra", "Barra"), ("Press militar sentado con barra", "Barra"),
        ("Press de hombro con mancuernas sentado", "Mancuernas"), ("Press de hombro con mancuernas de pie", "Mancuernas"),
        ("Press Arnold", "Mancuernas"), ("Press de hombro en máquina", "Máquina"),
        ("Press de hombro en multipower", "Multipower"), ("Landmine press", "Barra"),
        ("Elevaciones laterales con mancuernas", "Mancuernas"), ("Elevaciones laterales sentado", "Mancuernas"),
        ("Elevaciones laterales en polea", "Polea"), ("Elevaciones laterales en máquina", "Máquina"),
        ("Elevaciones frontales con mancuernas", "Mancuernas"), ("Elevaciones frontales con disco", "Disco"),
        ("Pájaros con mancuernas", "Mancuernas"), ("Contractora invertida (deltoides posterior)", "Máquina"),
        ("Cruces posteriores en polea", "Polea"), ("Face pull", "Polea"), ("Remo al mentón con barra", "Barra"),
        ("Rotación externa en polea", "Polea"),
    ],
    "Bíceps": [
        ("Curl con barra", "Barra"), ("Curl con barra Z", "Barra Z"), ("Curl con mancuernas alterno", "Mancuernas"),
        ("Curl martillo con mancuernas", "Mancuernas"), ("Curl martillo en polea con cuerda", "Polea"),
        ("Curl en banco inclinado con mancuernas", "Mancuernas"), ("Curl predicador con barra Z", "Barra Z"),
        ("Curl predicador en máquina", "Máquina"), ("Curl concentrado", "Mancuernas"),
        ("Curl en polea baja", "Polea"), ("Curl bayesiano en polea", "Polea"), ("Curl araña", "Mancuernas"),
        ("Curl inverso con barra Z", "Barra Z"),
    ],
    "Tríceps": [
        ("Extensión de tríceps en polea con cuerda", "Polea"), ("Extensión de tríceps en polea con barra", "Polea"),
        ("Extensión de tríceps unilateral en polea", "Polea"),
        ("Extensión de tríceps sobre la cabeza en polea", "Polea"), ("Press francés con barra Z", "Barra Z"),
        ("Press francés con mancuernas", "Mancuernas"), ("Extensión de tríceps sobre la cabeza con mancuerna", "Mancuernas"),
        ("Patada de tríceps con mancuerna", "Mancuernas"), ("Patada de tríceps en polea", "Polea"),
        ("Fondos en paralelas (tríceps)", "Peso corporal"), ("Fondos en banco", "Peso corporal"),
        ("Fondos en máquina", "Máquina"), ("Press banca agarre cerrado", "Barra"),
        ("Extensión de tríceps en máquina", "Máquina"),
    ],
    "Antebrazo": [
        ("Curl de muñeca con barra", "Barra"), ("Curl de muñeca inverso", "Barra"),
        ("Paseo del granjero", "Mancuernas"), ("Colgarse de la barra (dead hang)", "Peso corporal"),
    ],
    "Cuádriceps": [
        ("Sentadilla trasera con barra", "Barra"), ("Sentadilla frontal con barra", "Barra"),
        ("Sentadilla en multipower", "Multipower"), ("Sentadilla hack en máquina", "Máquina"),
        ("Sentadilla péndulo", "Máquina"), ("Belt squat", "Máquina"), ("Sentadilla goblet", "Mancuernas"),
        ("Sentadilla búlgara con mancuernas", "Mancuernas"), ("Sentadilla búlgara en multipower", "Multipower"),
        ("Prensa de piernas", "Máquina"), ("Prensa de piernas unilateral", "Máquina"),
        ("Extensión de cuádriceps", "Máquina"), ("Zancadas con mancuernas", "Mancuernas"),
        ("Zancadas caminando", "Mancuernas"), ("Zancadas inversas con mancuernas", "Mancuernas"),
        ("Step-up al cajón con mancuernas", "Mancuernas"), ("Sissy squat", "Peso corporal"),
    ],
    "Femoral": [
        ("Peso muerto rumano con barra", "Barra"), ("Peso muerto rumano con mancuernas", "Mancuernas"),
        ("Peso muerto rumano unilateral con mancuerna", "Mancuernas"), ("Peso muerto piernas rígidas", "Barra"),
        ("Peso muerto sumo", "Barra"), ("Buenos días con barra", "Barra"), ("Curl femoral tumbado", "Máquina"),
        ("Curl femoral sentado", "Máquina"), ("Curl femoral de pie unilateral", "Máquina"),
        ("Curl nórdico", "Peso corporal"), ("Curl femoral con fitball", "Peso corporal"),
    ],
    "Glúteo": [
        ("Hip thrust con barra", "Barra"), ("Hip thrust en máquina", "Máquina"),
        ("Hip thrust en multipower", "Multipower"), ("Puente de glúteo con barra", "Barra"),
        ("Puente de glúteo unilateral", "Peso corporal"), ("Patada de glúteo en polea", "Polea"),
        ("Patada de glúteo en máquina", "Máquina"), ("Abducción de cadera en máquina", "Máquina"),
        ("Abducción de cadera en polea", "Polea"), ("Hiperextensión 45º enfocada a glúteo", "Peso corporal"),
        ("Pull through en polea", "Polea"), ("Sentadilla sumo con mancuerna", "Mancuernas"),
    ],
    "Aductores": [
        ("Aducción de cadera en máquina", "Máquina"), ("Aducción de cadera en polea", "Polea"),
        ("Plancha Copenhague", "Peso corporal"),
    ],
    "Gemelo": [
        ("Elevación de gemelos de pie en máquina", "Máquina"), ("Elevación de gemelos sentado", "Máquina"),
        ("Elevación de gemelos en prensa", "Máquina"), ("Elevación de gemelos en multipower", "Multipower"),
        ("Elevación de gemelos unilateral con mancuerna", "Mancuernas"), ("Elevación de tibial", "Peso corporal"),
    ],
    "Core": [
        ("Plancha frontal", "Peso corporal"), ("Plancha lateral", "Peso corporal"),
        ("Rueda abdominal", "Peso corporal"), ("Crunch en polea alta", "Polea"),
        ("Crunch abdominal", "Peso corporal"), ("Crunch declinado", "Peso corporal"),
        ("Crunch en máquina", "Máquina"), ("Elevación de piernas colgado", "Peso corporal"),
        ("Elevación de rodillas en paralelas", "Peso corporal"), ("Dead bug", "Peso corporal"),
        ("Bird dog", "Peso corporal"), ("Hollow hold", "Peso corporal"), ("Pallof press", "Polea"),
        ("Leñador en polea", "Polea"), ("Russian twist con disco", "Disco"),
    ],
    "Cardio": [
        ("Caminata en cinta inclinada", "Cardio"), ("Bicicleta estática", "Cardio"), ("Elíptica", "Cardio"),
        ("Remo ergómetro", "Cardio"), ("Escaladora", "Cardio"), ("Air bike", "Cardio"),
        ("Carrera continua", "Cardio"), ("HIIT en bicicleta", "Cardio"), ("Saltar a la comba", "Cardio"),
        ("Empuje de trineo", "Trineo"), ("Swing con kettlebell", "Kettlebell"), ("Burpees", "Peso corporal"),
        ("Battle ropes", "Cardio"),
    ],
    "Movilidad": [
        ("Movilidad de cadera 90/90", "Peso corporal"), ("Movilidad torácica (open book)", "Peso corporal"),
        ("Dislocaciones con pica o banda", "Banda"), ("Activación de glúteo con banda", "Banda"),
        ("Sentadilla profunda asistida", "Peso corporal"), ("Gato-camello", "Peso corporal"),
    ],
}

EJERCICIOS = []
for _grupo, _items in _RAW.items():
    for _nombre, _mat in _items:
        _inc = 5 if _nombre.startswith("Prensa de piernas") else INC[_mat]
        EJERCICIOS.append((_grupo, _nombre, _inc, _mat))

_names = [e[1] for e in EJERCICIOS]
assert len(_names) == len(set(_names)), "Hay ejercicios repetidos"
