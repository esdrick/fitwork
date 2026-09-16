from sqlalchemy import Column, Integer, String, Text, DateTime
from datetime import datetime
from app.infrastructure.database import Base


class CoachConversation(Base):
    __tablename__ = "coach_conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, nullable=False, index=True)
    title = Column(String, nullable=False, default="Nueva conversación")
    messages = Column(Text, nullable=False, default="[]")  # Almacena el array de mensajes en JSON
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
