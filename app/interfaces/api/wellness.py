from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from datetime import date

from app.infrastructure.database import get_db
from app.infrastructure.security import get_current_active_user
from app.application.services.wellness_service import WellnessService
from app.domain.user import User
from app.application.dto.wellness_dto import (
    DailyLogCreate, DailyLogUpdate, DailyLogResponse,
    ConsistencyScore, RecoveryIndex, MuscleMapEntry, WellnessSummary,
)

router = APIRouter(prefix="/wellness", tags=["wellness"])


# ============ DAILY LOG ============

@router.post("/logs", response_model=DailyLogResponse, status_code=status.HTTP_201_CREATED)
async def upsert_daily_log(
    data: DailyLogCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Crear o actualizar el registro diario (sueño + mood)."""
    service = WellnessService(db)
    return await service.upsert_log(current_user.id, data)


@router.patch("/logs/{log_date}", response_model=DailyLogResponse)
async def update_daily_log(
    log_date: date,
    data: DailyLogUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Actualizar campos específicos de un registro ya existente."""
    service = WellnessService(db)
    log = await service.update_log(current_user.id, log_date, data)
    if not log:
        raise HTTPException(status_code=404, detail="Registro no encontrado")
    return log


@router.get("/logs/today", response_model=Optional[DailyLogResponse])
async def get_today_log(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Obtener el registro de hoy (None si no existe)."""
    service = WellnessService(db)
    return await service.get_log(current_user.id, date.today())


@router.get("/logs", response_model=List[DailyLogResponse])
async def get_logs(
    start: date = Query(...),
    end: date = Query(...),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Obtener registros diarios en un rango de fechas."""
    service = WellnessService(db)
    return await service.get_logs(current_user.id, start, end)


# ============ MÉTRICAS ============

@router.get("/metrics/consistency", response_model=ConsistencyScore)
async def get_consistency_score(
    ref_date: Optional[date] = Query(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Score de consistencia de la semana actual."""
    service = WellnessService(db)
    return await service.get_consistency_score(current_user.id, ref_date)


@router.get("/metrics/recovery", response_model=RecoveryIndex)
async def get_recovery_index(
    ref_date: Optional[date] = Query(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Índice de recuperación basado en descanso, sueño y mood."""
    service = WellnessService(db)
    return await service.get_recovery_index(current_user.id, ref_date)


@router.get("/metrics/muscle-map", response_model=List[MuscleMapEntry])
async def get_muscle_map(
    period_days: int = Query(7, ge=1, le=30),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Mapa muscular acumulado: volumen e intensidad por grupo muscular."""
    service = WellnessService(db)
    return await service.get_muscle_map(current_user.id, period_days)


@router.get("/summary", response_model=WellnessSummary)
async def get_wellness_summary(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Resumen completo: log de hoy + consistencia + recuperación + mapa muscular."""
    service = WellnessService(db)
    return await service.get_summary(current_user.id)
