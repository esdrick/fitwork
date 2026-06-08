# FitWork: Tu PWA Personal de Salud y Bienestar

Bienvenido a FitWork, una Progressive Web App (PWA) diseñada para ayudarte a gestionar tu salud, registrar tus entrenamientos y llevar un control de tu nutrición. Este repositorio contiene el backend de la aplicación, construido con FastAPI, SQLAlchemy y una base de datos SQLite.

## 🌟 Características Principales

-   **Autenticación de Usuarios**: Registro y login seguro con JWT.
-   **Gestión de Nutrición**:
    -   Registro de comidas y alimentos consumidos.
    -   Base de datos de alimentos personalizable.
    -   Integración con la API de USDA FoodData Central para buscar e importar alimentos.
    -   Estadísticas nutricionales diarias y semanales.
    -   Definición y seguimiento de objetivos nutricionales (calorías, proteínas, carbohidratos, grasas).
    -   Registro de peso corporal.
-   **Gestión de Entrenamientos**:
    -   Creación y seguimiento de entrenamientos (próximamente).
    -   Registro de ejercicios, series y repeticiones (próximamente).
    -   Estadísticas de entrenamiento (próximamente).
-   **Gestión de Rutinas**:
    -   Creación y personalización de rutinas de ejercicio (próximamente).
    -   Asignación de ejercicios a rutinas (próximamente).
-   **Base de Datos de Ejercicios**:
    -   Gestión de un catálogo de ejercicios (próximamente).

## 🚀 Tecnologías Utilizadas (Backend)

-   **Framework Web**: FastAPI
-   **Base de Datos**: SQLite (con SQLAlchemy y `aiosqlite` para asincronía)
-   **ORM**: SQLAlchemy (versión 2.0 con AsyncSession)
-   **Autenticación**: JSON Web Tokens (JWT) con `python-jose`
-   **Hashing de Contraseñas**: `passlib[bcrypt]` (implementado para mayor seguridad)
-   **Validación de Datos**: Pydantic
-   **Cliente HTTP Asíncrono**: `aiohttp` (para integración con USDA API)
-   **Gestión de Entorno**: `python-dotenv`

## ⚙️ Requisitos

-   Python 3.9+
-   `pip` (gestor de paquetes de Python)
-   `venv` (módulo de entorno virtual de Python)

## 🛠️ Configuración y Ejecución

### Opción A: Usando Docker (Recomendado)

Si tienes Docker instalado, solo necesitas ejecutar:

```bash
docker compose up -d --build
```

Esto se encargará de:
1. Construir la imagen del backend.
2. Construir la imagen del frontend.
3. Instalar todas las dependencias necesarias.
4. Iniciar la API en `http://localhost:8000`.
5. Iniciar el frontend en `http://localhost:3000`.

Puedes abrir:

- Frontend: `http://localhost:3000`
- API / Swagger: `http://localhost:8000/docs`

### Opción B: Ejecución Manual
Sigue estos pasos para configurar y ejecutar el backend de FitWork en tu máquina local:

### 1. Clonar el Repositorio

```bash
git clone https://github.com/tu-usuario/FitWork.git
cd FitWork
```

### 2. Crear y Activar un Entorno Virtual

Es una buena práctica usar entornos virtuales para aislar las dependencias del proyecto.

```bash
python -m venv venv
```

**En Windows:**
```bash
.\venv\Scripts\activate
```

**En macOS/Linux:**
```bash
source venv/bin/activate
```

### 3. Instalar Dependencias

Crea un archivo `requirements.txt` en la raíz de tu proyecto con el siguiente contenido:

```
fastapi==0.104.1
uvicorn[standard]==0.24.0.post1
sqlalchemy==2.0.23
aiosqlite==0.19.0
python-jose[cryptography]==3.3.0
passlib==1.7.4 # Para bcrypt/argon2 si decides usarlo
python-dotenv==1.0.0
aiohttp==3.9.1
pydantic==2.5.2
```

Luego, instala las dependencias:

```bash
pip install -r requirements.txt
```

### 4. Configurar Variables de Entorno

Crea un archivo `.env` en la raíz de tu proyecto con el siguiente contenido:

```dotenv
SECRET_KEY="tu_clave_secreta_super_segura_cambiar_en_produccion"
USDA_API_KEY="tu_api_key_de_usda" # Obtén una en https://fdc.nal.usda.gov/api-key-signup.html
```

**Importante**:
-   `SECRET_KEY`: Genera una clave secreta fuerte y única para la firma de tus JWTs. Puedes usar `secrets.token_urlsafe(32)` en Python para generar una.
-   `USDA_API_KEY`: Regístrate en el sitio web de USDA FoodData Central para obtener tu clave API.

### 5. Inicializar la Base de Datos y Sembrar Datos (Opcional)

La base de datos se creará automáticamente al iniciar la aplicación si no existe. Sin embargo, para sembrar los alimentos por defecto, puedes ejecutar un script o modificar tu `main.py` para que lo haga al inicio.

**Opción 1: Ejecutar manualmente (recomendado para desarrollo)**

Puedes crear un script simple `seed_db.py` en la raíz de tu proyecto:

```python
# seed_db.py
import asyncio
from app.infrastructure.database import create_tables, get_db, AsyncSessionLocal
from app.application.services.nutrition_service import NutritionService

async def seed_data():
    print("Creando tablas de la base de datos...")
    await create_tables()
    print("Tablas creadas.")

    async with AsyncSessionLocal() as db:
        nutrition_service = NutritionService(db)
        print("Sembrando alimentos por defecto...")
        await nutrition_service.seed_default_foods()
        print("Alimentos por defecto sembrados.")

if __name__ == "__main__":
    asyncio.run(seed_data())
```

Luego, ejecuta:

```bash
python seed_db.py
```

### 6. Ejecutar la Aplicación

Una vez que las dependencias estén instaladas y las variables de entorno configuradas, puedes iniciar el servidor FastAPI:

```bash
source .venv/bin/activate
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Esto iniciará el servidor en `http://0.0.0.0:8000`. El flag `--reload` es útil para el desarrollo, ya que reinicia el servidor automáticamente cuando detecta cambios en el código.

### 7. Ejecutar el Frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

El frontend se abre en `http://localhost:3000` y usa el proxy de Vite para llamar al backend en `/api`.

### 8. Acceder a la Documentación de la API

Una vez que el servidor esté corriendo, puedes acceder a la documentación interactiva de la API (Swagger UI) en:

`http://localhost:8000/docs`

O a la documentación alternativa (ReDoc) en:

`http://localhost:8000/redoc`

## 🔑 Autenticación

Para interactuar con los endpoints protegidos, primero debes registrarte (`/auth/register`) y luego iniciar sesión (`/auth/login`) para obtener un `access_token`. Este token debe ser incluido en el header `Authorization` de tus peticiones, con el formato `Bearer <your_token>`.

## 💡 Próximos Pasos (Frontend PWA)

Este backend está diseñado para ser consumido por un frontend PWA. Asegúrate de implementar:
-   Manejo de tokens JWT en el cliente.
-   Mecanismos de caché (Service Workers, IndexedDB) para una experiencia offline robusta.
-   Diseño responsivo y manifiesto web para la instalación como PWA.

---

¡Esperamos que disfrutes construyendo tu PWA de salud con FitWork!
