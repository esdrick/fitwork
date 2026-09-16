import json
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.domain.exercise import Exercise
from app.domain.routine import Routine

SYSTEM_EXERCISES = [
    # Pecho
    {"name": "Press de banca plano", "muscle_group": "Pecho"},
    {"name": "Press de banca inclinado", "muscle_group": "Pecho"},
    {"name": "Press de banca declinado", "muscle_group": "Pecho"},
    {"name": "Press con mancuernas plano", "muscle_group": "Pecho"},
    {"name": "Press con mancuernas inclinado", "muscle_group": "Pecho"},
    {"name": "Press con mancuernas declinado", "muscle_group": "Pecho"},
    {"name": "Aperturas con mancuernas", "muscle_group": "Pecho"},
    {"name": "Aperturas en polea cruzada", "muscle_group": "Pecho"},
    {"name": "Aperturas en polea alta", "muscle_group": "Pecho"},
    {"name": "Aperturas en polea baja", "muscle_group": "Pecho"},
    {"name": "Aperturas en pec deck", "muscle_group": "Pecho"},
    {"name": "Fondos en paralelas", "muscle_group": "Pecho"},
    {"name": "Fondos en paralelas con lastre", "muscle_group": "Pecho"},
    {"name": "Flexiones de brazos", "muscle_group": "Pecho"},
    {"name": "Flexiones con pies elevados", "muscle_group": "Pecho"},
    {"name": "Flexiones en diamante", "muscle_group": "Pecho"},
    {"name": "Flexiones archer", "muscle_group": "Pecho"},
    {"name": "Flexiones con aplausos", "muscle_group": "Pecho"},
    {"name": "Flexiones en anillas", "muscle_group": "Pecho"},
    {"name": "Press en máquina de pecho", "muscle_group": "Pecho"},
    {"name": "Press en máquina inclinado", "muscle_group": "Pecho"},
    {"name": "Pull-over con mancuerna", "muscle_group": "Pecho"},
    {"name": "Pull-over en polea", "muscle_group": "Pecho"},
    {"name": "Press Svend", "muscle_group": "Pecho"},
    {"name": "Crossover en polea", "muscle_group": "Pecho"},
    {"name": "Squeeze press con mancuernas", "muscle_group": "Pecho"},

    # Espalda
    {"name": "Dominadas", "muscle_group": "Espalda"},
    {"name": "Dominadas agarre supino", "muscle_group": "Espalda"},
    {"name": "Dominadas agarre neutro", "muscle_group": "Espalda"},
    {"name": "Dominadas con lastre", "muscle_group": "Espalda"},
    {"name": "Dominadas con banda elástica", "muscle_group": "Espalda"},
    {"name": "Jalón al pecho en polea", "muscle_group": "Espalda"},
    {"name": "Jalón al pecho agarre neutro", "muscle_group": "Espalda"},
    {"name": "Jalón al pecho agarre cerrado", "muscle_group": "Espalda"},
    {"name": "Jalón al pecho agarre ancho", "muscle_group": "Espalda"},
    {"name": "Remo con barra", "muscle_group": "Espalda"},
    {"name": "Remo con barra inclinado", "muscle_group": "Espalda"},
    {"name": "Remo con mancuerna", "muscle_group": "Espalda"},
    {"name": "Remo kroc", "muscle_group": "Espalda"},
    {"name": "Remo en máquina", "muscle_group": "Espalda"},
    {"name": "Remo en polea baja", "muscle_group": "Espalda"},
    {"name": "Remo en polea alta", "muscle_group": "Espalda"},
    {"name": "Remo con barra T", "muscle_group": "Espalda"},
    {"name": "Remo en anillas", "muscle_group": "Espalda"},
    {"name": "Peso muerto", "muscle_group": "Espalda"},
    {"name": "Peso muerto rumano", "muscle_group": "Espalda"},
    {"name": "Peso muerto sumo", "muscle_group": "Espalda"},
    {"name": "Peso muerto en hex bar", "muscle_group": "Espalda"},
    {"name": "Peso muerto con pausa", "muscle_group": "Espalda"},
    {"name": "Hiperextensiones", "muscle_group": "Espalda"},
    {"name": "Hiperextensiones con peso", "muscle_group": "Espalda"},
    {"name": "Buenos días", "muscle_group": "Espalda"},
    {"name": "Superman en el piso", "muscle_group": "Espalda"},
    {"name": "Remo Pendlay", "muscle_group": "Espalda"},
    {"name": "Extensión de espalda en máquina", "muscle_group": "Espalda"},
    {"name": "Rack pull", "muscle_group": "Espalda"},

    # Hombros
    {"name": "Press militar con barra", "muscle_group": "Hombros"},
    {"name": "Press militar de pie", "muscle_group": "Hombros"},
    {"name": "Press con mancuernas sentado", "muscle_group": "Hombros"},
    {"name": "Press con mancuernas de pie", "muscle_group": "Hombros"},
    {"name": "Press en máquina de hombros", "muscle_group": "Hombros"},
    {"name": "Press en máquina Smith sentado", "muscle_group": "Hombros"},
    {"name": "Elevaciones laterales", "muscle_group": "Hombros"},
    {"name": "Elevaciones laterales en polea", "muscle_group": "Hombros"},
    {"name": "Elevaciones laterales en máquina", "muscle_group": "Hombros"},
    {"name": "Elevaciones laterales inclinado", "muscle_group": "Hombros"},
    {"name": "Elevaciones frontales", "muscle_group": "Hombros"},
    {"name": "Elevaciones frontales con disco", "muscle_group": "Hombros"},
    {"name": "Elevaciones frontales en polea", "muscle_group": "Hombros"},
    {"name": "Pájaro con mancuernas", "muscle_group": "Hombros"},
    {"name": "Pájaro en polea", "muscle_group": "Hombros"},
    {"name": "Pájaro en máquina", "muscle_group": "Hombros"},
    {"name": "W raise con mancuernas", "muscle_group": "Hombros"},
    {"name": "Y raise con mancuernas", "muscle_group": "Hombros"},
    {"name": "Encogimientos de hombros", "muscle_group": "Hombros"},
    {"name": "Encogimientos con mancuernas", "muscle_group": "Hombros"},
    {"name": "Face pull en polea", "muscle_group": "Hombros"},
    {"name": "Arnold press", "muscle_group": "Hombros"},
    {"name": "Press tras nuca", "muscle_group": "Hombros"},
    {"name": "Push press", "muscle_group": "Hombros"},
    {"name": "Rotación externa con polea", "muscle_group": "Hombros"},
    {"name": "Rotación interna con polea", "muscle_group": "Hombros"},
    {"name": "Handstand push-up", "muscle_group": "Hombros"},
    {"name": "Pike push-up", "muscle_group": "Hombros"},

    # Bíceps
    {"name": "Curl con barra", "muscle_group": "Bíceps"},
    {"name": "Curl con mancuernas alterno", "muscle_group": "Bíceps"},
    {"name": "Curl con mancuernas simultáneo", "muscle_group": "Bíceps"},
    {"name": "Curl martillo", "muscle_group": "Bíceps"},
    {"name": "Curl martillo con cuerda en polea", "muscle_group": "Bíceps"},
    {"name": "Curl en banco Scott", "muscle_group": "Bíceps"},
    {"name": "Curl en polea baja", "muscle_group": "Bíceps"},
    {"name": "Curl en polea alta unilateral", "muscle_group": "Bíceps"},
    {"name": "Curl concentrado", "muscle_group": "Bíceps"},
    {"name": "Curl con barra Z", "muscle_group": "Bíceps"},
    {"name": "Curl inclinado con mancuernas", "muscle_group": "Bíceps"},
    {"name": "Curl araña", "muscle_group": "Bíceps"},
    {"name": "Curl con agarre inverso", "muscle_group": "Bíceps"},
    {"name": "Curl Zottman", "muscle_group": "Bíceps"},
    {"name": "Curl en máquina", "muscle_group": "Bíceps"},
    {"name": "Chin-up", "muscle_group": "Bíceps"},
    {"name": "Curl 21s con barra", "muscle_group": "Bíceps"},
    {"name": "Curl con cable unilateral", "muscle_group": "Bíceps"},

    # Tríceps
    {"name": "Extensión en polea alta", "muscle_group": "Tríceps"},
    {"name": "Extensión en polea con cuerda", "muscle_group": "Tríceps"},
    {"name": "Extensión en polea inversa", "muscle_group": "Tríceps"},
    {"name": "Extensión en polea unilateral", "muscle_group": "Tríceps"},
    {"name": "Press francés con barra", "muscle_group": "Tríceps"},
    {"name": "Press francés con mancuerna", "muscle_group": "Tríceps"},
    {"name": "Press francés con barra Z", "muscle_group": "Tríceps"},
    {"name": "Skull crusher con mancuernas", "muscle_group": "Tríceps"},
    {"name": "Fondos en banco", "muscle_group": "Tríceps"},
    {"name": "Fondos en paralelas con lastre", "muscle_group": "Tríceps"},
    {"name": "Extensión sobre la cabeza", "muscle_group": "Tríceps"},
    {"name": "Extensión sobre la cabeza con cuerda", "muscle_group": "Tríceps"},
    {"name": "Extensión sobre la cabeza unilateral", "muscle_group": "Tríceps"},
    {"name": "Patada de tríceps", "muscle_group": "Tríceps"},
    {"name": "Patada de tríceps con polea", "muscle_group": "Tríceps"},
    {"name": "Press cerrado con barra", "muscle_group": "Tríceps"},
    {"name": "Press cerrado en máquina Smith", "muscle_group": "Tríceps"},
    {"name": "JM Press", "muscle_group": "Tríceps"},
    {"name": "Tate press", "muscle_group": "Tríceps"},
    {"name": "Diamond push-up", "muscle_group": "Tríceps"},

    # Piernas
    {"name": "Sentadilla con barra", "muscle_group": "Piernas"},
    {"name": "Sentadilla frontal", "muscle_group": "Piernas"},
    {"name": "Sentadilla goblet", "muscle_group": "Piernas"},
    {"name": "Sentadilla búlgara", "muscle_group": "Piernas"},
    {"name": "Sentadilla hack", "muscle_group": "Piernas"},
    {"name": "Sentadilla hack en máquina", "muscle_group": "Piernas"},
    {"name": "Sentadilla en máquina Smith", "muscle_group": "Piernas"},
    {"name": "Sentadilla pistol", "muscle_group": "Piernas"},
    {"name": "Sentadilla sumo", "muscle_group": "Piernas"},
    {"name": "Sentadilla con caja (box squat)", "muscle_group": "Piernas"},
    {"name": "Sentadilla con salto", "muscle_group": "Piernas"},
    {"name": "Sentadilla sissy", "muscle_group": "Piernas"},
    {"name": "Prensa de piernas", "muscle_group": "Piernas"},
    {"name": "Prensa de piernas a 45°", "muscle_group": "Piernas"},
    {"name": "Prensa de piernas pie alto", "muscle_group": "Piernas"},
    {"name": "Extensión de cuádriceps", "muscle_group": "Piernas"},
    {"name": "Extensión de cuádriceps unilateral", "muscle_group": "Piernas"},
    {"name": "Curl femoral tumbado", "muscle_group": "Piernas"},
    {"name": "Curl femoral sentado", "muscle_group": "Piernas"},
    {"name": "Curl femoral de pie", "muscle_group": "Piernas"},
    {"name": "Isquio nórdico", "muscle_group": "Piernas"},
    {"name": "Zancadas con mancuernas", "muscle_group": "Piernas"},
    {"name": "Zancadas con barra", "muscle_group": "Piernas"},
    {"name": "Zancadas caminando", "muscle_group": "Piernas"},
    {"name": "Zancadas inversas", "muscle_group": "Piernas"},
    {"name": "Zancadas laterales", "muscle_group": "Piernas"},
    {"name": "Hip thrust con barra", "muscle_group": "Piernas"},
    {"name": "Hip thrust con mancuerna", "muscle_group": "Piernas"},
    {"name": "Hip thrust en máquina", "muscle_group": "Piernas"},
    {"name": "Puente de glúteos", "muscle_group": "Piernas"},
    {"name": "Puente de glúteos a una pierna", "muscle_group": "Piernas"},
    {"name": "Patada de glúteo en polea", "muscle_group": "Piernas"},
    {"name": "Patada de glúteo en cuadrupedia", "muscle_group": "Piernas"},
    {"name": "Abducción de cadera en máquina", "muscle_group": "Piernas"},
    {"name": "Aducción de cadera en máquina", "muscle_group": "Piernas"},
    {"name": "Abducción con banda elástica", "muscle_group": "Piernas"},
    {"name": "Step up con mancuernas", "muscle_group": "Piernas"},
    {"name": "Step up con barra", "muscle_group": "Piernas"},
    {"name": "Peso muerto a una pierna", "muscle_group": "Piernas"},
    {"name": "Good morning con barra", "muscle_group": "Piernas"},
    {"name": "Sentadilla sumo con mancuerna", "muscle_group": "Piernas"},

    # Gemelos
    {"name": "Elevación de talones de pie", "muscle_group": "Gemelos"},
    {"name": "Elevación de talones sentado", "muscle_group": "Gemelos"},
    {"name": "Elevación de talones en prensa", "muscle_group": "Gemelos"},
    {"name": "Elevación de talones a una pierna", "muscle_group": "Gemelos"},
    {"name": "Saltos al cajón", "muscle_group": "Gemelos"},
    {"name": "Elevación de talones en máquina Smith", "muscle_group": "Gemelos"},
    {"name": "Elevación de talones tipo burro", "muscle_group": "Gemelos"},
    {"name": "Elevación de talones en escalón", "muscle_group": "Gemelos"},
    {"name": "Saltos de cuerda", "muscle_group": "Gemelos"},
    {"name": "Elevación de puntillas caminando", "muscle_group": "Gemelos"},
    {"name": "Tibial raise", "muscle_group": "Gemelos"},

    # Abdominales
    {"name": "Crunch abdominal", "muscle_group": "Abdominales"},
    {"name": "Crunch en polea", "muscle_group": "Abdominales"},
    {"name": "Crunch con piernas elevadas", "muscle_group": "Abdominales"},
    {"name": "Crunch inverso", "muscle_group": "Abdominales"},
    {"name": "Plancha", "muscle_group": "Abdominales"},
    {"name": "Plancha lateral", "muscle_group": "Abdominales"},
    {"name": "Plancha con toque de hombro", "muscle_group": "Abdominales"},
    {"name": "Plancha con extensión de brazo", "muscle_group": "Abdominales"},
    {"name": "Plancha RKC", "muscle_group": "Abdominales"},
    {"name": "Elevación de piernas colgado", "muscle_group": "Abdominales"},
    {"name": "Elevación de rodillas colgado", "muscle_group": "Abdominales"},
    {"name": "Elevación de piernas en banco", "muscle_group": "Abdominales"},
    {"name": "Rueda abdominal", "muscle_group": "Abdominales"},
    {"name": "Bicicleta abdominal", "muscle_group": "Abdominales"},
    {"name": "Russian twist", "muscle_group": "Abdominales"},
    {"name": "Russian twist con peso", "muscle_group": "Abdominales"},
    {"name": "Montañero", "muscle_group": "Abdominales"},
    {"name": "Dead bug", "muscle_group": "Abdominales"},
    {"name": "Dragon flag", "muscle_group": "Abdominales"},
    {"name": "Pallof press", "muscle_group": "Abdominales"},
    {"name": "Sit up", "muscle_group": "Abdominales"},
    {"name": "V-up", "muscle_group": "Abdominales"},
    {"name": "Tijeras abdominales", "muscle_group": "Abdominales"},
    {"name": "Hollow body hold", "muscle_group": "Abdominales"},
    {"name": "L-sit en paralelas", "muscle_group": "Abdominales"},
    {"name": "Windmill con kettlebell", "muscle_group": "Abdominales"},
    {"name": "Ab wheel de rodillas", "muscle_group": "Abdominales"},
    {"name": "Toes to bar", "muscle_group": "Abdominales"},
    {"name": "Crunch oblicuo", "muscle_group": "Abdominales"},
    {"name": "Woodchopper en polea alta", "muscle_group": "Abdominales"},
    {"name": "Woodchopper en polea baja", "muscle_group": "Abdominales"},
    {"name": "Suitcase carry", "muscle_group": "Abdominales"},

    # Trapecio
    {"name": "Encogimientos con barra al frente", "muscle_group": "Trapecio"},
    {"name": "Encogimientos con barra tras nuca", "muscle_group": "Trapecio"},
    {"name": "Encogimientos en máquina", "muscle_group": "Trapecio"},
    {"name": "Encogimientos con kettlebell", "muscle_group": "Trapecio"},
    {"name": "Encogimientos con mancuernas en banco inclinado", "muscle_group": "Trapecio"},
    {"name": "Cable shrug", "muscle_group": "Trapecio"},
    {"name": "Remo al mentón con barra", "muscle_group": "Trapecio"},
    {"name": "Remo al mentón con mancuernas", "muscle_group": "Trapecio"},
    {"name": "Remo al mentón en polea", "muscle_group": "Trapecio"},
    {"name": "High pull con barra", "muscle_group": "Trapecio"},
    {"name": "High pull con kettlebell", "muscle_group": "Trapecio"},
    {"name": "Face pull en polea alta", "muscle_group": "Trapecio"},
    {"name": "Jalón al cuello en polea", "muscle_group": "Trapecio"},
    {"name": "Power shrug con barra", "muscle_group": "Trapecio"},
    {"name": "Farmers carry", "muscle_group": "Trapecio"},
    {"name": "Snatch grip shrug", "muscle_group": "Trapecio"},
    {"name": "Remo al mentón con barra Z", "muscle_group": "Trapecio"},

    # Antebrazos
    {"name": "Curl de muñeca con barra", "muscle_group": "Antebrazos"},
    {"name": "Curl de muñeca inverso con barra", "muscle_group": "Antebrazos"},
    {"name": "Curl de muñeca con mancuernas", "muscle_group": "Antebrazos"},
    {"name": "Extensión de muñeca con barra", "muscle_group": "Antebrazos"},
    {"name": "Extensión de muñeca con mancuerna", "muscle_group": "Antebrazos"},
    {"name": "Curl de muñeca en polea baja", "muscle_group": "Antebrazos"},
    {"name": "Curl de muñeca inverso en polea", "muscle_group": "Antebrazos"},
    {"name": "Rodillo de muñeca", "muscle_group": "Antebrazos"},
    {"name": "Agarre con pinza (pinch grip)", "muscle_group": "Antebrazos"},
    {"name": "Plate pinch", "muscle_group": "Antebrazos"},
    {"name": "Dead hang en barra", "muscle_group": "Antebrazos"},
    {"name": "Dead hang activo", "muscle_group": "Antebrazos"},
    {"name": "Barra de torsión", "muscle_group": "Antebrazos"},
    {"name": "Squeeze de pelota o grip trainer", "muscle_group": "Antebrazos"},
    {"name": "Reverse curl con barra", "muscle_group": "Antebrazos"},
    {"name": "Reverse curl con mancuernas", "muscle_group": "Antebrazos"},
    {"name": "Towel pull-up", "muscle_group": "Antebrazos"},
    {"name": "Curl de muñeca con banda elástica", "muscle_group": "Antebrazos"},
    {"name": "Extensión de dedos con banda", "muscle_group": "Antebrazos"},

    # Cardio
    {"name": "Correr en cinta", "muscle_group": "Cardio"},
    {"name": "Correr al aire libre", "muscle_group": "Cardio"},
    {"name": "Sprints en cinta", "muscle_group": "Cardio"},
    {"name": "Sprints al aire libre", "muscle_group": "Cardio"},
    {"name": "Caminata inclinada en cinta", "muscle_group": "Cardio"},
    {"name": "Bicicleta estática", "muscle_group": "Cardio"},
    {"name": "Bicicleta estática HIIT", "muscle_group": "Cardio"},
    {"name": "Spinning", "muscle_group": "Cardio"},
    {"name": "Elíptica", "muscle_group": "Cardio"},
    {"name": "Remo ergómetro", "muscle_group": "Cardio"},
    {"name": "Saltar la cuerda", "muscle_group": "Cardio"},
    {"name": "Burpees", "muscle_group": "Cardio"},
    {"name": "Escalador de escaleras", "muscle_group": "Cardio"},
    {"name": "Stair climber", "muscle_group": "Cardio"},
    {"name": "Saltos de tijera", "muscle_group": "Cardio"},
    {"name": "Battle ropes", "muscle_group": "Cardio"},
    {"name": "Box jump", "muscle_group": "Cardio"},
    {"name": "Ski erg", "muscle_group": "Cardio"},
    {"name": "Assault bike", "muscle_group": "Cardio"},
    {"name": "Natación", "muscle_group": "Cardio"},
    {"name": "Remo en agua", "muscle_group": "Cardio"},
    {"name": "Shadow boxing", "muscle_group": "Cardio"},
    {"name": "Marcha en el sitio con rodillas altas", "muscle_group": "Cardio"},

    # Funcional / Cuerpo completo
    {"name": "Clean and jerk", "muscle_group": "Funcional"},
    {"name": "Snatch", "muscle_group": "Funcional"},
    {"name": "Power clean", "muscle_group": "Funcional"},
    {"name": "Hang clean", "muscle_group": "Funcional"},
    {"name": "Swing con kettlebell", "muscle_group": "Funcional"},
    {"name": "Swing con kettlebell a una mano", "muscle_group": "Funcional"},
    {"name": "Turkish get-up", "muscle_group": "Funcional"},
    {"name": "Thruster con barra", "muscle_group": "Funcional"},
    {"name": "Thruster con mancuernas", "muscle_group": "Funcional"},
    {"name": "Thruster con kettlebell", "muscle_group": "Funcional"},
    {"name": "Wall ball", "muscle_group": "Funcional"},
    {"name": "Farmer's carry", "muscle_group": "Funcional"},
    {"name": "Clean con barra", "muscle_group": "Funcional"},
    {"name": "Push press con mancuernas", "muscle_group": "Funcional"},
    {"name": "Sled push", "muscle_group": "Funcional"},
    {"name": "Sled pull", "muscle_group": "Funcional"},
    {"name": "Tire flip", "muscle_group": "Funcional"},
    {"name": "Devil press con mancuernas", "muscle_group": "Funcional"},
    {"name": "Bear crawl", "muscle_group": "Funcional"},
    {"name": "Sandbag carry", "muscle_group": "Funcional"},
    {"name": "Sandbag over shoulder", "muscle_group": "Funcional"},
    {"name": "Cargada de potencia (power snatch)", "muscle_group": "Funcional"},
    {"name": "Man maker con mancuernas", "muscle_group": "Funcional"},
]


