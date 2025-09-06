from __future__ import annotations

import os
import re
from abc import ABC, abstractmethod
from typing import List

from .schema import ExtractedRecord, EventItem, PriceSignal


class EventExtractor(ABC):
    @abstractmethod
    def extract(self, *, date: str, region: str, commodity: str, text: str, source_id: str | None = None) -> ExtractedRecord:
        ...


class MockExtractor(EventExtractor):
    KEYWORDS = {
        "port_congestion": ["拥堵", "压港", "船舶排队", "港口堵"],
        "maintenance": ["检修", "停产", "限产", "维护"],
        "policy": ["关税", "补贴", "配额", "政策", "限购"],
        "weather": ["台风", "暴雨", "寒潮", "高温"],
        "price_hike": ["涨价", "上调", "提价"],
        "price_cut": ["降价", "下调", "减价"],
        "supply_shock": ["矿难", "罢工", "封锁", "断供"],
        "demand_shock": ["复产", "开工", "需求回升"],
    }

    def extract(self, *, date: str, region: str, commodity: str, text: str, source_id: str | None = None) -> ExtractedRecord:
        text_lower = text.lower()
        found: List[EventItem] = []
        sentiment_score = 0.0
        for evt, kws in self.KEYWORDS.items():
            for kw in kws:
                if re.search(kw, text):
                    severity = min(1.0, 0.4 + 0.1 * len(kw))
                    found.append(EventItem(type=evt, severity=severity))
                    if evt in ("price_hike", "demand_shock"):
                        sentiment_score += 0.2
                    if evt in ("price_cut", "supply_shock", "maintenance"):
                        sentiment_score -= 0.2
                    break

        direction = "flat"
        if any(e.type == "price_hike" for e in found):
            direction = "up"
        elif any(e.type == "price_cut" for e in found):
            direction = "down"

        return ExtractedRecord(
            date=date,
            region=region,
            commodity=commodity,
            events=found,
            market_sentiment=max(min(sentiment_score, 1.0), -1.0),
            price_signal=PriceSignal(direction=direction, confidence=0.6 if direction != "flat" else 0.4),
            source_id=source_id,
        )


class OpenAIExtractor(EventExtractor):
    def __init__(self, model: str = "gpt-4o-mini") -> None:
        self.model = model
        self.api_key = os.getenv("OPENAI_API_KEY")
        if not self.api_key:
            raise RuntimeError("OPENAI_API_KEY not set")

    def extract(self, *, date: str, region: str, commodity: str, text: str, source_id: str | None = None) -> ExtractedRecord:
        # Lazy import to avoid dependency when unused
        from openai import OpenAI

        client = OpenAI(api_key=self.api_key)
        schema_hint = (
            "Return JSON with fields: events[type,severity 0-1], market_sentiment (-1..1), price_signal[direction(up/down/flat),confidence 0-1]."
        )
        prompt = f"""
Date: {date}
Region: {region}
Commodity: {commodity}
Text: {text}

{schema_hint}
"""
        resp = client.chat.completions.create(
            model=self.model,
            messages=[
                {"role": "system", "content": "You are an information extraction assistant. Return strictly valid JSON."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.2,
        )
        content = resp.choices[0].message.content or "{}"

        import json

        try:
            data = json.loads(content)
        except json.JSONDecodeError:
            data = {}

        events = data.get("events", []) or []
        items = []
        for ev in events:
            ev_type = ev.get("type", "policy")
            sev = float(ev.get("severity", 0.5))
            sev = 0.0 if sev < 0 else 1.0 if sev > 1 else sev
            items.append(EventItem(type=ev_type, severity=sev))

        ps = data.get("price_signal", {}) or {}
        direction = ps.get("direction", "flat")
        confidence = float(ps.get("confidence", 0.5))
        confidence = 0.0 if confidence < 0 else 1.0 if confidence > 1 else confidence

        return ExtractedRecord(
            date=date,
            region=region,
            commodity=commodity,
            events=items,
            market_sentiment=float(data.get("market_sentiment", 0.0)),
            price_signal=PriceSignal(direction=direction, confidence=confidence),
            source_id=source_id,
        )

