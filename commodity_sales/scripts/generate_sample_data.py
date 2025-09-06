#!/usr/bin/env python
from __future__ import annotations

import json
from datetime import datetime, timedelta
from pathlib import Path
import random

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sales_dir = ROOT / "data" / "sales"
news_dir = ROOT / "data" / "news"
sales_dir.mkdir(parents=True, exist_ok=True)
news_dir.mkdir(parents=True, exist_ok=True)


def gen_sales():
    start = datetime(2023, 1, 1)
    days = 500
    regions = ["North", "East"]
    commodity = "iron_ore_62"
    rows = []
    rng = np.random.default_rng(42)
    base_price = 100.0
    for d in range(days):
        date = start + timedelta(days=d)
        for r in regions:
            seasonality = 1.0 + 0.2 * np.sin(2 * np.pi * d / 365)
            promo = 1 if rng.random() < 0.1 else 0
            price = base_price * (1 + 0.05 * rng.standard_normal())
            tons = max(0.0, rng.normal(800, 120) * seasonality)
            if promo:
                price *= 0.97
                tons *= 1.08
            rows.append({
                "date": date.strftime("%Y-%m-%d"),
                "region": r,
                "commodity": commodity,
                "tons": round(tons, 2),
                "price": round(price, 2),
                "promo_flag": promo,
            })
    pd.DataFrame(rows).to_csv(sales_dir / "sample_sales.csv", index=False)


def gen_news():
    texts = [
        "因台风导致港口拥堵，装卸作业放缓，运价上涨。",
        "部分钢厂检修，短期需求走弱，采购节奏放缓。",
        "政策支持稳增长，基建加速，需求回升迹象显现。",
        "矿山罢工影响发运，供给收紧或推升价格。",
        "贸易商降价出货，现货价格小幅下调。",
    ]
    start = datetime(2023, 1, 1)
    items = []
    for i in range(80):
        dt = start + timedelta(days=random.randint(0, 480))
        items.append({
            "date": dt.strftime("%Y-%m-%d"),
            "region": random.choice(["North", "East"]),
            "commodity": "iron_ore_62",
            "text": random.choice(texts),
            "source_id": f"mock_{i}",
        })
    out = news_dir / "sample_news.jsonl"
    with out.open("w", encoding="utf-8") as f:
        for it in items:
            f.write(json.dumps(it, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    gen_sales()
    gen_news()
    print("Generated sample sales and news data.")

