from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from app.infrastructure.database import create_tables, AsyncSessionLocal, engine
from app.infrastructure.seed import seed_system_exercises, seed_system_routine
from app.interfaces.api import exercises, routines, workouts, auth, nutrition, coach

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await create_tables()

    # Safe migrations for existing DBs
    for migration in [
        "ALTER TABLE exercises ADD COLUMN is_system BOOLEAN NOT NULL DEFAULT 0",
        "ALTER TABLE routines ADD COLUMN is_system BOOLEAN NOT NULL DEFAULT 0",
        "ALTER TABLE routines ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT 0",
        "ALTER TABLE routines ADD COLUMN source_routine_id INTEGER",
        "ALTER TABLE routines ADD COLUMN updated_at DATETIME",
        "ALTER TABLE routines ADD COLUMN source_synced_at DATETIME",
        "ALTER TABLE users ADD COLUMN age INTEGER",
        "ALTER TABLE users ADD COLUMN height_cm INTEGER",
        "ALTER TABLE users ADD COLUMN onboarding_completed BOOLEAN NOT NULL DEFAULT 0",
    ]:
        try:
            async with engine.begin() as conn:
                await conn.exec_driver_sql(migration)
        except Exception:
            pass  # Column already exists

    async with AsyncSessionLocal() as db:
        try:
            await seed_system_exercises(db)
            await seed_system_routine(db)
        except Exception as e:
            logger.warning("Seed failed (non-fatal): %s", e)

    yield


app = FastAPI(
    title="Fitness App API",
    description="API para gestión de entrenamientos fitness",
    version="0.1.0",
    lifespan=lifespan
)

# Configurar CORS para permitir requests del frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],  # Frontend URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(exercises.router)
app.include_router(routines.router)
app.include_router(workouts.router)
app.include_router(auth.router)
app.include_router(nutrition.router)
app.include_router(coach.router)


@app.get("/")
async def root():
    return {"message": "Fitness App API - Swagger UI en /docs"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