async def seed_system_exercises(db: AsyncSession) -> None:
    result = await db.execute(
        select(Exercise.name).where(Exercise.is_system == True)  # noqa: E712
    )
    existing_names = set(result.scalars().all())

    for data in SYSTEM_EXERCISES:
        if data["name"] not in existing_names:
            db.add(Exercise(
                name=data["name"],
                muscle_group=data["muscle_group"],
                exercise_type=data.get("exercise_type", "functional" if data["muscle_group"] in ["Cardio", "Funcional"] else "strength"),
                metric_type=data.get("metric_type", "time" if data["muscle_group"] in ["Cardio"] else "reps_weight"),
                is_system=True,
            ))
    await db.commit()



# Estructura del PPL: (name, sets, reps, rest_seconds)
_PPL_SCHEDULE = {
    "monday": [
        ("Press de banca plano",        4,  8, 90),
        ("Press de banca inclinado",     3, 10, 90),
        ("Aperturas con mancuernas",     3, 12, 60),
        ("Press con mancuernas sentado", 3, 10, 75),
        ("Elevaciones laterales",        4, 12, 60),
        ("Extensión en polea alta",      3, 12, 60),
        ("Fondos en banco",              3, 15, 45),
    ],
    "tuesday": [
        ("Dominadas",                  4,  8, 90),
        ("Remo con barra",             4,  8, 90),
        ("Jalón al pecho en polea",    3, 10, 75),
        ("Remo en polea baja",         3, 12, 60),
        ("Curl con barra",             3, 10, 60),
        ("Curl martillo",              3, 12, 60),
    ],
    "wednesday": [
        ("Sentadilla con barra",         4,  8, 120),
        ("Prensa de piernas",            3, 10,  90),
        ("Extensión de cuádriceps",      3, 12,  60),
        ("Curl femoral tumbado",         3, 12,  75),
        ("Hip thrust con barra",         3, 10,  75),
        ("Elevación de talones de pie",  4, 15,  45),
    ],
    "thursday": [
        ("Press con mancuernas plano",   4, 10, 90),
        ("Aperturas en polea cruzada",   3, 12, 60),
        ("Arnold press",                 3, 10, 75),
        ("Elevaciones frontales",        3, 12, 60),
        ("Face pull en polea",           3, 15, 45),
        ("Press francés con barra",      3, 12, 60),
        ("Extensión sobre la cabeza",    3, 12, 60),
    ],
    "friday": [
        ("Dominadas agarre supino",      4,  8, 90),
        ("Remo con mancuerna",           3, 10, 75),
        ("Remo en máquina",              3, 12, 60),
        ("Curl con mancuernas alterno",  3, 12, 60),
        ("Curl concentrado",             3, 12, 60),
        ("Plancha",                      3, 60, 45),
        ("Crunch abdominal",             3, 15, 45),
    ],
    "saturday": [],
    "sunday":   [],
}

