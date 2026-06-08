from sqlalchemy import Column, Integer, String, DateTime, Boolean
from datetime import datetime
from app.infrastructure.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, nullable=False, index=True)
    username = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=True)
    age = Column(Integer, nullable=True)
    height_cm = Column(Integer, nullable=True)
    onboarding_completed = Column(Boolean, default=False, server_default='0')
    created_at = Column(DateTime, default=datetime.utcnow)
    is_active = Column(String, default="true")
