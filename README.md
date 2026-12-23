# Sage Analytics — Sales Forecasting Platform

An end-to-end, full-stack sales analytics and forecasting web application built on the Superstore Sales dataset (**9,800 orders**). It transforms raw retail transaction data into interactive revenue insights and **1-to-6-month demand forecasts** using SQLite, Machine Learning, FastAPI, and React.
Live Demo:https://sales-forecasting-platform-five.vercel.app/

---

## What This Project Does
This dashboard answers a core business question:
> *"Based on historical sales trends, how much revenue can we expect over the next 1 to 6 months, and which product categories and regions drive our performance?"*

---

## Key Features
- **Interactive SaaS Dashboard:** Clean two-tone interface with a **Light / Dark mode pill slider** (persisted via `localStorage`).
- **Dynamic Filtering:** Slice historical KPIs, top sub-categories, and forecasts by **Category**, **Region**, and **Forecast Horizon** (1M / 3M / 6M).
- **Flexible Visualizations:** Switch between **Bar** and **Area** charts (`Last 12M` or `All Time`), complete with a **95% shaded confidence interval band**.
- **Executive Insights Strip:** Automatically surfaces the peak forecasted month, average projected monthly revenue, and top-performing sub-category.
- **Data Access & Export:** Inspect row-by-row actual vs. forecasted figures in the **Monthly Table** tab or download filtered results directly via **Export CSV**.
- **SQL Analytics Layer:** Pre-built queries in `Sql/queries.sql` for month-over-month growth, rolling 3-month averages, and category revenue shares.

---

## Model Performance (Chronological Test Set)
To ensure the Machine Learning model adds genuine value, it was benchmarked against a simple **Naive Seasonal Baseline** (assuming next month's sales equal the same month last year) on a chronological holdout set.

| Model | MAE | RMSE | MAPE | Accuracy |
| :--- | :---: | :---: | :---: | :---: |
| Naive Seasonal (Baseline) | $18,312.77 | $21,215.94 | 25.47% | 74.5% |
| RandomForestRegressor | $15,910.15 | $20,574.79 | 20.33% | 79.7% |
| **LinearRegression (Selected)** | **$12,877.12** | **$16,445.33** | **18.37%** | **81.6%** |

**Why Linear Regression won:** It reduced forecast error (MAPE) by **7.10 percentage points** compared to the baseline and generalized better than Random Forest on a compact monthly time series without overfitting.

---

## Understanding the Metrics (Plain English)
- **Linear Regression:** Looks at calendar patterns (month, quarter, year), recent lag sales (last 1–3 months), and a 3-month rolling average to project future demand.
- **MAE (Mean Absolute Error):** The average dollar difference between predicted and actual monthly sales. Lower is better.
- **RMSE (Root Mean Squared Error):** Similar to MAE, but penalizes larger misses more heavily. Lower is better.
- **MAPE & Accuracy:** Average percentage error (`18.37%`), giving an intuitive forecast accuracy of **81.6%** (`100% - MAPE`).
- **95% Confidence Interval:** The shaded band around the forecast line showing the realistic range of future sales rather than a single rigid guess.

---

## Tech Stack
- **Data & Database:** Python (`Pandas`, `NumPy`), SQLite
- **Machine Learning:** Scikit-learn (`LinearRegression`, `RandomForestRegressor`), Joblib
- **Backend API:** FastAPI, Uvicorn (deployed as a Python Serverless Function on Vercel)
- **Frontend UI:** React.js (Vite), Recharts, Axios

---


## Project Structure
```text
Sales-forecasting-platform/
├── api/
│   └── index.py             # Vercel serverless entry point for FastAPI
├── backend/
│   ├── main.py              # FastAPI endpoints (/health, /filters, /forecast)
│   ├── train_model.py       # ETL, baseline comparison, ML training & 95% CI
│   ├── metrics.json         # Saved model evaluation metrics
│   ├── model.pkl            # Serialized winning model
│   └── requirements.txt     # Full local/training dependencies
├── Data/
│   ├── raw_sales.csv        # Original Superstore dataset
│   ├── clean_sales.csv      # Cleaned dataset
│   ├── forecast_output.csv  # Historical fits + future forecasts & CI bounds
│   └── sales.db             # SQLite database
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Dashboard UI, theme slider, charts & tables
│   │   ├── App.css          # Light/dark variables & responsive layout
│   │   └── index.css        # Base resets
│   └── package.json
├── Sql/
│   └── queries.sql          # Analytical SQL queries
├── screenshots/             # Dashboard images for README
├── requirements.txt         # Lean runtime dependencies for Vercel
├── vercel.json              # Vercel build & API routing config
└── README.md