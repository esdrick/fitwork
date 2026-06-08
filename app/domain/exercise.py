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
