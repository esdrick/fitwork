# Documentación de Endpoints — FitWork API

Nota: Todas las rutas están expuestas por `main.py` bajo FastAPI. La API devuelve JSON. Para endpoints protegidos requiere el header `Authorization: Bearer <access_token>`.

-----

## Autenticación

### POST /auth/register
- Descripción: Registrar un nuevo usuario.
- Auth: no
- Body (JSON): `UserCreate`

Ejemplo request:

```json
{
  "email": "maria@example.com",
  "username": "maria",
  "password": "MiPassword123",
  "full_name": "María Pérez"
}
```

Ejemplo response (201):

```json
{
  "id": 1,
  "email": "maria@example.com",
  "username": "maria",
  "full_name": "María Pérez",
  "created_at": "2026-06-08T12:34:56.789Z"
}
```

### POST /auth/login
- Descripción: Login con credenciales. Retorna JWT.
- Auth: no
- Body (JSON): `UserLogin`

Ejemplo request:

```json
{
  "username": "maria",
  "password": "MiPassword123"
}
```

Ejemplo response (200):

```json
{
  "access_token": "eyJhbGciOiJI...",
  "token_type": "bearer"
}
```

### GET /auth/me
- Descripción: Obtener datos del usuario autenticado.
- Auth: Bearer token

Ejemplo response (200): igual que `UserResponse` del register.

### POST /auth/test-token
- Descripción: Verifica que el token es válido.
- Auth: Bearer token

Ejemplo response (200):

```json
{
  "message": "Token is valid",
  "user": "maria",
  "email": "maria@example.com"
}
```

-----

## Exercises

`ExerciseCreate`:

```json
{
  "name": "Sentadilla",
  "muscle_group": "piernas",
  "youtube_video_id": "dQw4w9WgXcQ",
  "created_by": "maria"
}
```

### GET /exercises/
- Descripción: Lista todos los ejercicios (público).
- Auth: no

Ejemplo response (200):

```json
[
  { "id": 1, "name": "Sentadilla", "muscle_group": "piernas", "youtube_video_id": null, "created_by": null }
]
```

### GET /exercises/{exercise_id}
- Descripción: Obtener ejercicio por id.
- Auth: no

### POST /exercises/
- Descripción: Crear ejercicio.
- Auth: no (según implementación actual)
- Body: `ExerciseCreate` (ver arriba)

### PUT /exercises/{exercise_id}
- Descripción: Actualizar ejercicio.
- Auth: no (según implementación actual)
- Body: `ExerciseCreate`

### DELETE /exercises/{exercise_id}
- Descripción: Eliminar ejercicio.
- Auth: no (según implementación actual)
- Response: 204 No Content

-----

## Routines

`RoutineCreate` ejemplo (el `user_id` se asigna desde el token):

```json
{
  "name": "Fuerza Piernas",
  "day_of_week": "Lunes",
  "description": "Rutina enfocada en piernas",
  "exercise_ids": [1, 2, 3]
}
```

### GET /routines/user/me
- Descripción: Obtener rutinas del usuario autenticado.
- Auth: Bearer token

Ejemplo response (200):

```json
[
  {
    "id": 5,
    "user_id": "maria",
    "name": "Fuerza Piernas",
    "day_of_week": "Lunes",
    "description": "Rutina enfocada en piernas",
    "exercises": [
      { "id": 1, "name": "Sentadilla", "muscle_group": "piernas" }
    ]
  }
]
```

### GET /routines/user/{user_id}
- Descripción: Obtener rutinas públicas de otro usuario.
- Auth: no

### GET /routines/{routine_id}
- Descripción: Obtener detalle de una rutina (incluye ejercicios).
- Auth: no

### POST /routines/
- Descripción: Crear rutina (se asigna `user_id` desde token).
- Auth: Bearer token
- Body: `RoutineCreate`

Ejemplo response (201): `RoutineResponse` con `exercises` embebidos.

### PUT /routines/{routine_id}
- Descripción: Actualizar rutina (solo dueño).
- Auth: Bearer token
- Body: `RoutineUpdate` (campos opcionales)

### DELETE /routines/{routine_id}
- Descripción: Eliminar rutina (solo dueño). Retorna 204.

### POST /routines/{routine_id}/exercises/{exercise_id}
- Descripción: Agrega un ejercicio a la rutina (solo dueño).
- Auth: Bearer token

### DELETE /routines/{routine_id}/exercises/{exercise_id}
- Descripción: Elimina un ejercicio de la rutina (solo dueño).

-----

## Workouts

Formato clave: `WorkoutCreate` (ejemplo):

```json
{
  "routine_id": 5,
  "notes": "Sesión intensa",
  "duration_minutes": 65,
  "exercises": [
    {
      "exercise_id": 1,
      "order": 1,
      "sets": [
        { "reps": 5, "weight": 100.0, "rpe": 8 },
        { "reps": 5, "weight": 100.0 }
      ]
    }
  ]
}
```

