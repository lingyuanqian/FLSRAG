## Commodity Sales Forecasting with LLM-augmented Features

This template builds a weekly sales forecasting pipeline for bulk commodities, combining:
- Structured tabular features (price, seasonality, lags)
- LLM-extracted event features from news/announcements
- LightGBM quantile models for P50/P90

### Quickstart

1) Create virtual environment and install deps
```
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

2) Run the end-to-end pipeline (uses mock LLM extractor by default)
```
export PYTHONPATH=src
bash scripts/run_pipeline.sh
```

Outputs:
- data/processed/events.parquet (daily extracted events)
- data/processed/events_weekly.parquet (weekly aggregated event features)
- data/processed/dataset.parquet (joined modeling dataset)
- models/model_p50.txt, models/model_p90.txt (LightGBM models)
- models/metrics.json (evaluation metrics)

### Use a real LLM (optional)

Set `OPENAI_API_KEY` in your environment and run extractor with `--provider openai`.
```
export OPENAI_API_KEY=sk-...
python -m commodity_sales.llm_extraction.extract_events --input data/news --output data/processed/events.parquet --provider openai
```

Then re-run aggregation, feature build, and training steps from the script.

### Data expectations

- Sales CSV: `data/sales/sample_sales.csv` with columns:
  - date (YYYY-MM-DD), region, commodity, tons, price, promo_flag
- News JSONL: `data/news/sample_news.jsonl` with fields:
  - date, region, commodity, text, source_id

You can replace samples with your own data using the same schemas.
