"""
AI Video Platform - AI Services
主要的AI服务接口，提供视频处理、语音合成、文本生成等功能
"""

import os
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any

from services.video_processing.video_processor import VideoProcessor
from services.speech.speech_service import SpeechService
from services.text_generation.text_generator import TextGenerator
from services.model_training.lora_trainer import LoRATrainer
from utils.auth import verify_api_key
from utils.config import settings

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Global services
video_processor: VideoProcessor = None
speech_service: SpeechService = None
text_generator: TextGenerator = None
lora_trainer: LoRATrainer = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize and cleanup services"""
    global video_processor, speech_service, text_generator, lora_trainer
    
    logger.info("🚀 初始化AI服务...")
    
    try:
        # Initialize services
        video_processor = VideoProcessor()
        speech_service = SpeechService()
        text_generator = TextGenerator()
        lora_trainer = LoRATrainer()
        
        # Load models
        await video_processor.initialize()
        await speech_service.initialize()
        await text_generator.initialize()
        await lora_trainer.initialize()
        
        logger.info("✅ AI服务初始化完成")
        
        yield
        
    except Exception as e:
        logger.error(f"❌ AI服务初始化失败: {e}")
        raise
    finally:
        logger.info("🔄 清理AI服务资源...")
        # Cleanup resources
        if video_processor:
            await video_processor.cleanup()
        if speech_service:
            await speech_service.cleanup()
        if text_generator:
            await text_generator.cleanup()
        if lora_trainer:
            await lora_trainer.cleanup()

# Create FastAPI app
app = FastAPI(
    title="AI Video Platform - AI Services",
    description="AI服务接口：视频处理、语音合成、文本生成、模型训练",
    version="1.0.0",
    lifespan=lifespan,
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic models
class VideoProcessRequest(BaseModel):
    video_url: str
    tasks: List[str] = ["extract_audio", "generate_transcript", "detect_scenes"]
    options: Dict[str, Any] = {}

class ScriptGenerationRequest(BaseModel):
    topic: str
    style: str = "educational"
    duration: int = 60  # seconds
    language: str = "zh-CN"
    additional_context: Optional[str] = None

class VoiceSynthesisRequest(BaseModel):
    text: str
    voice_model: Optional[str] = None
    language: str = "zh-CN"
    speed: float = 1.0
    emotion: str = "neutral"

class LoRATrainingRequest(BaseModel):
    model_id: str
    base_model: str
    training_data: Dict[str, Any]
    hyperparameters: Dict[str, Any] = {}

class ModelInferenceRequest(BaseModel):
    model_id: str
    input_data: Dict[str, Any]
    options: Dict[str, Any] = {}

# Health check
@app.get("/health")
async def health_check():
    """健康检查接口"""
    return {
        "status": "healthy",
        "services": {
            "video_processor": video_processor is not None,
            "speech_service": speech_service is not None,
            "text_generator": text_generator is not None,
            "lora_trainer": lora_trainer is not None,
        },
        "timestamp": "2024-01-01T00:00:00Z"
    }

# Video processing endpoints
@app.post("/video/process")
async def process_video(
    request: VideoProcessRequest,
    api_key: str = Depends(verify_api_key)
):
    """处理视频：提取音频、生成字幕、场景检测等"""
    try:
        result = await video_processor.process_video(
            video_url=request.video_url,
            tasks=request.tasks,
            options=request.options
        )
        return {"success": True, "data": result}
    except Exception as e:
        logger.error(f"视频处理失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/video/upload")
async def upload_video(
    file: UploadFile = File(...),
    tasks: str = Form("extract_audio,generate_transcript"),
    api_key: str = Depends(verify_api_key)
):
    """上传并处理视频文件"""
    try:
        # Save uploaded file
        file_path = f"/tmp/{file.filename}"
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
        
        task_list = tasks.split(",") if tasks else []
        result = await video_processor.process_uploaded_video(file_path, task_list)
        
        # Cleanup
        os.remove(file_path)
        
        return {"success": True, "data": result}
    except Exception as e:
        logger.error(f"视频上传处理失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/video/generate-thumbnail")
async def generate_thumbnail(
    video_url: str,
    timestamp: float = 0.5,  # Relative position (0-1)
    api_key: str = Depends(verify_api_key)
):
    """生成视频缩略图"""
    try:
        thumbnail_url = await video_processor.generate_thumbnail(video_url, timestamp)
        return {"success": True, "thumbnail_url": thumbnail_url}
    except Exception as e:
        logger.error(f"缩略图生成失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Text generation endpoints
@app.post("/text/generate-script")
async def generate_script(
    request: ScriptGenerationRequest,
    api_key: str = Depends(verify_api_key)
):
    """生成视频脚本"""
    try:
        script = await text_generator.generate_script(
            topic=request.topic,
            style=request.style,
            duration=request.duration,
            language=request.language,
            context=request.additional_context
        )
        return {"success": True, "script": script}
    except Exception as e:
        logger.error(f"脚本生成失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/text/generate-title")
async def generate_title(
    content: str,
    style: str = "engaging",
    count: int = 5,
    api_key: str = Depends(verify_api_key)
):
    """生成视频标题"""
    try:
        titles = await text_generator.generate_titles(content, style, count)
        return {"success": True, "titles": titles}
    except Exception as e:
        logger.error(f"标题生成失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/text/generate-description")
async def generate_description(
    title: str,
    script: str,
    style: str = "informative",
    api_key: str = Depends(verify_api_key)
):
    """生成视频描述"""
    try:
        description = await text_generator.generate_description(title, script, style)
        return {"success": True, "description": description}
    except Exception as e:
        logger.error(f"描述生成失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Speech synthesis endpoints
@app.post("/speech/synthesize")
async def synthesize_speech(
    request: VoiceSynthesisRequest,
    api_key: str = Depends(verify_api_key)
):
    """语音合成"""
    try:
        audio_url = await speech_service.synthesize(
            text=request.text,
            voice_model=request.voice_model,
            language=request.language,
            speed=request.speed,
            emotion=request.emotion
        )
        return {"success": True, "audio_url": audio_url}
    except Exception as e:
        logger.error(f"语音合成失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/speech/clone-voice")
async def clone_voice(
    audio_samples: List[UploadFile] = File(...),
    voice_name: str = Form(...),
    api_key: str = Depends(verify_api_key)
):
    """声音克隆"""
    try:
        # Save audio samples
        sample_paths = []
        for i, sample in enumerate(audio_samples):
            file_path = f"/tmp/voice_sample_{i}_{sample.filename}"
            with open(file_path, "wb") as buffer:
                content = await sample.read()
                buffer.write(content)
            sample_paths.append(file_path)
        
        voice_model_id = await speech_service.clone_voice(sample_paths, voice_name)
        
        # Cleanup
        for path in sample_paths:
            os.remove(path)
        
        return {"success": True, "voice_model_id": voice_model_id}
    except Exception as e:
        logger.error(f"声音克隆失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Model training endpoints
@app.post("/models/train-lora")
async def train_lora(
    request: LoRATrainingRequest,
    api_key: str = Depends(verify_api_key)
):
    """训练LoRA模型"""
    try:
        task_id = await lora_trainer.start_training(
            model_id=request.model_id,
            base_model=request.base_model,
            training_data=request.training_data,
            hyperparameters=request.hyperparameters
        )
        return {"success": True, "task_id": task_id}
    except Exception as e:
        logger.error(f"LoRA训练启动失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/models/training-status/{task_id}")
async def get_training_status(
    task_id: str,
    api_key: str = Depends(verify_api_key)
):
    """获取训练状态"""
    try:
        status = await lora_trainer.get_training_status(task_id)
        return {"success": True, "status": status}
    except Exception as e:
        logger.error(f"获取训练状态失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/models/inference")
async def model_inference(
    request: ModelInferenceRequest,
    api_key: str = Depends(verify_api_key)
):
    """模型推理"""
    try:
        result = await lora_trainer.run_inference(
            model_id=request.model_id,
            input_data=request.input_data,
            options=request.options
        )
        return {"success": True, "result": result}
    except Exception as e:
        logger.error(f"模型推理失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Video editing endpoints
@app.post("/video/auto-edit")
async def auto_edit_video(
    video_url: str,
    style: str = "dynamic",
    target_duration: Optional[int] = None,
    api_key: str = Depends(verify_api_key)
):
    """自动剪辑视频"""
    try:
        result = await video_processor.auto_edit(
            video_url=video_url,
            style=style,
            target_duration=target_duration
        )
        return {"success": True, "edited_video_url": result}
    except Exception as e:
        logger.error(f"自动剪辑失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/video/add-subtitles")
async def add_subtitles(
    video_url: str,
    subtitle_style: str = "modern",
    language: str = "zh-CN",
    api_key: str = Depends(verify_api_key)
):
    """添加字幕到视频"""
    try:
        result = await video_processor.add_subtitles(
            video_url=video_url,
            style=subtitle_style,
            language=language
        )
        return {"success": True, "video_with_subtitles": result}
    except Exception as e:
        logger.error(f"添加字幕失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Analytics endpoints
@app.post("/analytics/extract-features")
async def extract_video_features(
    video_url: str,
    api_key: str = Depends(verify_api_key)
):
    """提取视频特征用于推荐系统"""
    try:
        features = await video_processor.extract_features(video_url)
        return {"success": True, "features": features}
    except Exception as e:
        logger.error(f"特征提取失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Utility endpoints
@app.get("/models/available")
async def get_available_models(api_key: str = Depends(verify_api_key)):
    """获取可用的AI模型列表"""
    try:
        models = {
            "text_generation": await text_generator.get_available_models(),
            "speech_synthesis": await speech_service.get_available_voices(),
            "video_processing": await video_processor.get_available_models(),
            "lora_models": await lora_trainer.get_available_models(),
        }
        return {"success": True, "models": models}
    except Exception as e:
        logger.error(f"获取模型列表失败: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/system/status")
async def get_system_status():
    """获取系统状态"""
    try:
        import psutil
        import torch
        
        status = {
            "cpu_usage": psutil.cpu_percent(),
            "memory_usage": psutil.virtual_memory().percent,
            "disk_usage": psutil.disk_usage('/').percent,
            "gpu_available": torch.cuda.is_available(),
            "gpu_count": torch.cuda.device_count() if torch.cuda.is_available() else 0,
        }
        
        if torch.cuda.is_available():
            status["gpu_memory"] = []
            for i in range(torch.cuda.device_count()):
                gpu_memory = torch.cuda.get_device_properties(i).total_memory
                gpu_memory_used = torch.cuda.memory_allocated(i)
                status["gpu_memory"].append({
                    "device": i,
                    "total": gpu_memory,
                    "used": gpu_memory_used,
                    "usage_percent": (gpu_memory_used / gpu_memory) * 100
                })
        
        return {"success": True, "status": status}
    except Exception as e:
        logger.error(f"获取系统状态失败: {e}")
        return {"success": False, "error": str(e)}

# Error handlers
@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": exc.detail,
            "timestamp": "2024-01-01T00:00:00Z"
        }
    )

@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    logger.error(f"未处理的异常: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": "内部服务器错误",
            "timestamp": "2024-01-01T00:00:00Z"
        }
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8001,
        reload=True,
        log_level="info"
    )