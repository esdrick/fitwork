from pydantic import BaseModel
from typing import Optional


class ExerciseCreate(BaseModel):
    name: str
    muscle_group: str
    description: Optional[str] = None
    youtube_video_id: Optional[str] = None
    exercise_type: Optional[str] = "strength"
    metric_type: Optional[str] = "reps_weight"
    gif_url: Optional[str] = None


class ExerciseResponse(BaseModel):
    id: int
    name: str
    muscle_group: str
    description: Optional[str] = None
    youtube_video_id: Optional[str] = None
    gif_url: Optional[str] = None
    created_by: Optional[str] = None
    is_system: bool = False
    exercise_type: str = "strength"
    metric_type: str = "reps_weight"

    class Config:
        from_attributes = True

