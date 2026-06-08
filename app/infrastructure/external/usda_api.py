"""
Servicio de integración con USDA FoodData Central API
Documentación: https://fdc.nal.usda.gov/api-guide.html
"""
import aiohttp
import os
import logging
from typing import List, Optional, Dict
from dataclasses import dataclass

logger = logging.getLogger(__name__)

# API Key - USDA FoodData Central
# Registro gratis en: https://fdc.nal.usda.gov/api-key-signup.html
# Límite: 3,600 requests/hora con API key real
USDA_API_KEY = os.getenv("USDA_API_KEY")
USDA_BASE_URL = "https://api.nal.usda.gov/fdc/v1"


@dataclass
class USDAFood:
    """Modelo simplificado de alimento de USDA"""
    fdc_id: int
    name: str
    calories_per_100g: float
    protein_per_100g: float
    carbs_per_100g: float
    fat_per_100g: float
    serving_size: Optional[float] = None
    serving_unit: Optional[str] = None
    brand: Optional[str] = None
    category: Optional[str] = None
    data_type: str = "Foundation"  # Foundation, SR Legacy, Branded, etc.


class USDAApiClient:
    """Cliente para la API de USDA FoodData Central"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or USDA_API_KEY
        self.session: Optional[aiohttp.ClientSession] = None
    
    async def __aenter__(self):
        self.session = aiohttp.ClientSession(
            timeout=aiohttp.ClientTimeout(total=3),  # 3 segundos timeout
            headers={"Accept": "application/json"}
        )
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()
    
    async def search_foods(
        self, 
        query: str, 
        page_size: int = 10,
        data_type: Optional[str] = None  # Foundation, Branded, SR Legacy
    ) -> List[USDAFood]:
        """
        Busca alimentos en la base de datos de USDA
        
        Args:
            query: Término de búsqueda (ej: "chicken breast", "manzana")
            page_size: Número de resultados (máx 25)
            data_type: Filtrar por tipo de dato (opcional)
        
        Returns:
            Lista de alimentos encontrados
        """
        if not self.session:
            raise RuntimeError("Client not initialized. Use async context manager.")
        
        url = f"{USDA_BASE_URL}/foods/search"
        
        params = {
            "api_key": self.api_key,
            "query": query,
            "pageSize": min(page_size, 25),
            "pageNumber": 1,
            "sortBy": "dataType.keyword",  # Foundation primero (más precisos)
            "sortOrder": "asc"
        }
        
        if not self.api_key:
            raise RuntimeError("USDA_API_KEY not configured")

        if data_type:
            params["dataType"] = data_type

        async with self.session.get(url, params=params) as response:
            if response.status != 200:
                logger.error(f"USDA API error: {response.status}")
                raise RuntimeError(f"USDA API returned {response.status}")

            data = await response.json()
            foods = data.get("foods", [])

            return [self._parse_food(food) for food in foods if self._parse_food(food)]
    
    def _parse_food(self, food_data: Dict) -> Optional[USDAFood]:
        """Parsea un alimento de la respuesta de USDA"""
        try:
            # Extraer nutrientes
            nutrients = {n["nutrientName"]: n for n in food_data.get("foodNutrients", [])}
            
            # Buscar calorías (Energy)
            calories = self._get_nutrient_value(nutrients, ["Energy", "Energy (Atwater General Factors)", "Energy (Atwater Specific Factors)"])
            
            # Si no hay calorías, descartar
            if calories is None or calories == 0:
                return None
            
            # Proteína
            protein = self._get_nutrient_value(nutrients, ["Protein"]) or 0
            
            # Carbohidratos totales
            carbs = self._get_nutrient_value(nutrients, ["Carbohydrate, by difference", "Carbohydrate, total (by difference)"]) or 0
            
            # Grasas totales
            fat = self._get_nutrient_value(nutrients, ["Total lipid (fat)", "Total fat (NLEA)"]) or 0
            
            # Determinar categoría simplificada
            category = self._categorize_food(food_data.get("foodCategory", ""))
            
            # Tamaño de porción si está disponible
            serving_size = food_data.get("servingSize")
            serving_unit = food_data.get("servingSizeUnit", "g")
            
            # Marca (solo para alimentos branded)
            brand = food_data.get("brandName")
            
            return USDAFood(
                fdc_id=food_data.get("fdcId"),
                name=food_data.get("description", "Unknown"),
                calories_per_100g=calories,
                protein_per_100g=protein,
                carbs_per_100g=carbs,
                fat_per_100g=fat,
                serving_size=serving_size,
                serving_unit=serving_unit,
                brand=brand,
                category=category,
                data_type=food_data.get("dataType", "Unknown")
            )
            
        except Exception as e:
            print(f"Error parsing food: {e}")
            return None
    
    def _get_nutrient_value(self, nutrients: Dict, names: List[str]) -> Optional[float]:
        """Busca el valor de un nutriente por uno de sus posibles nombres"""
        for name in names:
            if name in nutrients:
                return nutrients[name].get("value")
        return None
    
    def _categorize_food(self, usda_category: str) -> Optional[str]:
        """Simplifica la categoría de USDA a nuestras categorías"""
        category_map = {
            "Poultry": "carnes",
            "Beef": "carnes",
            "Pork": "carnes",
            "Lamb, Veal, and Game": "carnes",
            "Fish": "carnes",
            "Shellfish": "carnes",
            "Dairy and Egg Products": "lacteos",
            "Grains and Pasta": "cereales",
            "Baked Products": "cereales",
            "Cereal Grains and Pasta": "cereales",
            "Fruits and Fruit Juices": "frutas",
            "Vegetables and Vegetable Products": "verduras",
            "Legumes and Legume Products": "legumbres",
            "Nuts and Seeds": "frutos_secos",
            "Fats and Oils": "grasas",
            "Sweets": "otros",
            "Beverages": "otros",
            "Fast Foods": "otros",
            "Restaurant Foods": "otros",
        }
        
        return category_map.get(usda_category, "otros")


# Función de conveniencia para usar sin context manager
async def search_usda_foods(query: str, page_size: int = 10) -> List[USDAFood]:
    """Busca alimentos en USDA API de forma simple. Lanza excepción si USDA falla."""
    async with USDAApiClient() as client:
        return await client.search_foods(query, page_size)
