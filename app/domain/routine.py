from sqlalchemy import Column, Integer, String, ForeignKey, Table, Boolean, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.infrastructure.database import Base


# Tabla intermedia para relación many-to-many
routine_exercise = Table(
    'routine_exercises',
    Base.metadata,
    Column('routine_id', Integer, ForeignKey('routines.id'), primary_key=True),
    Column('exercise_id', Integer, ForeignKey('exercises.id'), primary_key=True),
    Column('order', Integer, default=0)
)


class Routine(Base):
    __tablename__ = "routines"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    day_of_week = Column(String, nullable=False)
    description = Column(String, nullable=True)
    is_system = Column(Boolean, default=False, nullable=False, server_default="0")
    is_public = Column(Boolean, default=False, nullable=False, server_default="0")
    source_routine_id = Column(Integer, nullable=True)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=True)
    source_synced_at = Column(DateTime, nullable=True)

    # Relación many-to-many con exercises
    exercises = relationship(
        "Exercise",
        secondary=routine_exercise,
        lazy="selectin"
    )
