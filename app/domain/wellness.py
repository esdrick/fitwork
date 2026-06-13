from sqlalchemy import Column, Integer, String, Float, Date, DateTime, UniqueConstraint
from datetime import datetime
from app.infrastructure.database import Base


class DailyLog(Base):
    __tablename__ = "daily_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, nullable=False, index=True)
    date = Column(Date, nullable=False)

    # Sueño
    sleep_hours = Column(Float, nullable=True)       # ej. 7.5
    sleep_start = Column(String, nullable=True)      # ej. "23:00"
    sleep_end = Column(String, nullable=True)        # ej. "06:30"

    # Bienestar general
    mood = Column(Integer, nullable=True)            # 1-5

    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint("user_id", "date", name="uq_daily_log_user_date"),
    )
