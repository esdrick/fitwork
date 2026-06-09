from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
from app.application.dto.exercise_dto import ExerciseResponse


class RoutineExerciseCreate(BaseModel):
    exercise_id: int
    order: int = 0


class RoutineCreate(BaseModel):
    user_id: Optional[str] = None  # Se asigna desde el header X-User-ID
    name: str
    day_of_week: str
    description: Optional[str] = None
    exercise_ids: List[int] = []
    is_public: bool = False


class RoutineUpdate(BaseModel):
    name: Optional[str] = None
    day_of_week: Optional[str] = None
    description: Optional[str] = None
    exercise_ids: Optional[List[int]] = None
    is_public: Optional[bool] = None


class RoutineResponse(BaseModel):
    id: int
    user_id: str
    creator_username: Optional[str] = None
    name: str
    day_of_week: str
    description: Optional[str] = None
    exercises: List[ExerciseResponse] = []
    is_system: bool = False
    is_public: bool = False
    source_routine_id: Optional[int] = None
    updated_at: Optional[datetime] = None
    source_synced_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class RoutineListResponse(BaseModel):
    id: int
    user_id: str
    name: str
    day_of_week: str
    description: Optional[str] = None
    exercise_count: int = 0
    is_system: bool = False
    is_public: bool = False

    class Config:
        from_attributes = True
