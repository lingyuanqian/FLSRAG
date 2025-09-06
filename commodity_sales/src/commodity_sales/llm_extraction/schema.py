from __future__ import annotations

from typing import List, Optional, Literal
from pydantic import BaseModel, Field


class EventItem(BaseModel):
    type: Literal[
        "port_congestion",
        "maintenance",
        "policy",
        "weather",
        "price_hike",
        "price_cut",
        "supply_shock",
        "demand_shock",
    ]
    severity: float = Field(ge=0.0, le=1.0, default=0.5)


class PriceSignal(BaseModel):
    direction: Literal["up", "down", "flat"] = "flat"
    confidence: float = Field(ge=0.0, le=1.0, default=0.5)


class ExtractedRecord(BaseModel):
    date: str
    region: str
    commodity: str
    events: List[EventItem] = Field(default_factory=list)
    market_sentiment: float = 0.0
    price_signal: PriceSignal = Field(default_factory=PriceSignal)
    source_id: Optional[str] = None

