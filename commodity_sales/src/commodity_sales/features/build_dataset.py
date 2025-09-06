from __future__ import annotations

from pathlib import Path
import pandas as pd
import numpy as np
import typer

app = typer.Typer(add_completion=False)


def add_calendar(df: pd.DataFrame, date_col: str) -> pd.DataFrame:
    out = df.copy()
    out[date_col] = pd.to_datetime(out[date_col])
    out["week"] = out[date_col].dt.to_period("W-SUN").apply(lambda p: p.start_time)
    out["month"] = out[date_col].dt.month
    out["quarter"] = out[date_col].dt.quarter
    out["dow"] = out[date_col].dt.dayofweek
    out["is_month_start"] = (out[date_col].dt.is_month_start).astype(int)
    out["is_month_end"] = (out[date_col].dt.is_month_end).astype(int)
    return out


def add_lags(grouped: pd.core.groupby.DataFrameGroupBy, col: str, lags: list[int]) -> pd.DataFrame:
    base = grouped[col].sum().reset_index()
    for lg in lags:
        base[f"{col}_lag_{lg}"] = grouped[col].shift(lg).sum().reset_index(drop=True)
    return base


@app.command()
def main(
    sales: str = typer.Option(..., help="CSV sales with date,region,commodity,tons,price,promo_flag"),
    events: str = typer.Option(..., help="Weekly events parquet"),
    output: str = typer.Option(..., help="Output dataset parquet"),
):
    sales_path = Path(sales)
    events_path = Path(events)
    outp = Path(output)
    outp.parent.mkdir(parents=True, exist_ok=True)

    s = pd.read_csv(sales_path)
    s["date"] = pd.to_datetime(s["date"]) 
    s = add_calendar(s, "date")

    # Aggregate to weekly level per region-commodity
    s_week = s.groupby(["region","commodity","week"]).agg(
        tons=("tons", "sum"),
        price=("price", "mean"),
        promo_rate=("promo_flag", "mean"),
    ).reset_index()

    # Create lags on tons
    s_week = s_week.sort_values(["region","commodity","week"]).reset_index(drop=True)
    s_week["tons_lag_1"] = s_week.groupby(["region","commodity"])['tons'].shift(1)
    s_week["tons_lag_4"] = s_week.groupby(["region","commodity"])['tons'].shift(4)
    s_week["tons_roll_4"] = s_week.groupby(["region","commodity"])['tons'].shift(1).rolling(4).mean()

    # Join with events
    e = pd.read_parquet(events_path)
    df = s_week.merge(e, on=["region","commodity","week"], how="left").fillna(0)

    # Label: next 4 weeks sum as target (rolling horizon)
    df = df.sort_values(["region","commodity","week"]).reset_index(drop=True)
    df["target_4w"] = (
        df.groupby(["region","commodity"])['tons'].shift(-1).rolling(4).sum()
    )

    # Drop rows with NaNs from lag/label creation
    df = df.dropna().reset_index(drop=True)
    df.to_parquet(outp, index=False)
    typer.echo(f"Dataset rows={len(df)} written to {outp}")


if __name__ == "__main__":
    app()

