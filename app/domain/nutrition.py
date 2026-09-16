from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Float, Date, Enum, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime

from app.infrastructure.database import Base
import enum


class MealType(str, enum.Enum):
    BREAKFAST = "desayuno"
    LUNCH = "almuerzo"
    DINNER = "cena"
    SNACK = "snack"


class Food(Base):
    """Tabla de alimentos base con valores nutricionales por 100g"""
    __tablename__ = "foods"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    # Valores nutricionales por 100g (o por porción estándar)
    calories_per_100g = Column(Float, nullable=False)  # kcal
    protein_per_100g = Column(Float, nullable=False)   # g
    carbs_per_100g = Column(Float, nullable=False)     # g
    fat_per_100g = Column(Float, nullable=False)     # g
    serving_unit = Column(String, default="g")       # unidad: g, ml, pieza, etc.
    category = Column(String, nullable=True)         # carne, vegetal, grano, etc.
    
    # Relaciones
    meals = relationship("MealFood", back_populates="food")


class Meal(Base):
    """Registro de una comida del usuario en una fecha específica"""
    __tablename__ = "meals"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, nullable=False, index=True)
    date = Column(Date, nullable=False)
    meal_type = Column(String, nullable=False)  # desayuno, almuerzo, cena, snack
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Totales calculados
    total_calories = Column(Float, default=0)
    total_protein = Column(Float, default=0)
    total_carbs = Column(Float, default=0)
    total_fat = Column(Float, default=0)

    # Relaciones
    foods = relationship("MealFood", back_populates="meal", cascade="all, delete-orphan", lazy="selectin")


class MealFood(Base):
    """Alimentos incluidos en una comida específica con sus cantidades"""
    __tablename__ = "meal_foods"

    id = Column(Integer, primary_key=True, index=True)
    meal_id = Column(Integer, ForeignKey("meals.id"), nullable=False)
    food_id = Column(Integer, ForeignKey("foods.id"), nullable=False)
    quantity_grams = Column(Float, nullable=False)  # cantidad en gramos
    
    # Valores calculados para esta cantidad específica
    calories = Column(Float, nullable=False)
    protein = Column(Float, nullable=False)
    carbs = Column(Float, nullable=False)
    fat = Column(Float, nullable=False)

    # Relaciones
    meal = relationship("Meal", back_populates="foods")
    food = relationship("Food", back_populates="meals")


class BodyWeight(Base):
    """Registro de peso corporal del usuario"""
    __tablename__ = "body_weights"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, nullable=False, index=True)
    date = Column(Date, nullable=False)
    weight_kg = Column(Float, nullable=False)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class NutritionGoals(Base):
    """Objetivos nutricionales diarios del usuario"""
    __tablename__ = "nutrition_goals"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, nullable=False, index=True, unique=True)
    
    # Objetivos diarios
    calories_goal = Column(Float, nullable=False, default=2000)
    protein_goal = Column(Float, nullable=False, default=150)
    carbs_goal = Column(Float, nullable=False, default=250)
    fat_goal = Column(Float, nullable=False, default=65)
    
    # Cuándo se actualizó por última vez
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class NutritionPlan(Base):
    """Plan de Alimentación / Dieta recomendada por el Coach IA o usuario"""
    __tablename__ = "nutrition_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    plan_type = Column(String, default="days_split")  # "days_split", "daily_template"
    target_calories = Column(Float, default=2000)
    target_protein_g = Column(Float, default=150)
    target_carbs_g = Column(Float, default=200)
    target_fat_g = Column(Float, default=60)
    meals_by_day = Column(String, nullable=True)  # JSON string con comidas organizadas por día/comida
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

