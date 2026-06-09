from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List

from app.infrastructure.database import get_db
from typing import Optional
from app.infrastructure.security import get_current_active_user, get_optional_user
from app.application.services.routine_service import RoutineService
from app.domain.user import User
from app.application.dto.routine_dto import (
    RoutineCreate,
    RoutineUpdate,
    RoutineResponse,
    RoutineListResponse
)

router = APIRouter(prefix="/routines", tags=["routines"])


def build_routine_list_response(routine):
    return RoutineListResponse(
        id=routine.id,
        user_id=routine.user_id,
        name=routine.name,
        day_of_week=routine.day_of_week,
        description=routine.description,
        exercise_count=len(routine.exercises)
    )


@router.get("/user/me", response_model=List[RoutineResponse])
async def get_my_routines(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtiene todas las rutinas del usuario autenticado."""
    service = RoutineService(db)
    routines = await service.get_routines_by_user(current_user.id)
    return routines


@router.get("/user/{user_id}", response_model=List[RoutineResponse])
async def get_user_routines(
    user_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtiene rutinas de un usuario. Si es el propio usuario devuelve todas; si es otro, solo las públicas."""
    service = RoutineService(db)
    if user_id == current_user.id:
        return await service.get_routines_by_user(user_id)
    return await service.get_public_routines_by_user(user_id)


@router.get("/public", response_model=List[RoutineResponse])
async def get_public_routines(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtiene todas las rutinas públicas de otros usuarios."""
    service = RoutineService(db)
    routines = await service.get_public_routines()
    user_ids = list({r.user_id for r in routines})
    usernames = await service.get_usernames_for_ids(user_ids)
    result = []
    for r in routines:
        resp = RoutineResponse.model_validate(r)
        resp.creator_username = usernames.get(r.user_id)
        result.append(resp)
    return result


@router.post("/{routine_id}/save", response_model=RoutineResponse, status_code=status.HTTP_200_OK)
async def save_community_routine(
    routine_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Guarda o sincroniza una rutina pública en la biblioteca del usuario."""
    service = RoutineService(db)
    source = await service.get_routine_by_id(routine_id)
    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Routine not found")
    if not source.is_public and source.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Esta rutina es privada")

    existing = await service.find_saved_copy(current_user.id, routine_id)

    if existing is None:
        return await service.copy_routine(source, current_user.id)

    # Ya existe — sincronizar solo si el original cambió después de la última sync
    source_updated = source.updated_at
    last_synced = existing.source_synced_at
    if source_updated and last_synced and source_updated <= last_synced:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Tu copia ya está al día")

    return await service.sync_routine(existing, source)


@router.get("/{routine_id}", response_model=RoutineResponse)
async def get_routine(
    routine_id: int,
    current_user: Optional[User] = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db)
):
    service = RoutineService(db)
    routine = await service.get_routine_by_id(routine_id)
    if not routine:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Routine not found")

    is_owner = current_user and routine.user_id == current_user.id
    if not is_owner and not routine.is_public and not routine.is_system:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Esta rutina es privada")

    usernames = await service.get_usernames_for_ids([routine.user_id])
    resp = RoutineResponse.model_validate(routine)
    resp.creator_username = usernames.get(routine.user_id)
    return resp


@router.post("/", response_model=RoutineResponse, status_code=status.HTTP_201_CREATED)
async def create_routine(
    routine_data: RoutineCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Crea una nueva rutina para el usuario autenticado."""
    # Usar el username del JWT token
    routine_data.user_id = current_user.id
    
    service = RoutineService(db)
    routine = await service.create_routine(routine_data)
    return routine


@router.put("/{routine_id}", response_model=RoutineResponse)
async def update_routine(
    routine_id: int,
    routine_data: RoutineUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Actualiza una rutina (solo el dueño puede modificarla)."""
    service = RoutineService(db)
    
    # Verificar ownership
    routine = await service.get_routine_by_id(routine_id)
    if not routine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Routine not found"
        )
    
    if routine.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to update this routine"
        )

    if routine.source_routine_id is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Las rutinas descargadas de la comunidad no se pueden editar"
        )

    result = await service.update_routine(routine_id, routine_data)
    if result == "system":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No puedes editar rutinas del sistema")
    return result


@router.delete("/{routine_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_routine(
    routine_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Elimina una rutina (solo el dueño puede eliminarla)."""
    service = RoutineService(db)
    
    # Verificar ownership
    routine = await service.get_routine_by_id(routine_id)
    if not routine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Routine not found"
        )
    
    if routine.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to delete this routine"
        )
    
    result = await service.delete_routine(routine_id)
    if result == "system":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No puedes eliminar rutinas del sistema")
    return None


@router.post("/{routine_id}/exercises/{exercise_id}", response_model=RoutineResponse)
async def add_exercise_to_routine(
    routine_id: int,
    exercise_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Agrega un ejercicio a una rutina (solo el dueño puede modificarla)."""
    from app.application.services.exercise_service import ExerciseService

    service = RoutineService(db)

    routine = await service.get_routine_by_id(routine_id)
    if not routine:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Routine not found")

    if routine.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this routine")

    # Verificar que el ejercicio sea visible para este usuario
    exercise = await ExerciseService(db).get_exercise_visible_to(exercise_id, current_user.id)
    if not exercise:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found")

    routine = await service.add_exercise_to_routine(routine_id, exercise_id)
    return routine


@router.delete("/{routine_id}/exercises/{exercise_id}", response_model=RoutineResponse)
async def remove_exercise_from_routine(
    routine_id: int,
    exercise_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Elimina un ejercicio de una rutina (solo el dueño puede modificarla)."""
    service = RoutineService(db)
    
    # Verificar ownership
    routine = await service.get_routine_by_id(routine_id)
    if not routine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Routine not found"
        )
    
    if routine.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to modify this routine"
        )
    
    routine = await service.remove_exercise_from_routine(routine_id, exercise_id)
    return routine
