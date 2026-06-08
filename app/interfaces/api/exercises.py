from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List

from app.infrastructure.database import get_db
from app.infrastructure.security import get_current_active_user
from app.application.services.exercise_service import ExerciseService
from app.application.dto.exercise_dto import ExerciseCreate, ExerciseResponse
from app.domain.user import User

router = APIRouter(prefix="/exercises", tags=["exercises"])


@router.get("/", response_model=List[ExerciseResponse])
async def get_exercises(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExerciseService(db)
    return await service.get_all_exercises(current_user.username)


@router.get("/{exercise_id}", response_model=ExerciseResponse)
async def get_exercise(
    exercise_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExerciseService(db)
    exercise = await service.get_exercise_visible_to(exercise_id, current_user.username)
    if not exercise:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found")
    return exercise


@router.post("/", response_model=ExerciseResponse, status_code=status.HTTP_201_CREATED)
async def create_exercise(
    exercise_data: ExerciseCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExerciseService(db)
    return await service.create_exercise(exercise_data, created_by=current_user.username)


@router.put("/{exercise_id}", response_model=ExerciseResponse)
async def update_exercise(
    exercise_id: int,
    exercise_data: ExerciseCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExerciseService(db)
    result = await service.update_exercise(exercise_id, exercise_data, current_user.username)
    if result is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found")
    if result == "system":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No puedes editar ejercicios del sistema")
    if result == "forbidden":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No puedes editar ejercicios de otro usuario")
    return result


@router.delete("/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_exercise(
    exercise_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExerciseService(db)
    result = await service.delete_exercise(exercise_id, current_user.username)
    if result is False:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found")
    if result == "system":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No puedes eliminar ejercicios del sistema")
    if result == "forbidden":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No puedes eliminar ejercicios de otro usuario")
    return None