### GET /workouts/user/me
- Descripción: Lista resumen de entrenamientos del usuario autenticado.
- Auth: Bearer token
- Response: `WorkoutListResponse` (ejemplo):

```json
[
  { "id": 10, "user_id": "maria", "date": "2026-06-08T10:00:00Z", "notes": null, "duration_minutes": 60, "exercise_count": 3, "total_sets": 9 }
]
```

### GET /workouts/{workout_id}
- Descripción: Obtener detalle de un entrenamiento (incluye sets y ejercicios).
- Auth: no (según implementación actual para acceso público al workout)

Ejemplo response (`WorkoutResponse`):

```json
{
  "id": 10,
  "user_id": "maria",
  "routine_id": 5,
  "date": "2026-06-08T10:00:00Z",
  "notes": "Sesión intensa",
  "duration_minutes": 65,
  "exercises": [
    {
      "id": 100,
      "exercise": { "id": 1, "name": "Sentadilla", "muscle_group": "piernas" },
      "order": 1,
      "sets": [ { "id": 1000, "reps": 5, "weight": 100.0 } ]
    }
  ]
}
```

### POST /workouts/
- Descripción: Crear entrenamiento (asigna `user_id` desde token).
- Auth: Bearer token
- Body: `WorkoutCreate` (ver ejemplo arriba)

### PUT /workouts/{workout_id}
- Descripción: Actualizar entrenamiento (solo dueño). Implementación actual elimina y crea uno nuevo.
- Auth: Bearer token

### DELETE /workouts/{workout_id}
- Descripción: Eliminar entrenamiento (solo dueño). Retorna 204.

### GET /workouts/user/me/stats
- Descripción: Estadísticas del usuario autenticado.
- Auth: Bearer token
- Ejemplo response (200):

```json
{
  "total_workouts": 42,
  "total_sets": 320
}
```

-----

## Nutrition

### Foods

`FoodCreate` ejemplo:

```json
{
  "name": "Pechuga de pollo",
  "calories_per_100g": 165,
  "protein_per_100g": 31,
  "carbs_per_100g": 0,
  "fat_per_100g": 3.6,
  "serving_unit": "g",
  "category": "carnes"
}
```

### GET /nutrition/foods
- Descripción: Lista alimentos (opcional filtros `category` y `search`).
- Auth: no

### POST /nutrition/foods
- Descripción: Crear alimento personalizado.
- Auth: Bearer token

### GET /nutrition/foods/search?query=pollo&include_usda=true
- Descripción: Búsqueda híbrida (local y USDA).
- Auth: no

Ejemplo response (estructura):

```json
{
  "local": [ /* objetos de Food */ ],
  "usda": [ /* alimentos simplificados de USDA */ ],
  "usda_available": true
}
```

### GET /nutrition/foods/usda/search?query=apple
- Descripción: Busca en USDA (requiere token). Retorna lista simplificada.
- Auth: Bearer token

### POST /nutrition/foods/usda/import
- Descripción: Importa un alimento de USDA a la base local.
- Auth: Bearer token
- Body: `USDAFoodResponse` (ver structure en código)

### Meals

`MealCreate` ejemplo:

```json
{
  "date": "2026-06-08",
  "meal_type": "almuerzo",
  "notes": "Comida después del entrenamiento",
  "foods": [ { "food_id": 1, "quantity_grams": 150 } ]
}
```

### POST /nutrition/meals
- Descripción: Registrar una comida (usuario autenticado).
- Auth: Bearer token

### GET /nutrition/meals
- Descripción: Obtener comidas propias. Query params: `date`, `start_date`, `end_date`.
- Auth: Bearer token

### DELETE /nutrition/meals/{meal_id}
- Descripción: Eliminar una comida (dueño). Retorna 204.

### Weight

POST /nutrition/weight — registrar peso (Body: `BodyWeightCreate`)
GET /nutrition/weight — historial (query `days`)

### Stats

GET /nutrition/stats/daily?target_date=2026-06-08 — retorna `DailyNutritionStats`.
GET /nutrition/stats/weekly?week_start=2026-06-07 — retorna `WeeklyNutritionStats`.

### Goals

GET /nutrition/goals — obtener objetivos actuales (se crean por defecto si no existen).
PUT /nutrition/goals — actualizar objetivos (Body: `NutritionGoalsCreate`).
GET /nutrition/goals/progress — obtener objetivos con progreso del día (`NutritionGoalsWithProgress`).

-----

## Autorización (ejemplo de header)

Todas las peticiones a endpoints protegidos requieren el header:

```
Authorization: Bearer <access_token>
```

Obtener `access_token` con `POST /auth/login`.

-----

## Notas y errores comunes

- Respuestas 401/403: token inválido/usuario sin permisos.
- Respuestas 404: recurso no encontrado (exercise, routine, workout, meal).
- Use `/docs` en local para ver y probar esquemas automáticos.

Si quieres, puedo:
- Añadir ejemplos curl para cada endpoint.
- Generar un `postman_collection.json` o `insomnia` exportable.
