import json
import sqlite3
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error

ROOT = Path(__file__).resolve().parent.parent
RAW_CSV = ROOT / "Data" / "raw_sales.csv"
CLEAN_CSV = ROOT / "Data" / "clean_sales.csv"
SQLITE_DB = ROOT / "Data" / "sales.db"
FORECAST_CSV = ROOT / "Data" / "forecast_output.csv"
MODEL_PATH = ROOT / "backend" / "model.pkl"
METRICS_PATH = ROOT / "backend" / "metrics.json"

FEATURE_COLS = ["month", "quarter", "year", "lag_1", "lag_2", "lag_3", "rolling_3m_avg"]


def evaluate(name, y_true, y_pred):
    y_true, y_pred = np.array(y_true), np.array(y_pred)
    mae = float(mean_absolute_error(y_true, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    mape_val = float(np.mean(np.abs((y_true - y_pred) / np.where(y_true == 0, 1, y_true))) * 100)
    return {
        "model": name,
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "mape": round(mape_val, 2),
    }


def main():
    # 1. Load raw CSV and parse DD/MM/YYYY dates strictly
    df = pd.read_csv(RAW_CSV)
    df["Order Date"] = pd.to_datetime(df["Order Date"], format="%d/%m/%Y", errors="coerce")
    df["Ship Date"] = pd.to_datetime(df["Ship Date"], format="%d/%m/%Y", errors="coerce")
    df = df.dropna(subset=["Order Date", "Sales"]).copy()

    # 2. Save clean CSV and SQLite DB
    clean_df = df.copy()
    clean_df.columns = [c.replace(" ", "_").replace("-", "_") for c in clean_df.columns]
    clean_df["Order_Date"] = clean_df["Order_Date"].dt.strftime("%Y-%m-%d")
    clean_df["Ship_Date"] = clean_df["Ship_Date"].dt.strftime("%Y-%m-%d")
    clean_df.to_csv(CLEAN_CSV, index=False)

    with sqlite3.connect(SQLITE_DB) as conn:
        clean_df.to_sql("sales", conn, if_exists="replace", index=False)

    # 3. Aggregate to monthly sales
    monthly = (
        df.set_index("Order Date")["Sales"]
        .resample("MS")
        .sum()
        .reset_index()
        .rename(columns={"Order Date": "date", "Sales": "actual_sales"})
    )

    # 4. Feature engineering + Naive Seasonal baseline (same month last year)
    feat = monthly.copy()
    feat["month"] = feat["date"].dt.month
    feat["quarter"] = feat["date"].dt.quarter
    feat["year"] = feat["date"].dt.year
    feat["lag_1"] = feat["actual_sales"].shift(1)
    feat["lag_2"] = feat["actual_sales"].shift(2)
    feat["lag_3"] = feat["actual_sales"].shift(3)
    feat["rolling_3m_avg"] = feat["actual_sales"].shift(1).rolling(3).mean()
    feat["naive_seasonal"] = feat["actual_sales"].shift(12)
    feat = feat.dropna().reset_index(drop=True)

    # 5. Chronological train/test split (80% train / 20% test)
    split_idx = int(len(feat) * 0.8)
    train, test = feat.iloc[:split_idx], feat.iloc[split_idx:]
    X_train, y_train = train[FEATURE_COLS], train["actual_sales"]
    X_test, y_test = test[FEATURE_COLS], test["actual_sales"]

    # 6. Compare Baseline vs ML models
    comparison = []
    comparison.append(evaluate("Naive Seasonal (Baseline)", y_test, test["naive_seasonal"]))

    candidates = {
        "LinearRegression": LinearRegression(),
        "RandomForestRegressor": RandomForestRegressor(n_estimators=200, random_state=42),
    }

    best_name, best_model, best_metrics = None, None, None
    for name, model in candidates.items():
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        res = evaluate(name, y_test, preds)
        comparison.append(res)
        if best_metrics is None or res["rmse"] < best_metrics["rmse"]:
            best_name = name
            best_model = model
            best_metrics = res

    print("\n--- Model Comparison (Chronological Test Set) ---")
    for row in comparison:
        print(f"{row['model']:28s} | MAE: {row['mae']:,.2f} | RMSE: {row['rmse']:,.2f} | MAPE: {row['mape']:.2f}%")

    # Refit winning model on all available months
    best_model.fit(feat[FEATURE_COLS], feat["actual_sales"])
    joblib.dump(best_model, MODEL_PATH)

    # Compute residual std for 95% confidence interval (1.96 * std)
    hist_preds = best_model.predict(feat[FEATURE_COLS])
    residuals = feat["actual_sales"].values - hist_preds
    margin = float(1.96 * np.std(residuals))

    # 7. Save historical fitted + next 6 months forecast with confidence bounds
    pred_lookup = dict(zip(feat["date"], hist_preds))
    output_rows = []

    for _, row in monthly.iterrows():
        d = row["date"]
        pred_val = float(pred_lookup[d]) if d in pred_lookup else None
        output_rows.append({
            "date": d.strftime("%Y-%m-%d"),
            "actual_sales": round(float(row["actual_sales"]), 2),
            "predicted_sales": round(pred_val, 2) if pred_val is not None else None,
            "lower_bound": round(max(0.0, pred_val - margin), 2) if pred_val is not None else None,
            "upper_bound": round(pred_val + margin, 2) if pred_val is not None else None,
            "is_forecast": False,
        })

    history = list(monthly["actual_sales"].values)
    last_date = monthly["date"].max()

    for i in range(1, 7):
        next_date = last_date + pd.DateOffset(months=i)
        X_next = pd.DataFrame([{
            "month": next_date.month,
            "quarter": next_date.quarter,
            "year": next_date.year,
            "lag_1": history[-1],
            "lag_2": history[-2],
            "lag_3": history[-3],
            "rolling_3m_avg": np.mean(history[-3:]),
        }])[FEATURE_COLS]
        next_pred = float(best_model.predict(X_next)[0])
        history.append(next_pred)
        # Slightly widen uncertainty further into the future
        step_margin = margin * (1 + 0.08 * (i - 1))
        output_rows.append({
            "date": next_date.strftime("%Y-%m-%d"),
            "actual_sales": None,
            "predicted_sales": round(next_pred, 2),
            "lower_bound": round(max(0.0, next_pred - step_margin), 2),
            "upper_bound": round(next_pred + step_margin, 2),
            "is_forecast": True,
        })

    pd.DataFrame(output_rows).to_csv(FORECAST_CSV, index=False)

    payload = {
        **best_metrics,
        "comparison": comparison,
    }
    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)

    print(f"\nWinner: {best_name} | Saved forecast with 95% CI & baseline comparison.")


if __name__ == "__main__":
    main()