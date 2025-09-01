"""
认证工具
"""

from fastapi import HTTPException, Header
from utils.config import settings

async def verify_api_key(x_api_key: str = Header(...)):
    """验证API密钥"""
    if x_api_key != settings.api_key:
        raise HTTPException(
            status_code=401,
            detail="无效的API密钥"
        )
    return x_api_key