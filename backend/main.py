import json
import sqlite3
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Sales Forecasting API", version="1.0.0")

# Allow React frontend to call this API locally or when deployed
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ROOT = Path(__file__).resolve().parent.parent
CLEAN_CSV = ROOT / "Data" / "clean_sales.csv"
SQLITE_DB = ROOT / "Data" / "sales.db"
FORECAST_CSV = ROOT / "Data" / "forecast_output.csv"
METRICS_PATH = ROOT / "backend" / "metrics.json"


@app.get("/health")
@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/filters")
@app.get("/api/filters")
def get_filters():
    df = pd.read_csv(CLEAN_CSV)
    categories = ["All"] + sorted(df["Category"].dropna().unique().tolist())
    regions = ["All"] + sorted(df["Region"].dropna().unique().tolist())
    return {"categories": categories, "regions": regions}


@app.get("/forecast")
@app.get("/api/forecast")
def get_forecast(
    category: str = Query("All"),
    region: str = Query("All"),
    months: int = Query(6, ge=1, le=6),
):
    df = pd.read_csv(CLEAN_CSV)
    forecast_df = pd.read_csv(FORECAST_CSV)

    with open(METRICS_PATH, "r", encoding="utf-8") as f:
        metrics = json.load(f)

    # Filter historical KPIs
    filtered = df.copy()
    if category != "All":
        filtered = filtered[filtered["Category"] == category]
    if region != "All":
        filtered = filtered[filtered["Region"] == region]

    total_sales = round(float(filtered["Sales"].sum()), 2)
    total_orders = int(filtered["Order_ID"].nunique())
    unique_customers = int(filtered["Customer_ID"].nunique())
    avg_order_value = round(total_sales / total_orders, 2) if total_orders > 0 else 0.0

    # Overall forecast series (scaled by segment share if filtered)
    overall_total = float(df["Sales"].sum())
    share = (
        total_sales / overall_total
        if (overall_total > 0 and (category != "All" or region != "All"))
        else 1.0
    )

    hist_rows = forecast_df[forecast_df["is_forecast"] == False].copy()
    fut_rows = forecast_df[forecast_df["is_forecast"] == True].head(months).copy()
    combined = pd.concat([hist_rows, fut_rows], ignore_index=True)

    chart_data = []
    forecasted_total = 0.0
    for _, row in combined.iterrows():
        is_fc = bool(row["is_forecast"])
        actual = None if pd.isna(row["actual_sales"]) else round(float(row["actual_sales"]) * share, 2)
        pred = None if pd.isna(row["predicted_sales"]) else round(float(row["predicted_sales"]) * share, 2)
        low = None if pd.isna(row.get("lower_bound")) else round(float(row["lower_bound"]) * share, 2)
        high = None if pd.isna(row.get("upper_bound")) else round(float(row["upper_bound"]) * share, 2)
        if is_fc and pred is not None:
            forecasted_total += pred
        chart_data.append({
            "date": row["date"],
            "actual_sales": actual,
            "predicted_sales": pred,
            "lower_bound": low,
            "upper_bound": high,
            "is_forecast": is_fc,
        })

    # Top sub-categories breakdown (powered by SQLite)
    where_clauses = []
    params = []
    if category != "All":
        where_clauses.append("Category = ?")
        params.append(category)
    if region != "All":
        where_clauses.append("Region = ?")
        params.append(region)
    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    with sqlite3.connect(SQLITE_DB) as conn:
        sub_df = pd.read_sql_query(
            f"""
            SELECT Sub_Category AS name, ROUND(SUM(Sales), 2) AS sales
            FROM sales
            {where_sql}
            GROUP BY Sub_Category
            ORDER BY sales DESC
            LIMIT 8
            """,
            conn,
            params=params,
        )

    return {
        "kpis": {
            "total_sales": total_sales,
            "total_orders": total_orders,
            "unique_customers": unique_customers,
            "avg_order_value": avg_order_value,
            "forecasted_sales": round(forecasted_total, 2),
            "forecast_months": months,
        },
        "metrics": metrics,
        "chart_data": chart_data,
        "top_subcategories": sub_df.to_dict(orient="records"),
    }