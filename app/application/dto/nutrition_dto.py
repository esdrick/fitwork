from pydantic import BaseModel
from typing import List, Optional, Any, Union
from datetime import date as DateType, datetime


# ============ FOOD DTOs ============
class FoodCreate(BaseModel):
    name: str
    calories_per_100g: float
    protein_per_100g: float = 0
    carbs_per_100g: float = 0
    fat_per_100g: float = 0
    serving_unit: str = "g"
    category: Optional[str] = None


class FoodResponse(BaseModel):
    id: int
    name: str
    calories_per_100g: float
    protein_per_100g: float
    carbs_per_100g: float
    fat_per_100g: float
    serving_unit: str
    category: Optional[str] = None

    class Config:
        from_attributes = True


# ============ MEAL FOOD DTOs ============
class MealFoodCreate(BaseModel):
    food_id: int
    quantity_grams: float


class MealFoodResponse(BaseModel):
    id: int
    food: FoodResponse
    quantity_grams: float
    calories: float
    protein: float
    carbs: float
    fat: float

    class Config:
        from_attributes = True


# ============ MEAL DTOs ============
class MealCreate(BaseModel):
    date: DateType
    meal_type: str  # desayuno, almuerzo, cena, snack
    notes: Optional[str] = None
    foods: List[MealFoodCreate]


class MealUpdate(BaseModel):
    meal_type: Optional[str] = None
    notes: Optional[str] = None
    foods: Optional[List[MealFoodCreate]] = None


class MealResponse(BaseModel):
    id: int
    date: DateType
    meal_type: str
    notes: Optional[str] = None
    total_calories: float = 0.0
    total_protein: float = 0.0
    total_carbs: float = 0.0
    total_fat: float = 0.0
    foods: Optional[List[MealFoodResponse]] = []
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ============ BODY WEIGHT DTOs ============
class BodyWeightCreate(BaseModel):
    date: DateType
    weight_kg: float
    notes: Optional[str] = None


class BodyWeightResponse(BaseModel):
    id: int
    date: DateType
    weight_kg: float
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ============ NUTRITION STATS ============
class DailyNutritionStats(BaseModel):
    date: DateType
    total_calories: float
    total_protein: float
    total_carbs: float
    total_fat: float
    meals_count: int


# ============ NUTRITION GOALS DTOs ============
class NutritionGoalsCreate(BaseModel):
    calories_goal: float = 2000
    protein_goal: float = 150
    carbs_goal: float = 250
    fat_goal: float = 65


class NutritionGoalsResponse(BaseModel):
    id: int
    calories_goal: float
    protein_goal: float
    carbs_goal: float
    fat_goal: float
    updated_at: datetime

    class Config:
        from_attributes = True


class NutritionGoalsWithProgress(BaseModel):
    """Objetivos con progreso del día actual"""
    goals: NutritionGoalsResponse
    current: DailyNutritionStats
    progress_percent: dict  # {calories: 85.5, protein: 120.3, ...}


class WeeklyNutritionStats(BaseModel):
    week_start: DateType
    week_end: DateType
    daily_stats: List[DailyNutritionStats]
    average_calories: float
    total_calories: float


# ============ NUTRITION PLAN DTOs ============
class NutritionPlanCreate(BaseModel):
    name: str
    description: Optional[str] = None
    plan_type: Optional[str] = "days_split"
    target_calories: Optional[float] = 2000
    target_protein_g: Optional[float] = 150
    target_carbs_g: Optional[float] = 200
    target_fat_g: Optional[float] = 60
    meals_by_day: Optional[Any] = {}
    is_active: Optional[bool] = True


class NutritionPlanResponse(BaseModel):
    id: int
    user_id: str
    name: str
    description: Optional[str] = None
    plan_type: str
    target_calories: float
    target_protein_g: float
    target_carbs_g: float
    target_fat_g: float
    meals_by_day: Optional[Any] = {}
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class LogPlanTodayRequest(BaseModel):
    day_name: Optional[str] = None
    meals: Optional[List[Any]] = None
    date: Optional[Union[DateType, str]] = None

