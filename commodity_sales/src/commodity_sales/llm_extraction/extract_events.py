from __future__ import annotations

import json
from pathlib import Path
from typing import Iterable

import pandas as pd
import typer

from .provider import MockExtractor, OpenAIExtractor, EventExtractor
from .schema import ExtractedRecord

app = typer.Typer(add_completion=False)


def iter_inputs(input_dir: Path) -> Iterable[dict]:
    for p in sorted(input_dir.glob("*.jsonl")):
        with p.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                except json.JSONDecodeError:
                    continue
                yield obj
    for p in sorted(input_dir.glob("*.txt")):
        text = p.read_text(encoding="utf-8")
        yield {
            "date": "2025-01-01",
            "region": "unknown",
            "commodity": "iron_ore_62",
            "text": text,
            "source_id": p.name,
        }


def get_extractor(provider: str) -> EventExtractor:
    if provider == "openai":
        return OpenAIExtractor()
    return MockExtractor()


@app.command()
def main(
    input: str = typer.Option(..., help="Directory containing .jsonl or .txt"),
    output: str = typer.Option(..., help="Output parquet path"),
    provider: str = typer.Option("mock", help="mock|openai"),
):
    input_dir = Path(input)
    input_dir.mkdir(parents=True, exist_ok=True)
    output_path = Path(output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    extractor = get_extractor(provider)
    records: list[ExtractedRecord] = []
    for obj in iter_inputs(input_dir):
        date = str(obj.get("date"))
        region = str(obj.get("region", "unknown"))
        commodity = str(obj.get("commodity", "iron_ore_62"))
        text = str(obj.get("text", ""))
        source_id = obj.get("source_id")
        rec = extractor.extract(date=date, region=region, commodity=commodity, text=text, source_id=source_id)
        records.append(rec)

    if not records:
        typer.echo("No input records found.")
        return

    df = pd.DataFrame([r.model_dump() for r in records])
    df.to_parquet(output_path, index=False)
    typer.echo(f"Wrote {len(df)} rows to {output_path}")


if __name__ == "__main__":
    app()

