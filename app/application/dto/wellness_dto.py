from pydantic import BaseModel, field_validator
from typing import Optional, List
from datetime import date, datetime


# ============ DAILY LOG DTOs ============

class DailyLogCreate(BaseModel):
    date: date
    sleep_hours: Optional[float] = None
    sleep_start: Optional[str] = None   # "HH:MM"
    sleep_end: Optional[str] = None     # "HH:MM"
    mood: Optional[int] = None          # 1-5
    notes: Optional[str] = None

    @field_validator("mood")
    @classmethod
    def mood_range(cls, v):
        if v is not None and not (1 <= v <= 5):
            raise ValueError("mood debe estar entre 1 y 5")
        return v

    @field_validator("sleep_hours")
    @classmethod
    def sleep_range(cls, v):
        if v is not None and not (0 < v <= 24):
            raise ValueError("sleep_hours debe estar entre 0 y 24")
        return v


class DailyLogUpdate(BaseModel):
    sleep_hours: Optional[float] = None
    sleep_start: Optional[str] = None
    sleep_end: Optional[str] = None
    mood: Optional[int] = None
    notes: Optional[str] = None

    @field_validator("mood")
    @classmethod
    def mood_range(cls, v):
        if v is not None and not (1 <= v <= 5):
            raise ValueError("mood debe estar entre 1 y 5")
        return v


class DailyLogResponse(BaseModel):
    id: int
    date: date
    sleep_hours: Optional[float] = None
    sleep_start: Optional[str] = None
    sleep_end: Optional[str] = None
    mood: Optional[int] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ============ MÉTRICAS DTOs ============

class ConsistencyScore(BaseModel):
    week_start: date
    week_end: date
    score: float                    # 0-100
    workouts_this_week: int
    avg_rpe: Optional[float]
    unique_muscle_groups: int
    breakdown: dict                 # {frequency, intensity, variety} cada uno 0-100


class RecoveryIndex(BaseModel):
    date: date
    index: float                    # 0-100
    rest_days_last_7: int
    avg_sleep_hours: Optional[float]
    avg_mood: Optional[float]
    weekly_volume_kg: float
    status: str                     # "óptimo", "moderado", "riesgo"
    breakdown: dict                 # {rest, sleep, mood} cada uno 0-100
    consecutive_training_days: int
    tip: str


class MuscleMapEntry(BaseModel):
    muscle_group: str
    sets_count: int
    volume_kg: float
    intensity: str                  # "baja", "media", "alta"


class WellnessSummary(BaseModel):
    today_log: Optional[DailyLogResponse]
    consistency: ConsistencyScore
    recovery: RecoveryIndex
    muscle_map: List[MuscleMapEntry]
