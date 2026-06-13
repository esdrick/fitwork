from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from app.infrastructure.database import create_tables, AsyncSessionLocal
from app.infrastructure.seed import seed_system_exercises, seed_system_routine
from app.interfaces.api import exercises, routines, workouts, auth, nutrition, coach, wellness

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await create_tables()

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
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://fitwork-sigma.vercel.app",
        "http://localhost:5173",
        "http://localhost:3000",
    ],
    allow_origin_regex=r"https://fitwork.*\.vercel\.app",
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
app.include_router(wellness.router)


@app.get("/")
async def root():
    return {"message": "Fitness App API"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
