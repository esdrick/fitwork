from sqlalchemy import Column, Integer, String, Boolean
from app.infrastructure.database import Base


class Exercise(Base):
    __tablename__ = "exercises"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    muscle_group = Column(String, nullable=False)
    description = Column(String, nullable=True)
    youtube_video_id = Column(String, nullable=True)
    created_by = Column(String, nullable=True)
    is_system = Column(Boolean, default=False, nullable=False, server_default="0")
    exercise_type = Column(String, default="strength", nullable=False, server_default="strength")
    metric_type = Column(String, default="reps_weight", nullable=False, server_default="reps_weight")
    gif_url = Column(String, nullable=True)

