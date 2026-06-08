"""
Autenticación temporal con header X-User-ID.
TODO: Reemplazar con Firebase Auth JWT validation cuando se implemente el frontend.
"""
from fastapi import Header, HTTPException, status
from typing import Optional


async def get_current_user(x_user_id: Optional[str] = Header(None, alias="X-User-ID")) -> str:
    """
    Dependency que extrae el user_id del header X-User-ID.
    
    En el futuro, esto validará un Firebase JWT token.
    Por ahora, solo requiere que el header esté presente.
    """
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing X-User-ID header. Authentication required.",
            headers={"WWW-Authenticate": "X-User-ID"},
        )
    
    # TODO: Aquí irá la validación del Firebase JWT token
    # from firebase_admin import auth
    # try:
    #     decoded_token = auth.verify_id_token(x_user_id)
    #     return decoded_token['uid']
    # except Exception:
    #     raise HTTPException(status_code=401, detail="Invalid token")
    
    return x_user_id


def get_optional_user(x_user_id: Optional[str] = Header(None, alias="X-User-ID")) -> Optional[str]:
    """
    Dependency opcional para endpoints que pueden funcionar con o sin usuario.
    """
    return x_user_id
