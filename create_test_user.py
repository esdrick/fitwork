import asyncio

from sqlalchemy import select

from app.infrastructure.database import create_tables, AsyncSessionLocal
from app.infrastructure.security import get_password_hash
from app.domain.user import User


TEST_USERS = [
    {
        "username": "testuser",
        "email": "testuser@example.com",
        "password": "TestPass123",
        "full_name": "Usuario de Prueba",
    },
    {
        "username": "carlos_fit",
        "email": "carlos@example.com",
        "password": "TestPass123",
        "full_name": "Carlos Fitness",
    },
]


async def create_test_users():
    await create_tables()

    async with AsyncSessionLocal() as db:
        for data in TEST_USERS:
            result = await db.execute(select(User).where(User.username == data["username"]))
            if result.scalar_one_or_none():
                print(f"Ya existe: {data['username']}")
                continue

            user = User(
                email=data["email"],
                username=data["username"],
                hashed_password=get_password_hash(data["password"]),
                full_name=data["full_name"],
            )
            db.add(user)
            await db.commit()
            print(f"Creado: {data['username']} / {data['password']}")


if __name__ == "__main__":
    asyncio.run(create_test_users())
