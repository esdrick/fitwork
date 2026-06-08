from pydantic import BaseModel
from typing import Optional


class ExerciseCreate(BaseModel):
    name: str
    muscle_group: str
    description: Optional[str] = None
    youtube_video_id: Optional[str] = None


class ExerciseResponse(BaseModel):
    id: int
    name: str
    muscle_group: str
    description: Optional[str] = None
    youtube_video_id: Optional[str] = None
    created_by: Optional[str] = None
    is_system: bool = False

    class Config:
        from_attributes = True
