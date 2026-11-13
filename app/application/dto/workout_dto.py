from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
from app.application.dto.exercise_dto import ExerciseResponse


class SetCreate(BaseModel):
    reps: Optional[int] = None
    weight: Optional[float] = None
    duration_seconds: Optional[int] = None
    distance_meters: Optional[float] = None
    calories: Optional[int] = None
    rest_seconds: Optional[int] = None
    rounds: Optional[int] = None
    rpe: Optional[int] = None
    notes: Optional[str] = None


class SetResponse(BaseModel):
    id: int
    reps: Optional[int] = None
    weight: Optional[float] = None
    duration_seconds: Optional[int] = None
    distance_meters: Optional[float] = None
    calories: Optional[int] = None
    rest_seconds: Optional[int] = None
    rounds: Optional[int] = None
    rpe: Optional[int] = None
    notes: Optional[str] = None

    class Config:
        from_attributes = True



class WorkoutExerciseCreate(BaseModel):
    exercise_id: int
    order: int = 0
    sets: List[SetCreate]


class WorkoutExerciseResponse(BaseModel):
    id: int
    exercise_id: Optional[int] = None
    exercise: Optional[ExerciseResponse] = None
    order: int
    sets: List[SetResponse]

    class Config:
        from_attributes = True


class WorkoutCreate(BaseModel):
    user_id: Optional[str] = None  # Se asigna desde el header X-User-ID
    routine_id: Optional[int] = None
    date: Optional[datetime] = None
    notes: Optional[str] = None
    duration_minutes: Optional[int] = None
    exercises: Optional[List[WorkoutExerciseCreate]] = None


class WorkoutResponse(BaseModel):
    id: int
    user_id: str
    routine_id: Optional[int] = None
    date: datetime
    notes: Optional[str] = None
    duration_minutes: Optional[int] = None
    exercises: List[WorkoutExerciseResponse]

    class Config:
        from_attributes = True


class WorkoutListResponse(BaseModel):
    id: int
    user_id: str
    routine_id: Optional[int] = None
    date: datetime
    notes: Optional[str] = None
    duration_minutes: Optional[int] = None
    exercise_count: int
    total_sets: int
    exercises: Optional[List[WorkoutExerciseResponse]] = None

    class Config:
        from_attributes = True