_PPL_DAY_DESCRIPTIONS = {
    "monday":    "Push — Pecho · Hombros · Tríceps",
    "tuesday":   "Pull — Espalda · Bíceps",
    "wednesday": "Piernas — Cuádriceps · Femoral · Glúteo",
    "thursday":  "Push variante — Pecho · Hombros · Tríceps",
    "friday":    "Pull variante — Espalda · Bíceps · Core",
    "saturday":  "Descanso activo o cardio ligero",
    "sunday":    "Descanso",
}


async def seed_system_routine(db: AsyncSession) -> None:
    existing_ppl = await db.execute(
        select(Routine).where(Routine.is_system == True, Routine.name.like("%PPL%"))
    )
    if existing_ppl.scalar_one_or_none() is None:
        # Cargar IDs de ejercicios por nombre para PPL
        ex_names = {
            name
            for day_list in _PPL_SCHEDULE.values()
            for name, *_ in day_list
        }
        result = await db.execute(
            select(Exercise).where(Exercise.name.in_(ex_names))
        )
        ex_by_name = {e.name: e.id for e in result.scalars().all()}

        # Construir schedule con IDs reales
        schedule = {}
        for day, entries in _PPL_SCHEDULE.items():
            schedule[day] = [
                {
                    "exercise_id": str(ex_by_name[name]),
                    "sets": sets,
                    "reps": reps,
                    "rest_seconds": rest,
                    "notes": "",
                    "duration_minutes": 30,
                    "execution_mode": "sets_reps",
                }
                for name, sets, reps, rest in entries
                if name in ex_by_name
            ]

        description_json = json.dumps({
            "description": "Rutina Push-Pull-Legs de 5 días orientada a hipertrofia. Incluye los principales patrones de movimiento y una distribución equilibrada del volumen semanal.",
            "schedule": schedule,
            "day_descriptions": _PPL_DAY_DESCRIPTIONS,
        }, ensure_ascii=False)

        db.add(Routine(
            user_id="sistema",
            name="PPL Hipertrofia — 5 días",
            day_of_week="monday",
            description=description_json,
            is_system=True,
        ))

    existing_func = await db.execute(
        select(Routine).where(Routine.is_system == True, Routine.name.like("%Funcional%"))
    )
    if existing_func.scalar_one_or_none() is None:
        func_ex_names = {"Burpees", "Montañero", "Plancha", "Swing con kettlebell", "Saltos de tijera", "Sentadilla con salto", "Bicicleta abdominal", "Battle ropes"}
        result_func = await db.execute(select(Exercise).where(Exercise.name.in_(func_ex_names)))
        func_by_name = {e.name: e.id for e in result_func.scalars().all()}

        if func_by_name:
            func_schedule = {
                "monday": [
                    {"exercise_id": str(func_by_name.get("Burpees")), "sets": 4, "work_seconds": 40, "rest_seconds": 20, "execution_mode": "time_based", "notes": "HIIT 40s trabajo / 20s descanso"},
                    {"exercise_id": str(func_by_name.get("Montañero")), "sets": 4, "work_seconds": 40, "rest_seconds": 20, "execution_mode": "time_based", "notes": "Intervalo ritmo constante"},
                    {"exercise_id": str(func_by_name.get("Plancha")), "sets": 4, "work_seconds": 45, "rest_seconds": 15, "execution_mode": "time_based", "notes": "Isométrico abdominal"}
                ],
                "tuesday": [
                    {"exercise_id": str(func_by_name.get("Swing con kettlebell")), "sets": 4, "reps": 15, "rest_seconds": 45, "execution_mode": "sets_reps", "notes": "Fuerza explosiva de cadera"},
                    {"exercise_id": str(func_by_name.get("Sentadilla con salto")), "sets": 4, "reps": 12, "rest_seconds": 45, "execution_mode": "sets_reps", "notes": "Pliometría de piernas"}
                ],
                "wednesday": [],
                "thursday": [
                    {"exercise_id": str(func_by_name.get("Battle ropes")), "sets": 5, "work_seconds": 30, "rest_seconds": 30, "execution_mode": "time_based", "notes": "Cardio funcional"},
                    {"exercise_id": str(func_by_name.get("Bicicleta abdominal")), "sets": 4, "reps": 20, "rest_seconds": 30, "execution_mode": "sets_reps", "notes": "Core dinámico"}
                ],
                "friday": [],
                "saturday": [],
                "sunday": []
            }
            # Clean missing ids
            for d in func_schedule:
                func_schedule[d] = [item for item in func_schedule[d] if item.get("exercise_id") and item["exercise_id"] != "None"]

            func_json = json.dumps({
                "description": "Rutina de entrenamiento dinámico funcional y HIIT de 3 días con intervalos por tiempo e isométricos.",
                "schedule": func_schedule,
                "day_descriptions": {
                    "monday": "HIIT Cardio & Core por tiempo",
                    "tuesday": "Potencia Funcional Pliométrica",
                    "wednesday": "Descanso",
                    "thursday": "Acondicionamiento Físico & Resistencia",
                    "friday": "Descanso",
                    "saturday": "Descanso activo",
                    "sunday": "Descanso"
                }
            }, ensure_ascii=False)

            db.add(Routine(
                user_id="sistema",
                name="Funcional HIIT & Core — 3 días",
                day_of_week="monday",
                description=func_json,
                is_system=True,
            ))

    await db.commit()

