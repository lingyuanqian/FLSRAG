from __future__ import annotations

from pathlib import Path
import json
import pandas as pd
import typer

app = typer.Typer(add_completion=False)


@app.command()
def main(
    input: str = typer.Option(..., help="Parquet from LLM extraction"),
    output: str = typer.Option(..., help="Output weekly parquet"),
):
    inp = Path(input)
    outp = Path(output)
    outp.parent.mkdir(parents=True, exist_ok=True)

    df = pd.read_parquet(inp)
    # events is list[dict]; explode to aggregate counts and severities by type
    rows = []
    for _, r in df.iterrows():
        events = r.get("events", []) or []
        if isinstance(events, str):
            try:
                events = json.loads(events)
            except Exception:
                events = []
        if not events:
            rows.append({"date": r["date"], "region": r["region"], "commodity": r["commodity"], "type": "none", "severity": 0.0})
        else:
            for ev in events:
                rows.append({
                    "date": r["date"],
                    "region": r["region"],
                    "commodity": r["commodity"],
                    "type": ev.get("type", "unknown"),
                    "severity": float(ev.get("severity", 0.0)),
                })
    ev = pd.DataFrame(rows)
    ev["date"] = pd.to_datetime(ev["date"])  # daily
    ev["week"] = ev["date"].dt.to_period("W-SUN").apply(lambda p: p.start_time)

    # weekly aggregations per region-commodity
    pivot_cnt = (
        ev.groupby(["region", "commodity", "week", "type"]).size().unstack(fill_value=0)
    )
    pivot_sev = (
        ev.groupby(["region", "commodity", "week", "type"]).severity.mean().unstack(fill_value=0)
    )
    pivot_cnt.columns = [f"cnt_{c}" for c in pivot_cnt.columns]
    pivot_sev.columns = [f"sev_{c}" for c in pivot_sev.columns]

    agg = (
        pivot_cnt.join(pivot_sev, how="outer").reset_index()
    )

    # join with sentiment and price_signal
    df["date"] = pd.to_datetime(df["date"]) 
    df["week"] = df["date"].dt.to_period("W-SUN").apply(lambda p: p.start_time)
    extra = df.groupby(["region", "commodity", "week"]).agg(
        market_sentiment=("market_sentiment", "mean"),
        price_up=("price_signal", lambda s: (s.astype(str).str.contains("'up'|\"up\"|up")).mean()),
        price_down=("price_signal", lambda s: (s.astype(str).str.contains("down")).mean()),
    ).reset_index()

    out = agg.merge(extra, on=["region","commodity","week"], how="left").fillna(0)
    out.to_parquet(outp, index=False)
    typer.echo(f"Wrote weekly events to {outp} rows={len(out)}")


if __name__ == "__main__":
    app()

