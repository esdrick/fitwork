from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from datetime import datetime

from app.infrastructure.database import get_db
from app.infrastructure.security import get_current_active_user
from app.application.services.workout_service import WorkoutService
from app.domain.user import User
from app.application.dto.workout_dto import (
    WorkoutCreate,
    WorkoutResponse,
    WorkoutListResponse
)

router = APIRouter(prefix="/workouts", tags=["workouts"])


def build_workout_list_response(workout):
    total_sets = sum(len(ex.sets) for ex in workout.exercises) if workout.exercises else 0
    return WorkoutListResponse(
        id=workout.id,
        user_id=workout.user_id,
        routine_id=workout.routine_id,
        date=workout.date,
        notes=workout.notes,
        duration_minutes=workout.duration_minutes,
        exercise_count=len(workout.exercises) if workout.exercises else 0,
        total_sets=total_sets,
        exercises=workout.exercises
    )


@router.get("/user/me", response_model=List[WorkoutListResponse])
async def get_my_workouts(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtiene entrenamientos del usuario autenticado, opcionalmente filtrados por rango de fechas."""
    service = WorkoutService(db)
    workouts = await service.get_workouts_by_user(current_user.id, start_date, end_date)
    return [build_workout_list_response(w) for w in workouts]


@router.get("/user/{user_id}", response_model=List[WorkoutListResponse])
async def get_user_workouts(
    user_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Obtiene entrenamientos de un usuario específico (público)."""
    service = WorkoutService(db)
    workouts = await service.get_workouts_by_user(user_id)
    return [build_workout_list_response(w) for w in workouts]


@router.get("/{workout_id}", response_model=WorkoutResponse)
async def get_workout(
    workout_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Obtiene detalle de un entrenamiento."""
    service = WorkoutService(db)
    workout = await service.get_workout_by_id(workout_id)
    if not workout:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout not found"
        )
    return workout


@router.post("/", response_model=WorkoutResponse, status_code=status.HTTP_201_CREATED)
async def create_workout(
    workout_data: WorkoutCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Crea un nuevo entrenamiento para el usuario autenticado."""
    # Usar el username del JWT token
    workout_data.user_id = current_user.id
    
    service = WorkoutService(db)
    workout = await service.create_workout(workout_data)
    return workout


@router.put("/{workout_id}", response_model=WorkoutResponse)
async def update_workout(
    workout_id: int,
    workout_data: WorkoutCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Actualiza un entrenamiento existente (solo el dueño puede modificarlo)."""
    service = WorkoutService(db)
    
    # Verificar ownership
    workout = await service.get_workout_by_id(workout_id)
    if not workout:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout not found"
        )
    
    if workout.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to update this workout"
        )
    
    workout_data.user_id = current_user.id
    updated = await service.update_workout(workout_id, workout_data)
    return updated


@router.delete("/{workout_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_workout(
    workout_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Elimina un entrenamiento (solo el dueño puede eliminarlo)."""
    service = WorkoutService(db)
    
    # Verificar ownership
    workout = await service.get_workout_by_id(workout_id)
    if not workout:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout not found"
        )
    
    if workout.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to delete this workout"
        )
    
    await service.delete_workout(workout_id)
    return None


@router.get("/user/me/stats")
async def get_my_stats(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Estadísticas del usuario autenticado."""
    service = WorkoutService(db)
    stats = await service.get_workout_stats(current_user.id)
    return stats


@router.get("/user/{user_id}/stats")
async def get_user_stats(user_id: str, db: AsyncSession = Depends(get_db)):
    """Estadísticas de un usuario específico (público)."""
    service = WorkoutService(db)
    stats = await service.get_workout_stats(user_id)
    return stats
