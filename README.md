# FitWork — Documentación del proyecto

Este repositorio contiene el backend y frontend de FitWork, una aplicación para gestionar entrenamientos, rutinas y nutrición.

## Resumen
- Backend: FastAPI + SQLAlchemy (SQLite).
- Frontend: Vite + React (carpeta `frontend`).
- Autenticación: JWT (`python-jose`).

## Estructura principal

- `main.py`: Punto de entrada del API (FastAPI).
- `app/`: Código de la aplicación (domain, application, interfaces, infrastructure).
- `create_test_user.py`: Script para crear un usuario de prueba en la BD.
- `requirements.txt`: Dependencias Python.
- `docker-compose.yml` y `Dockerfile`: Despliegue con Docker.
- `frontend/`: App cliente (Vite + React).

Estructura dentro de `app/`:

- `app/domain/`: Modelos de dominio (User, Exercise, Workout, Routine, Nutrition).
- `app/application/services/`: Lógica de negocio y servicios (auth, exercise, workout, routine, nutrition).
- `app/interfaces/api/`: Routers y endpoints (auth, exercises, routines, workouts, nutrition).
- `app/infrastructure/`: Persistencia y utilidades (database, security, external APIs).

## Tecnologías y dependencias

- Python 3.11+ recomendado
- FastAPI, Uvicorn
- SQLAlchemy 2 + aiosqlite (SQLite asíncrono)
- python-jose, passlib, bcrypt (auth)
- python-dotenv (variables de entorno)

Instaladas en `requirements.txt`.

## Configuración y variables de entorno

Crear un archivo `.env` en la raíz con al menos:

```
SECRET_KEY="tu_clave_secreta_aqui"
USDA_API_KEY="opcional_para_consultar_api_usda"
TEST_USERNAME=testuser
TEST_EMAIL=testuser@example.com
TEST_PASSWORD=TestPass123
```

`SECRET_KEY` se usa para firmar JWT. En desarrollo puede ser una cadena aleatoria; en producción usa una clave fuerte y la guarda fuera del repo.

## Instalación local (backend)

1. Crear y activar un entorno virtual:

```bash
python -m venv .venv
source .venv/bin/activate
```
2. Instalar dependencias:

```bash
pip install -r requirements.txt
```

3. Crear tablas y (opcional) usuario de prueba:

```bash
python create_test_user.py
```

4. Ejecutar la API en desarrollo:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

La documentación interactiva (Swagger) estará en `/docs`.

## Frontend

Entrar a la carpeta `frontend`:

```bash
cd frontend
npm install
npm run dev
```

El frontend usa `VITE_API_URL` (si está configurada) o `http://localhost:8000` por defecto.

## Endpoints principales (resumen)

- `GET /` — Mensaje principal.
- `GET /health` — Health check.
- `/auth` — Registro y login (`/auth/register`, `/auth/login`). Devuelve `access_token` (JWT).
- `/exercises` — CRUD de ejercicios.
- `/routines` — CRUD de rutinas.
- `/workouts` — CRUD de entrenamientos.
- `/nutrition` — Endpoints de nutrición (consulta y registro).

Para ver los esquemas, tipos y probar los endpoints usar `/docs` (Swagger UI).

## Base de datos

Usamos SQLite con SQLAlchemy. La creación de tablas se realiza automáticamente en el lifespan de FastAPI a través de `create_tables()` (ver `app/infrastructure/database.py`).

## Uso con Docker

Se provee `docker-compose.yml` y `Dockerfile`. Para levantar con Docker:

```bash
docker compose up --build
```

Esto arranca el backend y (según configuración) el frontend. El `docker-compose.yml` carga las variables de `.env`.

## Scripts y utilidades

- `create_test_user.py`: crea tablas y un usuario de prueba usando variables de entorno `TEST_USERNAME`, `TEST_EMAIL`, `TEST_PASSWORD`.

## Buenas prácticas y siguientes pasos sugeridos

- Añadir tests automatizados (pytest) para servicios y endpoints.
- Añadir CI (GitHub Actions) que ejecute lint y tests.
- Externalizar configuración sensible (secret management) en producción.
- Documentar contratos de API más detallados (ej.: ejemplos de peticiones/respuestas).

## Contribuir

1. Haz un fork y crea una rama de feature.
2. Añade tests para tus cambios.
3. Abre un PR describiendo el cambio.

---

Si quieres, puedo:

- Generar documentación adicional (endpoints con ejemplos concretos).
- Añadir un `CONTRIBUTING.md` o `docs/` con secciones separadas.
- Crear archivos de ejemplo `.env.example` y `Makefile` para facilitar arranque.

Dime qué prefieres que haga a continuación.
