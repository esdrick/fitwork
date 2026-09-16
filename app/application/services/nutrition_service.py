from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload
from typing import List, Optional
from datetime import datetime, date, timedelta

from app.domain.nutrition import Food, Meal, MealFood, BodyWeight, NutritionGoals, NutritionPlan
from app.application.dto.nutrition_dto import (
    MealCreate, MealUpdate, MealFoodCreate,
    FoodCreate, BodyWeightCreate,
    DailyNutritionStats, WeeklyNutritionStats,
    NutritionGoalsCreate, NutritionGoalsResponse, NutritionGoalsWithProgress,
    NutritionPlanCreate, NutritionPlanResponse, LogPlanTodayRequest
)



class NutritionService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # ============ FOOD METHODS ============
    
    async def get_all_foods(self, category: Optional[str] = None, search: Optional[str] = None) -> List[Food]:
        """Obtener todos los alimentos, opcionalmente filtrados"""
        query = select(Food)
        
        if category:
            query = query.where(Food.category == category)
        
        if search:
            query = query.where(Food.name.ilike(f"%{search}%"))
        
        query = query.order_by(Food.name)
        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_food_by_id(self, food_id: int) -> Optional[Food]:
        """Obtener un alimento por ID"""
        result = await self.db.execute(
            select(Food).where(Food.id == food_id)
        )
        return result.scalar_one_or_none()

    async def create_food(self, food_data: FoodCreate) -> Food:
        """Crear un nuevo alimento"""
        food = Food(
            name=food_data.name,
            calories_per_100g=food_data.calories_per_100g,
            protein_per_100g=food_data.protein_per_100g,
            carbs_per_100g=food_data.carbs_per_100g,
            fat_per_100g=food_data.fat_per_100g,
            serving_unit=food_data.serving_unit,
            category=food_data.category
        )
        self.db.add(food)
        await self.db.commit()
        await self.db.refresh(food)
        return food

    async def seed_default_foods(self):
        """Precargar alimentos comunes si la tabla está vacía"""
        result = await self.db.execute(select(Food))
        if result.scalars().first():
            return  # Ya hay alimentos

        default_foods = [
            # Carnes y proteínas
            Food(name="Pechuga de pollo", calories_per_100g=165, protein_per_100g=31, carbs_per_100g=0, fat_per_100g=3.6, category="carnes"),
            Food(name="Huevo", calories_per_100g=155, protein_per_100g=13, carbs_per_100g=1.1, fat_per_100g=11, category="carnes"),
            Food(name="Atún en agua", calories_per_100g=116, protein_per_100g=26, carbs_per_100g=0, fat_per_100g=1, category="carnes"),
            Food(name="Salmón", calories_per_100g=208, protein_per_100g=20, carbs_per_100g=0, fat_per_100g=13, category="carnes"),
            Food(name="Ternera magra", calories_per_100g=250, protein_per_100g=26, carbs_per_100g=0, fat_per_100g=15, category="carnes"),
            Food(name="Pavo", calories_per_100g=135, protein_per_100g=30, carbs_per_100g=0, fat_per_100g=1, category="carnes"),
            
            # Lácteos
            Food(name="Leche entera", calories_per_100g=61, protein_per_100g=3.2, carbs_per_100g=4.8, fat_per_100g=3.3, category="lacteos"),
            Food(name="Yogur natural", calories_per_100g=59, protein_per_100g=10, carbs_per_100g=3.6, fat_per_100g=0.4, category="lacteos"),
            Food(name="Queso fresco", calories_per_100g=98, protein_per_100g=18, carbs_per_100g=3.4, fat_per_100g=2, category="lacteos"),
            Food(name="Requesón", calories_per_100g=98, protein_per_100g=11, carbs_per_100g=3.4, fat_per_100g=4.3, category="lacteos"),
            
            # Cereales y carbohidratos
            Food(name="Arroz blanco cocido", calories_per_100g=130, protein_per_100g=2.7, carbs_per_100g=28, fat_per_100g=0.3, category="cereales"),
            Food(name="Pasta cocida", calories_per_100g=131, protein_per_100g=5, carbs_per_100g=25, fat_per_100g=1.1, category="cereales"),
            Food(name="Avena", calories_per_100g=389, protein_per_100g=16.9, carbs_per_100g=66, fat_per_100g=6.9, category="cereales"),
            Food(name="Pan integral", calories_per_100g=247, protein_per_100g=13, carbs_per_100g=41, fat_per_100g=3.4, category="cereales"),
            Food(name="Patata cocida", calories_per_100g=87, protein_per_100g=1.9, carbs_per_100g=20, fat_per_100g=0.1, category="cereales"),
            Food(name="Quinoa cocida", calories_per_100g=120, protein_per_100g=4.4, carbs_per_100g=21, fat_per_100g=1.9, category="cereales"),
            
            # Frutas
            Food(name="Manzana", calories_per_100g=52, protein_per_100g=0.3, carbs_per_100g=14, fat_per_100g=0.2, category="frutas"),
            Food(name="Plátano", calories_per_100g=89, protein_per_100g=1.1, carbs_per_100g=23, fat_per_100g=0.3, category="frutas"),
            Food(name="Naranja", calories_per_100g=47, protein_per_100g=0.9, carbs_per_100g=12, fat_per_100g=0.1, category="frutas"),
            Food(name="Fresas", calories_per_100g=32, protein_per_100g=0.7, carbs_per_100g=7.7, fat_per_100g=0.3, category="frutas"),
            Food(name="Aguacate", calories_per_100g=160, protein_per_100g=2, carbs_per_100g=8.5, fat_per_100g=15, category="frutas"),
            
            # Verduras
            Food(name="Brócoli", calories_per_100g=34, protein_per_100g=2.8, carbs_per_100g=7, fat_per_100g=0.4, category="verduras"),
            Food(name="Espinacas", calories_per_100g=23, protein_per_100g=2.9, carbs_per_100g=3.6, fat_per_100g=0.4, category="verduras"),
            Food(name="Zanahoria", calories_per_100g=41, protein_per_100g=0.9, carbs_per_100g=10, fat_per_100g=0.2, category="verduras"),
            Food(name="Tomate", calories_per_100g=18, protein_per_100g=0.9, carbs_per_100g=3.9, fat_per_100g=0.2, category="verduras"),
            Food(name="Pepino", calories_per_100g=16, protein_per_100g=0.7, carbs_per_100g=3.6, fat_per_100g=0.1, category="verduras"),
            
            # Legumbres
            Food(name="Garbanzos cocidos", calories_per_100g=164, protein_per_100g=8.9, carbs_per_100g=27, fat_per_100g=2.6, category="legumbres"),
            Food(name="Lentejas cocidas", calories_per_100g=116, protein_per_100g=9, carbs_per_100g=20, fat_per_100g=0.4, category="legumbres"),
            Food(name="Judías negras", calories_per_100g=132, protein_per_100g=8.9, carbs_per_100g=24, fat_per_100g=0.5, category="legumbres"),
            
            # Frutos secos y grasas
            Food(name="Almendras", calories_per_100g=579, protein_per_100g=21, carbs_per_100g=22, fat_per_100g=50, category="frutos_secos"),
            Food(name="Nueces", calories_per_100g=654, protein_per_100g=15, carbs_per_100g=14, fat_per_100g=65, category="frutos_secos"),
            Food(name="Aceite de oliva", calories_per_100g=884, protein_per_100g=0, carbs_per_100g=0, fat_per_100g=100, serving_unit="ml", category="grasas"),
            
            # Otros
            Food(name="Miel", calories_per_100g=304, protein_per_100g=0.3, carbs_per_100g=82, fat_per_100g=0, category="otros"),
            Food(name="Chocolate negro 70%", calories_per_100g=598, protein_per_100g=7.8, carbs_per_100g=46, fat_per_100g=43, category="otros"),
        ]

        for food in default_foods:
            self.db.add(food)
        
        await self.db.commit()

    # ============ MEAL METHODS ============

    async def create_meal(self, user_id: str, meal_data: MealCreate) -> Meal:
        """Crear una nueva comida con sus alimentos"""
        # Crear la comida base
        meal = Meal(
            user_id=user_id,
            date=meal_data.date,
            meal_type=meal_data.meal_type,
            notes=meal_data.notes,
            total_calories=0,
            total_protein=0,
            total_carbs=0,
            total_fat=0
        )
        self.db.add(meal)
        await self.db.flush()

        # Agregar alimentos y calcular totales
        for food_data in meal_data.foods:
            food = await self.get_food_by_id(food_data.food_id)
            if food:
                # Calcular valores nutricionales para esta cantidad
                ratio = food_data.quantity_grams / 100
                meal_food = MealFood(
                    meal_id=meal.id,
                    food_id=food.id,
                    quantity_grams=food_data.quantity_grams,
                    calories=food.calories_per_100g * ratio,
                    protein=food.protein_per_100g * ratio,
                    carbs=food.carbs_per_100g * ratio,
                    fat=food.fat_per_100g * ratio
                )
                self.db.add(meal_food)
                
                # Sumar a totales
                meal.total_calories += meal_food.calories
                meal.total_protein += meal_food.protein
                meal.total_carbs += meal_food.carbs
                meal.total_fat += meal_food.fat

        await self.db.commit()
        
        # Recargar con relaciones
        result = await self.db.execute(
            select(Meal)
            .where(Meal.id == meal.id)
            .options(selectinload(Meal.foods).selectinload(MealFood.food))
        )
        return result.scalar_one()

    async def get_meals_by_date_range(
        self, 
        user_id: str, 
        start_date: date, 
        end_date: date
    ) -> List[Meal]:
        """Obtener comidas de un rango de fechas"""
        result = await self.db.execute(
            select(Meal)
            .where(
                and_(
                    Meal.user_id == user_id,
                    Meal.date >= start_date,
                    Meal.date <= end_date
                )
            )
            .options(selectinload(Meal.foods).selectinload(MealFood.food))
            .order_by(Meal.date.desc(), Meal.created_at.desc())
        )
        return result.scalars().all()

    async def get_meals_by_date(self, user_id: str, target_date: date) -> List[Meal]:
        """Obtener comidas de una fecha específica"""
        return await self.get_meals_by_date_range(user_id, target_date, target_date)

    async def delete_meal(self, meal_id: int, user_id: str) -> bool:
        """Eliminar una comida"""
        result = await self.db.execute(
            select(Meal).where(and_(Meal.id == meal_id, Meal.user_id == user_id))
        )
        meal = result.scalar_one_or_none()
        if meal:
            await self.db.delete(meal)
            await self.db.commit()
            return True
        return False

    # ============ BODY WEIGHT METHODS ============

    async def create_body_weight(self, user_id: str, weight_data: BodyWeightCreate) -> BodyWeight:
        """Registrar peso corporal"""
        body_weight = BodyWeight(
            user_id=user_id,
            date=weight_data.date,
            weight_kg=weight_data.weight_kg,
            notes=weight_data.notes
        )
        self.db.add(body_weight)
        await self.db.commit()
        await self.db.refresh(body_weight)
        return body_weight

    async def delete_body_weight(self, weight_id: int, user_id: str) -> bool:
        result = await self.db.execute(
            select(BodyWeight).where(and_(BodyWeight.id == weight_id, BodyWeight.user_id == user_id))
        )
        weight = result.scalar_one_or_none()
        if weight:
            await self.db.delete(weight)
            await self.db.commit()
            return True
        return False

    async def get_body_weights(
        self, 
        user_id: str, 
        start_date: Optional[date] = None,
        end_date: Optional[date] = None
    ) -> List[BodyWeight]:
        """Obtener registros de peso corporal"""
        query = select(BodyWeight).where(BodyWeight.user_id == user_id)
        
        if start_date:
            query = query.where(BodyWeight.date >= start_date)
        if end_date:
            query = query.where(BodyWeight.date <= end_date)
        
        query = query.order_by(BodyWeight.date.desc(), BodyWeight.created_at.desc())
        result = await self.db.execute(query)
        return result.scalars().all()

    # ============ STATS METHODS ============

    async def get_daily_nutrition_stats(self, user_id: str, target_date: date) -> DailyNutritionStats:
        """Obtener estadísticas nutricionales de un día específico"""
        meals = await self.get_meals_by_date(user_id, target_date)
        
        total_calories = sum(m.total_calories for m in meals)
        total_protein = sum(m.total_protein for m in meals)
        total_carbs = sum(m.total_carbs for m in meals)
        total_fat = sum(m.total_fat for m in meals)
        
        return DailyNutritionStats(
            date=target_date,
            total_calories=total_calories,
            total_protein=total_protein,
            total_carbs=total_carbs,
            total_fat=total_fat,
            meals_count=len(meals)
        )

    async def get_weekly_nutrition_stats(self, user_id: str, week_start: date) -> WeeklyNutritionStats:
        """Obtener estadísticas nutricionales de una semana"""
        week_end = week_start + timedelta(days=6)
        meals = await self.get_meals_by_date_range(user_id, week_start, week_end)
        
        # Agrupar por día
        daily_stats = []
        for i in range(7):
            day = week_start + timedelta(days=i)
            day_meals = [m for m in meals if m.date == day]
            
            daily_stats.append(DailyNutritionStats(
                date=day,
                total_calories=sum(m.total_calories for m in day_meals),
                total_protein=sum(m.total_protein for m in day_meals),
                total_carbs=sum(m.total_carbs for m in day_meals),
                total_fat=sum(m.total_fat for m in day_meals),
                meals_count=len(day_meals)
            ))
        
        total_calories = sum(d.total_calories for d in daily_stats)
        avg_calories = total_calories / 7 if daily_stats else 0
        
        return WeeklyNutritionStats(
            week_start=week_start,
            week_end=week_end,
            daily_stats=daily_stats,
            average_calories=avg_calories,
            total_calories=total_calories
        )

    # ============ NUTRITION GOALS METHODS ============

    async def get_or_create_goals(self, user_id: str) -> NutritionGoals:
        """Obtiene los objetivos del usuario o crea los por defecto"""
        result = await self.db.execute(
            select(NutritionGoals).where(NutritionGoals.user_id == user_id)
        )
        goals = result.scalar_one_or_none()
        
        if not goals:
            goals = NutritionGoals(
                user_id=user_id,
                calories_goal=2000,
                protein_goal=150,
                carbs_goal=250,
                fat_goal=65
            )
            self.db.add(goals)
            await self.db.commit()
            await self.db.refresh(goals)
        
        return goals

    async def update_goals(self, user_id: str, goals_data: NutritionGoalsCreate) -> NutritionGoals:
        """Actualiza los objetivos del usuario"""
        goals = await self.get_or_create_goals(user_id)
        
        goals.calories_goal = goals_data.calories_goal
        goals.protein_goal = goals_data.protein_goal
        goals.carbs_goal = goals_data.carbs_goal
        goals.fat_goal = goals_data.fat_goal
        
        await self.db.commit()
        await self.db.refresh(goals)
        return goals

    async def get_goals_with_progress(self, user_id: str, target_date: date) -> NutritionGoalsWithProgress:
        """Obtiene objetivos con progreso del día"""
        goals = await self.get_or_create_goals(user_id)
        daily_stats = await self.get_daily_nutrition_stats(user_id, target_date)
        
        # Calcular porcentajes
        progress = {}
        if goals.calories_goal > 0:
            progress['calories'] = round((daily_stats.total_calories / goals.calories_goal) * 100, 1)
        if goals.protein_goal > 0:
            progress['protein'] = round((daily_stats.total_protein / goals.protein_goal) * 100, 1)
        if goals.carbs_goal > 0:
            progress['carbs'] = round((daily_stats.total_carbs / goals.carbs_goal) * 100, 1)
        if goals.fat_goal > 0:
            progress['fat'] = round((daily_stats.total_fat / goals.fat_goal) * 100, 1)
        
        return NutritionGoalsWithProgress(
            goals=NutritionGoalsResponse.from_orm(goals),
            current=daily_stats,
            progress_percent=progress
        )

    # ============ NUTRITION PLAN METHODS ============

    async def get_user_nutrition_plans(self, user_id: str) -> List[NutritionPlan]:
        """Obtiene todos los planes de alimentación del usuario"""
        result = await self.db.execute(
            select(NutritionPlan)
            .where(NutritionPlan.user_id == user_id)
            .order_by(NutritionPlan.is_active.desc(), NutritionPlan.id.desc())
        )
        return result.scalars().all()

    async def create_nutrition_plan(self, user_id: str, plan_data: NutritionPlanCreate) -> NutritionPlan:
        """Crea un nuevo plan de alimentación y lo establece como activo si corresponde"""
        import json
        meals_str = json.dumps(plan_data.meals_by_day, ensure_ascii=False) if isinstance(plan_data.meals_by_day, (dict, list)) else (plan_data.meals_by_day or "{}")
        
        if plan_data.is_active:
            # Desactivar otros planes existentes del usuario
            existing = await self.get_user_nutrition_plans(user_id)
            for p in existing:
                p.is_active = False

        plan = NutritionPlan(
            user_id=user_id,
            name=plan_data.name,
            description=plan_data.description or "",
            plan_type=plan_data.plan_type or "days_split",
            target_calories=plan_data.target_calories or 2000,
            target_protein_g=plan_data.target_protein_g or 150,
            target_carbs_g=plan_data.target_carbs_g or 200,
            target_fat_g=plan_data.target_fat_g or 60,
            meals_by_day=meals_str,
            is_active=plan_data.is_active if plan_data.is_active is not None else True,
        )
        self.db.add(plan)
        await self.db.commit()
        await self.db.refresh(plan)
        return plan

    async def set_active_nutrition_plan(self, user_id: str, plan_id: int) -> Optional[NutritionPlan]:
        """Marca un plan específico como activo"""
        plans = await self.get_user_nutrition_plans(user_id)
        target_plan = None
        for p in plans:
            if p.id == plan_id:
                p.is_active = True
                target_plan = p
            else:
                p.is_active = False
        
        if target_plan:
            await self.db.commit()
            await self.db.refresh(target_plan)
        return target_plan

    async def delete_nutrition_plan(self, user_id: str, plan_id: int) -> bool:
        """Elimina un plan de alimentación"""
        result = await self.db.execute(
            select(NutritionPlan).where(NutritionPlan.id == plan_id, NutritionPlan.user_id == user_id)
        )
        plan = result.scalar_one_or_none()
        if not plan:
            return False
        
        await self.db.delete(plan)
        await self.db.commit()
        return True

    async def log_plan_meals_today(
        self, user_id: str, plan_id: int, day_name: Optional[str] = None, meals_override: Optional[list] = None, target_date: Optional[date] = None
    ) -> List[Meal]:
        """Registra las comidas de un plan de alimentación en 1 clic en el diario del usuario"""
        if target_date:
            if isinstance(target_date, str):
                try:
                    log_date = datetime.strptime(target_date, "%Y-%m-%d").date()
                except Exception:
                    log_date = date.today()
            else:
                log_date = target_date
        else:
            log_date = date.today()
        
        # Buscar el plan
        result = await self.db.execute(
            select(NutritionPlan).where(NutritionPlan.id == plan_id, NutritionPlan.user_id == user_id)
        )
        plan = result.scalar_one_or_none()
        
        meals_to_log = []
        if meals_override and isinstance(meals_override, list) and len(meals_override) > 0:
            meals_to_log = meals_override
        elif plan and plan.meals_by_day:
            try:
                data = plan.meals_by_day if isinstance(plan.meals_by_day, (dict, list)) else json.loads(plan.meals_by_day)
                if isinstance(data, dict):
                    # Buscar coincidencia insensible a mayúsculas/minúsculas
                    d_key = (day_name or "").strip().lower()
                    found_key = None
                    for k in data.keys():
                        if k.strip().lower() == d_key:
                            found_key = k
                            break
                    if found_key:
                        meals_to_log = data[found_key]
                    elif "default" in data:
                        meals_to_log = data["default"]
                    elif len(data) > 0:
                        meals_to_log = list(data.values())[0]
                elif isinstance(data, list):
                    meals_to_log = data
            except Exception:
                meals_to_log = []

        # Crear registros en la tabla Meal
        created_meals = []
        for m in meals_to_log:
            if not isinstance(m, dict):
                continue
            raw_name = str(m.get("name") or "").strip()
            raw_type = str(m.get("meal_type") or "").strip()
            is_category = raw_name.lower() in ["desayuno", "almuerzo", "comida", "cena", "snack", "merienda"]

            combined_type = (raw_type or (raw_name if is_category else "") or "comida").lower()
            if "snack" in combined_type or "merienda" in combined_type:
                m_type = "snack"
            elif "desayuno" in combined_type:
                m_type = "desayuno"
            elif "almuerzo" in combined_type or "comida" in combined_type:
                m_type = "almuerzo"
            elif "cena" in combined_type:
                m_type = "cena"
            else:
                m_type = combined_type or "almuerzo"

            food_title = (
                m.get("food_name")
                or m.get("food")
                or m.get("description")
                or m.get("title")
                or m.get("menu")
                or m.get("meal_name")
                or (raw_name if not is_category else None)
                or f"Comida de {m_type.capitalize()}"
            )
            portion_str = m.get("portion") or "1 porción"
            m_notes = f"Plan: {food_title} ({portion_str})"
            cals = float(m.get("calories") or 0)
            prot = float(m.get("protein_g") or m.get("protein") or 0)
            carbs = float(m.get("carbs_g") or m.get("carbs") or 0)
            fat = float(m.get("fat_g") or m.get("fat") or 0)

            meal_obj = Meal(
                user_id=user_id,
                date=log_date,
                meal_type=m_type.lower(),
                notes=m_notes,
                total_calories=cals,
                total_protein=prot,
                total_carbs=carbs,
                total_fat=fat,
                created_at=datetime.utcnow(),
            )
            self.db.add(meal_obj)
            created_meals.append(meal_obj)

        if created_meals:
            await self.db.commit()
            meal_ids = [cm.id for cm in created_meals]
            res = await self.db.execute(
                select(Meal)
                .where(Meal.id.in_(meal_ids))
                .options(selectinload(Meal.foods).selectinload(MealFood.food))
            )
            return list(res.scalars().all())

        return []

