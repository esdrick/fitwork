import logging
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional, Any, Dict
from datetime import date, timedelta

logger = logging.getLogger(__name__)

from app.infrastructure.database import get_db
from app.infrastructure.security import get_current_active_user
from app.application.services.nutrition_service import NutritionService
from app.infrastructure.external.usda_api import USDAApiClient, search_usda_foods
from app.domain.user import User
from app.application.dto.nutrition_dto import (
    FoodCreate, FoodResponse,
    MealCreate, MealResponse,
    BodyWeightCreate, BodyWeightResponse,
    DailyNutritionStats, WeeklyNutritionStats,
    NutritionGoalsCreate, NutritionGoalsResponse, NutritionGoalsWithProgress,
    NutritionPlanCreate, NutritionPlanResponse, LogPlanTodayRequest
)

from pydantic import BaseModel

router = APIRouter(prefix="/nutrition", tags=["nutrition"])


# ============ FOOD ENDPOINTS ============

@router.get("/foods", response_model=List[FoodResponse])
async def get_foods(
    category: Optional[str] = None,
    search: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """Obtener lista de alimentos base"""
    service = NutritionService(db)
    foods = await service.get_all_foods(category=category, search=search)
    return foods


@router.post("/foods", response_model=FoodResponse, status_code=status.HTTP_201_CREATED)
async def create_food(
    food_data: FoodCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Crear un nuevo alimento personalizado"""
    service = NutritionService(db)
    food = await service.create_food(food_data)
    return food


# ============ MEAL ENDPOINTS ============

@router.post("/meals", response_model=MealResponse, status_code=status.HTTP_201_CREATED)
async def create_meal(
    meal_data: MealCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Registrar una nueva comida"""
    service = NutritionService(db)
    meal = await service.create_meal(current_user.id, meal_data)
    return meal


@router.get("/meals", response_model=List[MealResponse])
async def get_my_meals(
    date: Optional[date] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener comidas del usuario autenticado"""
    service = NutritionService(db)
    
    # Si se especifica una fecha, buscar solo esa fecha
    if date:
        meals = await service.get_meals_by_date(current_user.id, date)
    # Si se especifica rango, usar el rango
    elif start_date and end_date:
        meals = await service.get_meals_by_date_range(current_user.id, start_date, end_date)
    # Por defecto, últimos 7 días
    else:
        end = date.today()
        start = end - timedelta(days=6)
        meals = await service.get_meals_by_date_range(current_user.id, start, end)
    
    return meals


@router.delete("/meals/{meal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_meal(
    meal_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Eliminar una comida"""
    service = NutritionService(db)
    deleted = await service.delete_meal(meal_id, current_user.id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Comida no encontrada")
    return None


# ============ BODY WEIGHT ENDPOINTS ============

@router.post("/weight", response_model=BodyWeightResponse, status_code=status.HTTP_201_CREATED)
async def register_weight(
    weight_data: BodyWeightCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Registrar peso corporal"""
    service = NutritionService(db)
    weight = await service.create_body_weight(current_user.id, weight_data)
    return weight


@router.delete("/weight/{weight_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_weight(
    weight_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    service = NutritionService(db)
    deleted = await service.delete_body_weight(weight_id, current_user.id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Registro no encontrado")
    return None


@router.get("/weight", response_model=List[BodyWeightResponse])
async def get_my_weights(
    days: int = Query(default=30, ge=1, le=365),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener historial de peso corporal"""
    service = NutritionService(db)
    end_date = date.today()
    start_date = end_date - timedelta(days=days)
    weights = await service.get_body_weights(current_user.id, start_date, end_date)
    return weights


# ============ STATS ENDPOINTS ============

@router.get("/stats/daily", response_model=DailyNutritionStats)
async def get_daily_stats(
    target_date: Optional[date] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener estadísticas nutricionales del día"""
    service = NutritionService(db)
    if not target_date:
        target_date = date.today()
    stats = await service.get_daily_nutrition_stats(current_user.id, target_date)
    return stats


@router.get("/stats/weekly", response_model=WeeklyNutritionStats)
async def get_weekly_stats(
    week_start: Optional[date] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener estadísticas nutricionales de la semana"""
    service = NutritionService(db)
    if not week_start:
        # Calcular inicio de semana (lunes)
        today = date.today()
        week_start = today - timedelta(days=today.weekday())
    
    stats = await service.get_weekly_nutrition_stats(current_user.id, week_start)
    return stats


# ============ USDA INTEGRATION ENDPOINTS ============

class USDAFoodResponse(BaseModel):
    """Respuesta simplificada de alimento de USDA"""
    fdc_id: int
    name: str
    calories_per_100g: float
    protein_per_100g: float = 0
    carbs_per_100g: float = 0
    fat_per_100g: float = 0
    serving_size: Optional[float] = None
    serving_unit: Optional[str] = "g"
    brand: Optional[str] = None
    category: Optional[str] = None
    data_type: str = "Foundation"


@router.get("/foods/usda/search", response_model=List[USDAFoodResponse])
async def search_usda(
    query: str = Query(..., min_length=2, description="Término de búsqueda"),
    page_size: int = Query(default=10, ge=1, le=25),
    current_user: User = Depends(get_current_active_user),
):
    """
    Busca alimentos en la base de datos de USDA FoodData Central.
    
    - Busca en 600,000+ alimentos oficiales
    - Incluye marcas comerciales y alimentos básicos
    - Timeout de 3 segundos (si falla, usar búsqueda local)
    """
    try:
        usda_results = await search_usda_foods(query, page_size)
        
        return [
            USDAFoodResponse(
                fdc_id=food.fdc_id,
                name=food.name,
                calories_per_100g=food.calories_per_100g,
                protein_per_100g=food.protein_per_100g,
                carbs_per_100g=food.carbs_per_100g,
                fat_per_100g=food.fat_per_100g,
                serving_size=food.serving_size,
                serving_unit=food.serving_unit,
                brand=food.brand,
                category=food.category,
                data_type=food.data_type
            )
            for food in usda_results
        ]
    except Exception as e:
        # Si falla USDA, devolver array vacío
        # El frontend debería fallback a búsqueda local
        return []


@router.post("/foods/usda/import", response_model=FoodResponse)
async def import_usda_food(
    usda_food: USDAFoodResponse,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Importa un alimento de USDA a la base de datos local.
    
    Útil para agregar alimentos que el usuario consume frecuentemente
    pero no están en nuestra base predefinida.
    """
    service = NutritionService(db)
    
    # Crear el alimento en nuestra base
    food_data = FoodCreate(
        name=f"{usda_food.name}{f' ({usda_food.brand})' if usda_food.brand else ''}",
        calories_per_100g=usda_food.calories_per_100g,
        protein_per_100g=usda_food.protein_per_100g,
        carbs_per_100g=usda_food.carbs_per_100g,
        fat_per_100g=usda_food.fat_per_100g,
        serving_unit=usda_food.serving_unit or "g",
        category=usda_food.category
    )
    
    food = await service.create_food(food_data)
    return food


@router.get("/foods/search", response_model=Dict[str, Any])
async def search_foods_hybrid(
    query: str = Query(..., min_length=2),
    include_usda: bool = Query(default=True, description="Incluir búsqueda en USDA"),
    page_size: int = Query(default=10, ge=1, le=25),
    db: AsyncSession = Depends(get_db)
):
    """
    Búsqueda híbrida: local primero, USDA como complemento.
    
    Returns:
        {
            "local": [...],      # Alimentos de nuestra base
            "usda": [...],       # Alimentos de USDA (si include_usda=True)
            "usda_available": bool  # Si USDA respondió correctamente
        }
    """
    service = NutritionService(db)
    
    # 1. Buscar en base local (siempre)
    local_results = await service.get_all_foods(search=query)
    
    # Convertir resultados SQLAlchemy a diccionarios
    local_data = [
        {
            "id": food.id,
            "name": food.name,
            "calories_per_100g": food.calories_per_100g,
            "protein_per_100g": food.protein_per_100g,
            "carbs_per_100g": food.carbs_per_100g,
            "fat_per_100g": food.fat_per_100g,
            "serving_unit": food.serving_unit,
            "category": food.category
        }
        for food in local_results
    ]
    
    response = {
        "local": local_data,
        "usda": [],
        "usda_available": False
    }
    
    # 2. Si se solicita, buscar en USDA (con timeout)
    if include_usda:
        try:
            usda_results = await search_usda_foods(query, page_size)
            response["usda"] = [
                {
                    "fdc_id": food.fdc_id,
                    "name": food.name,
                    "calories_per_100g": food.calories_per_100g,
                    "protein_per_100g": food.protein_per_100g,
                    "carbs_per_100g": food.carbs_per_100g,
                    "fat_per_100g": food.fat_per_100g,
                    "category": food.category,
                    "brand": food.brand,
                    "data_type": food.data_type
                }
                for food in usda_results
            ]
            response["usda_available"] = True
        except Exception as e:
            logger.warning(f"USDA search failed: {e}")
    
    return response


# ============ NUTRITION GOALS ENDPOINTS ============

@router.get("/goals", response_model=NutritionGoalsResponse)
async def get_my_goals(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener mis objetivos nutricionales diarios"""
    service = NutritionService(db)
    goals = await service.get_or_create_goals(current_user.id)
    return goals


@router.put("/goals", response_model=NutritionGoalsResponse)
async def update_my_goals(
    goals_data: NutritionGoalsCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Actualizar mis objetivos nutricionales"""
    service = NutritionService(db)
    goals = await service.update_goals(current_user.id, goals_data)
    return goals


@router.get("/goals/progress", response_model=NutritionGoalsWithProgress)
async def get_goals_progress(
    target_date: Optional[date] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener objetivos con progreso del día"""
    service = NutritionService(db)
    if not target_date:
        target_date = date.today()
    
    result = await service.get_goals_with_progress(current_user.id, target_date)
    return result


# ============ NUTRITION PLANS ENDPOINTS ============

@router.get("/plans", response_model=List[NutritionPlanResponse])
async def get_my_nutrition_plans(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener todos los planes de alimentación del usuario"""
    import json
    service = NutritionService(db)
    plans = await service.get_user_nutrition_plans(current_user.id)
    # Parse json blob for response model
    res = []
    for p in plans:
        m_data = {}
        if p.meals_by_day:
            try:
                m_data = json.loads(p.meals_by_day)
            except Exception:
                m_data = {}
        res.append(
            NutritionPlanResponse(
                id=p.id,
                user_id=p.user_id,
                name=p.name,
                description=p.description,
                plan_type=p.plan_type or "days_split",
                target_calories=p.target_calories or 2000,
                target_protein_g=p.target_protein_g or 150,
                target_carbs_g=p.target_carbs_g or 200,
                target_fat_g=p.target_fat_g or 60,
                meals_by_day=m_data,
                is_active=p.is_active,
                created_at=p.created_at,
            )
        )
    return res


@router.post("/plans", response_model=NutritionPlanResponse, status_code=status.HTTP_201_CREATED)
async def create_nutrition_plan(
    plan_data: NutritionPlanCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Crear un nuevo plan de alimentación (generado por el Coach IA o usuario)"""
    import json
    service = NutritionService(db)
    plan = await service.create_nutrition_plan(current_user.id, plan_data)
    m_data = {}
    if plan.meals_by_day:
        try:
            m_data = json.loads(plan.meals_by_day)
        except Exception:
            m_data = {}
    return NutritionPlanResponse(
        id=plan.id,
        user_id=plan.user_id,
        name=plan.name,
        description=plan.description,
        plan_type=plan.plan_type or "days_split",
        target_calories=plan.target_calories or 2000,
        target_protein_g=plan.target_protein_g or 150,
        target_carbs_g=plan.target_carbs_g or 200,
        target_fat_g=plan.target_fat_g or 60,
        meals_by_day=m_data,
        is_active=plan.is_active,
        created_at=plan.created_at,
    )


@router.put("/plans/{plan_id}", response_model=Optional[NutritionPlanResponse])
async def set_active_nutrition_plan(
    plan_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Establecer un plan como activo"""
    import json
    service = NutritionService(db)
    plan = await service.set_active_nutrition_plan(current_user.id, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Plan no encontrado")
    m_data = {}
    if plan.meals_by_day:
        try:
            m_data = json.loads(plan.meals_by_day)
        except Exception:
            m_data = {}
    return NutritionPlanResponse(
        id=plan.id,
        user_id=plan.user_id,
        name=plan.name,
        description=plan.description,
        plan_type=plan.plan_type or "days_split",
        target_calories=plan.target_calories or 2000,
        target_protein_g=plan.target_protein_g or 150,
        target_carbs_g=plan.target_carbs_g or 200,
        target_fat_g=plan.target_fat_g or 60,
        meals_by_day=m_data,
        is_active=plan.is_active,
        created_at=plan.created_at,
    )


@router.delete("/plans/{plan_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_nutrition_plan(
    plan_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Eliminar un plan de alimentación"""
    service = NutritionService(db)
    success = await service.delete_nutrition_plan(current_user.id, plan_id)
    if not success:
        raise HTTPException(status_code=404, detail="Plan no encontrado")


@router.post("/plans/{plan_id}/log-today", response_model=List[MealResponse])
async def log_plan_meals_today(
    plan_id: int,
    req_data: LogPlanTodayRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Registra en 1 solo clic las comidas planificadas en el diario del usuario"""
    service = NutritionService(db)
    created_meals = await service.log_plan_meals_today(
        user_id=current_user.id,
        plan_id=plan_id,
        day_name=req_data.day_name,
        meals_override=req_data.meals,
        target_date=req_data.date,
    )
    return created_meals

