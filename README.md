# Sales Forecasting Platform (Metrix Analytics)

An end-to-end full-stack sales analytics and forecasting application built on the Superstore Sales dataset (9,800 rows, 18 columns). Combines SQLite business analytics, time-series forecasting with 95% confidence intervals, a FastAPI backend, and an interactive React dashboard with a dark/light mode toggle.

![Dashboard Overview](screenshots/dashboard-overview.png)

## Key Features
- **Interactive Revenue Dashboard:** Two-tone executive UI with dark/light slider toggle, Bar/Area chart switcher, CSV export, and row-level monthly data table.
- **Dynamic Filtering:** Filter historical sales, top sub-categories, and 1/3/6-month forecasts by Category and Region.
- **Confidence Intervals:** 95% shaded confidence bands around the forecast curve to communicate uncertainty honestly.
- **SQL Analytics Layer:** `Sql/queries.sql` covers MoM growth (`LAG()`), 3-month rolling averages, category revenue share, and shipping delivery times.

## Model Evaluation (Chronological Test Set)
All models were evaluated on the exact same holdout set after adding a 12-month seasonal baseline:

| Model | MAE | RMSE | MAPE |
| :--- | :---: | :---: | :---: |
| Naive Seasonal (Baseline) | $18,312.77 | $21,215.94 | 25.47% |
| RandomForestRegressor | $15,910.15 | $20,574.79 | 20.33% |
| **LinearRegression (Selected)** | **$12,877.12** | **$16,445.33** | **18.37%** |

*Why Linear Regression won:* It outperformed the simple seasonal baseline by **7.10 percentage points (MAPE)** and generalized better than Random Forest on limited monthly time-series data without overfitting.

## Tech Stack
- **Data & SQL:** Python (Pandas, NumPy), SQLite
- **Machine Learning:** Scikit-learn (`LinearRegression`, `RandomForestRegressor`), Joblib
- **Backend:** FastAPI, Uvicorn
- **Frontend:** React.js (Vite), Recharts, Axios

## How to Run Locally

### 1. Train model & initialize SQLite DB
```bash
pip install -r backend/requirements.txt
python backend/train_model.py