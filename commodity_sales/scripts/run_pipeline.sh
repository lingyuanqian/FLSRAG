#!/usr/bin/env bash
set -euo pipefail

export PYTHONPATH="$(cd "$(dirname "$0")"/.. && pwd)/src"

python "$(cd "$(dirname "$0")" && pwd)/generate_sample_data.py"

python -m commodity_sales.llm_extraction.extract_events \
  --input "$(cd "$(dirname "$0")"/.. && pwd)/data/news" \
  --output "$(cd "$(dirname "$0")"/.. && pwd)/data/processed/events.parquet" \
  --provider mock

python -m commodity_sales.features.aggregate_events \
  --input "$(cd "$(dirname "$0")"/.. && pwd)/data/processed/events.parquet" \
  --output "$(cd "$(dirname "$0")"/.. && pwd)/data/processed/events_weekly.parquet"

python -m commodity_sales.features.build_dataset \
  --sales "$(cd "$(dirname "$0")"/.. && pwd)/data/sales/sample_sales.csv" \
  --events "$(cd "$(dirname "$0")"/.. && pwd)/data/processed/events_weekly.parquet" \
  --output "$(cd "$(dirname "$0")"/.. && pwd)/data/processed/dataset.parquet"

python -m commodity_sales.models.train_lgbm_quantile \
  --data "$(cd "$(dirname "$0")"/.. && pwd)/data/processed/dataset.parquet" \
  --outdir "$(cd "$(dirname "$0")"/.. && pwd)/models"

echo "Pipeline finished. See models and data/processed."
