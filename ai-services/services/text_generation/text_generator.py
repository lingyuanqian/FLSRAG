"""
文本生成服务
提供脚本生成、标题生成、描述生成等功能
"""

import logging
import asyncio
from typing import List, Dict, Any, Optional

import torch
from transformers import pipeline, AutoTokenizer, AutoModelForCausalLM

from utils.config import settings

logger = logging.getLogger(__name__)

class TextGenerator:
    def __init__(self):
        self.device = "cuda" if torch.cuda.is_available() and settings.use_gpu else "cpu"
        self.models = {}
        self.tokenizers = {}
        self.initialized = False

    async def initialize(self):
        """初始化文本生成服务"""
        if self.initialized:
            return

        logger.info("初始化文本生成服务...")

        try:
            # TODO: 加载实际的文本生成模型
            # 例如: Qwen, ChatGLM, LLaMA等
            
            # 模拟模型加载
            self.models['script_generator'] = "qwen-7b-chat"
            self.models['title_generator'] = "qwen-7b-chat" 
            self.models['description_generator'] = "qwen-7b-chat"

            logger.info("✅ 文本生成服务初始化完成")
            self.initialized = True

        except Exception as e:
            logger.error(f"❌ 文本生成服务初始化失败: {e}")
            raise

    async def cleanup(self):
        """清理资源"""
        logger.info("清理文本生成服务资源...")
        self.models.clear()
        self.tokenizers.clear()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

    async def generate_script(
        self,
        topic: str,
        style: str = "educational",
        duration: int = 60,
        language: str = "zh-CN",
        context: Optional[str] = None
    ) -> Dict[str, Any]:
        """生成视频脚本"""
        try:
            logger.info(f"生成脚本: 主题={topic}, 风格={style}, 时长={duration}秒")

            # 构建提示词
            prompt = self._build_script_prompt(topic, style, duration, language, context)

            # TODO: 调用实际的大语言模型
            # 这里返回模拟脚本
            
            script_content = f"""
# {topic}

## 开场白 (0-10秒)
大家好！今天我们来聊聊{topic}。这是一个非常有趣且实用的话题，相信会对大家有所帮助。

## 主要内容 (10-45秒)
{topic}的核心要点包括：

1. **第一个要点**：详细解释第一个重要概念，让观众能够快速理解。

2. **第二个要点**：深入分析第二个关键点，提供实际的应用场景。

3. **第三个要点**：总结核心思想，给出可行的建议。

## 结尾 (45-60秒)
希望今天的分享对大家有帮助！如果你觉得有用，记得点赞关注，我们下期见！

---
预估时长: {duration}秒
建议语速: 每分钟150-180字
"""

            # 分析脚本结构
            structure = await self._analyze_script_structure(script_content)

            return {
                "content": script_content.strip(),
                "structure": structure,
                "metadata": {
                    "topic": topic,
                    "style": style,
                    "estimated_duration": duration,
                    "language": language,
                    "word_count": len(script_content.split()),
                    "character_count": len(script_content),
                }
            }

        except Exception as e:
            logger.error(f"脚本生成失败: {e}")
            raise

    async def generate_titles(
        self,
        content: str,
        style: str = "engaging",
        count: int = 5
    ) -> List[str]:
        """生成视频标题"""
        try:
            logger.info(f"生成标题: 风格={style}, 数量={count}")

            # TODO: 使用实际的标题生成模型
            # 这里返回模拟标题
            
            base_titles = [
                f"【{style}】{content[:20]}的完全指南",
                f"5分钟学会{content[:15]}，新手必看！",
                f"震惊！{content[:20]}竟然可以这样做",
                f"{content[:15]}教程：从入门到精通",
                f"为什么{content[:20]}这么重要？",
                f"【干货分享】{content[:15]}的10个技巧",
                f"不看后悔！{content[:20]}的秘密",
                f"{content[:15]}实战：真实案例分析",
            ]

            # 根据风格调整标题
            if style == "professional":
                titles = [title.replace("震惊！", "深度解析：").replace("不看后悔！", "专业分析：") for title in base_titles]
            elif style == "casual":
                titles = [title.replace("【干货分享】", "轻松学：").replace("完全指南", "简单教程") for title in base_titles]
            else:
                titles = base_titles

            return titles[:count]

        except Exception as e:
            logger.error(f"标题生成失败: {e}")
            raise

    async def generate_description(
        self,
        title: str,
        script: str,
        style: str = "informative"
    ) -> str:
        """生成视频描述"""
        try:
            logger.info(f"生成描述: 标题={title[:30]}...")

            # 提取脚本关键信息
            key_points = self._extract_key_points(script)

            # TODO: 使用实际的描述生成模型
            # 这里返回模拟描述
            
            description = f"""
📹 {title}

在这个视频中，我们将深入探讨：

{chr(10).join([f"✅ {point}" for point in key_points[:5]])}

🎯 适合人群：
- 对该领域感兴趣的初学者
- 希望提升相关技能的从业者
- 寻求新思路的创作者

⏰ 视频时长：{self._estimate_duration(script)}分钟

🔥 如果这个视频对你有帮助，请：
- 👍 点赞支持
- 💬 留言讨论
- 🔔 关注获取更多内容

#AI创作 #视频教程 #知识分享
"""

            return description.strip()

        except Exception as e:
            logger.error(f"描述生成失败: {e}")
            raise

    async def generate_tags(self, content: str, max_tags: int = 10) -> List[str]:
        """生成标签"""
        try:
            # TODO: 使用NLP模型提取关键词
            # 这里使用简单的关键词提取
            
            # 预定义的标签库
            tag_categories = {
                "技术": ["AI", "人工智能", "机器学习", "深度学习", "编程", "算法", "数据科学"],
                "创作": ["视频制作", "内容创作", "设计", "创意", "艺术", "摄影", "剪辑"],
                "教育": ["教程", "学习", "知识分享", "技能提升", "在线教育", "培训"],
                "生活": ["生活技巧", "日常", "分享", "体验", "评测", "推荐"],
                "娱乐": ["搞笑", "娱乐", "游戏", "音乐", "电影", "综艺"],
            }

            # 简单的关键词匹配
            content_lower = content.lower()
            matched_tags = []

            for category, tags in tag_categories.items():
                for tag in tags:
                    if tag.lower() in content_lower or any(keyword in content_lower for keyword in tag.split()):
                        matched_tags.append(tag)

            # 去重并限制数量
            unique_tags = list(dict.fromkeys(matched_tags))
            return unique_tags[:max_tags]

        except Exception as e:
            logger.error(f"标签生成失败: {e}")
            return []

    async def get_available_models(self) -> List[str]:
        """获取可用的文本生成模型"""
        return list(self.models.keys())

    # 私有方法
    def _build_script_prompt(
        self,
        topic: str,
        style: str,
        duration: int,
        language: str,
        context: Optional[str]
    ) -> str:
        """构建脚本生成提示词"""
        
        style_instructions = {
            "educational": "用教育性和信息性的语调，结构清晰，易于理解",
            "entertaining": "用轻松幽默的语调，增加趣味性和互动性",
            "professional": "用专业严谨的语调，注重准确性和权威性",
            "casual": "用轻松随意的语调，就像和朋友聊天一样",
            "inspirational": "用激励人心的语调，传递正能量"
        }

        prompt = f"""
请为以下主题生成一个{duration}秒的视频脚本：

主题：{topic}
风格：{style} - {style_instructions.get(style, '')}
语言：{language}
目标时长：{duration}秒

{f'额外背景信息：{context}' if context else ''}

要求：
1. 结构清晰，包含开场、主体、结尾
2. 语言自然流畅，适合口语表达
3. 控制字数，确保在指定时长内可以自然阅读
4. 包含适当的停顿和转折
5. 结尾要有明确的行动号召

请生成脚本：
"""
        return prompt

    async def _analyze_script_structure(self, script: str) -> Dict[str, Any]:
        """分析脚本结构"""
        lines = script.split('\n')
        
        structure = {
            "sections": [],
            "total_lines": len(lines),
            "estimated_reading_time": len(script.split()) / 150 * 60,  # 假设每分钟150词
        }

        current_section = None
        for line in lines:
            line = line.strip()
            if not line:
                continue
                
            if line.startswith('#'):
                # 标题行
                if current_section:
                    structure["sections"].append(current_section)
                
                current_section = {
                    "title": line.strip('#').strip(),
                    "content": [],
                    "type": "header"
                }
            elif current_section:
                current_section["content"].append(line)

        if current_section:
            structure["sections"].append(current_section)

        return structure

    def _extract_key_points(self, script: str) -> List[str]:
        """提取脚本关键点"""
        # 简单的关键点提取
        lines = script.split('\n')
        key_points = []

        for line in lines:
            line = line.strip()
            # 查找编号列表项
            if line.startswith(('1.', '2.', '3.', '4.', '5.', '-', '*')):
                # 清理格式并提取要点
                point = line.lstrip('1234567890.-* ').split('：')[0].split(':')[0]
                if len(point) > 5:  # 过滤太短的内容
                    key_points.append(point)

        # 如果没有找到列表项，尝试提取句子
        if not key_points:
            sentences = script.replace('\n', ' ').split('。')
            for sentence in sentences:
                sentence = sentence.strip()
                if 10 < len(sentence) < 50:  # 合适长度的句子
                    key_points.append(sentence)

        return key_points[:8]  # 最多8个要点

    def _estimate_duration(self, script: str) -> float:
        """估算脚本阅读时长"""
        # 中文：每分钟约200-250字
        # 英文：每分钟约150-180词
        
        char_count = len(script.replace(' ', '').replace('\n', ''))
        chinese_chars = sum(1 for char in script if '\u4e00' <= char <= '\u9fff')
        
        if chinese_chars > char_count * 0.5:
            # 主要是中文
            reading_speed = 220  # 每分钟字数
            duration_minutes = char_count / reading_speed
        else:
            # 主要是英文
            word_count = len(script.split())
            reading_speed = 160  # 每分钟词数
            duration_minutes = word_count / reading_speed

        return round(duration_minutes, 1)