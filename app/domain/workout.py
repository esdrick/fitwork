from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Float
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.infrastructure.database import Base


class Set(Base):
    __tablename__ = "sets"

    id = Column(Integer, primary_key=True, index=True)
    workout_exercise_id = Column(Integer, ForeignKey("workout_exercises.id"), nullable=False)
    reps = Column(Integer, nullable=False)
    weight = Column(Float, nullable=False)  # en kg
    rpe = Column(Integer, nullable=True)  # Rate of Perceived Exertion 1-10
    notes = Column(String, nullable=True)


class WorkoutExercise(Base):
    __tablename__ = "workout_exercises"

    id = Column(Integer, primary_key=True, index=True)
    workout_id = Column(Integer, ForeignKey("workouts.id"), nullable=False)
    exercise_id = Column(Integer, ForeignKey("exercises.id"), nullable=False)
    order = Column(Integer, default=0)

    # Relaciones
    workout = relationship("Workout", back_populates="exercises")
    exercise = relationship("Exercise")
    sets = relationship("Set", cascade="all, delete-orphan", lazy="selectin")


class Workout(Base):
    __tablename__ = "workouts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, nullable=False, index=True)
    routine_id = Column(Integer, ForeignKey("routines.id"), nullable=True)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    notes = Column(String, nullable=True)
    duration_minutes = Column(Integer, nullable=True)

    # Relaciones
    exercises = relationship(
        "WorkoutExercise",
        back_populates="workout",
        cascade="all, delete-orphan",
        lazy="selectin"
    )
    routine = relationship("Routine")
