from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy import text
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./fitness.db")

_is_postgres = DATABASE_URL.startswith("postgresql")
engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    connect_args={"ssl": "require"} if _is_postgres else {},
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

Base = declarative_base()


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def create_tables():
    # Importar los modelos para registrarlos en Base.metadata antes de crear las tablas
    import app.domain.user  # noqa: F401
    import app.domain.exercise  # noqa: F401
    import app.domain.routine  # noqa: F401
    import app.domain.workout  # noqa: F401
    import app.domain.nutrition  # noqa: F401
    import app.domain.wellness  # noqa: F401
    import app.domain.coach  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

        if _is_postgres:
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS active_routine_id INTEGER"))
            await conn.execute(text("ALTER TABLE exercises ADD COLUMN IF NOT EXISTS exercise_type VARCHAR DEFAULT 'strength'"))
            await conn.execute(text("ALTER TABLE exercises ADD COLUMN IF NOT EXISTS metric_type VARCHAR DEFAULT 'reps_weight'"))
            await conn.execute(text("ALTER TABLE exercises ADD COLUMN IF NOT EXISTS gif_url VARCHAR"))
            await conn.execute(text("ALTER TABLE sets ADD COLUMN IF NOT EXISTS duration_seconds INTEGER"))
            await conn.execute(text("ALTER TABLE sets ADD COLUMN IF NOT EXISTS distance_meters FLOAT"))
            await conn.execute(text("ALTER TABLE sets ADD COLUMN IF NOT EXISTS calories INTEGER"))
            await conn.execute(text("ALTER TABLE sets ADD COLUMN IF NOT EXISTS rest_seconds INTEGER"))
            await conn.execute(text("ALTER TABLE sets ADD COLUMN IF NOT EXISTS rounds INTEGER"))
        else:
            # SQLite safe column addition
            columns_to_add = [
                ("exercises", "exercise_type", "TEXT DEFAULT 'strength'"),
                ("exercises", "metric_type", "TEXT DEFAULT 'reps_weight'"),
                ("exercises", "gif_url", "TEXT"),
                ("sets", "duration_seconds", "INTEGER"),
                ("sets", "distance_meters", "REAL"),
                ("sets", "calories", "INTEGER"),
                ("sets", "rest_seconds", "INTEGER"),
                ("sets", "rounds", "INTEGER")
            ]
            for table, col, col_type in columns_to_add:
                try:
                    res = await conn.execute(text(f"PRAGMA table_info({table})"))
                    existing_cols = [row[1] for row in res.fetchall()]
                    if col not in existing_cols:
                        await conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {col_type}"))
                except Exception as e:
                    print(f"Error checking/adding column {col} to {table}: {e}")

