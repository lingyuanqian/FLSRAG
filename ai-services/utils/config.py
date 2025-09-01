"""
配置管理
"""

import os
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    # API配置
    api_key: str = "dev-api-key-change-in-production"
    debug: bool = True
    
    # 数据库配置
    database_url: str = "postgresql://postgres:postgres123@localhost:5432/ai_video_platform"
    redis_url: str = "redis://localhost:6379"
    
    # 文件存储配置
    aws_access_key_id: Optional[str] = None
    aws_secret_access_key: Optional[str] = None
    aws_region: str = "us-east-1"
    s3_bucket: str = "ai-video-platform-storage"
    
    # AI模型配置
    openai_api_key: Optional[str] = None
    huggingface_token: Optional[str] = None
    replicate_api_token: Optional[str] = None
    
    # 模型路径
    models_dir: str = "/app/models"
    temp_dir: str = "/app/temp"
    
    # 向量数据库配置
    milvus_host: str = "localhost"
    milvus_port: int = 19530
    
    # 处理配置
    max_video_size: int = 500 * 1024 * 1024  # 500MB
    max_audio_duration: int = 600  # 10 minutes
    max_concurrent_jobs: int = 4
    
    # GPU配置
    use_gpu: bool = True
    gpu_memory_fraction: float = 0.8
    
    class Config:
        env_file = ".env"
        case_sensitive = False

# 全局设置实例
settings = Settings()

# 确保目录存在
os.makedirs(settings.models_dir, exist_ok=True)
os.makedirs(settings.temp_dir, exist_ok=True)